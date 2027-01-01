import crypto from "node:crypto";
import { get, run } from "./db.js";
import { LOOK } from "./accounts.js";
import { looksLikeEmail } from "./email.js";

/**
 * A member of Trainability Studio opening their program in Coach (Studio's Coach prompt 8, as Glenn changed it, 29 Dec
 * 2026: "take them seamlessly to Coach (automatically create their account if they don't have one - connected with
 * their Studio information), and log from there. Just have a back button to go back to Studio"; "copy their
 * accessibility settings so it looks like one app we are switching back and forth to", "Only at creation").
 *
 * Studio's member page sends them to `/me/studio?ticket=…` (index.js), with prompt 11's ticket. Coach then asks Studio
 * who they are (`profileOf`), makes their member record the first time (`memberFrom`, their look copied from Studio on every hand-over),
 * and opens a /me session marked as Studio's. A ticket opens one session (`spend`).
 */

const TIMEOUT_MS = 5000;
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
const nowIso = () => new Date().toISOString();

/** A ticket used once: false if it was used before. Kept until it would have run out (16 minutes is past any ticket). */
export async function spend(ticket) {
  const now = nowIso();
  await run(`DELETE FROM coach_used_tickets WHERE expires_at < ?`, [now]);
  if (await get(`SELECT 1 AS y FROM coach_used_tickets WHERE ticket_hash = ?`, [sha(ticket)])) return false;
  await run(`INSERT INTO coach_used_tickets (ticket_hash, expires_at) VALUES (?, ?)`, [sha(ticket), new Date(Date.now() + 16 * 60000).toISOString()]);
  return true;
}

/**
 * Who they are, from Studio, server to server with the client link's secret: `{ profile }`, `{ gone: true }` when
 * Studio no longer lets them in (404), or `{ down: true }`. Nothing of it is kept beyond the member record.
 */
export async function profileOf(studioOrigin, secret, clientId) {
  try {
    const r = await fetch(`${studioOrigin}/api/coach-handover/profile?clientId=${encodeURIComponent(clientId)}`, {
      headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (r.status === 404) return { gone: true };
    if (!r.ok) { console.warn(`studio-handover: Studio answered ${r.status} for a profile`); return { down: true }; }
    const p = await r.json();
    if (String(p?.clientId || "") !== clientId) return { down: true };
    return { profile: p };
  } catch (err) {
    console.warn(`studio-handover: Studio didn't answer for a profile (${err.name || "error"})`);
    return { down: true };
  }
}

/** Studio's appearance as Coach's look: each of Coach's six it gives, where it is one of Coach's choices. */
export function lookFrom(appearance = {}) {
  const out = {};
  const alias = { motion: { reduce: "reduced" }, textSize: { "x-large": "xlarge", "extra-large": "xlarge" } };
  for (const [key, { allowed }] of Object.entries(LOOK)) {
    let v = appearance?.[key];
    if (typeof v !== "string") continue;
    v = alias[key]?.[v] || v;
    if (allowed.includes(v)) out[key] = v;
  }
  return out;
}

const clip = (v, n) => String(v || "").trim().slice(0, n);

/**
 * Their member record from Studio's profile: made the first time (`made`), with their name, email and phone as Studio
 * has them; those are copied only then (Studio's request, 1 Jan 2027: "Only the look. Name, email and phone stay as
 * they are, still copied only at creation"). The look is copyLook's, on every hand-over. `{ error }` when Studio has
 * no email for a new one.
 */
export async function memberFrom(p) {
  const id = clip(p.clientId, 64);
  const had = await memberOf(id);
  if (had) return { id, email: had.email, made: false };
  const email = clip(p.email, 190).toLowerCase();
  if (!looksLikeEmail(email)) return { error: "noemail" };
  const first = clip(p.firstName, 90), last = clip(p.lastName, 90), phone = clip(p.phone, 40), now = nowIso();
  await run(`INSERT INTO coach_studio_members (studio_client_id, email, first_name, last_name, phone, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`,
    [id, email, first, last, phone, now, now]);
  return { id, email, made: true };
}

/** Their member record, if Coach has made one: `{ id, email }`. */
export async function memberOf(clientId) {
  const r = await get(`SELECT studio_client_id AS id, email FROM coach_studio_members WHERE studio_client_id = ?`, [clip(clientId, 64)]);
  return r || null;
}

/**
 * Their look as Studio has it, onto a /me record, on every hand-over (Glenn, 30 Dec 2026: "can we do it for every
 * handover?"; Studio's request, 1 Jan 2027: every open, existing accounts and a trainer's own page through selfOf too):
 * what Studio gives replaces Coach's, their own changes in Coach included. Studio's `language` has nothing to go onto:
 * Coach's look is six settings. The record's whole look back, or null.
 */
export async function copyLook(recordId, appearance) {
  const look = lookFrom(appearance);
  const was = await lookOf(recordId);
  if (!Object.keys(look).length) return was;
  const now = nowIso(), merged = { ...(was || {}), ...look };
  if (was) await run(`UPDATE coach_client_looks SET look = ?, updated_at = ? WHERE client_id = ?`, [JSON.stringify(merged), now, recordId]);
  else await run(`INSERT INTO coach_client_looks (client_id, look, updated_at) VALUES (?, ?, ?)`, [recordId, JSON.stringify(merged), now]);
  return merged;
}

/** A client's own look on /me, or null for the device's. */
export async function lookOf(clientId) {
  const r = await get(`SELECT look FROM coach_client_looks WHERE client_id = ?`, [clientId]);
  if (!r) return null;
  try { return JSON.parse(r.look); } catch { return null; }
}
/** One of the six changed on /me; false when the value isn't one of its choices. */
export async function setLook(clientId, key, value) {
  if (!LOOK[key]?.allowed.includes(value)) return false;
  const look = { ...(await lookOf(clientId) || {}), [key]: value };
  const now = nowIso();
  if (await get(`SELECT 1 AS y FROM coach_client_looks WHERE client_id = ?`, [clientId])) {
    await run(`UPDATE coach_client_looks SET look = ?, updated_at = ? WHERE client_id = ?`, [JSON.stringify(look), now, clientId]);
  } else {
    await run(`INSERT INTO coach_client_looks (client_id, look, updated_at) VALUES (?, ?, ?)`, [clientId, JSON.stringify(look), now]);
  }
  return look;
}
