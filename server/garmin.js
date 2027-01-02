import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { tracker } from "./tracker-core.js";
import { garminKeep } from "../src/lib/trackers.js";

/**
 * A client's Garmin watch (Ideas scout, 2 Jan 2027, idea 5; Glenn: "Let's do it", then, approved by Garmin, "Push and
 * do Garmin"). Garmin Connect Developer Program, Business, Starter: the Health and Activity APIs.
 *
 * Connecting is OAuth 2.0 with PKCE, as Garmin's "OAuth2.0 PKCE Specification" says: the client agrees on
 * connect.garmin.com/oauth2Confirm (response_type, client_id, code_challenge, code_challenge_method S256, redirect_uri,
 * state); the code is exchanged at diauth.garmin.com/di-oauth2-service/oauth/token with the client id and secret and
 * the code_verifier; the key lasts a day and the renewal key about three months, a new one at each renewal. Then
 * GET apis.garmin.com/wellness-api/rest/user/permissions (what they agreed to share: HEALTH_EXPORT, ACTIVITY_EXPORT)
 * and /user/id (Garmin's id for them, which every push carries). Disconnecting calls DELETE /user/registration, which
 * Garmin requires of any Disconnect outside Garmin Connect.
 *
 * Garmin doesn't wait to be asked: as their watch syncs, it POSTs what is new to one address (Starter is push only,
 * from the day they connect, no history). That address is /api/garmin/push/<GARMIN_PUSH_TOKEN>: Garmin doesn't sign
 * what it sends, so the token in the address is what shows it came from Garmin (set in Garmin's Endpoint
 * Configuration, the same address for every kind, delivery "push"). Coach answers 200 at once and keeps, of each
 * summary, only the fields it shows (src/lib/trackers.js garminKeep); the readings of heart rate are cleared after
 * HEART_DAYS, the rest is kept while they stay connected, and everything is deleted when they disconnect, or when
 * Garmin says they took their consent back (`deregistrations`).
 *
 * Never given to Billy, nor to any AI service: Garmin's terms bar it, and Coach's privacy policy (section 7) says so.
 *
 * The app's keys are GARMIN_CLIENT_ID and GARMIN_CLIENT_SECRET (Garmin's consumer key and secret). GARMIN_AUTH_ORIGIN,
 * GARMIN_TOKEN_ORIGIN and GARMIN_API_ORIGIN point at a stand-in for the tests.
 */
const AUTH = () => (process.env.GARMIN_AUTH_ORIGIN || "https://connect.garmin.com").replace(/\/$/, "");
const TOKEN = () => (process.env.GARMIN_TOKEN_ORIGIN || "https://diauth.garmin.com").replace(/\/$/, "");
const API = () => (process.env.GARMIN_API_ORIGIN || "https://apis.garmin.com").replace(/\/$/, "");
export const HEART_DAYS = 45;
const now = () => new Date().toISOString();

async function garminGet(access, path) {
  const r = await fetch(`${API()}${path}`, { headers: { Authorization: `Bearer ${access}`, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) { const e = new Error(`Garmin answered ${r.status} to ${path}`); e.status = r.status; throw e; }
  return r.json();
}
/* Garmin's example answer is a bare list; take a list wherever it is. */
const listOf = (b) => (Array.isArray(b) ? b : Array.isArray(b?.permissions) ? b.permissions : Object.values(b || {}).find(Array.isArray) || []).map(String);

/** Forget every trace of a client's Garmin. */
async function forgetAll(clientId) {
  await run(`DELETE FROM coach_garmin_data WHERE client_id = ?`, [clientId]);
  await run(`DELETE FROM coach_garmin_users WHERE client_id = ?`, [clientId]);
}

const t = tracker({
  kind: "garmin", name: "Garmin", env: "GARMIN", scopes: [], required: [], pkce: true,
  /* Garmin's scope is always the same few words; what they agreed to is asked for after (checkKey). */
  scopesOf: () => null,
  authorizeUrl: ({ state, redirectUri, clientId, challenge }) => {
    const q = new URLSearchParams({ response_type: "code", client_id: clientId, code_challenge: challenge, code_challenge_method: "S256", redirect_uri: redirectUri, state });
    return `${AUTH()}/oauth2Confirm?${q}`;
  },
  tokenUrl: () => `${TOKEN()}/di-oauth2-service/oauth/token`,
  revoke: async (access) => {
    if (!access) return;
    await fetch(`${API()}/wellness-api/rest/user/registration`, { method: "DELETE", headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(8000) });
  },
  /* They may untick what to share on Garmin's page: with neither their health nor their activities, nothing would come. */
  checkKey: async (access) => {
    const granted = listOf(await garminGet(access, "/wellness-api/rest/user/permissions"));
    return granted.includes("HEALTH_EXPORT") || granted.includes("ACTIVITY_EXPORT") ? null : { error: "scopes", said: granted.join(" ") || "nothing" };
  },
  onConnect: async (clientId, access) => {
    const id = String((await garminGet(access, "/wellness-api/rest/user/id"))?.userId || "").trim();
    if (!id) throw new Error("Garmin gave no user id");
    await forgetAll(clientId);
    await run(`DELETE FROM coach_garmin_users WHERE garmin_user_id = ?`, [id]);
    await run(`INSERT INTO coach_garmin_users (garmin_user_id, client_id, connected_at) VALUES (?, ?, ?)`, [id, clientId, now()]);
  },
  onGone: forgetAll,
});
export const { kind, name, configured, statusOf, connectedOf, startUrl, finish, disconnect, droppedOf } = t;

/* ---------- What Garmin pushes ---------- */

const pushToken = () => String(process.env.GARMIN_PUSH_TOKEN || "").trim();
/** Whether a push's address carries Coach's token (GARMIN_PUSH_TOKEN, 24 characters or more). */
export function pushAllowed(given) {
  const want = pushToken();
  if (want.length < 24 || !configured()) return false;
  const a = Buffer.from(String(given || "")), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const pushReady = () => configured() && pushToken().length >= 24;
/** For System health: whether the keys and the push token are set (never their values). */
export const setUp = () => ({ keys: configured(), pushToken: pushToken().length >= 24 });

const clientOfUser = async (userId) => (await get(`SELECT client_id FROM coach_garmin_users WHERE garmin_user_id = ?`, [String(userId || "")]))?.client_id || null;

/** Keep what one push brought. Returns how many summaries were kept, for the log. */
export async function receive(body) {
  let kept = 0;
  for (const [type, items] of Object.entries(body || {})) {
    if (!Array.isArray(items)) continue;
    for (const x of items) {
      const clientId = await clientOfUser(x?.userId);
      if (!clientId) continue;
      /* They took their consent back in Garmin Connect, or changed what they share. */
      if (type === "deregistrations") { await gone(clientId, "they removed Trainability Coach in Garmin Connect"); continue; }
      if (type === "userPermissionsChange") {
        const granted = listOf(x.permissions);
        if (!granted.includes("HEALTH_EXPORT") && !granted.includes("ACTIVITY_EXPORT")) await gone(clientId, "they stopped sharing their health and activities in Garmin Connect");
        continue;
      }
      if (x.callbackURL) { console.warn(`Garmin: a ping for ${type}; set every endpoint to push in Garmin's Endpoint Configuration`); continue; }
      if (!await statusOf(clientId)) continue;
      const k = garminKeep(type, x);
      if (!k) continue;
      await run(`DELETE FROM coach_garmin_data WHERE client_id = ? AND type = ? AND summary_key = ?`, [clientId, k.type, k.key]);
      await run(`INSERT INTO coach_garmin_data (client_id, type, summary_key, day, data, received_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [clientId, k.type, k.key, k.day, JSON.stringify(k.data), now()]);
      kept++;
    }
  }
  if (kept) await clearOldHeart();
  return kept;
}

/* Garmin has already forgotten Coach: the key is dropped without asking Garmin again, and what was kept is deleted. */
async function gone(clientId, reason) {
  await t.drop(clientId, reason);
  await forgetAll(clientId);
}

async function clearOldHeart() {
  const before = new Date(Date.now() - HEART_DAYS * 864e5).toISOString().slice(0, 10);
  for (const r of await all(`SELECT client_id, summary_key, data FROM coach_garmin_data WHERE type = 'daily' AND day < ? AND data LIKE '%"hr":{%'`, [before])) {
    const d = JSON.parse(r.data); d.hr = null;
    await run(`UPDATE coach_garmin_data SET data = ? WHERE client_id = ? AND type = 'daily' AND summary_key = ?`, [JSON.stringify(d), r.client_id, r.summary_key]);
  }
}

/* ---------- Reading what was kept ---------- */

/** Rows between two days (from included, to not), as `{ type, key, day, data }`; null when they aren't connected. */
export async function rows(clientId, from, to, types = null) {
  if (!await statusOf(clientId)) return null;
  const list = await all(`SELECT type, summary_key, day, data FROM coach_garmin_data WHERE client_id = ? AND day >= ? AND day < ?${types ? ` AND type IN (${types.map(() => "?").join(",")})` : ""} ORDER BY day`,
    [clientId, from, to, ...(types || [])]);
  return list.map(r => ({ type: r.type, key: r.summary_key, day: r.day, data: JSON.parse(r.data) }));
}
