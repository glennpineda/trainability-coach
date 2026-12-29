import { tracker } from "./tracker-core.js";

/**
 * A client's WHOOP (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities we added for Oura?",
 * "Build both"). Read from WHOOP's developer API v2 (developer.whoop.com): OAuth2 at api.prod.whoop.com/oauth/oauth2,
 * the client agreeing to their recovery, sleep, workouts and body measurement (WHOOP's maximum heart rate), and
 * `offline` for a renewal key, which WHOOP replaces at each use. Revoked with DELETE /v2/user/access. Collections take
 * start, end, limit (25 at most) and nextToken.
 *
 * The app's keys are WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET (Glenn creates the app in WHOOP's Developer Dashboard,
 * with Coach's /privacy and the callback https://trainabilitycoach.com/api/whoop/callback). Up to 10 WHOOP members can
 * connect before WHOOP reviews it. WHOOP_AUTH_ORIGIN and WHOOP_API_ORIGIN point at a stand-in for the tests.
 */
const AUTH = () => (process.env.WHOOP_AUTH_ORIGIN || "https://api.prod.whoop.com").replace(/\/$/, "");
const API = () => (process.env.WHOOP_API_ORIGIN || "https://api.prod.whoop.com").replace(/\/$/, "");
export const SCOPES = ["read:recovery", "read:sleep", "read:workout", "read:body_measurement", "offline"];

const t = tracker({
  kind: "whoop", name: "WHOOP", env: "WHOOP", scopes: SCOPES, required: ["read:recovery", "read:sleep", "read:workout"],
  authorizeUrl: ({ state, redirectUri, scope, clientId }) => {
    const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, scope, state });
    return `${AUTH()}/oauth/oauth2/auth?${q.toString().replace(/\+/g, "%20")}`;
  },
  tokenUrl: () => `${AUTH()}/oauth/oauth2/token`,
  refreshExtra: { scope: "offline" },
  revoke: async (access) => {
    if (!access) return;
    await fetch(`${API()}/developer/v2/user/access`, { method: "DELETE", headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(8000) });
  },
});
export const { kind, name, configured, statusOf, connectedOf, startUrl, finish, disconnect, droppedOf } = t;

/* A collection's records between two moments, following nextToken (10 pages at most). Null when not connected. */
async function records(clientId, path, startIso, endIso) {
  const out = [];
  let next = "";
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ start: startIso, end: endIso, limit: "25", ...(next ? { nextToken: next } : {}) });
    const body = await t.read(clientId, `${API()}/developer/v2/${path}?${q}`);
    if (body === null) return null;
    out.push(...(body.records || []));
    next = body.next_token || "";
    if (!next) break;
  }
  return out;
}
export const recovery = (clientId, startIso, endIso) => records(clientId, "recovery", startIso, endIso);
export const sleep = (clientId, startIso, endIso) => records(clientId, "activity/sleep", startIso, endIso);
export const workouts = (clientId, startIso, endIso) => records(clientId, "activity/workout", startIso, endIso);
/** WHOOP's own maximum heart rate for them, or null. */
export async function maxHr(clientId) {
  try { const b = await t.read(clientId, `${API()}/developer/v2/user/measurement/body`); return b && Number(b.max_heart_rate) > 0 ? Number(b.max_heart_rate) : null; }
  catch { return null; }
}
