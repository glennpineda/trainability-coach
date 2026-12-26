import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { newId } from "./ids.js";

/**
 * Signing in to Coach with Face ID, a fingerprint or the device's own PIN
 * (Glenn, 25 Dec 2026: "Just start with the face I'd now"): a passkey, for
 * every Coach account. Copied from Studio's server/passkeys.js (15 Dec 2026),
 * its team half, with Coach's tables (coach_passkeys, coach_passkey_challenges,
 * coach_sessions.proved_at). A passkey belongs to one web address, so Studio's
 * can't sign in here, nor Coach's there: each app keeps its own.
 *
 * - **What is kept**: the credential's id and public key, what it was made
 *   on, when it was added and last used. The private key stays with the
 *   device, or with its Apple or Google account, which may copy it to the
 *   person's other devices. Never a face or a finger: the device checks those
 *   and only says that it did. Nothing here could sign anybody in if the
 *   database leaked.
 * - **Checked here**, with Node's own crypto and no package: the challenge is
 *   ours, unused and under 5 minutes old; the page was ours (`APP_ORIGIN`,
 *   exactly, so a look-alike site gets nothing); the device checked the
 *   person (UV), not only that somebody was there; and the signature is by
 *   the key we hold.
 * - **Adding one** needs the password, typed at sign-in or just now, within
 *   10 minutes (`coach_sessions.proved_at`).
 * - Studio's further steps for its admins and masters (a code before the
 *   password on a new browser, alerts when one is added) are Studio's: Coach
 *   has no code step of its own.
 * - **A client's own** (`MEMBER`; review phase 6, Glenn, 26 Dec 2026: "Face
 *   ID after a code"), as Studio's `client_passkeys`: opens that one client's
 *   /me, even where an email is shared; added after a code typed in the last
 *   10 minutes (`coach_client_sessions.proved_at`). Kept in the same table,
 *   `whose` saying which, so a trainer's never opens /me nor a client's the app.
 */
export const TEAM = "team";
export const MEMBER = "member";
const CHALLENGE_MS = 5 * 60_000;
export const PROVED_MS = 10 * 60_000;
export const MOST = 20;

const sha = (v) => crypto.createHash("sha256").update(v).digest();
const hex = (v) => sha(String(v)).toString("hex");
const b64u = (b) => Buffer.from(b).toString("base64url");
const bytes = (s) => Buffer.from(String(s || ""), "base64url");
const now = () => new Date().toISOString();
const touched = (r) => Number(r?.changes ?? r?.affectedRows ?? 0);
const NOT_THEIRS = { error: "That didn't work on this device. Sign in with your password instead.", code: "passkey_failed", statusCode: 401 };

/** The page a passkey belongs to: `{ origin, id }`. The app's own address; the caller's only where none is set (a copy on this computer). */
export function site(req) {
  const own = String(process.env.APP_ORIGIN || "").trim();
  try { const u = new URL(own || String(req?.headers?.origin || "")); return { origin: u.origin, id: u.hostname }; }
  catch { return { origin: "", id: "" }; }
}

/* ------------------------------------------------------------------ challenges */

async function challengeFor(purpose, accountId = null) {
  const t = Date.now(), raw = b64u(crypto.randomBytes(32));
  await run(`DELETE FROM coach_passkey_challenges WHERE expires_at < ?`, [new Date(t).toISOString()]);
  await run(`INSERT INTO coach_passkey_challenges (challenge_hash, purpose, account_id, expires_at) VALUES (?,?,?,?)`,
    [hex(raw), purpose, accountId, new Date(t + CHALLENGE_MS).toISOString()]);
  return raw;
}
/* Used once: taken by the delete, so two answers to one challenge can't both be let in. */
async function takeChallenge(raw, purpose, accountId = null) {
  const h = hex(raw), row = await get(`SELECT * FROM coach_passkey_challenges WHERE challenge_hash = ?`, [h]);
  if (!row || touched(await run(`DELETE FROM coach_passkey_challenges WHERE challenge_hash = ?`, [h])) !== 1) return false;
  return row.purpose === purpose && (row.account_id || null) === accountId && row.expires_at > now();
}

/* ------------------------------------------------------------------ what a device sends (Studio's, as it is) */

/* As much CBOR as an authenticator uses: whole numbers, bytes, text, lists, maps, true, false and null. */
export function cbor(buf, at = 0, depth = 0) {
  if (depth > 8) throw new Error("too deep");
  const first = buf.readUInt8(at), type = first >> 5, low = first & 31;
  let n = low, p = at + 1;
  if (low === 24) { n = buf.readUInt8(p); p += 1; }
  else if (low === 25) { n = buf.readUInt16BE(p); p += 2; }
  else if (low === 26) { n = buf.readUInt32BE(p); p += 4; }
  else if (low > 26) throw new Error("unsupported length");
  if (type === 0) return [n, p];
  if (type === 1) return [-1 - n, p];
  if (type === 2 || type === 3) {
    if (p + n > buf.length) throw new Error("cut short");
    const part = buf.subarray(p, p + n);
    return [type === 2 ? part : part.toString("utf8"), p + n];
  }
  if (type === 4 || type === 5) {
    if (n > 64) throw new Error("too many");
    const list = [], map = new Map();
    for (let i = 0; i < n; i++) {
      let v; [v, p] = cbor(buf, p, depth + 1);
      if (type === 4) { list.push(v); continue; }
      let w; [w, p] = cbor(buf, p, depth + 1); map.set(v, w);
    }
    return [type === 4 ? list : map, p];
  }
  if (type === 7 && (low === 20 || low === 21 || low === 22)) return [low === 22 ? null : low === 21, p];
  throw new Error("unsupported type");
}

/* The public key in a credential (COSE), as `{ alg, spki }`: ES256, RS256 or EdDSA, which every passkey is one of. */
function keyOf(cose) {
  const kty = cose.get(1), alg = cose.get(3);
  let jwk;
  if (alg === -7 && kty === 2 && cose.get(-1) === 1) jwk = { kty: "EC", crv: "P-256", x: b64u(cose.get(-2)), y: b64u(cose.get(-3)) };
  else if (alg === -257 && kty === 3) jwk = { kty: "RSA", n: b64u(cose.get(-1)), e: b64u(cose.get(-2)) };
  else if (alg === -8 && kty === 1 && cose.get(-1) === 6) jwk = { kty: "OKP", crv: "Ed25519", x: b64u(cose.get(-2)) };
  else throw new Error("unsupported key");
  return { alg, spki: crypto.createPublicKey({ key: jwk, format: "jwk" }).export({ type: "spki", format: "der" }).toString("base64") };
}

/* What the authenticator vouches for: for our address, with somebody there (UP) and checked (UV). */
function authData(buf, where) {
  if (buf.length < 37 || !crypto.timingSafeEqual(buf.subarray(0, 32), sha(where.id))) throw new Error("not for this site");
  const flags = buf[32];
  if (!(flags & 1) || !(flags & 4)) throw new Error("the person wasn't checked");
  const out = { count: buf.readUInt32BE(33), copied: !!(flags & 16) };
  if (flags & 64) {
    const len = buf.readUInt16BE(53);
    if (55 + len > buf.length) throw new Error("cut short");
    out.credentialId = buf.subarray(55, 55 + len);
    out.key = cbor(buf, 55 + len)[0];
  }
  return out;
}
/* What the browser vouches for: the right kind of answer, on our page. Returns the challenge it answers. */
function clientData(buf, type, where) {
  const c = JSON.parse(buf.toString("utf8"));
  if (c.type !== type || !where.origin || c.origin !== where.origin || c.crossOrigin === true) throw new Error("not from this page");
  return String(c.challenge || "");
}

/* "iPhone", "Mac": the device, from the browser's own name for itself (Studio's browsers.js browserName, its device part). */
function deviceName(ua) {
  const s = String(ua || "");
  const d = /iPad/.test(s) || (/Macintosh/.test(s) && /Mobile\//.test(s)) ? "iPad"
    : /iPhone|iPod/.test(s) ? "iPhone"
    : /Android/.test(s) ? (/Mobile/.test(s) ? "Android phone" : "Android tablet")
    : /Macintosh|Mac OS X/.test(s) ? "Mac"
    : /Windows/.test(s) ? "Windows computer"
    : /CrOS/.test(s) ? "Chromebook"
    : /Linux/.test(s) ? "Linux computer" : "";
  return d || "A browser";
}

/* ------------------------------------------------------------------ proved, and the list */

/** Whether this session typed the password (or used a passkey) in the last 10 minutes. */
export async function proved(tokenHash, t = Date.now()) {
  const s = tokenHash ? await get(`SELECT proved_at FROM coach_sessions WHERE token_hash = ?`, [tokenHash]) : null;
  return !!s?.proved_at && t - Date.parse(s.proved_at) < PROVED_MS;
}
export const noteProved = (tokenHash) => run(`UPDATE coach_sessions SET proved_at = ? WHERE token_hash = ?`, [now(), tokenHash]);

const rowsOf = (accountId, whose = TEAM) => all(`SELECT * FROM coach_passkeys WHERE account_id = ? AND whose = ? ORDER BY created_at`, [accountId, whose]);
/** Their devices: `[{ id, name, addedAt, usedAt }]`. */
export async function listFor(accountId, whose = TEAM) {
  return (await rowsOf(accountId, whose)).map(r => ({ id: r.id, name: r.name, addedAt: r.created_at, usedAt: r.last_used_at || null }));
}

/* ------------------------------------------------------------------ adding */

/** `account`: a coach_accounts row, or a client's `{ id, email, name }` with MEMBER. */
export async function addOptions(account, req, whose = TEAM) {
  const where = site(req), have = await rowsOf(account.id, whose);
  if (have.length >= MOST) return { error: `That's ${MOST} devices already. Remove one you don't use first.`, code: "passkey_most", statusCode: 409 };
  return { publicKey: {
    challenge: await challengeFor("add", account.id),
    rp: { id: where.id, name: "Trainability Coach" },
    user: { id: b64u(account.id), name: account.email, displayName: account.name },
    pubKeyCredParams: [-7, -8, -257].map(alg => ({ type: "public-key", alg })),
    authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
    attestation: "none", timeout: CHALLENGE_MS,
    excludeCredentials: have.map(r => ({ type: "public-key", id: r.credential_id })),
  } };
}

export async function add(account, req, sent, whose = TEAM) {
  let found;
  const where = site(req);
  try {
    const client = bytes(sent?.clientDataJSON);
    const challenge = clientData(client, "webauthn.create", where);
    if (!await takeChallenge(challenge, "add", account.id)) return { error: "That took too long. Try again.", code: "passkey_late", statusCode: 409 };
    const data = authData(cbor(bytes(sent?.attestationObject))[0].get("authData"), where);
    if (!data.credentialId?.length || data.credentialId.length > 1023) throw new Error("no credential");
    found = { ...keyOf(data.key), id: b64u(data.credentialId), count: data.count, copied: data.copied };
  } catch (err) {
    console.warn(`Passkey not added: ${err.message}`);
    return { error: "That device couldn't be added. Try again, or keep using your password.", code: "passkey_not_added", statusCode: 400 };
  }
  if (await get(`SELECT 1 AS x FROM coach_passkeys WHERE credential_hash = ?`, [hex(found.id)])) return { error: "This device is set up already.", code: "passkey_there", statusCode: 409 };
  const id = newId("passkey"), name = deviceName(req.headers["user-agent"]);
  await run(`INSERT INTO coach_passkeys (id, account_id, credential_hash, credential_id, public_key, alg, sign_count, copied, name, created_at, whose) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [id, account.id, hex(found.id), found.id, found.spki, found.alg, found.count, found.copied ? 1 : 0, name, now(), whose]);
  return { ok: true, id, name };
}

/** Take one away (`id`), or every one of theirs (`id` null). */
export async function remove(accountId, id = null, whose = TEAM) {
  const gone = (await rowsOf(accountId, whose)).filter(r => id === null || r.id === id);
  if (!gone.length) return { error: "That device isn't on the list any more.", code: "passkey_gone", statusCode: 404 };
  for (const r of gone) await run(`DELETE FROM coach_passkeys WHERE id = ?`, [r.id]);
  return { ok: true, removed: gone.length };
}

/* ------------------------------------------------------------------ signing in */

/** No list of whose: the device offers its own, so the page learns nothing about who has an account. */
export async function signInOptions(req, whose = TEAM) {
  return { publicKey: { challenge: await challengeFor(whose === MEMBER ? "in-me" : "in"), rpId: site(req).id, userVerification: "required", timeout: CHALLENGE_MS, allowCredentials: [] } };
}

/** The account a device's answer signs in: `{ accountId }`, or a refusal that says nothing about why. */
export async function signIn(req, sent, whose = TEAM) {
  const where = site(req);
  try {
    const client = bytes(sent?.clientDataJSON), data = bytes(sent?.authenticatorData);
    const challenge = clientData(client, "webauthn.get", where);
    if (!await takeChallenge(challenge, whose === MEMBER ? "in-me" : "in")) return { error: "That took too long. Try again.", code: "passkey_late", statusCode: 401 };
    const row = await get(`SELECT * FROM coach_passkeys WHERE credential_hash = ? AND whose = ?`, [hex(String(sent?.id || "")), whose]);
    /* Removed here, and still on the device: said, since the device goes on offering it. */
    if (!row) {
      return { error: whose === MEMBER ? "This device isn't set up for your page any more. Sign in with a code, then set it up again."
        : "This device isn't set up for your account any more. Sign in with your password, then set it up again.", code: "passkey_unknown", statusCode: 401 };
    }
    if (sent.userHandle && bytes(sent.userHandle).toString("utf8") !== row.account_id) throw new Error("another account's");
    const { count } = authData(data, where);
    const key = crypto.createPublicKey({ key: Buffer.from(row.public_key, "base64"), format: "der", type: "spki" });
    if (!crypto.verify(Number(row.alg) === -8 ? null : "sha256", Buffer.concat([data, sha(client)]), key, bytes(sent?.signature))) throw new Error("wrong signature");
    /* A counter that goes back is a copied key. Most passkeys always say 0, and have none. */
    if ((count || Number(row.sign_count)) && count <= Number(row.sign_count)) throw new Error("the counter went back");
    await run(`UPDATE coach_passkeys SET sign_count = ?, last_used_at = ? WHERE id = ?`, [count, now(), row.id]);
    return { accountId: row.account_id };
  } catch (err) {
    console.warn(`Passkey refused: ${err.message}`);
    return NOT_THEIRS;
  }
}
