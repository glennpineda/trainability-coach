import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { seal, open } from "./studio-link.js";

/**
 * A client's Oura ring (Glenn, 21 Oct 2026: "integrate with health tracker devices such as Oura … to see if we can
 * connect their health data to the time of their personal training session", then, 28 Dec 2026, "All three":
 * readiness before a session, heart rate during it, and the workouts they do on their own; "From their /me page";
 * "All their trainers"; and for a client of Trainability Studio, "Studio prompt too": a link the trainer sends now).
 *
 * Read from Oura's API v2 (openapi 1.44): OAuth2 only, the client agreeing to `daily`, `heartrate` and `workout` on
 * Oura's own page. Coach keeps only the keys, sealed as a Studio key is (studio-link.js), and reads the rest from
 * Oura when it is looked at, kept ten minutes in memory: nothing of their health is written down, so disconnecting
 * leaves nothing behind. Oura rotates the refresh key at each use; a key Oura refuses (they removed Coach in the
 * Oura app, or their membership lapsed) ends the connection.
 *
 * The app's keys are OURA_CLIENT_ID and OURA_CLIENT_SECRET (Glenn registers the app on Oura's developer portal; it
 * is limited to 10 people until Oura approves it). Without them, OURA_SANDBOX=on (only then) connects at once to
 * Oura's sandbox, made-up data any key can read, to build and show it against.
 */

export const SCOPES = ["daily", "heartrate", "workout"];
const AUTH = () => (process.env.OURA_AUTH_ORIGIN || "https://cloud.ouraring.com").replace(/\/$/, "");
const API = () => (process.env.OURA_API_ORIGIN || "https://api.ouraring.com").replace(/\/$/, "");
const keys = () => ({ id: String(process.env.OURA_CLIENT_ID || "").trim(), secret: String(process.env.OURA_CLIENT_SECRET || "").trim() });
/** The sandbox only stands in when there are no real keys. */
export const sandbox = () => !keys().id && /^(on|1|true|yes)$/i.test(String(process.env.OURA_SANDBOX || ""));
export const configured = () => !!(keys().id && keys().secret) || sandbox();

const now = () => new Date().toISOString();
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
const token = () => crypto.randomBytes(24).toString("base64url");
const START_TTL_MS = 15 * 60 * 1000;
export const LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** The connection, without its keys: `{ connectedAt, via }`, or null. */
export async function statusOf(clientId) {
  const r = await get(`SELECT connected_at, connected_via FROM coach_oura WHERE client_id = ?`, [clientId]);
  return r ? { connectedAt: r.connected_at, via: r.connected_via } : null;
}
/** Which of these clients are connected: a Set of ids. */
export async function connectedOf(clientIds) {
  if (!clientIds.length) return new Set();
  const rows = await all(`SELECT client_id FROM coach_oura WHERE client_id IN (${clientIds.map(() => "?").join(",")})`, clientIds);
  return new Set(rows.map(r => r.client_id));
}

/* Starting: a state kept as its hash for fifteen minutes, naming the client and the way they came. */
async function newState(clientId, via) {
  await run(`DELETE FROM coach_oura_starts WHERE expires_at < ?`, [now()]);
  const state = token();
  await run(`INSERT INTO coach_oura_starts (state_hash, client_id, via, expires_at) VALUES (?, ?, ?, ?)`,
    [sha(state), clientId, via, new Date(Date.now() + START_TTL_MS).toISOString()]);
  return state;
}
const callbackUrl = (origin) => `${origin}/api/oura/callback`;

/** Where to send the client: Oura's page asking them to agree (or, in the sandbox, straight back). */
export async function startUrl(clientId, via, origin) {
  const state = await newState(clientId, via);
  if (sandbox()) return `${callbackUrl(origin)}?code=sandbox&state=${state}`;
  /* The scopes joined by %20, not "+": Oura read "daily+heartrate+workout" as no scope it knew and gave a key without
     them (28 Dec 2026, Glenn's ring on the live site: "Token is not authorized access daily scope."). */
  const q = new URLSearchParams({ response_type: "code", client_id: keys().id, redirect_uri: callbackUrl(origin), scope: SCOPES.join(" "), state });
  return `${AUTH()}/oauth/authorize?${q.toString().replace(/\+/g, "%20")}`;
}

/*
 * The scopes Oura says a key has, as plain names, or null when it doesn't say (then the first read tells). Read
 * leniently (28 Dec 2026: Glenn switched all three on at Oura and Coach still said one was off): spaces, commas or
 * "+" between them, or a list; any prefix before ":" or "/" dropped; any case.
 */
export function scopesOf(raw) {
  if (raw === undefined || raw === null || raw === "") return null;
  const list = Array.isArray(raw) ? raw : String(raw).split(/[\s,+]+/);
  return list.map(x => String(x).trim().toLowerCase().split(/[:/]/).pop()).filter(Boolean);
}

/* Asking Oura for keys, by a code or a refresh key: `{ access_token, refresh_token, expires_in, scope }`. */
async function tokenFor(params) {
  const r = await fetch(`${API()}/oauth/token`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, client_id: keys().id, client_secret: keys().secret }), signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) {
    const e = new Error(`Oura answered ${r.status}`); e.status = r.status;
    e.detail = String(await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    throw e;
  }
  return r.json();
}

/**
 * Oura sent them back: `{ clientId, via }` when it is kept, or `{ error, via }`: "denied" (they didn't agree),
 * "expired" (an old or unknown state), "scopes" (they unticked something Coach needs), "oura" (Oura refused).
 */
export async function finish({ code, state, error }, origin) {
  const row = state ? await get(`SELECT client_id, via, expires_at FROM coach_oura_starts WHERE state_hash = ?`, [sha(state)]) : null;
  if (row) await run(`DELETE FROM coach_oura_starts WHERE state_hash = ?`, [sha(state)]);
  if (row) drops.delete(row.client_id);  // a new try: the last drop's reason no longer stands
  if (!row || row.expires_at < now()) return { error: "expired", via: row?.via || "me" };
  if (error || !code) return { error: "denied", via: row.via };
  let got;
  if (sandbox()) got = { access_token: "sandbox", refresh_token: "sandbox", expires_in: 365 * 86400, scope: SCOPES.join(" ") };
  else {
    try { got = await tokenFor({ grant_type: "authorization_code", code, redirect_uri: callbackUrl(origin) }); }
    catch { return { error: "oura", via: row.via }; }
  }
  /* Oura lets them untick a kind of data; without these three there is nothing to show. */
  console.log(`Oura: a key for ${row.client_id}, scopes ${got.scope === undefined ? "not said" : JSON.stringify(got.scope)}`);
  const scopes = scopesOf(got.scope);
  if (scopes && !SCOPES.every(s => scopes.includes(s))) {
    await revoke(got.access_token);
    return { error: "scopes", via: row.via, said: (Array.isArray(got.scope) ? got.scope.join(" ") : String(got.scope)).slice(0, 120) };
  }
  await keep(row.client_id, got, row.via);
  return { clientId: row.client_id, via: row.via };
}

/* Ten minutes in memory, per client and question. */
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();
const forget = (clientId) => { for (const k of cache.keys()) if (k.startsWith(`${clientId}|`)) cache.delete(k); };

async function keep(clientId, got, via) {
  const stamp = now();
  const expires = new Date(Date.now() + Math.max(60, Number(got.expires_in) || 86400) * 1000).toISOString();
  const had = await get(`SELECT connected_at, connected_via FROM coach_oura WHERE client_id = ?`, [clientId]);
  if (had) {
    await run(`UPDATE coach_oura SET access_token = ?, refresh_token = ?, expires_at = ?, scopes = ?, updated_at = ? WHERE client_id = ?`,
      [seal(got.access_token), seal(got.refresh_token || ""), expires, String(got.scope || ""), stamp, clientId]);
  } else {
    await run(`INSERT INTO coach_oura (client_id, access_token, refresh_token, expires_at, scopes, connected_via, connected_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [clientId, seal(got.access_token), seal(got.refresh_token || ""), expires, String(got.scope || ""), via || "me", stamp, stamp]);
  }
  forget(clientId);
  drops.delete(clientId);
}

async function revoke(access) {
  if (!access || sandbox()) return;
  try { await fetch(`${API()}/oauth/revoke?access_token=${encodeURIComponent(access)}`, { signal: AbortSignal.timeout(8000) }); } catch { /* gone anyway */ }
}

/** Disconnect: Oura told to forget Coach's key, and Coach's copy deleted. */
export async function disconnect(clientId) {
  const r = await get(`SELECT access_token FROM coach_oura WHERE client_id = ?`, [clientId]);
  if (!r) return false;
  await revoke(open(r.access_token));
  await run(`DELETE FROM coach_oura WHERE client_id = ?`, [clientId]);
  forget(clientId);
  return true;
}

/* A key that works, refreshed when it has run out (Oura's refresh keys are used once). */
/*
 * Why a connection was dropped, kept in memory so the page can say it (28 Dec 2026: Glenn connected his ring on the
 * live site and the page said Connect Oura again, with nothing in the log to say why). Logged too, never with a key.
 */
const drops = new Map();
async function drop(clientId, reason) {
  await run(`DELETE FROM coach_oura WHERE client_id = ?`, [clientId]);
  forget(clientId);
  drops.set(clientId, { reason, at: now() });
  console.warn(`Oura: the connection for ${clientId} was dropped: ${reason}`);
}
/** Why their connection was last dropped, while it is not connected again: `{ reason, at }` or null. */
export const droppedOf = (clientId) => drops.get(clientId) || null;

/* A key that works, refreshed when it has run out or when `force` (Oura refused the one kept); refresh keys are used
   once. */
/*
 * One renewal at a time per client, shared by every call waiting on it. Oura replaces the renewal key each time it is
 * used, so two at once would have the second refused and the connection dropped: Coach reads three kinds together, and
 * Studio's At a glance asks for up to 30 sessions at once (Studio 3.2.2600).
 */
const renewing = new Map();
function accessFor(clientId, force = false) {
  const going = renewing.get(clientId);
  if (going) return going;
  return accessNow(clientId, force, () => {
    const p = renewNow(clientId).finally(() => renewing.delete(clientId));
    renewing.set(clientId, p);
    return p;
  });
}
async function renewNow(clientId) {
  const r = await get(`SELECT refresh_token FROM coach_oura WHERE client_id = ?`, [clientId]);
  if (!r) return null;
  try {
    const got = await tokenFor({ grant_type: "refresh_token", refresh_token: open(r.refresh_token) });
    await keep(clientId, got);
    return got.access_token;
  } catch (err) {
    if (err.status === 400 || err.status === 401) { await drop(clientId, `Oura refused to renew the key (${err.status}${err.detail ? `: ${err.detail}` : ""})`); return null; }
    throw err;
  }
}
async function accessNow(clientId, force, renew) {
  const r = await get(`SELECT access_token, refresh_token, expires_at FROM coach_oura WHERE client_id = ?`, [clientId]);
  if (!r) return null;
  if (sandbox() || (!force && r.expires_at > new Date(Date.now() + 60000).toISOString())) {
    const access = open(r.access_token);
    if (!access) { await drop(clientId, "Coach couldn't open the key it kept (COACH_LINK_SECRET changed?)"); return null; }
    return access;
  }
  /* Renewed by another call while this one read the row: that key, not a second renewal. */
  const going = renewing.get(clientId);
  return going || renew();
}


/**
 * One of Oura's collections for a client: its `data`, or null when they aren't connected (or no longer are).
 * Throws `{ status: 502 }` when Oura can't be reached, and `{ code: "oura_membership" }` on Oura's 403 (a lapsed
 * Oura membership).
 */
/* The same read asked for at once (several of Studio's sessions for one client on one day) goes to Oura once. */
const reading = new Map();
export async function collection(clientId, name, params) {
  /* The key first: one that is refreshed empties their cache (keep), so a new key always reads afresh. */
  const access = await accessFor(clientId);
  if (!access) return null;
  const key = `${clientId}|${name}|${new URLSearchParams(params)}`;
  const hit = cache.get(key);
  if (hit && hit.at > Date.now() - CACHE_MS) return hit.data;
  const going = reading.get(key);
  if (going) return going;
  const p = readNow(clientId, name, params, access, key).finally(() => reading.delete(key));
  reading.set(key, p);
  return p;
}
async function readNow(clientId, name, params, access, key) {
  let renewed = false;
  const out = [];
  let next = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ ...params, ...(next ? { next_token: next } : {}) });
    const r = await fetch(`${API()}/v2/${sandbox() ? "sandbox/" : ""}usercollection/${name}?${q}`, {
      headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(15000),
    });
    /* Refused: once, a fresh key and the same page again; refused again, the connection is dropped, saying why. */
    if (r.status === 401) {
      const detail = String(await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
      if (!renewed && !sandbox()) {
        renewed = true;
        access = await accessFor(clientId, true);
        if (!access) return null;
        page--; continue;
      }
      await drop(clientId, `Oura refused the key reading ${name} (401${detail ? `: ${detail}` : ""})`);
      return null;
    }
    if (r.status === 403) { const e = new Error("Oura membership"); e.code = "oura_membership"; throw e; }
    if (!r.ok) { const e = new Error(`Oura answered ${r.status}`); e.status = 502; throw e; }
    const body = await r.json();
    out.push(...(body.data || []));
    next = body.next_token;
    if (!next) break;
  }
  cache.set(key, { at: Date.now(), data: out });
  /* A session read while it is on asks a new minute each time (trackers.js sessionAnswer): the old ones are let go. */
  if (cache.size > 2000) for (const [k, v] of cache) if (v.at <= Date.now() - CACHE_MS) cache.delete(k);
  return out;
}

/* A one-time link for a client who can't sign in to Coach's /me (a client of Trainability Studio), seven days. */
export async function newLink(clientId, trainerId) {
  await run(`DELETE FROM coach_oura_links WHERE expires_at < ? OR (client_id = ? AND used_at IS NULL)`, [now(), clientId]);
  const t = token();
  await run(`INSERT INTO coach_oura_links (token_hash, client_id, trainer_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)`,
    [sha(t), clientId, trainerId, now(), new Date(Date.now() + LINK_TTL_MS).toISOString()]);
  return t;
}
/** A link they came by is spent once it worked (any tracker: index.js callbacks). */
export const spendLink = (clientId) => run(`UPDATE coach_oura_links SET used_at = ? WHERE client_id = ? AND used_at IS NULL`, [now(), clientId]);
/** Whether the client's open link came from Studio's own member page (prompt 11), not a trainer. */
export const studioLink = async (clientId) => !!(await get(`SELECT 1 AS y FROM coach_oura_links WHERE client_id = ? AND used_at IS NULL AND trainer_id = 'studio' AND expires_at > ?`, [clientId, now()]));
/** The link's client, while it is good: `{ clientId, trainerId }`, or null. */
export async function linkOf(t) {
  if (!t) return null;
  const r = await get(`SELECT client_id, trainer_id, expires_at, used_at FROM coach_oura_links WHERE token_hash = ?`, [sha(t)]);
  return r && !r.used_at && r.expires_at > now() ? { clientId: r.client_id, trainerId: r.trainer_id } : null;
}
