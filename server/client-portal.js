import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { sendEmail, looksLikeEmail, EMAIL_CONFIGURED, messagesOff } from "./email.js";
import { sendSms, toE164, SMS_CONFIGURED } from "./sms.js";
import { emailShell, para, mono, panel, signedBy, esc } from "./email-template.js";

/**
 * A client kept in Coach signing in on their own page, /me (workout logging,
 * phase 3; Glenn, 20 Oct 2026: "We also need to enable /me for Coach clients
 * as well", and 3 Dec 2026: codes by "Text and email").
 *
 * Copied from Studio's server/client-portal.js, step for step: no password,
 * an email address and a six-digit code sent by text or by email, their
 * choice; and everything shaped by who is on the other end, somebody who is
 * not a trainer, over an open route.
 *
 * - **Nothing says whether an address is on file.** Asking answers the same
 *   for anybody, a code row is written for any address, and the code is sent
 *   after the answer, so the time it takes says nothing either.
 * - **The attempts protect it, not the code.** Five wrong answers and the code
 *   is spent; it dies after ten minutes anyway. Kept as a hash.
 * - **Rows, not memory**, for the asking budget and the attempts, so a restart
 *   hands nobody a fresh allowance.
 * - **Its own session**: its own table and cookie (cx_client), apart from a
 *   trainer's (cx_session, ts_session), so no trainer route can be reached
 *   with one. Ninety days, counted from the last visit. Kept as the token's
 *   SHA-256, as Coach keeps a trainer's (coach_sessions), so a copy of the
 *   table signs nobody in.
 *
 * Who may sign in: a client a Coach trainer keeps (coach_clients) and hasn't
 * archived. A client a Trainability trainer trains is in Studio, and signs in
 * on Studio's /me; nothing here reaches Studio.
 */

export const CLIENT_COOKIE = "cx_client";
const CODE_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;
/* Studio's: three codes an address in fifteen minutes, twenty from one network in an hour. */
const PER_ADDRESS = { max: 3, windowMs: 15 * 60 * 1000 };
const PER_NETWORK = { max: 20, windowMs: 60 * 60 * 1000 };

export const emailKey = (email) => String(email || "").trim().toLowerCase();
const hashOf = (id, code) => crypto.createHash("sha256").update(`${id}:${code}`).digest("hex");
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
const token = () => crypto.randomBytes(32).toString("hex");
const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
const since = (ms) => new Date(Date.now() - ms).toISOString();
const nowIso = () => new Date().toISOString();

/**
 * The client records behind an address who may sign in, oldest first: kept in Coach and not archived, then a member
 * Studio handed over (coach_studio_members; `studio: 1`), whose trainer is the one of their newest program (or, with
 * none, the one who set their nutrition).
 */
export async function signInClients(email) {
  const key = emailKey(email);
  if (!looksLikeEmail(key)) return [];
  const kept = await all(
    `SELECT id, trainer_id, first_name, last_name, phone, email, created_at, welcomed_at, self FROM coach_clients
      WHERE LOWER(TRIM(email)) = ? AND archived = 0 ORDER BY created_at, id`, [key]);
  const members = await all(
    `SELECT studio_client_id AS id, first_name, last_name, phone, email, created_at, welcomed_at FROM coach_studio_members
      WHERE LOWER(TRIM(email)) = ? ORDER BY created_at, studio_client_id`, [key]);
  for (const m of members) {
    m.self = 0; m.studio = 1;
    m.trainer_id = (await get(`SELECT trainer_id FROM coach_programs WHERE client_id = ? AND archived = 0 ORDER BY updated_at DESC, id LIMIT 1`, [m.id]))?.trainer_id
      /* Habits or targets and no program yet: the trainer who set those. */
      || (await get(`SELECT trainer_id FROM coach_nutrition WHERE client_id = ?`, [m.id]))?.trainer_id || "";
  }
  return [...kept, ...members];
}

/**
 * Ask for a code: `{ ok }`, or `{ limited, retryAfter }` when the address or
 * network has asked too often, which answers alike for known and unknown
 * addresses. `channel` "text" goes to the phones on file; somebody with none
 * that can take a text is emailed instead, since saying "there is no phone"
 * would say there is an address.
 */
export async function requestCode(req, { email, channel }) {
  const key = emailKey(email);
  const ip = req.ip || "";
  const count = async (where, params) => get(`SELECT COUNT(*) AS n, MIN(created_at) AS first FROM coach_client_codes WHERE ${where}`, params);
  const byAddress = await count("email = ? AND created_at > ?", [key, since(PER_ADDRESS.windowMs)]);
  const byNetwork = await count("ip = ? AND created_at > ?", [ip, since(PER_NETWORK.windowMs)]);
  const over = (c, rule) => c && Number(c.n) >= rule.max ? Math.max(1, Math.ceil((Date.parse(c.first) + rule.windowMs - Date.now()) / 1000)) : 0;
  const retryAfter = over(byAddress, PER_ADDRESS) || over(byNetwork, PER_NETWORK);
  if (retryAfter) return { limited: true, retryAfter };

  const clients = await signInClients(key);
  const id = token();
  const code = newCode();
  const now = new Date();
  /* The newest code is the one they are looking at: any older one stops working. */
  await run(`UPDATE coach_client_codes SET used_at = ? WHERE email = ? AND used_at IS NULL`, [now.toISOString(), key]);
  await run(
    `INSERT INTO coach_client_codes (id, email, code_hash, channel, attempts, ip, created_at, expires_at) VALUES (?,?,?,?,0,?,?,?)`,
    [id, key, clients.length ? hashOf(id, code) : "none", channel === "text" ? "text" : "email", ip,
      now.toISOString(), new Date(now.getTime() + CODE_TTL_MS).toISOString()]);
  if (clients.length) {
    setImmediate(() => {
      deliverCode({ email: key, clients, channel, code }).catch(err => console.error(`Client sign-in code not sent: ${err.message}`));
    });
  }
  return { ok: true };
}

async function deliverCode({ email, clients, channel, code }) {
  /* A copy that can send nothing writes the code to its log, as Studio's
     does, or it would be a page nobody can sign in to. Never after a real
     send failed. */
  const logInstead = (why) => console.log(`Client sign-in code for ${email}: ${code} (${why})`);
  const phones = [...new Set(clients.map(c => toE164(c.phone)).filter(Boolean))];
  if (channel === "text" && phones.length) {
    if (messagesOff() || !SMS_CONFIGURED()) return logInstead("texts are off here");
    const body = signedBy("Trainability Coach", `${code} is your sign-in code. It lasts 10 minutes. If you didn't ask for it, ignore this.`);
    /* Every phone on the records behind the address: two records share an address because two people do. */
    for (const to of phones) await sendSms({ to, body });
    return undefined;
  }
  if (messagesOff() || !EMAIL_CONFIGURED()) return logInstead("email is off here");
  const first = clients.length === 1 ? clients[0].first_name : "there";
  const text = signedBy("Trainability Coach", [
    `Hi ${first},`, "", "Your code for signing in to Trainability Coach is:", "", `    ${code}`, "",
    "It lasts ten minutes.", "", "If you didn't ask for it, you can ignore this. Nobody can sign in without it.",
  ].join("\n"));
  const html = emailShell({
    title: "Your sign-in code",
    body: para(`Hi ${esc(first)},`)
      + panel(mono(code, { size: 28 }), { align: "center" })
      + para("It lasts 10 minutes. Type it on the sign-in page.", { top: 14 })
      + para("Didn't ask for it? Ignore this. Nobody can sign in without the code."),
    footer: ["Sent because somebody asked to sign in with this email address."],
  });
  await sendEmail({ to: email, subject: `Your sign-in code: ${code}`, html, text });
  return undefined;
}

const CODE_ADDRESS = { code: "code_address", error: "That code doesn't go with this email address. Check the address." };
const CODE_REPLACED = { code: "code_replaced", error: "That code was replaced by a newer one. Use the newest code we sent." };
const CODE_EXPIRED = { code: "code_expired", error: "That code is no longer valid. Ask for another." };

async function replaced(key, typed, current) {
  if (!/^\d{6}$/.test(typed)) return false;
  const rows = await all(`SELECT id, code_hash FROM coach_client_codes WHERE email = ? AND code_hash <> 'none' ORDER BY created_at DESC LIMIT 20`, [key]);
  return rows.some((r, i) => r.id !== current && i > 0 && hashOf(r.id, typed) === r.code_hash);
}

/**
 * Check a code and, if it is right, open a session: `{ token, clients }`
 * (more than one client and the page asks which one they are), or
 * `{ error, code }`.
 */
export async function verifyCode(req, { email, typed: given, session = true }) {
  const key = emailKey(email);
  const row = await get(`SELECT * FROM coach_client_codes WHERE email = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1`, [key]);
  const at = nowIso();
  const typed = String(given || "").replace(/\s/g, "");
  if (!row || row.expires_at < at) {
    if (!row && !await get(`SELECT id FROM coach_client_codes WHERE email = ? LIMIT 1`, [key])) return CODE_ADDRESS;
    if (await replaced(key, typed, row?.id)) return CODE_REPLACED;
    return CODE_EXPIRED;
  }
  const attempts = Number(row.attempts) + 1;
  await run(`UPDATE coach_client_codes SET attempts = ? WHERE id = ?`, [attempts, row.id]);
  const right = row.code_hash !== "none" && /^\d{6}$/.test(typed)
    && crypto.timingSafeEqual(Buffer.from(hashOf(row.id, typed)), Buffer.from(row.code_hash));
  if (!right) {
    if (attempts >= MAX_ATTEMPTS) {
      await run(`UPDATE coach_client_codes SET used_at = ? WHERE id = ?`, [at, row.id]);
      return { code: "code_attempts", error: "Too many wrong codes. Ask for another." };
    }
    if (await replaced(key, typed, row.id)) return CODE_REPLACED;
    return { code: "code_wrong", error: "That code doesn't match. Check it and try again." };
  }
  await run(`UPDATE coach_client_codes SET used_at = ? WHERE id = ?`, [at, row.id]);
  /* Asked again, not remembered from when the code went out: somebody archived in the ten minutes between is not let in. */
  const clients = await signInClients(key);
  if (!clients.length) return CODE_EXPIRED;
  /* Only proving it's them, for Face ID (Studio's `session: false`): no new session. */
  if (!session) return { ok: true };
  return { token: await startSession(req, key, clients.length === 1 ? clients[0].id : "", { proved: true }), clients };
}

/* A session: by a code (`proved`, so Face ID can be set up for ten minutes), or by Face ID for one client. */
export async function startSession(req, email, clientId, { proved = false, via = "" } = {}) {
  const t = token();
  const now = new Date();
  await run(`INSERT INTO coach_client_sessions (token_hash, email, client_id, created_at, expires_at, user_agent, proved_at, via) VALUES (?,?,?,?,?,?,?,?)`,
    [sha(t), emailKey(email), clientId, now.toISOString(), new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
      String(req.headers["user-agent"] || "").slice(0, 250), proved ? now.toISOString() : null, via]);
  return t;
}
/** Whether this session typed a code in the last ten minutes. */
export const proved = (session) => !!session?.provedAt && Date.now() - Date.parse(session.provedAt) < 10 * 60 * 1000;
export const noteProved = (session) => run(`UPDATE coach_client_sessions SET proved_at = ? WHERE token_hash = ?`, [nowIso(), session.hash]);

/**
 * The session behind a request, or null: `{ hash, email, clientId, client,
 * choices, renewed }`. Checked afresh every time: a client archived, or whose
 * email is changed, is out on their next tap.
 */
export async function clientSessionFor(cookieToken) {
  if (!cookieToken || !/^[a-f0-9]{64}$/.test(cookieToken)) return null;
  const hash = sha(cookieToken);
  const s = await get(`SELECT * FROM coach_client_sessions WHERE token_hash = ?`, [hash]);
  if (!s) return null;
  if (s.expires_at < nowIso()) { await endSession(cookieToken); return null; }
  const clients = await signInClients(s.email);
  if (!clients.length || (s.client_id && !clients.some(c => c.id === s.client_id))) { await endSession(cookieToken); return null; }
  let renewed = false;
  if (Date.parse(s.expires_at) - Date.now() < SESSION_TTL_MS - RENEW_AFTER_MS) {
    await run(`UPDATE coach_client_sessions SET expires_at = ? WHERE token_hash = ?`, [new Date(Date.now() + SESSION_TTL_MS).toISOString(), hash]);
    renewed = true;
  }
  const client = clients.find(c => c.id === s.client_id) || null;
  return { hash, email: s.email, clientId: client?.id || null, client, choices: clients, renewed, provedAt: s.proved_at || null, via: s.via || "" };
}

/** Say which of the records behind the address is theirs. Only one of those. */
export async function chooseClient(session, clientId) {
  if (!session.choices.some(c => c.id === clientId)) return false;
  await run(`UPDATE coach_client_sessions SET client_id = ? WHERE token_hash = ?`, [clientId, session.hash]);
  return true;
}

export async function endSession(cookieToken) {
  if (cookieToken) await run(`DELETE FROM coach_client_sessions WHERE token_hash = ?`, [sha(cookieToken)]);
}

/** Old codes and sessions: a day of codes is kept, since the rows are the asking budget too. */
export async function cleanup() {
  await run(`DELETE FROM coach_client_sessions WHERE expires_at < ?`, [nowIso()]);
  await run(`DELETE FROM coach_client_codes WHERE created_at < ?`, [since(24 * 60 * 60 * 1000)]);
}

export const cookieFor = (req, t) => `${CLIENT_COOKIE}=${t}; Path=/; HttpOnly; SameSite=Lax${req.secure ? "; Secure" : ""}; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
export const clearCookie = () => `${CLIENT_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
