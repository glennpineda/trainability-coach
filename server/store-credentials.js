import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { all, get, run } from "./db.js";
import { filePath } from "./durable-home.js";
import { anthropic, withTool, model as billyModel, configured as billyHere } from "./billy.js";
import { sendEmail } from "./email.js";
import { alertBusiness } from "./alerts.js";
import { emailShell, para, panel, rows, cta, esc, signedBy } from "./email-template.js";

/*
 * The credentials on a trainer's store profile, each listed only with its proof (Glenn, 31 Dec 2026: "I think to have
 * a credential listed, they have to upload their documents (just like our trainers do today) to verify that, and
 * remind them to keep updating it when its about to expire").
 *
 * Studio's trainer documents (server/trainer-contracts.js upload, readDate, remindDocuments, reminderEmail; and
 * trainer-document-reader.js), copied: a PDF or a photo (JPEG, PNG, WebP, HEIC) up to 8 MB; the date it expires,
 * which Billy reads off the file when it is picked and the trainer confirms or changes; one still in date (*That date
 * has passed: upload one that is still in date.*); a new upload replacing the one before, which is kept; reminders at
 * 30 days, 7 and on the day, one email a day for all that are due, marked only once it went. Different: each one is a
 * credential the trainer names (NASM CPT, CSCS) rather than one of Studio's four kinds, the file is kept in the files
 * folder rather than the database, and the line on the store goes when it runs out. Nobody but the trainer opens the
 * file yet; a master's look at it, and the Verified mark, come with the review (step 3 of docs/PROGRAM-STORE.md).
 */

export const FILE_MAX_BYTES = 8 * 1024 * 1024;
export const FILE_TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
export const NAME_MAX = 60;
export const CREDENTIALS_MAX = 6;
const ID = /^[0-9a-f]{32}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const nowIso = () => new Date().toISOString();
/* Today as the trainer's day; the server's own date, as Studio's todayHere is the business's. */
export const today = (now = new Date()) => now.toISOString().slice(0, 10);
const realDay = (d) => DATE.test(String(d || "")) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`));
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayWords = (d) => { const [y, m, n] = d.split("-").map(Number); return `${MONTHS[m - 1]} ${n}, ${y}`; };

const dir = () => filePath("store-credentials");
const fileOf = (id) => path.join(dir(), id);

const shape = (r, day = today()) => ({
  id: r.id, name: r.name, fileName: r.file_name, mime: r.mime, bytes: Number(r.bytes),
  expiresOn: r.expires_on, billyRead: r.billy_read || null, uploadedAt: r.uploaded_at, inDate: r.expires_on >= day,
  days: daysBetween(day, r.expires_on),
});

/** Their credentials on file now (not replaced, not taken out), soonest to expire first. */
export async function credentialsOf(trainerId) {
  const list = await all(`SELECT * FROM coach_store_credentials WHERE trainer_id = ? AND replaced_at IS NULL AND removed_at IS NULL ORDER BY expires_on`, [trainerId]);
  return list.map(r => shape(r));
}

/** What the store shows: the names of those in date. */
export async function listedOf(trainerId) {
  return (await credentialsOf(trainerId)).filter(c => c.inDate).map(c => c.name);
}

/**
 * Upload one credential's proof. `replaces` the id of the one it renews (its name kept), else a new one by `name`.
 * `{ credentials }` or `{ error, status }`.
 */
export async function upload(trainerId, { name, replaces, expiresOn, fileName, mime, bytes, billyRead }) {
  let old = null;
  if (replaces) {
    old = ID.test(String(replaces)) ? await get(`SELECT * FROM coach_store_credentials WHERE id = ? AND trainer_id = ? AND replaced_at IS NULL AND removed_at IS NULL`, [replaces, trainerId]) : null;
    if (!old) return { status: 404, error: "That credential isn't on file any more." };
  }
  const called = old ? old.name : String(name ?? "").replace(/\s+/g, " ").trim();
  if (!called) return { status: 400, error: "Name the credential, such as NASM CPT." };
  if (called.length > NAME_MAX) return { status: 400, error: `A credential's name is up to ${NAME_MAX} characters.` };
  if (!old) {
    const have = await credentialsOf(trainerId);
    if (have.some(c => c.name.toLowerCase() === called.toLowerCase())) return { status: 400, error: "That credential is on file already. Tap Renew on it to upload the new one." };
    if (have.length >= CREDENTIALS_MAX) return { status: 400, error: `Up to ${CREDENTIALS_MAX} credentials. Take one out first.` };
  }
  if (!realDay(expiresOn)) return { status: 400, error: "Give the date it expires." };
  if (expiresOn < today()) return { status: 400, error: "That date has passed: upload one that is still in date." };
  const type = String(mime || "").toLowerCase();
  if (!FILE_TYPES[type]) return { status: 400, error: "Upload a PDF or a photo (JPEG, PNG, WebP or HEIC)." };
  if (!Buffer.isBuffer(bytes) || !bytes.length) return { status: 400, error: "That file is empty." };
  if (bytes.length > FILE_MAX_BYTES) return { status: 413, error: "That file is too large. Keep it under 8 MB." };
  const id = crypto.randomBytes(16).toString("hex");
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(fileOf(id), bytes);
  const at = nowIso();
  if (old) await run(`UPDATE coach_store_credentials SET replaced_at = ? WHERE id = ?`, [at, old.id]);
  const fname = String(fileName || "").replace(/[\\/\r\n]/g, "_").trim().slice(0, 200) || `${called}.${FILE_TYPES[type]}`;
  await run(`INSERT INTO coach_store_credentials (id, trainer_id, name, file_name, mime, bytes, expires_on, billy_read, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, trainerId, called, fname, type, bytes.length, expiresOn, DATE.test(String(billyRead || "")) ? billyRead : null, at]);
  return { credentials: await credentialsOf(trainerId) };
}

/** Take one out: off the store and off the list. The file and the row are kept, as a replaced one is. */
export async function remove(trainerId, id) {
  const r = ID.test(String(id)) ? await get(`SELECT id FROM coach_store_credentials WHERE id = ? AND trainer_id = ? AND removed_at IS NULL AND replaced_at IS NULL`, [id, trainerId]) : null;
  if (!r) return { status: 404, error: "That credential isn't on file any more." };
  await run(`UPDATE coach_store_credentials SET removed_at = ? WHERE id = ?`, [nowIso(), id]);
  return { credentials: await credentialsOf(trainerId) };
}

/** The file of one of theirs, for them to look at: `{ file, name, mime }` or null. */
export async function fileFor(trainerId, id) {
  const r = ID.test(String(id)) ? await get(`SELECT * FROM coach_store_credentials WHERE id = ? AND trainer_id = ?`, [id, trainerId]) : null;
  return r ? { file: fileOf(r.id), name: r.file_name, mime: r.mime } : null;
}

/** Linking moves them with the rest (accounts.js moveOver). */
export const moveTo = (from, to) => run(`UPDATE coach_store_credentials SET trainer_id = ? WHERE trainer_id = ?`, [to, from]);

/* ------------------------------------------------------------ Billy reads the date */

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const TOOL = {
  name: "report_expiry",
  description: "Report the date this document stops being valid.",
  input_schema: {
    type: "object",
    properties: {
      expires: { type: ["string", "null"], description: "The expiry date as YYYY-MM-DD, or null when the document does not show one." },
      seen: { type: "string", description: "The words on the document the date was read from, quoted as printed, at most 80 characters. Empty when there is none." },
    },
    required: ["expires", "seen"],
  },
};

/**
 * Studio's trainer-document-reader.js: the day a picked file stops being valid, read once before it is uploaded and
 * not kept. `{ read: true, expiresOn, seen }` or `{ read: false, why }`; never throws.
 */
export async function readExpiry({ name, mime, bytes }) {
  try {
    if (!billyHere()) return { read: false, why: "off" };
    const type = String(mime || "").toLowerCase();
    if (!Buffer.isBuffer(bytes) || !bytes.length) return { read: false, why: "empty" };
    let source;
    if (type === "application/pdf") source = { type: "document", source: { type: "base64", media_type: "application/pdf", data: bytes.toString("base64") } };
    else if (IMAGE_TYPES.has(type) && bytes.length <= IMAGE_MAX_BYTES) source = { type: "image", source: { type: "base64", media_type: type, data: bytes.toString("base64") } };
    else return { read: false, why: "type" };
    const what = String(name || "").trim() ? `certification (${String(name).trim().slice(0, NAME_MAX)})` : "certification";
    const reply = await withTool(anthropic(), {
      model: billyModel(), max_tokens: 300,
      tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name },
      messages: [{ role: "user", content: [source, { type: "text", text: [
        `This is a personal trainer's ${what}.`,
        "Find the date it stops being valid: an expiration or expiry date, \"valid through\", \"valid until\", a renewal or recertification due date.",
        "Do not give an issue date, an effective or start date, or a date of birth.",
        "If no such date is printed, report null. Report through the tool only.",
      ].join(" ") }] }],
    });
    const used = (reply?.content || []).find(b => b.type === "tool_use" && b.name === TOOL.name);
    const expires = String(used?.input?.expires || "").trim();
    if (!realDay(expires)) return { read: false, why: "none" };
    return { read: true, expiresOn: expires, seen: String(used?.input?.seen || "").replace(/\s+/g, " ").trim().slice(0, 80) };
  } catch (err) {
    console.warn("Billy could not read a credential's expiry date:", err.message);
    return { read: false, why: "failed" };
  }
}

/* ------------------------------------------------------------ reminders */

/* Which reminder one is due: "30", "7" or "0" (on the day, or after), or null. Studio's stageFor. */
export const stageFor = (days) => (days <= 0 ? "0" : days <= 7 ? "7" : days <= 30 ? "30" : null);
const RANK = { 30: 1, 7: 2, 0: 3 };

const dueWords = ({ expiresOn, days }) => (days < 0 ? `expired on ${dayWords(expiresOn)}`
  : days === 0 ? `expires today, ${dayWords(expiresOn)}` : `expires in ${days} day${days === 1 ? "" : "s"}, on ${dayWords(expiresOn)}`);

/** Studio's reminderEmail, for the store: one reads as a sentence, several are listed. */
export function reminderEmail({ first, items, origin = "" }) {
  const several = items.length > 1;
  const lapsed = items.filter(it => it.days <= 0);
  const lead = several ? "These credentials on your Program Store profile need renewing:" : `Your ${items[0].name} on your Program Store profile ${dueWords(items[0])}.`;
  const off = lapsed.length ? (several ? " Those that have run out are no longer shown on your programs." : items[0].days < 0 ? " It is no longer shown on your programs." : " After today it won't be shown on your programs.") : "";
  const ask = several ? "When you have the renewed ones, upload each in Coach with its new expiry date: Settings, Store profile, Renew." : "When you have the renewed one, upload it in Coach with its new expiry date: Settings, Store profile, Renew.";
  const how = `Upload the digital copy if you have one, or simply take a photo of ${several ? "each" : "it"} with all the details clear and readable.`;
  const one = items[0];
  const subject = several
    ? (lapsed.length === items.length ? `${items.length} of your credentials have expired` : lapsed.length ? `${items.length} of your credentials need renewing` : `${items.length} of your credentials expire soon`)
    : one.days < 0 ? `Your ${one.name} has expired` : one.days === 0 ? `Your ${one.name} expires today` : `Your ${one.name} expires ${dayWords(one.expiresOn)}`;
  const url = origin ? `${origin.replace(/\/$/, "")}/` : "";
  return {
    subject,
    text: signedBy("Trainability Coach", [`Hi ${first},`, "", lead + off, ...(several ? items.map(it => `- ${it.name}: ${dueWords(it)}`) : []), "", ask, how, ...(url ? ["", url] : [])].join("\n")),
    html: emailShell({ title: lapsed.length ? "Time to renew" : "Coming up for renewal", origin,
      body: para(`Hi ${esc(first)},`) + para(esc(lead + off))
        + panel(rows(items.map(it => [it.name, esc(it.days < 0 ? "Expired" : it.days === 0 ? "Expires today" : `Expires ${dayWords(it.expiresOn)}`)])))
        + (url ? cta(url, several ? "Upload the new ones" : "Upload the new one") : "")
        + para(esc(`${ask} ${how}`), { size: 13 }),
      footer: ["Sent 30 days and 7 days before a credential on your store profile expires, and on the day, in one email for all that are due."] }),
  };
}

/** A trainer's account, for the email: theirs by id, or the one linked to their Studio id. */
const accountOf = (trainerId) => get(`SELECT name, email FROM coach_accounts WHERE id = ? OR studio_user_id = ? ORDER BY id = ? DESC`, [trainerId, trainerId, trainerId]);

/**
 * The day's reminders (Studio's remindDocuments): each credential on file reminded once at 30 days, once at 7 and once
 * on the day it expires (a stage gone past is not sent late), one email a trainer for all that are due, marked only
 * once it went so a failure is tried the next day.
 */
export async function remindCredentials({ now = new Date(), origin = process.env.APP_ORIGIN || "", send = sendEmail } = {}) {
  const day = today(now);
  const list = await all(`SELECT * FROM coach_store_credentials WHERE replaced_at IS NULL AND removed_at IS NULL ORDER BY expires_on`);
  const due = new Map();
  for (const r of list) {
    const days = daysBetween(day, r.expires_on);
    const stage = stageFor(days);
    if (!stage || (RANK[r.reminded] || 0) >= RANK[stage]) continue;
    if (!due.has(r.trainer_id)) due.set(r.trainer_id, []);
    due.get(r.trainer_id).push({ id: r.id, name: r.name, expiresOn: r.expires_on, days, stage });
  }
  let sent = 0, alerted = 0;
  for (const [trainerId, items] of due) {
    const a = await accountOf(trainerId);
    const first = String(a?.name || "").trim().split(/\s+/)[0] || "there";
    const mail = a?.email ? await send({ to: a.email, ...reminderEmail({ first, items, origin }) }) : { sent: false, reason: "no email address" };
    const went = !!mail?.sent;
    if (went) {
      sent += 1;
      for (const it of items) await run(`UPDATE coach_store_credentials SET reminded = ?, reminded_at = ? WHERE id = ?`, [it.stage, nowIso(), it.id]);
    }
    /* Studio's: the business told once for those that run out, whether the trainer's email went or not. */
    const out = items.filter(it => it.stage === "0");
    if (!out.length) continue;
    const who = a?.name || "A trainer";
    const one = out.length === 1 ? out[0] : null;
    const told = await alertBusiness({
      key: `store-credential-expired:${trainerId}:${out.map(it => it.id).sort().join(",")}`, once: true, origin, send,
      title: one ? `${who}'s ${one.name} ${one.days < 0 ? "has expired" : "expires today"}` : `${out.length} of ${who}'s credentials have expired`,
      lead: `${one ? `${who}'s ${one.name} on their Program Store profile ${one.days < 0 ? "expired on" : "expires today,"} ${dayWords(one.expiresOn)}.`
        : `${who}'s credentials on their Program Store profile have run out: ${out.map(it => `${it.name} (${dayWords(it.expiresOn)})`).join(", ")}.`} ${one ? "It is" : "They are"} no longer shown on their programs once past the date. ${went
        ? `They have been emailed to upload ${one ? "the renewed one" : "renewed ones"}.`
        : `They could not be emailed (${mail?.reason || "the email did not go"}); the app tries again each day.`}`,
    });
    if (told.sent) alerted += 1;
  }
  return { looked: list.length, due: due.size, sent, alerted };
}
