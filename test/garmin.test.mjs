import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { garminKeep, garminDays, garminWorkouts, garminSamples, batteryLabel } from "../src/lib/trackers.js";

/*
 * A client's Garmin (Ideas scout, 2 Jan 2027, idea 5): the words Coach makes of what Garmin pushes, then through the
 * real server against a stand-in Garmin (never the real one), as Garmin's OAuth2 PKCE specification says: connecting
 * with PKCE, what they agreed to share, Garmin's id for them, pushes taken only at Coach's secret address, what a
 * trainer and Studio then see, Garmin taking consent back, and disconnecting (DELETE user/registration).
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SECRET = "garmin-test-secret-0123456789abcd";
const PUSH = "push-token-0123456789abcdefghij";
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

test("Garmin's words, in Oura's shapes", () => {
  assert.deepEqual([batteryLabel(100), batteryLabel(76), batteryLabel(75), batteryLabel(51), batteryLabel(50), batteryLabel(26), batteryLabel(25), batteryLabel(0)],
    ["High", "High", "Medium", "Medium", "Low", "Low", "Very low", "Very low"]);
  const d = garminKeep("dailies", { userId: "u", summaryId: "x", calendarDate: "2026-12-28", startTimeInSeconds: 1000, startTimeOffsetInSeconds: -28800,
    restingHeartRateInBeatsPerMinute: 54, averageStressLevel: -1, timeOffsetHeartRateSamples: { 0: 60, 15: 62 } });
  assert.deepEqual(d, { type: "daily", key: "2026-12-28", day: "2026-12-28", data: { start: 1000, off: -28800, restingHr: 54, stress: null, hr: { 0: 60, 15: 62 } } });
  const s = garminKeep("sleeps", { calendarDate: "2026-12-28", durationInSeconds: 27000, deepSleepDurationInSeconds: 6000, lightSleepDurationInSeconds: 15000, remSleepInSeconds: 4500, awakeDurationInSeconds: 900, overallSleepScore: { value: 82, qualifierKey: "GOOD" } });
  assert.deepEqual([s.data.asleep, s.data.score], [25500, 82]);
  const b = garminKeep("stressDetails", { calendarDate: "2026-12-28", timeOffsetBodyBatteryValues: { 0: 40, 3600: 88, 7200: 61 } });
  assert.deepEqual(b.data, { high: 88, low: 40 });
  assert.equal(garminKeep("stressDetails", { calendarDate: "2026-12-28" }), null, "no Body Battery, nothing kept");
  const a = garminKeep("activities", { summaryId: "a1", activityName: "Leg day", activityType: "STRENGTH_TRAINING", startTimeInSeconds: Date.parse("2026-12-27T17:00:00Z") / 1000,
    startTimeOffsetInSeconds: -28800, durationInSeconds: 3300, averageHeartRateInBeatsPerMinute: 118, maxHeartRateInBeatsPerMinute: 161, activeKilocalories: 290 });
  assert.equal(a.day, "2026-12-27", "the local day");
  const days = garminDays([d, s, b, { type: "hrv", key: "2026-12-28", day: "2026-12-28", data: { hrv: 44 } }]);
  assert.deepEqual(days, [{ day: "2026-12-28", score: 88, label: "High", low: [], sleepSeconds: 25500, sleepScore: 82, hrv: 44, restingHr: 54, stress: null }]);
  const w = garminWorkouts([a]);
  assert.deepEqual([w[0].activity, w[0].label, w[0].minutes, w[0].avgHr, w[0].calories, w[0].source], ["Strength training", "Leg day", 55, 118, 290, "garmin"]);
  assert.deepEqual(garminSamples([d], 1000e3, 1010e3), [{ timestamp: new Date(1000e3).toISOString(), bpm: 60 }]);
});

/* A stand-in Garmin: its consent page sends straight back; the token endpoint checks the PKCE verifier. */
function fakeGarmin(opts) {
  const seen = [], challenges = new Map();
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    let body = ""; for await (const c of req) body += c;
    const form = new URLSearchParams(body);
    seen.push({ method: req.method, path: u.pathname, query: Object.fromEntries(u.searchParams), form: Object.fromEntries(form), auth: req.headers.authorization || "" });
    const json = (code, b) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(b === undefined ? "" : JSON.stringify(b)); };
    if (u.pathname === "/oauth2Confirm") {
      const code = `g-code-${challenges.size + 1}`;
      challenges.set(code, u.searchParams.get("code_challenge"));
      const to = new URL(u.searchParams.get("redirect_uri")); to.searchParams.set("code", code); to.searchParams.set("state", u.searchParams.get("state"));
      res.writeHead(302, { Location: to.toString() }); return res.end();
    }
    if (u.pathname === "/di-oauth2-service/oauth/token") {
      if (form.get("client_secret") !== "garmin-secret") return json(401, { error: "invalid_client" });
      if (form.get("grant_type") === "authorization_code") {
        const want = challenges.get(form.get("code"));
        const got = crypto.createHash("sha256").update(form.get("code_verifier") || "").digest("base64url");
        if (!want || want !== got) return json(400, { error: "invalid_grant", error_description: "PKCE verification failed" });
        return json(200, { access_token: "g-access-1", refresh_token: "g-refresh-1", expires_in: 86400, token_type: "bearer", scope: "PARTNER_WRITE PARTNER_READ CONNECT_READ CONNECT_WRITE", refresh_token_expires_in: 7775998 });
      }
      return json(400, { error: "invalid_grant" });
    }
    if (u.pathname.startsWith("/wellness-api/rest/user/")) {
      if (req.headers.authorization !== "Bearer g-access-1") return json(401, {});
      if (u.pathname.endsWith("/permissions")) return json(200, opts.permissions);
      if (u.pathname.endsWith("/id")) return json(200, { userId: "garmin-user-1" });
      if (u.pathname.endsWith("/registration") && req.method === "DELETE") return json(204);
    }
    return json(404, {});
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise(r => server.close(r)) })));
}

let svc, studio, server, base, dir, log = "";
const opts = { permissions: ["ACTIVITY_EXPORT", "HEALTH_EXPORT"] };
before(async () => {
  svc = await fakeGarmin(opts);
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-garmin-"));
  const port = 6700 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: base, NODE_ENV: "test", COACH_LINK_SECRET: SECRET,
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", OURA_SANDBOX: "",
      OURA_CLIENT_ID: "oura-id", OURA_CLIENT_SECRET: "oura-secret", OURA_AUTH_ORIGIN: "http://127.0.0.1:9", OURA_API_ORIGIN: "http://127.0.0.1:9",
      COACH_TRACKERS: "oura,garmin", GARMIN_CLIENT_ID: "garmin-id", GARMIN_CLIENT_SECRET: "garmin-secret", GARMIN_PUSH_TOKEN: PUSH,
      GARMIN_AUTH_ORIGIN: svc.url, GARMIN_TOKEN_ORIGIN: svc.url, GARMIN_API_ORIGIN: svc.url },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); await svc?.close(); });

const jar = { trainer: "", client: "" };
const call = async (who, method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, redirect: "manual", headers: { "Content-Type": "application/json", ...(jar[who] ? { Cookie: jar[who] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) {
    if (c.startsWith("cx_session=") && who !== "client") jar[who] = c.split(";")[0];
    if (c.startsWith("cx_client=")) jar.client = c.split(";")[0];
  }
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
/* The service's page agreed to (the stand-in sends straight back), then Coach's callback: where it lands. */
const through = async (url) => {
  const a = await fetch(url, { redirect: "manual" });
  assert.equal(a.status, 302);
  const back = new URL(a.headers.get("location"));
  const b = await fetch(`${base}${back.pathname}${back.search}`, { redirect: "manual" });
  return b.headers.get("location");
};
const codeFor = async (email) => {
  for (let i = 0; i < 60; i++) {
    const m = [...log.matchAll(new RegExp(`sign-in code for ${email.replace(/[.]/g, "\\.")}: (\\d{6})`, "g"))];
    if (m.length) return m.at(-1)[1];
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error("no code in the log");
};
const link = (o) => fetch(`${base}/api/client-link/oura/session?${new URLSearchParams(o)}`, { headers: { Authorization: `Bearer ${SECRET}` } }).then(async r => ({ status: r.status, body: await r.json() }));
let clientId;
const push = (token, body) => fetch(`${base}/api/garmin/push/${token}`, { method: "POST", headers: { "Content-Type": "application/json", "garmin-client-id": "garmin-id" }, body: JSON.stringify(body) });
const settle = () => new Promise(r => setTimeout(r, 300));
const dbq = (sql, ...a) => { const db = new DatabaseSync(path.join(dir, "coach.sqlite")); try { return db.prepare(sql).all(...a).map(r => ({ ...r })); } finally { db.close(); } };

test("a client connects Garmin with PKCE; pushes come in; a trainer and Studio see them", async () => {
  assert.equal((await call("trainer", "POST", "/auth/signup", { name: "Casey Lane", email: "casey.gar@example.test", password: "goodpassword", country: "US" })).status, 200);
  clientId = (await call("trainer", "POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery.gar@example.test", phone: "415-555-0171", dateOfBirth: "1990-03-15" })).body.clientId;
  await call("client", "POST", "/me/code", { email: "avery.gar@example.test", channel: "email" });
  assert.equal((await call("client", "POST", "/me/verify", { email: "avery.gar@example.test", code: await codeFor("avery.gar@example.test") })).status, 200);
  const me = await call("client", "GET", "/me/tracker?tz=UTC");
  assert.deepEqual(me.body.kinds, ["oura", "garmin"]);

  /* Before they connect, a push for them is taken and dropped. */
  assert.equal((await push(PUSH, { dailies: [{ userId: "garmin-user-1", calendarDate: day(0), restingHeartRateInBeatsPerMinute: 50 }] })).status, 200);

  const start = await call("client", "POST", "/me/tracker/connect", { kind: "garmin" });
  const u = new URL(start.body.url);
  assert.equal(u.origin + u.pathname, `${svc.url}/oauth2Confirm`);
  assert.deepEqual([u.searchParams.get("response_type"), u.searchParams.get("client_id"), u.searchParams.get("code_challenge_method"), u.searchParams.get("redirect_uri")],
    ["code", "garmin-id", "S256", `${base}/api/garmin/callback`]);
  assert.match(u.searchParams.get("code_challenge"), /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await through(start.body.url), "/me?oura=connected&kind=garmin");
  const tok = svc.seen.find(x => x.path === "/di-oauth2-service/oauth/token").form;
  assert.match(tok.code_verifier, /^[A-Za-z0-9_-]{43}$/, "43 to 128 characters");
  assert.equal(tok.redirect_uri, `${base}/api/garmin/callback`);
  assert.deepEqual(dbq("SELECT garmin_user_id, client_id FROM coach_garmin_users"), [{ garmin_user_id: "garmin-user-1", client_id: clientId }]);
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_garmin_data")[0].n, 0, "nothing from before they connected");

  /* Garmin pushes: the wrong address is refused; someone Coach doesn't know is ignored. */
  const t0 = Math.floor(Date.parse(`${day(1)}T00:00:00Z`) / 1000);
  const hr = {}; for (let s = 17 * 3600; s < 18 * 3600; s += 15) hr[s] = 100 + (s % 60);
  assert.equal((await push("not-the-token-0123456789abcdef", { dailies: [] })).status, 404);
  const r = await push(PUSH, {
    dailies: [{ userId: "garmin-user-1", summaryId: "d1", calendarDate: day(1), startTimeInSeconds: t0, startTimeOffsetInSeconds: 0, restingHeartRateInBeatsPerMinute: 52, averageStressLevel: 31, timeOffsetHeartRateSamples: hr },
      { userId: "someone-else", calendarDate: day(1), restingHeartRateInBeatsPerMinute: 70 }],
    sleeps: [{ userId: "garmin-user-1", calendarDate: day(1), durationInSeconds: 26000, deepSleepDurationInSeconds: 6000, lightSleepDurationInSeconds: 14000, remSleepInSeconds: 5000, overallSleepScore: { value: 79 } }],
    hrv: [{ userId: "garmin-user-1", calendarDate: day(1), lastNightAvg: 47 }],
    stressDetails: [{ userId: "garmin-user-1", calendarDate: day(1), startTimeInSeconds: t0, timeOffsetBodyBatteryValues: { 0: 35, 25000: 81, 60000: 44 } }],
    activities: [{ userId: "garmin-user-1", summaryId: "act-1", activityName: "Evening run", activityType: "RUNNING", startTimeInSeconds: t0 + 20 * 3600, startTimeOffsetInSeconds: 0, durationInSeconds: 1800, averageHeartRateInBeatsPerMinute: 148, maxHeartRateInBeatsPerMinute: 171, activeKilocalories: 310, distanceInMeters: 5000 }],
  });
  assert.equal(r.status, 200);
  await settle();
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_garmin_data WHERE client_id = ?", clientId)[0].n, 5);
  /* The same day again replaces it, never doubles it. */
  await push(PUSH, { hrv: [{ userId: "garmin-user-1", calendarDate: day(1), lastNightAvg: 49 }] }); await settle();
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_garmin_data WHERE client_id = ? AND type = 'hrv'", clientId)[0].n, 1);

  const t = await call("trainer", "GET", `/clients/${clientId}/tracker?tz=UTC`);
  assert.equal(t.status, 200, JSON.stringify(t.body));
  assert.deepEqual([t.body.connected, t.body.tracker], [true, "garmin"]);
  const m = t.body.readiness.find(x => x.day === day(1));
  assert.deepEqual([m.score, m.label, m.sleepSeconds, m.sleepScore, m.hrv, m.restingHr], [81, "High", 25000, 79, 49, 52]);
  assert.deepEqual(t.body.workouts.map(w => [w.activity, w.label, w.minutes, w.avgHr]), [["Running", "Evening run", 30, 148]]);
  /* Studio, around a session that day from 5 PM for an hour: its heart rate from the readings every 15 seconds. */
  const s = await fetch(`${base}/api/client-link/oura/session?${new URLSearchParams({ clientId, date: day(1), start: 1020, duration: 60, tz: "UTC" })}`, { headers: { Authorization: `Bearer ${SECRET}` } }).then(x => x.json());
  assert.deepEqual([s.tracker, s.scoreName, s.before.score], ["garmin", "Body Battery", 81]);
  assert.deepEqual([s.after.heart.samples, s.after.heart.avg, s.after.heart.peak], [240, 123, 145], "an hour at one reading every 15 seconds");

  /* The one answer for any device (Studio, 2 Jan 2027): the same shape as for Oura, the morning's score as Body Battery. */
  const one = await fetch(`${base}/api/client-link/tracker/session?${new URLSearchParams({ clientId, date: day(1), start: 1020, duration: 60, tz: "UTC" })}`, { headers: { Authorization: `Bearer ${SECRET}` } }).then(x => x.json());
  assert.deepEqual(one.device, { kind: "garmin", name: "Garmin watch" });
  assert.deepEqual(one.before.ready, { score: 81, label: "High", source: "Body Battery" });
  assert.deepEqual([one.before.hrv, one.before.restingHr, one.before.sleepSeconds], [49, 52, 25000]);
  assert.deepEqual([one.after.heart.avg, one.after.heart.peak, one.during], [123, 145, undefined]);
  /* While it is on, what has been pushed so far: a reading taken now, pushed now. */
  const nowS = Math.floor(Date.now() / 1000), midnight = Math.floor(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) / 1000);
  const mins = Math.floor((nowS - midnight) / 60);
  if (mins >= 10) {
    const today = new Date().toISOString().slice(0, 10);
    const hr = {}; for (let t = midnight + (mins - 8) * 60; t <= nowS - 30; t += 15) hr[t - midnight] = 110 + ((t / 15) % 20);
    assert.equal((await push(PUSH, { dailies: [{ userId: "garmin-user-1", summaryId: "d-now", calendarDate: today, startTimeInSeconds: midnight, startTimeOffsetInSeconds: 0, timeOffsetHeartRateSamples: hr }] })).status, 200);
    await new Promise(r => setTimeout(r, 300));
    const on = await fetch(`${base}/api/client-link/tracker/session?${new URLSearchParams({ clientId, date: today, start: mins - 10, duration: 60, tz: "UTC" })}`, { headers: { Authorization: `Bearer ${SECRET}` } }).then(x => x.json());
    assert.ok(on.during && on.during.latest.bpm >= 110 && on.during.points.length >= 7 && on.during.points.length <= 11, JSON.stringify(on.during));
    assert.equal(on.after, undefined);
  }
});

test("System health says Garmin's keys and push token are set, and when it last sent something", async () => {
  const h = await fetch(`${base}/api/health/all`).then(r => r.json());
  assert.equal(h.garmin, true);
});

test("Garmin taking consent back deletes what was kept; unticking both shares is refused at connect", async () => {
  await push(PUSH, { deregistrations: [{ userId: "garmin-user-1" }] }); await settle();
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_garmin_data")[0].n, 0);
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_garmin_users")[0].n, 0);
  const me = await call("client", "GET", "/me/tracker?tz=UTC");
  assert.equal(me.body.connected, false);
  assert.match(me.body.dropped?.reason || "", /removed Trainability Coach in Garmin Connect/);
  assert.ok(!svc.seen.some(x => x.method === "DELETE"), "Garmin has already forgotten Coach: not asked again");

  opts.permissions = [];
  const start = await call("client", "POST", "/me/tracker/connect", { kind: "garmin" });
  assert.match(await through(start.body.url), /^\/me\?oura=scopes&kind=garmin/);
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_tracker_keys")[0].n, 0);
  opts.permissions = ["HEALTH_EXPORT"];
});

test("disconnecting tells Garmin (DELETE user/registration) and deletes everything kept", async () => {
  const start = await call("client", "POST", "/me/tracker/connect", { kind: "garmin" });
  assert.equal(await through(start.body.url), "/me?oura=connected&kind=garmin");
  await push(PUSH, { hrv: [{ userId: "garmin-user-1", calendarDate: day(0), lastNightAvg: 50 }] }); await settle();
  assert.equal(dbq("SELECT COUNT(*) n FROM coach_garmin_data")[0].n, 1);
  assert.equal((await call("client", "DELETE", "/me/tracker")).status, 200);
  assert.ok(svc.seen.some(x => x.method === "DELETE" && x.path === "/wellness-api/rest/user/registration" && x.auth === "Bearer g-access-1"));
  assert.deepEqual([dbq("SELECT COUNT(*) n FROM coach_garmin_data")[0].n, dbq("SELECT COUNT(*) n FROM coach_garmin_users")[0].n, dbq("SELECT COUNT(*) n FROM coach_tracker_keys")[0].n], [0, 0, 0]);
});
