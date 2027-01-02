import crypto from "node:crypto";
import { promisify } from "node:util";
import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import { tempPassword } from "./temp-password.js";
import { phoneProblem } from "./coach-clients.js";
import { sendEmail, EMAIL_CONFIGURED } from "./email.js";
import { emailShell, panel, rows, mono, para, cta, esc, MAIL, SIGNER, signedBy } from "./email-template.js";

/**
 * Coach's own accounts, for trainers who aren't on Trainability's team
 * (Glenn, 18 Oct 2026: "anyone (a trainer) can create an account at Coach to
 * use its functionality. But if you have a Studio account, it just syncs it
 * better"). Since 25 Dec 2026 everybody signs in here, Trainability's own
 * trainers too (Glenn: "coach needs to be on its own account, but just syncs
 * what it needs from studio"): a trainer's Coach account is linked to their
 * Studio account by a key (studio-link.js), and the first time a Trainability
 * trainer signs in to Coach on its own, their Studio password makes their
 * Coach account (`moveOver`).
 *
 * Passwords are kept as Studio keeps them (its server/auth.js): scrypt from
 * node:crypto, the same cost and the same stored form, compared in constant
 * time. A session is a random token in an HttpOnly cookie, cx_session, and
 * only its SHA-256 is stored.
 */

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
/* Studio's minimum, so one rule holds in both apps. */
export const PASSWORD_MIN = 8;
export const COOKIE = "cx_session";
/* How long a sign-in lasts: a month with "Keep me logged in", otherwise until
   the browser is closed, and at most a day here. */
const LONG = 30 * 24 * 3600 * 1000, SHORT = 24 * 3600 * 1000;

const now = () => new Date().toISOString();
export const emailKey = (email) => String(email || "").trim().toLowerCase();
export const looksLikeEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim()) && String(email).length <= 190;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, SCRYPT.keylen, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt}$${key.toString("hex")}`;
}

async function verifyPassword(password, stored) {
  try {
    const [scheme, N, r, p, salt, hex] = String(stored).split("$");
    if (scheme !== "scrypt") return false;
    const key = await scrypt(password, salt, hex.length / 2, { N: +N, r: +r, p: +p });
    const expected = Buffer.from(hex, "hex");
    return key.length === expected.length && crypto.timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}
/* A hash to compare against when there is no account, so a missing email
   takes as long as a wrong password and the time doesn't say which. */
const DUMMY = hashPassword(crypto.randomBytes(16).toString("hex"));

/** What makes a sign-up acceptable, or the reason not. */
export function checkSignup({ name, email, password, country } = {}) {
  if (!String(name || "").trim()) return "Type your name.";
  if (String(name).trim().length > 120) return "Keep your name under 120 characters.";
  if (!looksLikeEmail(email)) return "That email address is not complete.";
  if (typeof password !== "string" || password.length < PASSWORD_MIN || !password.trim()) return `Your password needs at least ${PASSWORD_MIN} characters.`;
  if (password.length > 200) return "Keep your password under 200 characters.";
  /* Where they live decides how they are paid (payouts.js; Glenn, 9 Nov 2026). */
  if (!/^[A-Z]{2}$/.test(String(country || ""))) return "Choose your country of residence.";
  return null;
}

/* The account for an email. Linked to Studio or not, it signs in here (25 Dec 2026). */
export const accountByEmail = (email) => get(`SELECT * FROM coach_accounts WHERE email = ?`, [emailKey(email)]);

/* A new account's id must not already be a trainer here: ids share Studio's
   tag, so one that happened to match a Studio trainer's would mix two
   people's programs and equipment. */
async function usedAsTrainer(id) {
  for (const table of ["coach_places", "coach_programs", "coach_trainer_settings", "coach_own_names", "coach_private_exercises"]) {
    if (await get(`SELECT 1 AS x FROM ${table} WHERE trainer_id = ? LIMIT 1`, [id])) return true;
  }
  return false;
}

export async function createAccount({ name, email, password, country, kind = "trainer" }) {
  const hash = await hashPassword(password);
  return insertWithNewId("account", async (id) => {
    if (await usedAsTrainer(id)) throw Object.assign(new Error("id in use"), { code: "ER_DUP_ENTRY" });
    await run(`INSERT INTO coach_accounts (id, email, name, password_hash, country, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, emailKey(email), String(name).trim().slice(0, 120), hash, String(country || "").toUpperCase(), kind === "personal" ? "personal" : "trainer", now()]);
  });
}

/**
 * Their own name, email and phone, from Settings' profile card (Studio's Profile dialog, its people.js rules: a name,
 * a complete email, a phone it could text; Glenn, 27 Dec 2026). Each optional in the body, so one can change alone; the
 * phone may be left empty, as accounts made before it have none. Returns { error, code, field } or null.
 */
export function checkProfile({ name, email, phone } = {}) {
  if (name !== undefined) {
    if (!String(name || "").trim()) return { error: "Type your name.", code: "invalid", field: "name" };
    if (String(name).trim().length > 120) return { error: "Keep your name under 120 characters.", code: "invalid", field: "name" };
  }
  if (email !== undefined && !looksLikeEmail(email)) return { error: "That email address is not complete.", code: "invalid", field: "email" };
  if (phone !== undefined) {
    if (String(phone || "").length > 40) return { error: "Keep the phone number under 40 characters.", code: "invalid", field: "phone" };
    const bad = phoneProblem(phone);
    if (bad) return { error: bad, code: "invalid", field: "phone" };
  }
  return null;
}

export async function saveProfile(account, { name, email, phone } = {}) {
  const sets = [], vals = [];
  if (name !== undefined) { sets.push("name = ?"); vals.push(String(name).trim().slice(0, 120)); }
  if (email !== undefined) { sets.push("email = ?"); vals.push(emailKey(email)); }
  if (phone !== undefined) { sets.push("phone = ?"); vals.push(String(phone || "").trim()); }
  if (sets.length) await run(`UPDATE coach_accounts SET ${sets.join(", ")} WHERE id = ?`, [...vals, account.id]);
}

/**
 * Their old address told the email was changed (Studio's emailChangedEmail, account-emails.js; it tells the old
 * address when somebody else changed it; in Coach only they can, so it is the one word they get if it wasn't them).
 */
export function emailChangedEmail({ name, newEmail, origin }) {
  const app = "Trainability Coach";
  const first = String(name || "").trim().split(" ")[0] || "there";
  const title = "Your email address was changed";
  const lead = `The email address on your ${app} account was changed to ${newEmail}.`;
  const after = "You sign in with it from now on, and our emails go there.";
  const unexpected = "If you did not do this, reset your password from the sign-in page straight away.";
  const text = signedBy(SIGNER, [`Hi ${first},`, "", lead, after, "", unexpected].join("\n"));
  const html = emailShell({
    name: app, title, origin,
    body: para(`Hi ${esc(first)},`)
      + para(esc(lead), { bottom: 4 })
      + panel(rows([["New address", `<strong>${esc(newEmail)}</strong>`]]))
      + para(esc(after), { size: 13, color: MAIL.inkSoft })
      + para(esc(unexpected), { bottom: 0 }),
    footer: [`Sent to your old address because the email on your ${app} account was changed.`],
  });
  return { subject: title, text, html };
}

export const sendEmailChanged = ({ name, oldEmail, newEmail, origin }) => sendEmail({ to: oldEmail, ...emailChangedEmail({ name, newEmail, origin }) });

/** Whether this is the account's password (for adding Face ID; passkeys.js). */
export const isPassword = (account, password) => verifyPassword(String(password || ""), account.password_hash);

/** The account for this email and password, or null; always as slow either way. */
export async function checkLogin(email, password) {
  const a = await accountByEmail(email);
  const ok = await verifyPassword(String(password || ""), a ? a.password_hash : await DUMMY);
  if (!a || !ok) return null;
  await run(`UPDATE coach_accounts SET last_login_at = ? WHERE id = ?`, [now(), a.id]);
  return a;
}

const tokenHash = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
export const tokenHashOf = tokenHash;

/** A new session for an account: the token for the cookie, and how long it lasts. */
export async function startSession(accountId, remember) {
  const token = crypto.randomBytes(32).toString("base64url");
  const ms = remember ? LONG : SHORT;
  /* Every new session comes from the password or Face ID, so it is proved now (passkeys.js). */
  await run(`INSERT INTO coach_sessions (token_hash, account_id, created_at, expires_at, proved_at) VALUES (?, ?, ?, ?, ?)`,
    [tokenHash(token), accountId, now(), new Date(Date.now() + ms).toISOString(), now()]);
  return { token, maxAge: remember ? ms : null };
}

export const byId = (id) => get(`SELECT * FROM coach_accounts WHERE id = ?`, [id]);

/** The account signed in with this token, or null. */
export async function accountOfSession(token) {
  if (!token) return null;
  const s = await get(`SELECT * FROM coach_sessions WHERE token_hash = ?`, [tokenHash(token)]);
  if (!s) return null;
  if (s.expires_at < now()) { await run(`DELETE FROM coach_sessions WHERE token_hash = ?`, [s.token_hash]); return null; }
  return get(`SELECT * FROM coach_accounts WHERE id = ?`, [s.account_id]);
}

export const touchLogin = (id) => run(`UPDATE coach_accounts SET last_login_at = ? WHERE id = ?`, [now(), id]);

export const endSession = (token) => token ? run(`DELETE FROM coach_sessions WHERE token_hash = ?`, [tokenHash(token)]) : null;

/**
 * An account as the app sees a signed-in person. Linked to Studio by a key, it
 * is that Studio user (their id, everything made in Coach keyed to it since
 * the link, and Studio's role); `coachAccount` stays for one not linked,
 * whose clients are kept in Coach. Linked once and its key gone (unlinked at
 * Studio, or never linked after moving over), `needsLink` asks them to link
 * again; what they made keeps the Studio id.
 */
export const asUser = (a) => ({ id: a.studio_user_id || a.id, name: a.name, email: a.email, phone: a.phone || "", country: a.country || "",
  kind: a.kind === "personal" && !a.studio_key ? "personal" : "trainer",
  ...(a.studio_key ? { role: a.studio_role || "trainer", studioLinked: true, ...(Number(a.studio_primary) ? { isPrimary: true } : {}) }
    : { role: "trainer", coachAccount: true, ...(a.studio_user_id ? { needsLink: true } : {}) }),
  ...(Number(a.must_change_password) ? { mustChangePassword: true } : {}),
  theme: a.theme || "system", tone: a.tone || "", contrast: a.contrast || "system", motion: a.motion || "system",
  color: a.color || "full", textSize: a.text_size || "medium", wideScreen: !!Number(a.wide_screen) });

/** Wide screen, kept with the account as Studio keeps it with the person (its
    /api/auth/wide-screen; Glenn, 19 Oct 2026: shared with Studio for a
    Trainability trainer, through the relay; a Coach account's here). */
export async function setWideScreen(account, on) {
  await run(`UPDATE coach_accounts SET wide_screen = ? WHERE id = ?`, [on ? 1 : 0, account.id]);
}

/* ------------------------------------------------- Accessibility

   A Coach account's six, as Studio keeps a trainer's (its server/people.js:
   the same values, one route each, /api/auth/theme … /api/auth/text-size).
   A Trainability trainer's are Studio's, through the relay. */
export const LOOK = {
  theme: { column: "theme", allowed: ["system", "light", "dark"] },
  tone: { column: "tone", allowed: ["", "purple", "blue", "orange", "green", "black"] },
  contrast: { column: "contrast", allowed: ["system", "standard", "more"] },
  motion: { column: "motion", allowed: ["system", "reduced", "full"] },
  color: { column: "color", allowed: ["full", "reduced"] },
  textSize: { column: "text_size", allowed: ["small", "medium", "large", "xlarge"] },
};
/** One of them changed; false when the value isn't one of its choices. */
export async function setLook(account, key, value) {
  const k = LOOK[key];
  if (!k || !k.allowed.includes(value)) return false;
  await run(`UPDATE coach_accounts SET ${k.column} = ? WHERE id = ?`, [value, account.id]);
  return true;
}

/* ------------------------------------------------- a forgotten password

   Studio's way (its /api/auth/forgot-password and account-emails.js; stage
   four, Glenn, 18 Oct 2026): a temporary password, easy to type on a phone
   (temp-password.js), emailed; the old one stops working and every session
   ends; the next sign-in asks for their own before anything else. Only the
   hash is kept, so if the email can't go, the password goes to the server's
   log, as Studio's does, rather than being lost. */

/* Three asks per account and twenty per address in fifteen minutes, Studio's numbers. */
const resets = new Map();
export function resetAllowed(ip, email) {
  const t = Date.now();
  for (const [k, max] of [[`ip:${ip}`, 20], [`em:${emailKey(email)}`, 3]]) {
    const list = (resets.get(k) || []).filter(x => t - x < 15 * 60 * 1000);
    resets.set(k, list);
    if (list.length >= max) return Math.ceil((list[0] + 15 * 60 * 1000 - t) / 1000);
  }
  for (const k of [`ip:${ip}`, `em:${emailKey(email)}`]) resets.get(k).push(t);
  return 0;
}

/**
 * The email, built apart from the sending: Studio's credentialsEmail for a
 * reset asked for on the sign-in page (its account-emails.js), its words with
 * Coach for Studio's "scheduling app", in Studio's shell (email-template.js).
 * Studio's "tell whoever runs {business}" has no one to tell for a Coach
 * account, so it says what happened instead.
 */
export function resetEmail({ name, email, temp, origin }) {
  const app = "Trainability Coach";
  const first = String(name || "").trim().split(" ")[0] || "there";
  const link = String(origin || "").replace(/\/$/, "");
  const title = "Your password was reset";
  const lead = `A new password was asked for on ${app}'s sign-in page, so your old one no longer works.`;
  const next = "Sign in with this temporary one and choose your own.";
  const unexpected = "If you did not ask for this, someone typed your email on the sign-in page. Sign in with this one and choose your own all the same.";
  const text = signedBy(SIGNER, [
    `Hi ${first},`, "", lead, "",
    `Sign in with:  ${email}`, `Temporary password:  ${temp}`, link ? `\n${link}` : "", "",
    next, unexpected,
  ].join("\n"));
  const details = panel(rows([["Sign in with", `<strong>${esc(email)}</strong>`], ["Temporary password", mono(temp)]]));
  const html = emailShell({
    name: app, title, origin,
    body: para(`Hi ${esc(first)},`)
      + para("A new password was asked for on the sign-in page, so your old one no longer works.", { bottom: 4 })
      + details
      + (link ? cta(link, "Sign in") : "")
      + para(esc(next), { size: 13, color: MAIL.inkSoft, bottom: 0 }),
    footer: [`Sent because the password on your ${app} account was reset.`, unexpected],
  });
  return { subject: title, text, html };
}

/** A temporary password for this account, emailed (or logged if it can't be). */
export async function resetPassword(account, origin) {
  const temp = tempPassword();
  await run(`UPDATE coach_accounts SET password_hash = ?, must_change_password = 1 WHERE id = ?`, [await hashPassword(temp), account.id]);
  await run(`DELETE FROM coach_sessions WHERE account_id = ?`, [account.id]);
  const result = await sendEmail({ to: account.email, ...resetEmail({ name: account.name, email: account.email, temp, origin }) });
  /* Logged when it can't be emailed, as Studio does (its
     server/account-emails.js), and kept so after Run 1 (B-21): the password is
     stored only as a hash, so this is the only copy, and dropping it would lock
     the account until another is asked for, which would fail the same way. On
     a server that can send mail, nothing is logged. */
  if (!result.sent) {
    console.log(`Temporary password for ${account.email}: ${temp} (${EMAIL_CONFIGURED() ? `email not sent: ${result.reason}` : "no email set up, so it is here instead"})`);
  }
  return result;
}

/**
 * Their own password chosen (Studio's /api/auth/password): at least the
 * minimum, not the one they have now; the current one asked for unless they
 * signed in with a temporary one. Other sessions end; this one stays. Returns
 * null or { status, error, code }.
 */
export async function changePassword(account, { currentPassword, newPassword }, keepToken) {
  if (typeof newPassword !== "string" || newPassword.length < PASSWORD_MIN || !newPassword.trim()) {
    return { status: 400, error: `New password must be at least ${PASSWORD_MIN} characters.`, code: "weak_password" };
  }
  if (newPassword.length > 200) return { status: 400, error: "New password can be at most 200 characters.", code: "weak_password" };
  if (await verifyPassword(newPassword, account.password_hash)) {
    return { status: 400, error: "Choose a password different from the one you have now.", code: "same_password" };
  }
  if (!Number(account.must_change_password) && !await verifyPassword(String(currentPassword || ""), account.password_hash)) {
    return { status: 401, error: "Your current password is incorrect." };
  }
  await run(`UPDATE coach_accounts SET password_hash = ?, must_change_password = 0 WHERE id = ?`, [await hashPassword(newPassword), account.id]);
  await run(`DELETE FROM coach_sessions WHERE account_id = ? AND token_hash != ?`, [account.id, tokenHash(keepToken)]);
  return null;
}

/**
 * A Coach account joined to its owner's Studio account (stage three; Glenn,
 * 18 Oct 2026: "if they have an account on Studio, it's just linked"). From
 * now on they sign in with Studio's password, as Studio's user, so everything
 * this account made here becomes that user's: their places and equipment,
 * programs, own names and private exercises, settings, and clients still
 * kept in Coach (they move into Studio only when the trainer says so, since
 * the business can see Studio's clients). Where the Studio user already has
 * one of a kind (a setting, an own name for the same word), theirs is kept.
 * The account's sessions end; it no longer signs in here.
 */
export async function link(account, studioUser) {
  /* Since 25 Dec 2026 the account goes on signing in here, linked by a key
     (studio-link.js); its sessions stay. */
  const from = account.id, to = studioUser.id;
  /* Places of the same name on both sides ("Where I usually train", which
     each starts with): moved across as they are, and returned so the page
     asks the trainer what to do with each pair (Run 1, B-6; Glenn, 19 Oct
     2026: "Ask at linking"). */
  const samePlaces = [];
  if (from !== to) {
    const mine = await all(`SELECT id, name FROM coach_places WHERE trainer_id = ? AND archived = 0 AND studio_place_id = ''`, [from]);
    const theirs = await all(`SELECT id, name FROM coach_places WHERE trainer_id = ? AND archived = 0 AND studio_place_id = ''`, [to]);
    for (const m of mine) {
      const t = theirs.find(x => x.name.trim().toLowerCase() === m.name.trim().toLowerCase());
      if (t) samePlaces.push({ coachPlaceId: m.id, keepId: t.id, name: t.name });
    }
  }
  if (from !== to) {
    for (const table of ["coach_places", "coach_place_equipment", "coach_programs", "coach_private_exercises", "coach_clients"]) {
      await run(`UPDATE ${table} SET trainer_id = ? WHERE trainer_id = ?`, [to, from]);
    }
    /* One of each per trainer: theirs wins, the account's goes. */
    for (const [table, key] of [["coach_trainer_settings", "name"], ["coach_own_names", "name_key"]]) {
      const had = new Set((await all(`SELECT ${key} AS k FROM ${table} WHERE trainer_id = ?`, [to])).map(r => r.k));
      for (const r of await all(`SELECT ${key} AS k FROM ${table} WHERE trainer_id = ?`, [from])) {
        if (had.has(r.k)) await run(`DELETE FROM ${table} WHERE trainer_id = ? AND ${key} = ?`, [from, r.k]);
        else await run(`UPDATE ${table} SET trainer_id = ? WHERE trainer_id = ? AND ${key} = ?`, [to, from, r.k]);
      }
    }
    await run(`UPDATE coach_store_credentials SET trainer_id = ? WHERE trainer_id = ?`, [to, from]);
    /* The store profile: theirs wins, as with the settings above. */
    if (await get(`SELECT trainer_id FROM coach_store_profiles WHERE trainer_id = ?`, [to])) await run(`DELETE FROM coach_store_profiles WHERE trainer_id = ?`, [from]);
    else await run(`UPDATE coach_store_profiles SET trainer_id = ? WHERE trainer_id = ?`, [to, from]);
    await run(`UPDATE coach_limitations SET written_by = ?, written_by_name = ? WHERE written_by = ?`, [to, String(studioUser.name || account.name).slice(0, 120), from]);
    await run(`UPDATE coach_measurements SET trainer_id = ?, trainer_name = ? WHERE trainer_id = ?`, [to, String(studioUser.name || account.name).slice(0, 120), from]);
    await run(`UPDATE coach_fitness_tests SET trainer_id = ?, trainer_name = ? WHERE trainer_id = ?`, [to, String(studioUser.name || account.name).slice(0, 120), from]);
    await run(`UPDATE coach_progress_photos SET trainer_id = ?, trainer_name = ? WHERE trainer_id = ?`, [to, String(studioUser.name || account.name).slice(0, 120), from]);
    await run(`UPDATE coach_workout_logs SET trainer_id = ?, trainer_name = ? WHERE trainer_id = ?`, [to, String(studioUser.name || account.name).slice(0, 120), from]);
    await run(`UPDATE coach_photo_consent SET trainer_id = ?, trainer_name = ? WHERE trainer_id = ?`, [to, String(studioUser.name || account.name).slice(0, 120), from]);
  }
  await run(`UPDATE coach_accounts SET studio_user_id = ?, linked_at = ? WHERE id = ?`, [to, now(), from]);
  return { samePlaces };
}

/**
 * A Trainability trainer's first sign-in to Coach on its own (25 Dec 2026):
 * their Studio password, just checked by Studio, becomes their Coach
 * password. New, the account takes their Studio id, so their programs,
 * places and everything else made in Coach before are theirs at once; one
 * they had before (a Coach account linked to Studio the old way, whose
 * Coach password went out of use) has the password set. A temporary Studio
 * password is temporary here too. `password` may be a hash already (the code
 * step's, kept while Studio's code was on its way).
 */
export async function moveOver(studioUser, password, { hashed = false } = {}) {
  const hash = hashed ? password : await hashPassword(password);
  const mustChange = studioUser.mustChangePassword ? 1 : 0;
  const had = await get(`SELECT * FROM coach_accounts WHERE email = ? OR studio_user_id = ? ORDER BY studio_user_id = ? DESC`, [emailKey(studioUser.email), studioUser.id, studioUser.id]);
  if (had) {
    await run(`UPDATE coach_accounts SET password_hash = ?, must_change_password = ?, last_login_at = ? WHERE id = ?`, [hash, mustChange, now(), had.id]);
    return { account: await get(`SELECT * FROM coach_accounts WHERE id = ?`, [had.id]), before: had };
  }
  const taken = await get(`SELECT 1 AS x FROM coach_accounts WHERE id = ?`, [studioUser.id]);
  const insert = async (id) => run(`INSERT INTO coach_accounts (id, email, name, password_hash, country, created_at, last_login_at, must_change_password, studio_user_id, linked_at, studio_role, studio_primary)
    VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`, [id, emailKey(studioUser.email), String(studioUser.name || studioUser.email).trim().slice(0, 120), hash, now(), now(), mustChange,
    studioUser.id, now(), String(studioUser.role || "trainer").slice(0, 16), studioUser.isPrimary ? 1 : 0]);
  const id = taken ? await insertWithNewId("account", insert) : (await insert(studioUser.id), studioUser.id);
  return { account: await get(`SELECT * FROM coach_accounts WHERE id = ?`, [id]), before: null };
}
/** A password hashed as Coach keeps them, for the code step to hold while Studio's code is on its way. */
export const hashFor = (password) => hashPassword(String(password || ""));

/* Sign-in and sign-up tries in fifteen minutes, then a wait: ten for one
   email, fifty from one address (a gym's trainers can share one). */
const tries = new Map();
export function tooMany(key) {
  const t = Date.now(), list = (tries.get(key) || []).filter(x => t - x < 15 * 60 * 1000);
  tries.set(key, list);
  return list.length >= (key.startsWith("ip:") ? 50 : 10) ? Math.ceil((list[0] + 15 * 60 * 1000 - t) / 1000) : 0;
}
export function counted(key) { tries.set(key, [...(tries.get(key) || []), Date.now()]); }
export function forget(key) { tries.delete(key); }
/* Sessions past their end, cleared now and then. */
export const sweep = () => run(`DELETE FROM coach_sessions WHERE expires_at < ?`, [now()]);
