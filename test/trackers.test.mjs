import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { whoopDays, whoopWorkouts, whoopSessionHeart, recoveryLabel, fitbitDays, fitbitSamples, fitbitWorkouts, offsetMinutes, civilDay, localDay, nightLine } from "../src/lib/trackers.js";
import { sleepWords } from "../src/lib/oura.js";
import { fakeTrackers } from "./fake-trackers.mjs";

/*
 * WHOOP and Fitbit on what Oura does (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities we added
 * for Oura?", "Build both"): the words Coach makes of each, then through the real server against stand-ins (never the
 * real services): connecting from /me and by the trainer's link, one tracker at a time, what a trainer, the Clients
 * list, Billy's source and Studio see, renewals, refusals, and disconnecting.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const day = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(Date.now() - n * 864e5));
const SECRET = "trackers-test-secret-0123456789ab";

test("WHOOP's and Fitbit's words, in Oura's shapes", () => {
  assert.deepEqual([recoveryLabel(100), recoveryLabel(67), recoveryLabel(66), recoveryLabel(34), recoveryLabel(33), recoveryLabel(0)], ["Green", "Green", "Yellow", "Yellow", "Red", "Red"]);
  assert.deepEqual([offsetMinutes("-08:00"), offsetMinutes("+05:30"), offsetMinutes("-28800s"), offsetMinutes(null)], [-480, 330, -480, 0]);
  assert.equal(localDay("2026-12-28T05:00:00Z", "-08:00"), "2026-12-27", "the local day, not UTC's");
  assert.deepEqual([civilDay({ year: 2026, month: 3, day: 4 }), civilDay("2026-03-04")], ["2026-03-04", "2026-03-04"]);
  /* WHOOP: a recovery's day is the morning its sleep ended; unscored ones are left out. */
  const days = whoopDays({
    recovery: [{ sleep_id: "a", score_state: "SCORED", score: { recovery_score: 31, hrv_rmssd_milli: 41.6, resting_heart_rate: 58 } }, { sleep_id: "b", score_state: "PENDING_SCORE" }],
    sleep: [{ id: "a", end: "2026-12-28T14:30:00Z", timezone_offset: "-08:00", score: { stage_summary: { total_light_sleep_time_milli: 3600000, total_slow_wave_sleep_time_milli: 3600000, total_rem_sleep_time_milli: 3600000 } } }],
  });
  assert.deepEqual(days, [{ day: "2026-12-28", score: 31, label: "Red", low: [], sleepSeconds: 10800, sleepScore: null, hrv: 42, restingHr: 58 }]);
  /* A session's heart rate from the WHOOP workout over most of it: hard is zones 4 and 5. */
  const ws = whoopWorkouts([{ id: "w", start: "2026-12-27T17:02:00Z", end: "2026-12-27T17:58:00Z", timezone_offset: "-08:00", sport_name: "weightlifting", score_state: "SCORED",
    score: { strain: 12.43, average_heart_rate: 128, max_heart_rate: 168, kilojoule: 1300, zone_durations: { zone_four_milli: 660000, zone_five_milli: 300000 } } }]);
  assert.equal(ws[0].activity, "Weightlifting"); assert.equal(ws[0].calories, 311); assert.equal(ws[0].intensity, "strain 12.4");
  const t0 = Date.parse("2026-12-27T17:00:00Z");
  assert.deepEqual(whoopSessionHeart(ws, t0, t0 + 3600e3), { samples: null, avg: 128, peak: 168, hardMinutes: 16, strain: 12.4, zones: [0, 0, 0, 0, 660000, 300000], workoutId: "w", points: [] });
  assert.equal(whoopSessionHeart(ws, t0 + 5 * 3600e3, t0 + 6 * 3600e3), null, "no workout over it");
  /* Fitbit: no score; the night's HRV, resting heart rate and sleep by its local wake day. */
  const f = fitbitDays({
    resting: [{ dailyRestingHeartRate: { date: { year: 2026, month: 12, day: 28 }, beatsPerMinute: "57" } }],
    hrv: [{ dailyHeartRateVariability: { date: { year: 2026, month: 12, day: 28 }, averageHeartRateVariabilityMilliseconds: 41.4 } }],
    sleep: [{ sleep: { interval: { endTime: "2026-12-28T14:25:00Z", endUtcOffset: "-28800s" }, metadata: { mainSleep: true }, summary: { minutesAsleep: "425" } } }],
  });
  assert.deepEqual(f, [{ day: "2026-12-28", score: null, label: "", low: [], sleepSeconds: 25500, sleepScore: null, hrv: 41, restingHr: 57 }]);
  assert.equal(nightLine(f[0], sleepWords), "HRV 41 ms · resting 57 · slept 7h 05m");
  assert.deepEqual(fitbitSamples([{ heartRate: { sampleTime: { physicalTime: "2026-12-28T17:00:00Z" }, beatsPerMinute: "72" } }]), [{ timestamp: "2026-12-28T17:00:00Z", bpm: 72 }]);
  assert.equal(fitbitWorkouts([{ name: "e", exercise: { interval: { startTime: "2026-12-27T17:00:00Z", endTime: "2026-12-27T18:00:00Z" }, exerciseType: "WEIGHTLIFTING", metricsSummary: { caloriesKcal: 310 } } }])[0].activity, "Strength training");
});

let svc, studio, server, base, dir, log = "";
before(async () => {
  svc = await fakeTrackers();
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-trackers-"));
  const port = 6000 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: base, NODE_ENV: "test", COACH_LINK_SECRET: SECRET,
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", OURA_SANDBOX: "",
      OURA_CLIENT_ID: "oura-id", OURA_CLIENT_SECRET: "oura-secret", OURA_AUTH_ORIGIN: "http://127.0.0.1:9", OURA_API_ORIGIN: "http://127.0.0.1:9",
      COACH_TRACKERS: "oura,whoop,fitbit", WHOOP_CLIENT_ID: "whoop-id", WHOOP_CLIENT_SECRET: "whoop-secret", WHOOP_AUTH_ORIGIN: svc.url, WHOOP_API_ORIGIN: svc.url,
      FITBIT_CLIENT_ID: "google-id", FITBIT_CLIENT_SECRET: "google-secret", GOOGLE_AUTH_ORIGIN: svc.url, GOOGLE_TOKEN_ORIGIN: svc.url, GOOGLE_HEALTH_ORIGIN: svc.url },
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
const tz = "tz=America%2FLos_Angeles";

test("a client connects WHOOP from /me: recovery, a session's strain and zones, their workouts", async () => {
  assert.equal((await call("trainer", "POST", "/auth/signup", { name: "Casey Lane", email: "casey.trk@example.test", password: "goodpassword", country: "US" })).status, 200);
  clientId = (await call("trainer", "POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery.trk@example.test", phone: "415-555-0170", dateOfBirth: "1990-03-15" })).body.clientId;
  await call("client", "POST", "/me/code", { email: "avery.trk@example.test", channel: "email" });
  assert.equal((await call("client", "POST", "/me/verify", { email: "avery.trk@example.test", code: await codeFor("avery.trk@example.test") })).status, 200);
  let me = await call("client", "GET", `/me/tracker?${tz}`);
  assert.deepEqual([me.body.configured, me.body.connected, me.body.kinds], [true, false, ["oura", "whoop", "fitbit"]]);

  const start = await call("client", "POST", "/me/tracker/connect", { kind: "whoop" });
  const u = new URL(start.body.url);
  assert.equal(u.origin + u.pathname, `${svc.url}/oauth/oauth2/auth`);
  assert.equal(u.searchParams.get("scope"), "read:recovery read:sleep read:workout read:body_measurement offline");
  assert.match(start.body.url, /scope=read%3Arecovery%20/, "spaces as %20");
  assert.equal(u.searchParams.get("redirect_uri"), `${base}/api/whoop/callback`);
  assert.ok(u.searchParams.get("state").length >= 8, "WHOOP wants a state of eight or more");
  assert.equal(await through(start.body.url), "/me?oura=connected&kind=whoop");
  assert.equal(svc.seen.find(x => x.path === "/oauth/oauth2/token").form.client_secret, "whoop-secret", "the secret only server to server");
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  const row = db.prepare("SELECT * FROM coach_tracker_keys WHERE client_id = ?").get(clientId);
  assert.equal(row.kind, "whoop"); assert.ok(row.access_token.startsWith("v1.") && !row.access_token.includes("w-access"), "kept sealed");
  db.close();

  /* A session logged five days ago, matched to WHOOP's workout that day. */
  const program = (await call("trainer", "POST", "/programs/build", { clientId, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "beginner", name: "Strap block" })).body;
  const d = program.days[0];
  assert.equal((await call("client", "POST", "/me/sessions", { programId: program.id, dayId: d.id, doneOn: day(5), units: "imperial", entries: [{ peId: d.exercises[0].id, done: true }] })).status, 200);

  const r = await call("trainer", "GET", `/clients/${clientId}/tracker?${tz}`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.connected, r.body.tracker], [true, "whoop"]);
  assert.deepEqual([r.body.readiness[0].day, r.body.readiness[0].score, r.body.readiness[0].label, r.body.readiness[0].hrv, r.body.readiness[0].restingHr], [day(0), 31, "Red", 48, 55]);
  assert.equal(r.body.maxHr, 190, "WHOOP's own maximum, before 220 less their age");
  assert.deepEqual(r.body.workouts.map(w => w.activity), ["Running", "Weightlifting"], "both pages, newest first");
  assert.equal(r.body.sessions.length, 1, JSON.stringify(r.body.sessions));
  assert.deepEqual([r.body.sessions[0].heart.avg, r.body.sessions[0].heart.peak, r.body.sessions[0].heart.hardMinutes, r.body.sessions[0].heart.strain], [128, 168, 16, 12.4]);
  assert.match(r.body.sessions[0].label, /weightlifting on WHOOP/);
  /* The Clients list. */
  const today = await call("trainer", "GET", `/trackers/today?clients=${clientId}&${tz}`);
  assert.deepEqual([today.body.readiness[clientId].score, today.body.readiness[clientId].tracker], [31, "whoop"]);
  /* Studio, around that session: recovery before, WHOOP's workout after, no 15-minute drop. */
  const s = await link({ clientId, date: day(5), start: 1020, duration: 60, tz: "UTC" });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.deepEqual([s.body.tracker, s.body.scoreName, s.body.before.score > 0], ["whoop", "Recovery", true]);
  assert.deepEqual([s.body.after.heart.avg, s.body.after.heart.strain, s.body.after.heart.samples, s.body.after.recovery, s.body.after.waiting], [128, 12.4, null, null, false]);
  assert.equal(s.body.after.heart.zones.length, 6);
});

test("WHOOP's renewal key used once: two at once share one renewal", async () => {
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare("UPDATE coach_tracker_keys SET expires_at = ? WHERE client_id = ?").run("2000-01-01T00:00:00.000Z", clientId);
  db.close();
  const [a, b] = await Promise.all([call("trainer", "GET", `/clients/${clientId}/tracker?tz=UTC`), call("client", "GET", "/me/tracker?tz=Asia%2FManila")]);
  assert.deepEqual([a.body.connected, b.body.connected], [true, true], JSON.stringify([a.body.dropped, b.body.dropped]));
  assert.equal(svc.seen.filter(x => x.path === "/oauth/oauth2/token" && x.form.grant_type === "refresh_token").length, 1);
  assert.equal(svc.seen.find(x => x.form.grant_type === "refresh_token").form.scope, "offline", "WHOOP asks for offline again");
});

test("a Fitbit beside WHOOP, then WHOOP disconnected on its own; no score, the night instead; heart rate a second", async () => {
  const start = await call("client", "POST", "/me/tracker/connect", { kind: "fitbit" });
  const u = new URL(start.body.url);
  assert.equal(u.origin + u.pathname, `${svc.url}/o/oauth2/v2/auth`);
  assert.deepEqual([u.searchParams.get("access_type"), u.searchParams.get("prompt"), u.searchParams.get("redirect_uri")], ["offline", "consent", `${base}/api/fitbit/callback`]);
  assert.match(u.searchParams.get("scope"), /googlehealth\.health_metrics_and_measurements\.readonly .*googlehealth\.sleep\.readonly/);
  assert.equal(await through(start.body.url), "/me?oura=connected&kind=fitbit");
  /* Both kept since 2 Jan 2027 (several at once): WHOOP, connected first, gives the mornings. */
  const both = await call("client", "GET", `/me/tracker?${tz}`);
  assert.deepEqual([both.body.trackers.map(t => t.kind), both.body.morningsFrom, both.body.workoutsFrom], [["whoop", "fitbit"], "whoop", "whoop"]);
  assert.ok(!svc.revoked.some(x => x.kind === "whoop"), "WHOOP kept");
  /* Their choice: mornings from the Fitbit; a tracker not connected can't be chosen; null is Coach's choice again. */
  const chose = await call("client", "PUT", "/me/tracker/use", { mornings: "fitbit" });
  assert.deepEqual([chose.status, chose.body.morningsFrom, chose.body.workoutsFrom], [200, "fitbit", "whoop"]);
  const mixed = await call("client", "GET", `/me/tracker?${tz}`);
  assert.equal(mixed.body.readiness[0].tracker, "fitbit", "each morning says where it came from");
  assert.equal((await call("client", "PUT", "/me/tracker/use", { workouts: "garmin" })).status, 400);
  assert.equal((await call("trainer", "PUT", "/me/tracker/use", { mornings: null })).status, 401, "theirs to choose, not the trainer's");
  assert.equal((await call("client", "PUT", "/me/tracker/use", { mornings: null })).body.morningsFrom, "whoop");
  const off = await call("client", "DELETE", "/me/tracker?kind=whoop");
  assert.deepEqual([off.status, off.body.connected], [200, true], "the Fitbit still connected");
  assert.ok(svc.revoked.some(x => x.kind === "whoop"), "WHOOP told to forget Coach's key");
  const r = await call("trainer", "GET", `/clients/${clientId}/tracker?${tz}`);
  assert.deepEqual([r.body.connected, r.body.tracker], [true, "fitbit"]);
  assert.deepEqual([r.body.readiness[0].day, r.body.readiness[0].score, r.body.readiness[0].hrv, r.body.readiness[0].restingHr, r.body.readiness[0].sleepSeconds], [day(0), null, 41, 57, 25500]);
  assert.equal(r.body.sessions.length, 1);
  assert.ok(r.body.sessions[0].heart.avg > 100 && r.body.sessions[0].heart.peak > 150 && r.body.sessions[0].heart.hardMinutes > 0, JSON.stringify(r.body.sessions[0].heart));
  assert.ok(r.body.sessions[0].points.length > 10, "a line of readings");
  const hr = svc.seen.filter(x => x.path.endsWith("/heart-rate/dataPoints")).at(-1);
  assert.match(hr.query.filter, /^heart_rate\.sample_time\.physical_time >= "\S+Z" AND heart_rate\.sample_time\.physical_time < "\S+Z"$/);
  assert.equal(hr.query.pageSize, "10000");
  const today = await call("trainer", "GET", `/trackers/today?clients=${clientId}&${tz}`);
  assert.deepEqual([today.body.readiness[clientId].score, today.body.readiness[clientId].hrv, today.body.readiness[clientId].tracker], [null, 41, "fitbit"]);
  const s = await link({ clientId, date: day(5), start: 1020, duration: 60, tz: "UTC", dateOfBirth: "1990-03-15" });
  assert.deepEqual([s.body.tracker, s.body.scoreName, s.body.before.score, s.body.before.hrv], ["fitbit", null, null, 41 + 5]);
  assert.ok(s.body.after.recovery.drop > 0, JSON.stringify(s.body.after));
});

test("Google keeps its renewal key: a renewal sends none and the one kept goes on", async () => {
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare("UPDATE coach_tracker_keys SET expires_at = ? WHERE client_id = ?").run("2000-01-01T00:00:00.000Z", clientId);
  db.close();
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/tracker?tz=Europe%2FLondon`)).body.connected, true);
  const db2 = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db2.prepare("UPDATE coach_tracker_keys SET expires_at = ? WHERE client_id = ?").run("2000-01-01T00:00:00.000Z", clientId);
  db2.close();
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/tracker?tz=Asia%2FTokyo`)).body.connected, true, "renewed twice with the same key");
  assert.equal(svc.seen.filter(x => x.path === "/token" && x.form.refresh_token === "g-refresh-1").length, 2);
});

test("refused: Google Health not linked, a kind unticked; then disconnecting revokes at Google", async () => {
  svc.opts.notLinked = true;
  assert.equal(await through((await call("client", "POST", "/me/tracker/connect", { kind: "fitbit" })).body.url), "/me?oura=notlinked&kind=fitbit");
  svc.opts.notLinked = false;
  svc.opts.googleScope = "https://www.googleapis.com/auth/googlehealth.sleep.readonly";
  assert.match(await through((await call("client", "POST", "/me/tracker/connect", { kind: "fitbit" })).body.url), /^\/me\?oura=scopes&kind=fitbit&said=/);
  delete svc.opts.googleScope;
  assert.equal((await call("client", "GET", "/me/tracker")).body.connected, true, "the Fitbit connected before is still kept");
  assert.equal((await call("client", "POST", "/me/tracker/connect", { kind: "garmin" })).status, 503);
  assert.equal((await call("client", "DELETE", "/me/tracker")).status, 200);
  assert.ok(svc.revoked.some(x => x.kind === "google" && x.token === "g-refresh-1"));
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/tracker`)).body.connected, false);
});

test("the trainer's link: the client picks WHOOP on it; spent once it worked", async () => {
  const l = await call("trainer", "POST", `/clients/${clientId}/tracker/link`);
  const t = new URL(l.body.url).searchParams.get("t");
  const info = await call("client", "GET", `/tracker/link?t=${t}`);
  assert.deepEqual([info.body.trainerName, info.body.kinds], ["Casey Lane", ["oura", "whoop", "fitbit"]]);
  const go = await call("client", "POST", "/tracker/link/start", { t, kind: "whoop" });
  assert.equal(await through(go.body.url), "/oura?oura=connected&kind=whoop");
  assert.equal((await call("client", "GET", `/tracker/link?t=${t}`)).status, 404, "spent");
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/tracker?${tz}`)).body.via, "link");
});

test("WHOOP refusing every key: renewed once, then dropped and the reason said", async () => {
  svc.opts.whoopRefuse = "all";
  /* Another zone: other days, so not the ten minutes kept in memory. */
  const r = await call("trainer", "GET", `/clients/${clientId}/tracker?tz=Pacific%2FAuckland`);
  assert.equal(r.body.connected, false);
  assert.equal(r.body.dropped.kind, "whoop");
  assert.match(r.body.dropped.reason, /WHOOP refused/);
  svc.opts.whoopRefuse = "";
});

/* For now only Oura (Glenn, 29 Dec 2026: "just show Oura.. not Whoop"): a second Coach with WHOOP's and Google's keys
   set but no COACH_TRACKERS offers Oura alone, and won't start a WHOOP connection. */
test("only Oura offered by default, even with WHOOP's and Google's keys set", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "coach-trackers-off-"));
  const port = 6100 + Math.floor(Math.random() * 90), b2 = `http://127.0.0.1:${port}`;
  const env = { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(d, "coach.sqlite"), COACH_FILES_DIR: path.join(d, "files"),
    STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: b2, NODE_ENV: "test", COACH_LINK_SECRET: SECRET,
    MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", OURA_SANDBOX: "",
    OURA_CLIENT_ID: "oura-id", OURA_CLIENT_SECRET: "oura-secret", OURA_AUTH_ORIGIN: "http://127.0.0.1:9", OURA_API_ORIGIN: "http://127.0.0.1:9",
    WHOOP_CLIENT_ID: "whoop-id", WHOOP_CLIENT_SECRET: "whoop-secret", WHOOP_AUTH_ORIGIN: svc.url, WHOOP_API_ORIGIN: svc.url,
    FITBIT_CLIENT_ID: "google-id", FITBIT_CLIENT_SECRET: "google-secret", GOOGLE_AUTH_ORIGIN: svc.url, GOOGLE_TOKEN_ORIGIN: svc.url, GOOGLE_HEALTH_ORIGIN: svc.url };
  delete env.COACH_TRACKERS;
  const s2 = spawn(process.execPath, ["server/index.js"], { cwd: ROOT, stdio: "ignore", env });
  try {
    for (let i = 0; i < 200; i++) { try { if ((await fetch(`${b2}/api/health`)).ok) break; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 150)); }
    let cookie = "";
    const ask = async (method, route, body) => {
      const r = await fetch(`${b2}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
      for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };
    await ask("POST", "/auth/signup", { name: "Robin Hale", email: "robin.off@example.test", password: "goodpassword", country: "US" });
    const id = (await ask("POST", "/clients", { firstName: "Lee", lastName: "Fox", email: "lee.off@example.test", phone: "415-555-0190" })).body.clientId;
    assert.deepEqual((await ask("GET", `/clients/${id}/tracker?tz=America/Los_Angeles`)).body.kinds, ["oura"]);
    const t = new URL((await ask("POST", `/clients/${id}/tracker/link`)).body.url).searchParams.get("t");
    cookie = "";
    assert.deepEqual((await ask("GET", `/tracker/link?t=${t}`)).body.kinds, ["oura"]);
    assert.equal((await ask("POST", "/tracker/link/start", { t, kind: "whoop" })).status, 503);
    assert.equal((await ask("POST", "/tracker/link/start", { t, kind: "fitbit" })).status, 503);
  } finally { s2.kill(); }
});
