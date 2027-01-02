import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { seal, open } from "./studio-link.js";

/**
 * What every health tracker after Oura shares (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities
 * we added for Oura?", then "Build both"): connecting by OAuth from the client's /me or the trainer's link, the keys
 * kept sealed (studio-link.js seal, as Oura's and Studio's), one renewal at a time per client, the same read asked for
 * at once going out once, ten minutes in memory, and a connection the service refuses dropped with the reason kept to
 * say. Oura (oura.js) keeps its own tables, built first and live; WHOOP (whoop.js) and Fitbit (fitbit.js, Google's
 * Health API) are made with `tracker()` here and share `coach_trackers`, one row a client: a client has one tracker
 * at a time (trackers.js keepOnly).
 *
 * A provider gives: `kind`, `name` (as the screen says it), `scopes` (asked for) and `required` (without which there
 * is nothing to show), `authorizeUrl({ state, redirectUri, scope })`, `tokenUrl()`, `revoke(access, refresh)`, and
 * optionally `scopesOf(raw)`, `keepRefresh` (the service doesn't send a new renewal key, Google), `checkKey(access)`
 * (after the keys come: null when fine, else `{ error }`), and `refused(status, body)` (a read the service refused for
 * a reason worth saying: `{ drop: reason }` or `{ code }`).
 *
 * For Garmin (garmin.js): `pkce` (the code verifier is worked out from the state with the app's secret, so nothing more
 * is kept; `authorizeUrl` gets `challenge`), `onConnect(clientId, access)` after the keys are kept, and
 * `onGone(clientId)` when the connection ends, by disconnecting or by being dropped.
 */
const now = () => new Date().toISOString();
const sha = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
const token = () => crypto.randomBytes(24).toString("base64url");
const START_TTL_MS = 15 * 60 * 1000;
const CACHE_MS = 10 * 60 * 1000;

/* Every tracker made here, by kind: connecting one tells the one it replaces to forget Coach's key (keep). */
const made = new Map();

export function tracker(p) {
  const keys = () => ({ id: String(process.env[`${p.env}_CLIENT_ID`] || "").trim(), secret: String(process.env[`${p.env}_CLIENT_SECRET`] || "").trim() });
  const configured = () => !!(keys().id && keys().secret);
  const callbackUrl = (origin) => `${origin}/api/${p.kind}/callback`;
  const scopesOf = p.scopesOf || ((raw) => (raw === undefined || raw === null || raw === "" ? null
    : (Array.isArray(raw) ? raw : String(raw).split(/[\s,+]+/)).map(x => String(x).trim().toLowerCase()).filter(Boolean)));

  const cache = new Map(), reading = new Map(), renewing = new Map(), drops = new Map();
  const forget = (clientId) => { for (const k of cache.keys()) if (k.startsWith(`${clientId}|`)) cache.delete(k); };

  async function statusOf(clientId) {
    const r = await get(`SELECT connected_at, connected_via FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    return r ? { connectedAt: r.connected_at, via: r.connected_via } : null;
  }
  async function connectedOf(clientIds) {
    if (!clientIds.length) return new Set();
    const rows = await all(`SELECT client_id FROM coach_trackers WHERE kind = ? AND client_id IN (${clientIds.map(() => "?").join(",")})`, [p.kind, ...clientIds]);
    return new Set(rows.map(r => r.client_id));
  }

  /* PKCE (RFC 7636): 43 characters from the state, so the callback can work it out again. */
  const verifierOf = (state) => crypto.createHmac("sha256", keys().secret || "pkce").update(String(state)).digest("base64url");
  const challengeOf = (verifier) => crypto.createHash("sha256").update(verifier).digest("base64url");

  async function startUrl(clientId, via, origin) {
    await run(`DELETE FROM coach_tracker_starts WHERE expires_at < ?`, [now()]);
    const state = token();
    await run(`INSERT INTO coach_tracker_starts (state_hash, client_id, kind, via, expires_at) VALUES (?, ?, ?, ?, ?)`,
      [sha(state), clientId, p.kind, via, new Date(Date.now() + START_TTL_MS).toISOString()]);
    return p.authorizeUrl({ state, redirectUri: callbackUrl(origin), scope: p.scopes.join(" "), clientId: keys().id,
      ...(p.pkce ? { challenge: challengeOf(verifierOf(state)) } : {}) });
  }

  async function tokenFor(params) {
    const r = await fetch(p.tokenUrl(), {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ ...params, client_id: keys().id, client_secret: keys().secret }), signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) {
      const e = new Error(`${p.name} answered ${r.status}`); e.status = r.status;
      e.detail = String(await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
      throw e;
    }
    return r.json();
  }

  async function keep(clientId, got, via) {
    const stamp = now();
    const expires = new Date(Date.now() + Math.max(60, Number(got.expires_in) || 3600) * 1000).toISOString();
    const had = await get(`SELECT refresh_token FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    /* Google sends a renewal key only the first time; the one kept goes on. */
    const refresh = got.refresh_token || (had && p.keepRefresh ? open(had.refresh_token) : "") || "";
    if (had) {
      await run(`UPDATE coach_trackers SET access_token = ?, refresh_token = ?, expires_at = ?, scopes = ?, updated_at = ? WHERE client_id = ? AND kind = ?`,
        [seal(got.access_token), seal(refresh), expires, String(got.scope || "").slice(0, 1000), stamp, clientId, p.kind]);
    } else {
      /* One row a client: the tracker it replaces is disconnected first, its key revoked. */
      const other = await get(`SELECT kind FROM coach_trackers WHERE client_id = ?`, [clientId]);
      if (other && made.get(other.kind)) await made.get(other.kind).disconnect(clientId);
      await run(`DELETE FROM coach_trackers WHERE client_id = ?`, [clientId]);
      await run(`INSERT INTO coach_trackers (client_id, kind, access_token, refresh_token, expires_at, scopes, connected_via, connected_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [clientId, p.kind, seal(got.access_token), seal(refresh), expires, String(got.scope || "").slice(0, 1000), via || "me", stamp, stamp]);
    }
    forget(clientId);
    drops.delete(clientId);
  }

  const revoke = async (access, refresh) => { try { await p.revoke(access, refresh); } catch { /* gone anyway */ } };

  /** Back from the service: `{ clientId, via }`, or `{ error, via, said? }` as Oura's (oura.js finish). */
  async function finish({ code, state, error }, origin) {
    const row = state ? await get(`SELECT client_id, kind, via, expires_at FROM coach_tracker_starts WHERE state_hash = ?`, [sha(state)]) : null;
    if (row) await run(`DELETE FROM coach_tracker_starts WHERE state_hash = ?`, [sha(state)]);
    if (row) drops.delete(row.client_id);
    if (!row || row.kind !== p.kind || row.expires_at < now()) return { error: "expired", via: row?.via || "me" };
    if (error || !code) return { error: "denied", via: row.via };
    let got;
    try { got = await tokenFor({ grant_type: "authorization_code", code, redirect_uri: callbackUrl(origin), ...(p.pkce ? { code_verifier: verifierOf(state) } : {}) }); }
    catch (err) { console.warn(`${p.name}: the code was refused (${err.status}${err.detail ? `: ${err.detail}` : ""})`); return { error: "down", via: row.via }; }
    console.log(`${p.name}: a key for ${row.client_id}, scopes ${got.scope === undefined ? "not said" : JSON.stringify(got.scope)}`);
    const scopes = scopesOf(got.scope);
    if (scopes && !p.required.every(s => scopes.includes(s.toLowerCase()))) {
      await revoke(got.access_token, got.refresh_token);
      return { error: "scopes", via: row.via, said: String(Array.isArray(got.scope) ? got.scope.join(" ") : got.scope).slice(0, 160) };
    }
    if (p.checkKey) {
      const wrong = await p.checkKey(got.access_token).catch(() => null);
      if (wrong) { await revoke(got.access_token, got.refresh_token); return { ...wrong, via: row.via }; }
    }
    await keep(row.client_id, got, row.via);
    if (p.onConnect) {
      try { await p.onConnect(row.client_id, got.access_token); }
      catch (err) { console.warn(`${p.name}: after connecting ${row.client_id}: ${err.message}`); await disconnect(row.client_id); return { error: "down", via: row.via }; }
    }
    return { clientId: row.client_id, via: row.via };
  }

  async function disconnect(clientId) {
    const r = await get(`SELECT access_token, refresh_token FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    if (!r) return false;
    await revoke(open(r.access_token), open(r.refresh_token));
    await run(`DELETE FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    forget(clientId);
    await p.onGone?.(clientId);
    return true;
  }

  async function drop(clientId, reason) {
    await run(`DELETE FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    forget(clientId);
    await p.onGone?.(clientId);
    drops.set(clientId, { reason, at: now() });
    console.warn(`${p.name}: the connection for ${clientId} was dropped: ${reason}`);
  }
  const droppedOf = (clientId) => drops.get(clientId) || null;

  /* One renewal at a time per client (WHOOP replaces the renewal key at each use, as Oura does). */
  function accessFor(clientId, force = false) {
    const going = renewing.get(clientId);
    if (going) return going;
    return accessNow(clientId, force);
  }
  async function accessNow(clientId, force) {
    const r = await get(`SELECT access_token, expires_at FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    if (!r) return null;
    if (!force && r.expires_at > new Date(Date.now() + 60000).toISOString()) {
      const access = open(r.access_token);
      if (!access) { await drop(clientId, "Coach couldn't open the key it kept (COACH_LINK_SECRET changed?)"); return null; }
      return access;
    }
    const going = renewing.get(clientId);
    if (going) return going;
    const pr = renewNow(clientId).finally(() => renewing.delete(clientId));
    renewing.set(clientId, pr);
    return pr;
  }
  async function renewNow(clientId) {
    const r = await get(`SELECT refresh_token FROM coach_trackers WHERE client_id = ? AND kind = ?`, [clientId, p.kind]);
    if (!r) return null;
    const refresh = open(r.refresh_token);
    if (!refresh) { await drop(clientId, `${p.name} gave no key to renew with`); return null; }
    try {
      const got = await tokenFor({ grant_type: "refresh_token", refresh_token: refresh, ...(p.refreshExtra || {}) });
      await keep(clientId, got);
      return got.access_token;
    } catch (err) {
      if (err.status === 400 || err.status === 401) { await drop(clientId, `${p.name} refused to renew the key (${err.status}${err.detail ? `: ${err.detail}` : ""})`); return null; }
      throw err;
    }
  }

  /**
   * GET a URL of the service as the client: the JSON, or null when they aren't (or are no longer) connected. Ten
   * minutes in memory; the same URL asked for at once goes out once. Throws `{ status: 502 }` when the service can't be
   * reached, `{ code: "tracker_membership" }` on its 403 (or what `refused` says).
   */
  async function read(clientId, url) {
    const access = await accessFor(clientId);
    if (!access) return null;
    const key = `${clientId}|${url}`;
    const hit = cache.get(key);
    if (hit && hit.at > Date.now() - CACHE_MS) return hit.data;
    const going = reading.get(key);
    if (going) return going;
    const pr = readNow(clientId, url, access, key).finally(() => reading.delete(key));
    reading.set(key, pr);
    return pr;
  }
  async function readNow(clientId, url, access, key) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${access}`, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
      if (r.ok) { const data = await r.json(); cache.set(key, { at: Date.now(), data }); return data; }
      const detail = String(await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
      const said = p.refused?.(r.status, detail);
      if (said?.drop) { await drop(clientId, said.drop); return null; }
      if (said?.code) { const e = new Error(said.code); e.code = said.code; throw e; }
      if (r.status === 401) {
        if (attempt === 0) { access = await accessFor(clientId, true); if (!access) return null; continue; }
        await drop(clientId, `${p.name} refused the key (401${detail ? `: ${detail.slice(0, 200)}` : ""})`);
        return null;
      }
      if (r.status === 403) { const e = new Error(`${p.name} membership`); e.code = "tracker_membership"; throw e; }
      if (r.status === 404) { cache.set(key, { at: Date.now(), data: { notFound: true } }); return { notFound: true }; }
      const e = new Error(`${p.name} answered ${r.status}`); e.status = 502; throw e;
    }
    return null;
  }

  const api = { kind: p.kind, name: p.name, configured, statusOf, connectedOf, startUrl, finish, disconnect, droppedOf, read, drop, accessFor };
  made.set(p.kind, api);
  return api;
}
