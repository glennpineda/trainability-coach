import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { scopesOf } from "../server/oura.js";
import { readinessDays, sessionHeart, utcOf, labelOf, maxHrOf, readinessLine, workoutsOf } from "../src/lib/oura.js";
import { fakeOura } from "./fake-oura.mjs";

/*
 * A client's Oura ring (Glenn, 28 Dec 2026: "All three", "From their /me page", "All their trainers", "Studio
 * prompt too"): the words Coach makes of it, then through the real server against a stand-in Oura (never the real
 * one): connecting from /me and by a link, what a trainer and the client see, refreshing a key, refusals, and
 * disconnecting.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
/* Days in the tests' zone, as the stand-in Oura and Coach count them. */
const day = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(Date.now() - n * 864e5));

test("readiness, a session's heart rate, time zones and Oura's words", () => {
  assert.deepEqual([labelOf(90), labelOf(85), labelOf(84), labelOf(70), labelOf(65), labelOf(59)], ["Optimal", "Optimal", "Good", "Good", "Fair", "Pay attention"]);
  const days = readinessDays({
    readiness: [{ day: "2026-12-27", score: 80, contributors: {} }, { day: "2026-12-28", score: 58, contributors: { previous_night: 52, hrv_balance: 61, resting_heart_rate: 88, sleep_regularity: null } }],
    dailySleep: [{ day: "2026-12-28", score: 61 }],
    sleep: [{ day: "2026-12-28", type: "rest", total_sleep_duration: 1800 }, { day: "2026-12-28", type: "long_sleep", total_sleep_duration: 20400, average_hrv: 38, lowest_heart_rate: 54 }],
  });
  assert.equal(days[0].day, "2026-12-28", "newest first");
  assert.deepEqual(days[0].low, ["last night's sleep", "HRV balance"], "under 70, lowest first");
  assert.equal(days[0].sleepSeconds, 20400, "the night's main sleep, not a nap");
  assert.equal(readinessLine(days[0]), "Readiness 58 · Pay attention · last night's sleep, HRV balance low · slept 5h 40m");
  /* 9 AM in Los Angeles in winter and summer, and in Manila. */
  assert.equal(new Date(utcOf("2026-12-28", 540)).toISOString(), "2026-12-28T17:00:00.000Z");
  assert.equal(new Date(utcOf("2026-07-01", 540)).toISOString(), "2026-07-01T16:00:00.000Z");
  assert.equal(new Date(utcOf("2026-12-28", 540, "Asia/Manila")).toISOString(), "2026-12-28T01:00:00.000Z");
  assert.equal(maxHrOf("1990-03-15", "2026-12-28"), 184);
  assert.equal(maxHrOf("1990-12-29", "2026-12-28"), 185, "not yet their birthday");
  assert.equal(maxHrOf(""), null);
  /* Samples every five minutes; only those in the session count; hard is 80% of 184 (147) and up. */
  const t0 = Date.parse("2026-12-28T17:00:00Z");
  const samples = [[-10, 70], [0, 100], [5, 150], [10, 160], [15, 120], [20, 148], [70, 60]].map(([m, bpm]) => ({ timestamp: new Date(t0 + m * 60000).toISOString(), bpm }));
  const h = sessionHeart(samples, t0, t0 + 25 * 60000, 184);
  assert.deepEqual({ ...h, points: undefined }, { samples: 5, avg: 136, peak: 160, hardMinutes: 15, points: undefined });
  assert.equal(sessionHeart(samples, t0 + 30 * 60000, t0 + 60 * 60000, 184), null, "none in it");
  assert.equal(sessionHeart(samples, t0, t0 + 25 * 60000, null).hardMinutes, null, "no birthday, no minutes hard");
  assert.equal(workoutsOf([{ id: "a", day: "2026-12-27", activity: "strength_training", start_datetime: "2026-12-27T17:00:00Z", end_datetime: "2026-12-27T18:00:00Z", label: "None" }])[0].activity, "Strength training");
});

let ouraSvc, studio, claude, server, base, dir, log = "";
const asked = [];
before(async () => {
  ouraSvc = await fakeOura();
  /* A stand-in Claude for Billy: asks for client_progress once, then answers. */
  claude = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      let body = ""; req.on("data", d => { body += d; });
      req.on("end", () => {
        const b = JSON.parse(body); asked.push(b);
        const done = b.messages.some(x => Array.isArray(x.content) && x.content.some(c => c.type === "tool_result"));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "stand-in", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
          ...(done ? { stop_reason: "end_turn", content: [{ type: "text", text: "Avery is doing well." }] }
            : { stop_reason: "tool_use", content: [{ type: "tool_use", id: "tu1", name: "client_progress", input: { client: "Avery" } }] }) }));
      });
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-oura-"));
  const port = 5900 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: base, NODE_ENV: "test", COACH_LINK_SECRET: "oura-test-secret-0123456789abcdef",
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", OURA_SANDBOX: "",
      OURA_CLIENT_ID: "oura-id", OURA_CLIENT_SECRET: "oura-secret", OURA_AUTH_ORIGIN: ouraSvc.url, OURA_API_ORIGIN: ouraSvc.url,
      STUDIO_PRIVACY_URL: "https://studio.example.test/privacy", STUDIO_TERMS_URL: "",
      ANTHROPIC_API_KEY: "sk-test-stand-in", ASSISTANT_API_BASE: claude.url },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await claude?.close(); await studio?.close(); await ouraSvc?.close(); });

const jar = { trainer: "", other: "", client: "" };
const call = async (who, method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, redirect: "manual", headers: { "Content-Type": "application/json", ...(jar[who] ? { Cookie: jar[who] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) {
    if (c.startsWith("cx_session=") && who !== "client") jar[who] = c.split(";")[0];
    if (c.startsWith("cx_client=")) jar.client = c.split(";")[0];
  }
  return { status: r.status, location: r.headers.get("location"), body: await r.json().catch(() => ({})) };
};
/* Oura's page agreed to (the stand-in sends straight back), then Coach's callback: where it lands. */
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
let clientId;
const tz = "tz=America%2FLos_Angeles";

test("a client connects their ring from /me; their trainer sees it", async () => {
  assert.equal((await call("trainer", "POST", "/auth/signup", { name: "Casey Lane", email: "casey.oura@example.test", password: "goodpassword", country: "US" })).status, 200);
  clientId = (await call("trainer", "POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery.oura@example.test", phone: "415-555-0160", dateOfBirth: "1990-03-15" })).body.clientId;
  let r = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.configured, r.body.connected, r.body.studioClient], [true, false, false]);

  await call("client", "POST", "/me/code", { email: "avery.oura@example.test", channel: "email" });
  const v = await call("client", "POST", "/me/verify", { email: "avery.oura@example.test", code: await codeFor("avery.oura@example.test") });
  assert.equal(v.status, 200, JSON.stringify(v.body));
  assert.equal((await call("client", "GET", "/me/oura")).body.connected, false);
  const start = await call("client", "POST", "/me/oura/connect");
  const u = new URL(start.body.url);
  assert.equal(u.origin + u.pathname, `${ouraSvc.url}/oauth/authorize`);
  assert.equal(u.searchParams.get("client_id"), "oura-id");
  assert.equal(u.searchParams.get("scope"), "daily heartrate workout");
  assert.match(start.body.url, /[?&]scope=daily%20heartrate%20workout(&|$)/, "spaces as %20, never +");
  assert.equal(u.searchParams.get("redirect_uri"), `${base}/api/oura/callback`);
  assert.equal(await through(start.body.url), "/me?oura=connected&kind=oura");
  const token = ouraSvc.seen.find(s => s.path === "/oauth/token");
  assert.equal(token.form.client_secret, "oura-secret", "the app's secret goes only to Oura, from the server");
  /* Only the keys are kept, sealed. */
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  const row = db.prepare("SELECT * FROM coach_oura WHERE client_id = ?").get(clientId);
  assert.ok(row.access_token.startsWith("v1.") && !row.access_token.includes("access-1"));
  db.close();

  r = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  assert.equal(r.body.connected, true);
  assert.equal(r.body.readiness[0].score, 58);
  assert.equal(r.body.readiness[0].label, "Pay attention");
  assert.deepEqual(r.body.readiness[0].low, ["last night's sleep", "HRV balance"]);
  assert.equal(r.body.readiness[0].sleepSeconds, 20400);
  assert.equal(r.body.workouts.length, 3);
  assert.equal(r.body.maxHr, 220 - (Number(day(0).slice(0, 4)) - 1990 - (day(0).slice(5) < "03-15" ? 1 : 0)));
  /* The client sees their own. */
  r = await call("client", "GET", "/me/oura");
  assert.equal(r.body.connected, true); assert.equal(r.body.readiness[0].score, 58);
  /* This morning's readiness for the Clients list. */
  r = await call("trainer", "GET", `/oura/readiness?clients=${clientId},cli000nope000&${tz}`);
  assert.deepEqual(Object.keys(r.body.readiness), [clientId]);
  assert.equal(r.body.readiness[clientId].score, 58);
});

/* A workout's summary (Glenn, 31 Dec 2026): the ring's heart rate over a workout just ended, for the trainer and on /me. */
test("a workout just ended: the ring's heart rate over it, for its summary", async () => {
  const end = Date.now() - 60000, start = end - 50 * 60000;
  const r = await call("trainer", "GET", `/clients/${clientId}/tracker/session?start=${start}&end=${end}&${tz}`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.connected, r.body.tracker], [true, "oura"]);
  assert.ok(r.body.after.heart.peak >= r.body.after.heart.avg && r.body.after.heart.avg > 0, JSON.stringify(r.body.after));
  assert.ok(Number.isInteger(r.body.after.heart.hardMinutes), "with their age, minutes hard");
  const mine = await call("client", "GET", `/me/tracker/session?start=${start}&end=${end}&${tz}`);
  assert.equal(mine.body.after.heart.avg, r.body.after.heart.avg);
  assert.equal(mine.body.after.heart.hardMinutes, r.body.after.heart.hardMinutes, "their date of birth on /me too");
  /* Not a workout to come, nor one longer than ten hours; nobody else's client. */
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/tracker/session?start=${start}&end=${Date.now() + 3600000}`)).status, 400);
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/tracker/session?start=${end - 11 * 3600000}&end=${end}`)).status, 400);
  assert.notEqual((await call("trainer", "GET", `/clients/cli000nope000/tracker/session?start=${start}&end=${end}`)).status, 200);
});

/* Oura's API agreement, 4(d): its data is never given to an AI model (Glenn, 29 Dec 2026: "Yes take Oura out of
   Billy"). With Avery's ring connected, Billy's client_progress carries nothing of it, and Oura isn't asked. */
test("Billy never gets the ring: nothing of Oura in client_progress, and Oura not asked", async () => {
  const reads = ouraSvc.seen.length;
  const r = await call("trainer", "POST", "/assistant", { messages: [{ role: "user", content: "How is Avery doing?" }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const result = asked.at(-1).messages.flatMap(m => (Array.isArray(m.content) ? m.content : [])).find(c => c.type === "tool_result");
  assert.ok(result, "client_progress answered");
  const text = JSON.stringify(result.content);
  assert.match(text, /Avery/);
  assert.doesNotMatch(text, /tracker|Readiness|readiness|heart rate|Oura/i);
  assert.equal(ouraSvc.seen.length, reads, "Oura not asked for Billy");
  assert.match(JSON.stringify(asked.at(-1).tools.find(t => t.name === "client_progress")), /never their health tracker/);
});

test("a session logged on a day the ring recorded a workout gets its heart rate", async () => {
  const program = (await call("trainer", "POST", "/programs/build", { clientId, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "beginner", name: "Ring block" })).body;
  const d = program.days[0];
  const logged = await call("client", "POST", "/me/sessions", { programId: program.id, dayId: d.id, doneOn: day(5), units: "imperial", entries: [{ peId: d.exercises[0].id, done: true }] });
  assert.equal(logged.status, 200, JSON.stringify(logged.body));
  const r = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  assert.equal(r.body.sessions.length, 1, JSON.stringify(r.body.sessions));
  const s = r.body.sessions[0];
  assert.equal(s.day, day(5));
  assert.match(s.label, /strength training on the ring/);
  assert.ok(s.heart.avg > 100 && s.heart.peak > 150, JSON.stringify(s.heart));
  assert.ok(s.heart.hardMinutes > 0);
  assert.ok(s.points.length >= 12, "a sample every five minutes across the hour");
  const hr = ouraSvc.seen.filter(x => x.path === "/v2/usercollection/heartrate").at(-1);
  assert.equal(hr.query.start_datetime, `${day(5)}T16:55:00.000Z`, "from five minutes before");
  /* The ring's workout matched to it (Glenn, 2 Jan 2027), shown on it and not again under their own workouts. */
  assert.deepEqual(s.workout, { id: "w3", activity: "Strength training", minutes: 60, intensity: "hard", calories: 300, tracker: "oura" });
  assert.equal(r.body.workouts.find(w => w.id === "w3").sessionKey, s.key);
  /* A session logged with its own times (the log's Started and Ended, their time zone) matches by them: the ride
     at 6:05 in Los Angeles, logged 6:00 to 7:00 (Log it as a session fills these in). */
  const ride = await call("client", "POST", "/me/sessions", { programId: program.id, dayId: d.id, doneOn: day(1), units: "imperial", details: { start: "06:00", end: "07:00" }, entries: [{ peId: d.exercises[0].id, done: true }] });
  assert.equal(ride.status, 200, JSON.stringify(ride.body));
  const again = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  const mine = await call("client", "GET", `/me/tracker?${tz}`);
  for (const got of [again.body, mine.body]) {
    assert.equal(got.sessions.length, 2, JSON.stringify(got.sessions));
    const one = got.sessions.find(x => x.day === day(1));
    assert.equal(one.start, `${day(1)}T14:00:00.000Z`);
    assert.equal(one.workout.id, "w1");
    assert.equal(one.label, d.name);
    assert.deepEqual(got.workouts.filter(w => !w.sessionKey).map(w => w.id), ["w2"], "only the dog walk left as their own");
  }
});

test("another trainer can't read it; a key that ran out is refreshed; a lapsed membership is said", async () => {
  await call("other", "POST", "/auth/signup", { name: "Sam Lee", email: "sam.oura@example.test", password: "goodpassword", country: "US" });
  assert.equal((await call("other", "GET", `/clients/${clientId}/oura?${tz}`)).status, 404);
  assert.equal((await call("other", "POST", `/clients/${clientId}/oura/link`)).status, 404);
  assert.equal((await call("other", "DELETE", `/clients/${clientId}/oura`)).status, 404);
  /* Ran out: the refresh key is used, the new pair kept, and Oura asked afresh with it, not from the cache;
     and when Oura says the membership has ended (403), that is what is said. */
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare("UPDATE coach_oura SET expires_at = ? WHERE client_id = ?").run("2000-01-01T00:00:00.000Z", clientId);
  db.close();
  ouraSvc.set({ status: 403 });
  const r = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  ouraSvc.set({ status: 0 });
  const refresh = ouraSvc.seen.filter(s => s.path === "/oauth/token").at(-1);
  assert.equal(refresh.form.grant_type, "refresh_token");
  assert.equal(refresh.form.refresh_token, "refresh-1");
  assert.equal(ouraSvc.seen.at(-1).auth, "Bearer access-2");
  assert.equal(r.body.membership, false);
});

test("disconnecting from /me deletes the key and tells Oura", async () => {
  const r = await call("client", "DELETE", "/me/oura");
  assert.equal(r.body.connected, false);
  assert.ok(ouraSvc.seen.some(s => s.path === "/oauth/revoke" && s.query.access_token === "access-2"));
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`)).body.connected, false);
});

test("refused on Oura's page, or with a kind unticked: not connected, and said", async () => {
  ouraSvc.set({ deny: true });
  assert.equal(await through((await call("client", "POST", "/me/oura/connect")).body.url), "/me?oura=denied&kind=oura");
  ouraSvc.set({ deny: false, scope: "daily workout" });
  assert.equal(await through((await call("client", "POST", "/me/oura/connect")).body.url), "/me?oura=scopes&kind=oura&said=daily%20workout");
  ouraSvc.set({ scope: "" });
  assert.equal((await call("client", "GET", "/me/oura")).body.connected, false);
  /* An old or made-up state. */
  const b = await fetch(`${base}/api/oura/callback?code=code-123&state=nope`, { redirect: "manual" });
  assert.equal(b.headers.get("location"), "/me?oura=expired&kind=oura");
});

test("a link the trainer sends: who it is from, connected once, then spent", async () => {
  const made = await call("trainer", "POST", `/clients/${clientId}/oura/link`);
  assert.equal(made.status, 200); assert.equal(made.body.days, 7);
  const t = new URL(made.body.url).searchParams.get("t");
  assert.equal(new URL(made.body.url).pathname, "/oura");
  const info = await call("client", "GET", `/oura/link?t=${t}`);
  assert.equal(info.body.trainerName, "Casey Lane");
  const start = await call("client", "POST", "/oura/link/start", { t });
  assert.equal(await through(start.body.url), "/oura?oura=connected&kind=oura");
  const r = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  assert.equal(r.body.connected, true); assert.equal(r.body.via, "link");
  assert.equal((await call("client", "GET", `/oura/link?t=${t}`)).status, 404, "spent");
  assert.equal((await call("client", "POST", "/oura/link/start", { t })).status, 404);
  assert.equal((await call("client", "GET", "/oura/link?t=made-up")).status, 404);
  /* And their trainer may stop it. */
  assert.equal((await call("trainer", "DELETE", `/clients/${clientId}/oura`)).body.connected, false);
});

test("Studio's own member page hands a member over with a signed ticket (Studio prompt 11)", async () => {
  const { createHmac } = await import("node:crypto");
  const secret = "oura-test-secret-0123456789abcdef";
  const ticket = (body, how = "hex", key = secret) => {
    const b = Buffer.from(JSON.stringify(body)).toString("base64url");
    return `${b}.${createHmac("sha256", key).update(b).digest(how)}`;
  };
  const open = async (t) => (await fetch(`${base}/oura/studio?ticket=${encodeURIComponent(t)}`, { redirect: "manual" })).headers.get("location");
  const soon = Math.floor(Date.now() / 1000) + 600;
  /* Refused: a wrong key, run out, too far ahead, no client, made up. */
  for (const t of [ticket({ clientId, exp: soon }, "hex", "not-the-secret"), ticket({ clientId, exp: soon - 1200 }), ticket({ clientId, exp: soon + 3600 }), ticket({ exp: soon }), "made-up"]) {
    assert.equal(await open(t), "/oura?bad=studio&from=studio");
  }
  /* Good, in seconds or milliseconds, hex or base64url: on to the link page, which knows it is Studio's. */
  assert.match(await open(ticket({ clientId, exp: soon * 1000 }, "base64url")), /^\/oura\?t=[^&]+&from=studio$/);
  const to = await open(ticket({ clientId, exp: soon }));
  const t = new URL(to, base).searchParams.get("t");
  const info = await call("client", "GET", `/oura/link?t=${t}`);
  assert.equal(info.body.studio, true);
  assert.equal(info.body.trainerName, "");
  const start = await call("client", "POST", "/oura/link/start", { t });
  assert.equal(await through(start.body.url), "/oura?oura=connected&kind=oura&from=studio");
  assert.equal((await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`)).body.connected, true);
  assert.equal((await call("client", "GET", `/oura/link?t=${t}`)).status, 404, "spent");
  assert.equal((await call("trainer", "DELETE", `/clients/${clientId}/oura`)).body.connected, false);
});

test("/privacy and /terms send people on to Studio's, where set (for Oura's app form)", async () => {
  const p = await fetch(`${base}/privacy`, { redirect: "manual" });
  assert.equal(p.status, 302); assert.equal(p.headers.get("location"), "https://studio.example.test/privacy");
  const t = await fetch(`${base}/terms`, { redirect: "manual" });
  assert.equal(t.status, 404);
  assert.match(await t.text(), /terms of service isn't set up/);
});

test("Oura refusing the key: renewed once and read again; refused again, dropped and the reason said", async () => {
  /* A Coach-kept client connects again from /me. */
  assert.equal(await through((await call("client", "POST", "/me/oura/connect")).body.url), "/me?oura=connected&kind=oura");
  ouraSvc.set({ refuse: "old" });
  let r = await call("client", "GET", "/me/oura?tz=America%2FNew_York");
  assert.equal(r.body.connected, true, "a renewed key worked");
  assert.equal(ouraSvc.seen.filter(s => s.path === "/oauth/token").at(-1).form.grant_type, "refresh_token");
  /* Reconnect for a fresh pair, then every key refused. */
  await call("client", "DELETE", "/me/oura");
  assert.equal(await through((await call("client", "POST", "/me/oura/connect")).body.url), "/me?oura=connected&kind=oura");
  ouraSvc.set({ refuse: "all" });
  r = await call("client", "GET", "/me/oura?tz=America%2FChicago");
  ouraSvc.set({ refuse: "" });
  assert.equal(r.body.connected, false);
  assert.match(r.body.dropped.reason, /Oura refused the key reading daily_readiness \(401: .*Token is invalid/);
  const t = await call("trainer", "GET", `/clients/${clientId}/oura?${tz}`);
  assert.equal(t.body.connected, false); assert.ok(t.body.dropped);
  /* Connected again: no reason any more. */
  await through((await call("client", "POST", "/me/oura/connect")).body.url);
  r = await call("client", "GET", "/me/oura?tz=America%2FDenver");
  assert.equal(r.body.connected, true); assert.equal(r.body.dropped, null);
});

test("Oura's list of scopes read in any form it may come", async () => {
  assert.deepEqual(scopesOf("daily heartrate workout"), ["daily", "heartrate", "workout"]);
  assert.deepEqual(scopesOf("daily,heartrate, workout"), ["daily", "heartrate", "workout"]);
  assert.deepEqual(scopesOf(["DAILY", "heartrate", "workout"]), ["daily", "heartrate", "workout"]);
  assert.deepEqual(scopesOf("extapi:daily extapi:heartrate extapi:workout"), ["daily", "heartrate", "workout"]);
  assert.equal(scopesOf(undefined), null); assert.equal(scopesOf(""), null);
  for (const scope of [["daily", "heartrate", "workout"], "daily,heartrate,workout", "extapi:daily extapi:heartrate extapi:workout"]) {
    await call("client", "DELETE", "/me/oura");
    ouraSvc.set({ scope });
    assert.equal(await through((await call("client", "POST", "/me/oura/connect")).body.url), "/me?oura=connected&kind=oura", JSON.stringify(scope));
  }
  ouraSvc.set({ scope: "" });
});

test("Studio asks about one session: readiness before, heart rate and recovery after (client link)", async () => {
  const link = (q, secret = "oura-test-secret-0123456789abcdef") => fetch(`${base}/api/client-link/oura/session?${q}`, { headers: secret ? { Authorization: `Bearer ${secret}` } : {} })
    .then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }));
  const q = (o) => new URLSearchParams(o).toString();
  assert.equal((await link(q({ clientId, date: day(5), start: 1020, duration: 60 }), "")).status, 401, "only with the link's secret");
  assert.equal((await link(q({ clientId, date: day(5), start: 1020, duration: 60 }), "wrong-secret-of-the-same-length!!")).status, 401);
  assert.equal((await link(q({ clientId, date: "Tuesday", start: 1020 }))).status, 400);
  assert.equal((await link(q({ clientId, date: day(5), start: 1500 }))).status, 400);
  assert.deepEqual((await link(q({ clientId: "cl-never-connected", date: day(5), start: 1020, duration: 60 }))).body, { connected: false });
  /* Five days ago, 17:00 to 18:00 UTC: that morning's readiness, the hour's heart rate, the 15 minutes after, the next morning. */
  const r = await link(q({ clientId, date: day(5), start: 1020, duration: 60, tz: "UTC", dateOfBirth: "1990-03-15" }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.connected, true);
  assert.equal(r.body.before.day, day(5)); assert.ok(r.body.before.score > 0);
  for (const k of ["label", "low", "sleepSeconds", "sleepScore", "hrv", "restingHr"]) assert.ok(k in r.body.before, `before.${k}, as prompt 12 says`);
  assert.equal(r.body.after.ended, `${day(5)}T18:00:00.000Z`);
  assert.ok(r.body.after.heart.avg > 100 && r.body.after.heart.peak > 150 && r.body.after.heart.hardMinutes > 0, JSON.stringify(r.body.after.heart));
  assert.equal(r.body.after.heart.points, undefined, "no line of readings: only the summary");
  assert.equal(r.body.after.recovery.minutes, 15);
  assert.ok(r.body.after.recovery.drop > 0 && r.body.after.recovery.bpm < r.body.after.heart.peak, JSON.stringify(r.body.after.recovery));
  assert.equal(r.body.after.nextMorning.day, day(4));
  assert.equal(r.body.after.waiting, false);
  const hr = ouraSvc.seen.filter(x => x.path === "/v2/usercollection/heartrate").at(-1);
  assert.equal(hr.query.start_datetime, `${day(5)}T16:55:00.000Z`); assert.equal(hr.query.end_datetime, `${day(5)}T18:20:00.000Z`);
  /* Not yet happened: before only (none yet for tomorrow), no after. */
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const f = await link(q({ clientId, date: tomorrow, start: 540, duration: 60, tz: "UTC" }));
  assert.deepEqual([f.body.connected, f.body.before, f.body.after], [true, null, null]);
  /* A membership that ended. */
  ouraSvc.set({ status: 403 });
  const m = await link(q({ clientId, date: day(3), start: 600, duration: 45, tz: "UTC" }));
  ouraSvc.set({ status: 0 });
  assert.deepEqual(m.body, { connected: true, tracker: "oura", scoreName: "Readiness", membership: false });
});

test("Studio's At a glance: many sessions at once, one renewal, one read of readiness, no heart rate before (Studio 3.2.2600)", async () => {
  const link = (q) => fetch(`${base}/api/client-link/oura/session?${new URLSearchParams(q)}`, { headers: { Authorization: "Bearer oura-test-secret-0123456789abcdef" } })
    .then(async r => ({ status: r.status, body: await r.json() }));
  /* Connected with a key that has already run out, so every call at once needs it renewed. */
  await call("client", "DELETE", "/me/oura");
  ouraSvc.set({ expiresIn: 1, status: 0, refuse: "" });
  assert.equal(await through((await call("client", "POST", "/me/oura/connect")).body.url), "/me?oura=connected&kind=oura");
  ouraSvc.set({ expiresIn: undefined });
  const from = ouraSvc.seen.length;
  const today = new Date().toISOString().slice(0, 10);
  /* Six of today's sessions for the same client, at 23:00 to 23:50 so still to come, asked all at once. */
  const answers = await Promise.all([0, 10, 20, 30, 40, 50].map(m => link({ clientId, date: today, start: 1380 + m, duration: 9, tz: "UTC" })));
  for (const a of answers) {
    assert.equal(a.status, 200, JSON.stringify(a.body));
    assert.equal(a.body.connected, true, "still connected: one renewal, not six");
    assert.equal(a.body.after, null);
  }
  const asked = ouraSvc.seen.slice(from);
  assert.equal(asked.filter(x => x.path === "/oauth/token").length, 1, "the key renewed once");
  assert.equal(asked.filter(x => x.path === "/v2/usercollection/daily_readiness").length, 1, "readiness read from Oura once");
  assert.equal(asked.filter(x => x.path === "/v2/usercollection/heartrate").length, 0, "no heart rate for a session still to come");
  /* Asked again (At a glance's list changing): all from the cache. */
  const again = ouraSvc.seen.length;
  await Promise.all([0, 30].map(m => link({ clientId, date: today, start: 1380 + m, duration: 9, tz: "UTC" })));
  assert.equal(ouraSvc.seen.length, again, "from the cache");
  /* A client with no ring: answered without a word to Oura. */
  const quiet = ouraSvc.seen.length;
  const none = await Promise.all(Array.from({ length: 20 }, (_, i) => link({ clientId: `cl-no-ring-${i}`, date: today, start: 1380, duration: 30, tz: "UTC" })));
  for (const a of none) assert.deepEqual(a.body, { connected: false });
  assert.equal(ouraSvc.seen.length, quiet, "no call to Oura");
});

test("Studio's one answer for a session, any device: before, during and after, in one shape", async () => {
  const link = (q) => fetch(`${base}/api/client-link/tracker/session?${new URLSearchParams(q)}`, { headers: { Authorization: "Bearer oura-test-secret-0123456789abcdef" } })
    .then(async r => ({ status: r.status, body: await r.json() }));
  ouraSvc.set({ status: 0 });
  /* On now: started 30 minutes ago, for an hour (yesterday's date when that was before midnight UTC). */
  const now = new Date(), mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  const on = mins >= 30 ? { date: now.toISOString().slice(0, 10), start: mins - 30 } : { date: new Date(Date.now() - 864e5).toISOString().slice(0, 10), start: mins + 1410 };
  const live = await link({ clientId, ...on, duration: 60, tz: "UTC" });
  assert.equal(live.status, 200, JSON.stringify(live.body));
  assert.deepEqual([live.body.connected, live.body.device, live.body.notSharing, live.body.providerDown], [true, { kind: "oura", name: "Oura ring" }, false, false]);
  assert.equal(live.body.after, undefined, "no after while it is on");
  const d = live.body.during;
  assert.ok(d && d.latest.bpm > 0 && d.avg > 0 && d.peak >= d.avg, JSON.stringify(d));
  assert.ok(Date.parse(d.latest.at) <= Date.now() && Date.parse(d.latest.at) >= Date.now() - 31 * 60000, "when it was taken");
  assert.ok(d.points.length > 0 && d.points.length <= 120);
  /* Over: no during; after as the Oura answer has it, the morning's score under its own name. */
  const over = await link({ clientId, date: day(3), start: 600, duration: 45, tz: "UTC" });
  assert.equal(over.body.during, undefined);
  assert.ok(over.body.after && "heart" in over.body.after && typeof over.body.after.waiting === "boolean", JSON.stringify(over.body.after));
  assert.deepEqual(Object.keys(over.body.before).sort(), ["hrv", "low", "ready", "restingHr", "sleepSeconds"]);
  assert.equal(over.body.before.ready.source, "Readiness");
  assert.ok(over.body.before.ready.score >= 0 && over.body.before.ready.score <= 100);
  /* Still to come: before only. */
  const later = await link({ clientId, date: new Date(Date.now() + 864e5).toISOString().slice(0, 10), start: 600, duration: 45, tz: "UTC" });
  assert.deepEqual([later.body.during, later.body.after], [undefined, undefined]);
  /* Oura won't share (a lapsed membership): notSharing, in place of membership: false. */
  ouraSvc.set({ status: 403 });
  const lapsed = await link({ clientId, date: day(2), start: 610, duration: 45, tz: "UTC" });
  assert.deepEqual([lapsed.body.connected, lapsed.body.notSharing, lapsed.body.providerDown, lapsed.body.device.kind], [true, true, false, "oura"]);
  ouraSvc.set({ status: 0 });
  /* The old address answers as it did. */
  const old = await fetch(`${base}/api/client-link/oura/session?${new URLSearchParams({ clientId, date: day(3), start: 600, duration: 45, tz: "UTC" })}`, { headers: { Authorization: "Bearer oura-test-secret-0123456789abcdef" } }).then(r => r.json());
  assert.deepEqual([old.connected, old.tracker, old.scoreName, typeof old.before.score], [true, "oura", "Readiness", "number"]);
  /* No tracker, a bad session, no secret. */
  assert.deepEqual((await link({ clientId: "cl-no-ring", date: day(1), start: 600, duration: 45 })).body, { connected: false });
  assert.equal((await link({ clientId, date: "soon", start: 600 })).status, 400);
  assert.equal((await fetch(`${base}/api/client-link/tracker/session?clientId=${clientId}&date=${day(1)}&start=600`)).status, 401);
});
