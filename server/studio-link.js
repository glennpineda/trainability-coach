import crypto from "node:crypto";
import { get, run } from "./db.js";

/**
 * Coach on its own, linked to Trainability Studio by a key (Glenn, 25 Dec
 * 2026: "coach needs to be on its own account, but just syncs what it needs
 * from studio. We determined this cause users of coach doesn't necessarily
 * need a studio account. Or be part of the business as trainers").
 *
 * Studio's half is its server/coach-link.js (merged the same morning,
 * build 3.2.2434): everybody signs in to Coach with a Coach account, and a
 * Trainability trainer links theirs once, on Studio's own page:
 *
 * 1. `start`: a state and a PKCE verifier kept here for ten minutes; the
 *    trainer goes to Studio's /link/coach with the state and the verifier's
 *    SHA-256 (the challenge). Studio signs them in there, in its own look,
 *    and asks once: Link Coach or Dismiss.
 * 2. Studio sends them back to Coach's /link/done with a one-time code and
 *    the state. `finish` trades the code for a lasting key at Studio's
 *    /api/coach-link/exchange, proving with the verifier that this is the
 *    Coach that asked, so a code read off the address is worth nothing.
 * 3. With `Authorization: Bearer cxk_…` Coach's server acts as that person on
 *    the few routes Studio allows Coach (its ALLOWED: who they are, their
 *    clients, places and schedule), and nowhere else.
 *
 * The key is sealed (AES-256-GCM) with COACH_LINK_SECRET, so a copy of the
 * database alone opens nothing in Studio. Unlinked here, the key is let go at
 * Studio too; unlinked from Studio's Profile, Studio refuses it, and Coach
 * forgets it at the next refusal.
 */

const START_MS = 10 * 60 * 1000;
const sha = (v) => crypto.createHash("sha256").update(String(v)).digest();
const b64u = (b) => Buffer.from(b).toString("base64url");
const now = () => new Date().toISOString();

/* The sealing key: COACH_LINK_SECRET, the secret both apps already hold for
   the client link. Without it (a copy on this computer) the key is kept as
   it came, said once in the log. */
let warned = false;
function sealKey() {
  const raw = String(process.env.COACH_LINK_SECRET || "").trim();
  if (raw.length >= 16) return sha(`studio-key:${raw}`);
  if (!warned) { warned = true; console.warn("COACH_LINK_SECRET isn't set: Studio keys are kept unsealed on this copy of Coach."); }
  return null;
}
export function seal(key) {
  const k = sealKey();
  if (!k) return `plain.${key}`;
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([c.update(String(key), "utf8"), c.final()]);
  return `v1.${b64u(iv)}.${b64u(c.getAuthTag())}.${b64u(body)}`;
}
/** The key, or "" when there is none or it can't be opened (the secret changed: link again). */
export function open(sealed) {
  const s = String(sealed || "");
  if (!s) return "";
  if (s.startsWith("plain.")) return s.slice(6);
  try {
    const [v, iv, tag, body] = s.split("."), k = sealKey();
    if (v !== "v1" || !k) return "";
    const d = crypto.createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
  } catch { return ""; }
}

/** Where to send the trainer: Studio's Link Coach page, with a new state and challenge. */
export async function start(account, studioPublic) {
  await run(`DELETE FROM coach_link_starts WHERE expires_at < ? OR account_id = ?`, [now(), account.id]);
  const state = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48));
  await run(`INSERT INTO coach_link_starts (state_hash, account_id, verifier, expires_at) VALUES (?, ?, ?, ?)`,
    [sha(state).toString("hex"), account.id, verifier, new Date(Date.now() + START_MS).toISOString()]);
  const to = new URL(`${studioPublic}/link/coach`);
  to.searchParams.set("state", state);
  to.searchParams.set("challenge", b64u(sha(verifier)));
  return to.toString();
}

/** The verifier for a state this account started, used once; null when late, unknown or someone else's. */
export async function takeStart(account, state) {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(String(state || ""))) return null;
  const h = sha(state).toString("hex"), row = await get(`SELECT * FROM coach_link_starts WHERE state_hash = ?`, [h]);
  if (!row) return null;
  await run(`DELETE FROM coach_link_starts WHERE state_hash = ?`, [h]);
  return row.account_id === account.id && row.expires_at > now() ? row.verifier : null;
}

export const saveKey = (accountId, key, studioUser) => run(
  `UPDATE coach_accounts SET studio_key = ?, studio_user_id = ?, studio_role = ?, studio_primary = ?, linked_at = COALESCE(linked_at, ?) WHERE id = ?`,
  [seal(key), studioUser.id, String(studioUser.role || "trainer").slice(0, 16), studioUser.isPrimary ? 1 : 0, now(), accountId]);
export const forgetKey = (accountId) => run(`UPDATE coach_accounts SET studio_key = '' WHERE id = ?`, [accountId]);
/** What Studio says about them now: role and whether they are the Primary Master. */
export const saveRole = (accountId, studioUser) => run(`UPDATE coach_accounts SET studio_role = ?, studio_primary = ? WHERE id = ?`,
  [String(studioUser.role || "trainer").slice(0, 16), studioUser.isPrimary ? 1 : 0, accountId]);
/** Another Coach account that belongs with this Studio account (linked now, or before), if any: one person, one Coach account. */
export const otherLinked = (accountId, studioUserId) =>
  get(`SELECT id, email FROM coach_accounts WHERE studio_user_id = ? AND id <> ?`, [studioUserId, accountId]);
