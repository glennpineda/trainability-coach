import crypto from "node:crypto";
import { get, run } from "./db.js";

/**
 * A contractor's Form W-8BEN, e-signed in Coach (Glenn, 9 Nov 2026: a
 * trainer paid by Trainability through Global Payouts must "require a
 * W-8BEN (upload or e-sign) before their first payout", then "E-signed form
 * seems to be better here"). Stripe's own W-8 collection is in private
 * preview and written for Connect accounts (docs.stripe.com/connect/
 * w8-w9-tax-forms), so Coach takes it until that is open to Trainability.
 *
 * The fields are the IRS form's (W-8BEN, Rev. October 2021): Part I, who the
 * beneficial owner is; Part II, a treaty claim, optional; Part III, the
 * certification, signed by typing the same name as line 1. The form is kept
 * encrypted (AES-256-GCM) with PAYOUTS_TAX_KEY, a setting on the server and
 * nowhere else, because it carries a tax id and an address; only whether one
 * is signed, when and until when, is kept in the clear. Without the key the
 * form can't be signed here, and says so.
 *
 * Valid until the last day of the third calendar year after signing, as the
 * IRS's instructions give (a form signed on 9 Nov 2026 lasts to 31 Dec 2029).
 */

export const CERTIFICATION = [
  "I am the individual that is the beneficial owner of all the income or proceeds to which this form relates.",
  "The person named on line 1 of this form is not a U.S. person.",
  "This form relates to income not effectively connected with the conduct of a trade or business in the United States.",
  "For broker transactions or barter exchanges, the beneficial owner is an exempt foreign person.",
  "I agree that I will submit a new form within 30 days if any certification on this form becomes incorrect.",
  "I authorize this form to be provided to any withholding agent that has control, receipt, or custody of the income of which I am the beneficial owner.",
];
export const PERJURY = "Under penalties of perjury, I declare that I have examined the information on this form and to the best of my knowledge and belief it is true, correct, and complete.";
export const CAPACITY = "I certify that I have the capacity to sign for the person identified on line 1 of this form.";

const text = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const country = (c) => /^[A-Z]{2}$/.test(String(c || "")) ? c : "";

/** The form as sent, tidied, or `{ error }` with what to fix. */
export function checkForm(body = {}) {
  const f = {
    name: text(body.name, 120),
    citizenship: country(body.citizenship),
    residence: {
      line1: text(body.residence?.line1, 200), city: text(body.residence?.city, 120),
      postal: text(body.residence?.postal, 30), country: country(body.residence?.country),
    },
    mailing: body.mailing ? { line1: text(body.mailing.line1, 200), city: text(body.mailing.city, 120), postal: text(body.mailing.postal, 30), country: country(body.mailing.country) } : null,
    usTin: text(body.usTin, 20),
    foreignTin: text(body.foreignTin, 40),
    noForeignTin: body.noForeignTin === true,
    reference: text(body.reference, 60),
    dateOfBirth: text(body.dateOfBirth, 10),
    treaty: body.treaty?.country ? {
      country: country(body.treaty.country), article: text(body.treaty.article, 30),
      rate: text(body.treaty.rate, 10), income: text(body.treaty.income, 120), explanation: text(body.treaty.explanation, 500),
    } : null,
    signature: text(body.signature, 120),
    certified: body.certified === true,
    capacity: body.capacity === true,
  };
  if (!f.name) return { error: "Line 1: write your name as the beneficial owner." };
  if (!f.citizenship) return { error: "Line 2: choose your country of citizenship." };
  if (f.citizenship === "US") return { error: "A U.S. citizen fills in Form W-9, not W-8BEN. Contact Trainability." };
  if (!f.residence.line1 || !f.residence.city || !f.residence.country) return { error: "Line 3: write your permanent residence address: street, city and country." };
  if (f.residence.country === "US") return { error: "Line 3: a permanent residence in the U.S. means Form W-9, not W-8BEN. Contact Trainability." };
  if (/\b(p\.?\s?o\.?\s?box|in care of|c\/o)\b/i.test(f.residence.line1)) return { error: "Line 3: a P.O. box or an in-care-of address can't be your permanent residence." };
  if (f.mailing && (!f.mailing.line1 || !f.mailing.city || !f.mailing.country)) return { error: "Line 4: write the whole mailing address, or leave it out." };
  if (!f.foreignTin && !f.noForeignTin) return { error: "Line 6a: write your foreign tax identifying number, or tick that one isn't legally required." };
  if (!isDay(f.dateOfBirth) || f.dateOfBirth > new Date().toISOString().slice(0, 10)) return { error: "Line 8: write your date of birth." };
  if (f.treaty && (!f.treaty.country || !f.treaty.article || !f.treaty.rate)) return { error: "Part II: give the treaty country, article and rate, or leave the claim out." };
  if (!f.certified) return { error: "Part III: tick the certification to sign." };
  if (!f.capacity) return { error: "Part III: tick that you have the capacity to sign." };
  if (f.signature.toLowerCase() !== f.name.toLowerCase()) return { error: "Part III: sign by typing your name exactly as on line 1." };
  return { form: f };
}

/** The last day the form is valid: 31 December of the third year after signing. */
export const expiresOn = (signedAt) => `${new Date(signedAt).getUTCFullYear() + 3}-12-31`;

/* -------------------------------------------------------------- the key */

function key() {
  const raw = String(process.env.PAYOUTS_TAX_KEY || "").trim();
  if (raw.length < 32) return null;
  return crypto.createHash("sha256").update(raw).digest();
}
export const taxKeyConfigured = () => !!key();

export function seal(value) {
  const k = key();
  if (!k) throw Object.assign(new Error("Tax forms can't be signed on this copy of Coach yet."), { status: 503, code: "tax_key_missing" });
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${c.getAuthTag().toString("base64url")}.${body.toString("base64url")}`;
}

export function open(sealed) {
  const k = key();
  if (!k) throw Object.assign(new Error("The tax key isn't set."), { status: 503, code: "tax_key_missing" });
  const [v, iv, tag, body] = String(sealed).split(".");
  if (v !== "v1") throw new Error("Unknown sealed form");
  const d = crypto.createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8"));
}

/* ------------------------------------------------------------ the store */

/** Signed and still in date, and until when; never the form's contents. */
export async function statusOf(trainerId) {
  const r = await get(`SELECT signed_at, expires_on FROM coach_w8ben WHERE trainer_id = ?`, [trainerId]);
  if (!r) return { signed: false };
  const inDate = r.expires_on >= new Date().toISOString().slice(0, 10);
  return { signed: inDate, signedAt: r.signed_at, expiresOn: r.expires_on, ...(inDate ? {} : { expired: true }) };
}

/** Keep a signed form, sealed, with when and from where it was signed; a new one replaces the last. */
export async function sign(trainerId, form, { ip = "", userAgent = "" } = {}) {
  const signedAt = new Date().toISOString();
  const sealed = seal({ form, signedAt, ip, userAgent: String(userAgent).slice(0, 300), certification: [...CERTIFICATION, PERJURY, CAPACITY] });
  const exp = expiresOn(signedAt);
  if (await get(`SELECT trainer_id FROM coach_w8ben WHERE trainer_id = ?`, [trainerId])) {
    await run(`UPDATE coach_w8ben SET sealed = ?, signed_at = ?, expires_on = ? WHERE trainer_id = ?`, [sealed, signedAt, exp, trainerId]);
  } else {
    await run(`INSERT INTO coach_w8ben (trainer_id, sealed, signed_at, expires_on) VALUES (?, ?, ?, ?)`, [trainerId, sealed, signedAt, exp]);
  }
  return { signed: true, signedAt, expiresOn: exp };
}
