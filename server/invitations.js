import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import { getSetting, setSetting } from "./settings.js";
import { sendEmail } from "./email.js";
import { emailShell, para, cta, esc, MAIL, SIGNER, signedBy } from "./email-template.js";

/**
 * Who may make a Coach account, and invitations to make one (Glenn, 2 Jan 2027: "Can we put a master switch on
 * account creation for Coach?", "Can we have a feature to send an "invitation to create an account" as well?", then
 * "For now, masters can send invitations (but let's create a tick box where we have the master switch for account
 * creation, to allow trainers that already have account to send invitations as well)", "Trainers too, then build it";
 * the tag "inv").
 *
 * **The switch** is the Primary Master's, on Installation: `signup_open`, on unless set to "0" (as Coach has always
 * been). Off, nobody makes an account from the sign-in page, and the server refuses one sent to it directly; signing
 * in, a Trainability trainer's first sign-in (accounts.moveOver) and a client's code are untouched. Beside it,
 * `trainers_invite`, off unless "1": whether a trainer with an account may invite people too. Masters always may.
 *
 * **An invitation** is Studio's emailed sign-up link (its server/signup-links.js): the link is `/?invite=<token>`,
 * the token long and random and the whole of its authority; good for the email it was sent to, for `INVITE_DAYS`, and
 * once: making the account uses it. One open invitation an email: sent again, the same link goes again and its days
 * start over (the name, the kind and who sent it are the latest). It works with the switch off: somebody sent it.
 * It says what kind of account it makes, a trainer's or a personal one (someone who trains themselves).
 */

export const INVITE_DAYS = 14;
export const KINDS = ["trainer", "personal"];
const OPEN = "signup_open", TRAINERS = "trainers_invite";
const clean = (v) => String(v ?? "").trim();
const lower = (v) => clean(v).toLowerCase();
const now = () => new Date().toISOString();
const looksLikeEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(email)) && clean(email).length <= 190;

export const GONE = { error: "This invitation has expired or was already used. Ask whoever sent it for a new one.", code: "invite_gone" };
export const CLOSED = { error: "New Coach accounts are by invitation only for now. Ask a Trainability trainer to invite you.", code: "signup_closed" };

/** The switch and the tick box. */
export async function rules() {
  return { open: (await getSetting(OPEN)) !== "0", trainersInvite: (await getSetting(TRAINERS)) === "1" };
}

export async function saveRules({ open, trainersInvite } = {}) {
  if (typeof open === "boolean") await setSetting(OPEN, open ? "1" : "0");
  if (typeof trainersInvite === "boolean") await setSetting(TRAINERS, trainersInvite ? "1" : "0");
  return rules();
}

const isMaster = (user) => user?.role === "master";
/** Whether this signed-in person may send invitations: a master, or a trainer once the tick box allows it. */
export async function mayInvite(user) {
  if (!user) return false;
  if (isMaster(user)) return true;
  if (user.kind === "personal") return false;
  return (await rules()).trainersInvite;
}

/** The link in the email. */
export const inviteUrl = (token, origin = process.env.APP_ORIGIN || "") => `${String(origin).replace(/\/+$/, "")}/?invite=${encodeURIComponent(token)}`;

/** The email: who asked, the button, how long it lasts. */
export function inviteEmail({ name, from, kind, url, days = INVITE_DAYS, origin = "" }) {
  const app = "Trainability Coach";
  const first = clean(name).split(" ")[0] || "there";
  const subject = `${from} invited you to ${app}`;
  const what = kind === "personal"
    ? `${from} invited you to make your own ${app} account, to plan and log your workouts and see how you're getting on.`
    : `${from} invited you to make a trainer's account on ${app}, to design programs for your clients and follow how they train.`;
  const lasts = `The link is just for you and works for ${days} days.`;
  const text = signedBy(SIGNER, [`Hi ${first},`, "", what, "", `Create your account: ${url}`, "", lasts].join("\n"));
  const html = emailShell({
    name: app, title: "You're invited", origin,
    body: para(`Hi ${esc(first)},`) + para(esc(what), { bottom: 4 }) + cta(url, "Create your account")
      + para(esc(lasts), { size: 13, color: MAIL.inkSoft, bottom: 0 }),
    footer: [`Sent because ${from} invited this address to ${app}. If you weren't expecting it, you can ignore it.`],
  });
  return { subject, text, html };
}

const stateOf = (r, at = now()) => r.used_at ? "joined" : r.cancelled_at ? "cancelled" : r.expires_at < at ? "expired" : "waiting";
/** An invitation as the page sees it; the token never leaves the server. */
export const shape = (r) => ({
  id: r.id, email: r.email, name: r.name, kind: r.kind, state: stateOf(r), by: r.invited_by, byName: r.invited_by_name,
  sentAt: r.sent_at, expiresAt: r.expires_at, usedAt: r.used_at || null,
});

const bad = (status, error, code, field) => ({ status, error, code, ...(field ? { field } : {}) });

/**
 * Sends one, or sends the open one again with its days started over. `hasAccount(email)` says whether an email is
 * already a Coach account (or a Trainability one), so nobody is invited twice into one account. Returns
 * { invitation } or { status, error, code }.
 */
export async function send({ email, name, kind } = {}, user, { origin, hasAccount = async () => false, reuse = null } = {}) {
  if (!(await mayInvite(user))) return bad(403, "You can't send invitations.", "forbidden");
  const to = lower(email);
  if (!looksLikeEmail(to)) return bad(400, "That email address is not complete.", "invalid", "email");
  if (clean(name).length > 120) return bad(400, "Keep the name under 120 characters.", "invalid", "name");
  if (!KINDS.includes(kind)) return bad(400, "Choose the kind of account.", "invalid", "kind");
  if (await hasAccount(to)) return bad(409, "That email already has a Coach account.", "account_exists", "email");
  const stamp = now(), expires = new Date(Date.now() + INVITE_DAYS * 86400000).toISOString();
  /* The open one for this email; or, sent again from the list, that one, with a new link if it had expired or been
     cancelled (so the list keeps one row for the person). */
  const open = await get(`SELECT * FROM coach_invitations WHERE email = ? AND used_at IS NULL AND cancelled_at IS NULL AND expires_at > ? ORDER BY sent_at DESC LIMIT 1`, [to, stamp])
    || reuse;
  let id = open?.id, token = open?.token;
  if (open) {
    if (stateOf(open, stamp) !== "waiting") token = crypto.randomBytes(24).toString("base64url");
    await run(`UPDATE coach_invitations SET name = ?, kind = ?, token = ?, invited_by = ?, invited_by_name = ?, sent_at = ?, expires_at = ?, cancelled_at = NULL WHERE id = ?`,
      [clean(name).slice(0, 120), kind, token, user.id, clean(user.name).slice(0, 120), stamp, expires, id]);
  } else {
    token = crypto.randomBytes(24).toString("base64url");
    id = await insertWithNewId("invitation", (newId) => run(
      `INSERT INTO coach_invitations (id, email, name, kind, token, invited_by, invited_by_name, sent_at, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [newId, to, clean(name).slice(0, 120), kind, token, user.id, clean(user.name).slice(0, 120), stamp, expires, stamp]));
  }
  const mail = inviteEmail({ name, from: clean(user.name) || "A Trainability trainer", kind, url: inviteUrl(token, origin), origin });
  const result = await sendEmail({ to, ...mail });
  /* Logged when it can't be emailed, as a temporary password is (accounts.resetPassword), so it isn't lost. */
  if (!result.sent) console.log(`Invitation for ${to}: ${inviteUrl(token, origin)} (email not sent: ${result.reason})`);
  return { invitation: shape(await get(`SELECT * FROM coach_invitations WHERE id = ?`, [id])), sent: !!result.sent };
}

/** The invitations this person may see: a master every one, a trainer their own. Newest first, the last 200. */
export async function list(user) {
  const rows = isMaster(user)
    ? await all(`SELECT * FROM coach_invitations ORDER BY sent_at DESC LIMIT 200`)
    : await all(`SELECT * FROM coach_invitations WHERE invited_by = ? ORDER BY sent_at DESC LIMIT 200`, [user.id]);
  return rows.map(shape);
}

async function mine(id, user) {
  const r = await get(`SELECT * FROM coach_invitations WHERE id = ?`, [clean(id)]);
  if (!r || !(isMaster(user) || r.invited_by === user.id)) return null;
  return r;
}

/** Send again: the same email, a fresh link if the old one expired or was cancelled. */
export async function again(id, user, opts) {
  const r = await mine(id, user);
  if (!r) return bad(404, "That invitation isn't there any more.", "not_found");
  if (r.used_at) return bad(409, "They have already made their account.", "joined");
  return send({ email: r.email, name: r.name, kind: r.kind }, user, { ...opts, reuse: r });
}

/** Cancel: the link stops working. */
export async function cancel(id, user) {
  const r = await mine(id, user);
  if (!r) return bad(404, "That invitation isn't there any more.", "not_found");
  if (r.used_at) return bad(409, "They have already made their account.", "joined");
  if (!r.cancelled_at) await run(`UPDATE coach_invitations SET cancelled_at = ? WHERE id = ?`, [now(), r.id]);
  return { invitation: shape(await get(`SELECT * FROM coach_invitations WHERE id = ?`, [r.id])) };
}

/** The open invitation for a link, or null. */
export async function byToken(token) {
  const t = clean(token);
  if (!t || t.length > 100) return null;
  const r = await get(`SELECT * FROM coach_invitations WHERE token = ?`, [t]);
  return r && stateOf(r) === "waiting" ? r : null;
}

/** What the sign-in page shows for a link. */
export const forPage = (r) => ({ email: r.email, name: r.name, kind: r.kind, from: r.invited_by_name });

/** Made into an account: the link is used up. */
export const used = (r, accountId) => run(`UPDATE coach_invitations SET used_at = ?, used_by = ? WHERE id = ? AND used_at IS NULL`, [now(), accountId, r.id]);
