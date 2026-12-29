import { tracker } from "./tracker-core.js";

/**
 * A client's Fitbit or Pixel Watch (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities we added
 * for Oura?", "Build both"), read from Google's Health API (developers.google.com/health), which replaces the old
 * Fitbit Web API: its keys do not carry over and every user agrees again through Google. Google OAuth 2.0
 * (accounts.google.com, oauth2.googleapis.com), `access_type=offline` and `prompt=consent` for a renewal key (Google
 * sends it only then, and keeps it: a renewal doesn't replace it), revoked at oauth2.googleapis.com/revoke.
 *
 * Read from health.googleapis.com/v4/users/me/dataTypes/<type>/dataPoints with a `filter` (only >= and <, joined by
 * AND): heart-rate (a reading a second; up to 10,000 a page), exercise (25 a page, by civil start), sleep (by end),
 * daily-resting-heart-rate and daily-heart-rate-variability (by date). Google's Health API has no readiness score.
 * Someone who hasn't linked Google Health in the Fitbit app is refused with ACCOUNT_NOT_LINKED.
 *
 * The app's keys are FITBIT_CLIENT_ID and FITBIT_CLIENT_SECRET, a Google Cloud OAuth client (Glenn makes the project,
 * with the Google Health API on, the callback https://trainabilitycoach.com/api/fitbit/callback and each client added
 * as a test user: 100 at most, and their keys last 7 days, until Google verifies the app). GOOGLE_AUTH_ORIGIN,
 * GOOGLE_TOKEN_ORIGIN and GOOGLE_HEALTH_ORIGIN point at a stand-in for the tests.
 */
const AUTH = () => (process.env.GOOGLE_AUTH_ORIGIN || "https://accounts.google.com").replace(/\/$/, "");
const TOKEN = () => (process.env.GOOGLE_TOKEN_ORIGIN || "https://oauth2.googleapis.com").replace(/\/$/, "");
const API = () => (process.env.GOOGLE_HEALTH_ORIGIN || "https://health.googleapis.com").replace(/\/$/, "");
const G = "https://www.googleapis.com/auth/googlehealth";
export const SCOPES = [`${G}.health_metrics_and_measurements.readonly`, `${G}.activity_and_fitness.readonly`, `${G}.sleep.readonly`];
const NOT_LINKED = "they haven't linked Google Health in the Fitbit app yet";

const t = tracker({
  kind: "fitbit", name: "Fitbit", env: "FITBIT", scopes: SCOPES, required: SCOPES, keepRefresh: true,
  authorizeUrl: ({ state, redirectUri, scope, clientId }) => {
    const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, scope, state, access_type: "offline", prompt: "consent", include_granted_scopes: "true" });
    return `${AUTH()}/o/oauth2/v2/auth?${q.toString().replace(/\+/g, "%20")}`;
  },
  tokenUrl: () => `${TOKEN()}/token`,
  revoke: async (access, refresh) => {
    const tok = refresh || access;
    if (!tok) return;
    await fetch(`${TOKEN()}/revoke`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: tok }), signal: AbortSignal.timeout(8000) });
  },
  /* Google Health must be set up in the Fitbit app before anything can be read. */
  checkKey: async (access) => {
    const r = await fetch(`${API()}/v4/users/me/identity`, { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(10000) });
    if (r.status === 400 && /ACCOUNT_NOT_LINKED/.test(await r.text())) return { error: "notlinked" };
    return null;
  },
  refused: (status, body) => (status === 400 && /ACCOUNT_NOT_LINKED/.test(body) ? { drop: NOT_LINKED } : null),
});
export const { kind, name, configured, statusOf, connectedOf, startUrl, finish, disconnect, droppedOf } = t;

/* One data type's points under a filter, following nextPageToken (10 pages at most). Null when not connected. */
async function points(clientId, type, filter, pageSize) {
  const out = [];
  let next = "";
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ filter, pageSize: String(pageSize), ...(next ? { pageToken: next } : {}) });
    const body = await t.read(clientId, `${API()}/v4/users/me/dataTypes/${type}/dataPoints?${q}`);
    if (body === null) return null;
    out.push(...(body.dataPoints || []));
    next = body.nextPageToken || "";
    if (!next) break;
  }
  return out;
}
const between = (field, from, to) => `${field} >= "${from}" AND ${field} < "${to}"`;
/** Days are YYYY-MM-DD, `to` not included. */
export const resting = (clientId, from, to) => points(clientId, "daily-resting-heart-rate", between("daily_resting_heart_rate.date", from, to), 100);
export const hrv = (clientId, from, to) => points(clientId, "daily-heart-rate-variability", between("daily_heart_rate_variability.date", from, to), 100);
export const sleep = (clientId, from, to) => points(clientId, "sleep", between("sleep.interval.civil_end_time", from, to), 25);
export const exercise = (clientId, from, to) => points(clientId, "exercise", between("exercise.interval.civil_start_time", from, to), 25);
/** Moments are ISO times. */
export const heartRate = (clientId, fromIso, toIso) => points(clientId, "heart-rate", between("heart_rate.sample_time.physical_time", fromIso, toIso), 10000);
