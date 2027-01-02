import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { nudgeOf, standing } from "../src/lib/goals.js";

/*
 * A client's goal with a date (Studio's prompt of 1 Jan 2027, server/goals.js, src/lib/goals.js): the trainer saves a
 * lift goal, the client changes only its words, another trainer is refused; now and on track from Coach's logs and
 * from Studio's session numbers; the nudge's step; the summary Studio reads (each client's goal and the look-backs).
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const A = "usr100gol100", B = "usr200gol200";
const SECRET = "goals-secret-0123456789abcdef01234567";
const DEADLIFT = "exr871stv724";
const LB = 0.45359237;
let studio, server, base, dir, log = "";
const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
const person = (id, firstName, lastName, trainerIds) => ({ id, firstName, lastName, email: `${id}@example.test`, phone: "", trainerIds, archivedBy: [],
  linkedAt: Object.fromEntries(trainerIds.map(t => [t, day(-90)])), createdAt: day(-200), placeIds: [] });
const CLIENTS = [person("s2", "Sam", "Okafor", [A]), person("s3", "Kit", "Bay", [B])];
/* Studio's session numbers for Sam Okafor: deadlifts of 155 and then 170 lb for a single. */
const NUMBERS = [
  { id: "snm1", appointmentId: "apt1", clientId: "s2", trainerId: A, day: day(-20), exerciseId: DEADLIFT, name: "Barbell deadlift", set: 1, weightKg: 155 * LB, reps: 1 },
  { id: "snm2", appointmentId: "apt2", clientId: "s2", trainerId: A, day: day(-3), exerciseId: DEADLIFT, name: "Barbell deadlift", set: 1, weightKg: 170 * LB, reps: 1 },
  { id: "snm3", appointmentId: "apt2", clientId: "s2", trainerId: A, day: day(-3), exerciseId: DEADLIFT, name: "Barbell deadlift", set: 2, weightKg: 175 * LB, reps: 0 },
];
before(async () => {
  studio = await listen((req, res) => {
    const send = (s, o) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    const url = req.url.split("?")[0];
    if (url.startsWith("/api/auth/door")) return send(200, { door: "code" });
    if (!/^Bearer plain-key-[ab]$/.test(req.headers.authorization || "")) return send(401, { error: "Not signed in" });
    const mine = req.headers.authorization.endsWith("a") ? A : B;
    if (url === "/api/clients") return send(200, { clients: CLIENTS });
    const m = /^\/api\/clients\/([^/]+)\/session-numbers$/.exec(url);
    if (m) return CLIENTS.find(c => c.id === m[1])?.trainerIds.includes(mine) ? send(200, { numbers: NUMBERS.filter(n => n.clientId === m[1]), bests: [] }) : send(403, { error: "Not yours" });
    if (url === "/api/appointments") return send(200, { appointments: [], blocks: [] });
    if (url === "/api/locations") return send(200, { places: [], studios: [] });
    return send(404, { error: "Not here" });
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-goals-"));
  const port = 5900 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STUDIO_PUBLIC_URL: "", COACH_LINK_SECRET: SECRET, STRIPE_SECRET_KEY: "", APP_ORIGIN: base, NODE_ENV: "test",
      SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", ANTHROPIC_API_KEY: "" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });
const call = async (method, route, body, cookie) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const set = (r.headers.getSetCookie?.() || []).map(c => c.split(";")[0]);
  return { status: r.status, body: await r.json().catch(() => ({})), set };
};
const sql = (q, ...args) => { const db = new DatabaseSync(path.join(dir, "coach.sqlite")); try { return db.prepare(q).run(...args); } finally { db.close(); } };
const logLift = (clientId, doneOn, lb, reps) => sql(`INSERT INTO coach_workout_logs (id, client_id, trainer_id, trainer_name, done_on, entries, units, created_at, updated_at, details, logged_by)
  VALUES (?,?,?,?,?,?,?,?,?,?,?)`, `wkl${Math.floor(Math.random() * 900 + 100)}abc${Math.floor(Math.random() * 900 + 100)}`, clientId, A, "Ria Dee", doneOn,
JSON.stringify([{ peId: "pre1", exerciseId: DEADLIFT, name: "Barbell deadlift", done: true, planned: { measure: "reps" }, sets: [{ reps, weightKg: lb * LB }] }]), "imperial", new Date().toISOString(), new Date().toISOString(), "{}", "");

let ria = "", kai = "", sam = "";
const lift = (o = {}) => ({ words: "I want to deadlift 185 before my birthday", kind: "lift", exerciseId: DEADLIFT, targetKg: 185 * LB, targetReps: 1, lookBack: day(84), ...o });
test("the trainer saves a lift goal; the client changes only the words; another trainer is refused", async () => {
  /* Jo is kept in Coach, made before Ria linked her account (linking moves her records to Ria's Studio id). */
  const up = async (name, email, id, key, first) => {
    const r = await call("POST", "/auth/signup", { name, email, password: "goodpassword", country: "US" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const cookie = r.set.find(c => c.startsWith("cx_session="));
    if (first) await first(cookie);
    const old = (await call("GET", "/auth/me", null, cookie)).body.user?.id;
    sql(`UPDATE coach_accounts SET studio_key = ?, studio_user_id = ?, studio_role = 'trainer' WHERE email = ?`, `plain.${key}`, id, email);
    sql(`UPDATE coach_clients SET trainer_id = ? WHERE trainer_id = ?`, id, old || "none");
    return cookie;
  };
  ria = await up("Ria Dee", "ria.goals@example.test", A, "plain-key-a", async (cookie) => {
    const made = await call("POST", "/clients", { firstName: "Jo", lastName: "Reyes", email: "jo.goals@example.test", phone: "415-555-0111", gender: "Female", dateOfBirth: "1990-05-01" }, cookie);
    assert.equal(made.status, 200, JSON.stringify(made.body));
    sam = made.body.clientId;
  });
  kai = await up("Kai Bo", "kai.goals@example.test", B, "plain-key-b");
  logLift(sam, day(-10), 155, 1);
  logLift(sam, day(-10), 165, 0);   // a missed rep: no best

  assert.deepEqual((await call("GET", `/clients/${sam}/goal?today=${day(0)}`, null, ria)).body.goal, null);
  const preview = (await call("POST", `/clients/${sam}/goal/preview?today=${day(0)}`, { kind: "lift", exerciseId: DEADLIFT, targetReps: 1 }, ria)).body;
  assert.equal(preview.text, "155 lb × 1");
  assert.match((await call("PUT", `/clients/${sam}/goal?today=${day(0)}`, lift({ lookBack: day(0) }), ria)).body.error, /after today/);
  assert.match((await call("PUT", `/clients/${sam}/goal?today=${day(0)}`, lift({ exerciseId: "exr000zzz000" }), ria)).body.error, /exercise/);
  assert.match((await call("PUT", `/clients/${sam}/goal?today=${day(0)}`, lift({ words: "x".repeat(201) }), ria)).body.error, /200 characters/);
  const saved = await call("PUT", `/clients/${sam}/goal?today=${day(0)}`, lift(), ria);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const g = saved.body.goal;
  assert.equal(g.words, "I want to deadlift 185 before my birthday");
  assert.deepEqual([g.kind, g.exerciseName, g.targetReps, g.lookBack, g.setOn, g.nudge], ["lift", "Barbell deadlift", 1, day(84), day(0), true]);
  assert.equal(g.start.text, "155 lb × 1");
  assert.equal(g.text.target, "Barbell deadlift 185 lb");
  assert.deepEqual([g.weeks, g.weeksIn, g.onTrack], [12, 0, true]);

  /* Another trainer: not their client. */
  assert.equal((await call("GET", `/clients/${sam}/goal`, null, kai)).status, 404);
  assert.equal((await call("PUT", `/clients/${sam}/goal?today=${day(0)}`, lift(), kai)).status, 404);
  assert.equal((await call("POST", `/clients/${sam}/goal/answer`, { met: true }, kai)).status, 404);

  /* The client, signed in with the code: they read it and change the words; the measure and the date stay. */
  let client = "";
  const asClient = async (method, route, body) => {
    const r = await call(method, route, body, client);
    client = r.set.find(c => c.startsWith("cx_client=")) || client;
    return r;
  };
  await asClient("POST", "/me/code", { email: "jo.goals@example.test", channel: "email" });
  let code = null;
  for (let i = 0; i < 40 && !code; i++) { code = /sign-in code for jo\.goals@example\.test: (\d{6})/.exec(log)?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a sign-in code in the log");
  assert.equal((await asClient("POST", "/me/verify", { email: "jo.goals@example.test", code })).status, 200);
  assert.equal((await asClient("GET", `/me/goal?today=${day(0)}`)).body.goal.text.target, "Barbell deadlift 185 lb");
  const changed = await asClient("PUT", `/me/goal/words?today=${day(0)}`, { words: "  Deadlift 185 by my 40th  ", kind: "words", targetKg: 1, lookBack: day(3) });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.deepEqual([changed.body.goal.words, changed.body.goal.kind, changed.body.goal.targetKg, changed.body.goal.lookBack], ["Deadlift 185 by my 40th", "lift", 185 * LB, day(84)]);
  assert.equal((await asClient("PUT", "/me/goal/words", { words: "y".repeat(201) })).status, 400);
  assert.equal((await asClient("PUT", "/me/goal/words", { words: "" })).status, 400);
  /* The client can't reach the trainer's routes. */
  assert.equal((await call("PUT", `/clients/${sam}/goal`, lift(), client)).status, 401);
  /* Share my workout's earlier bests (GET /me/bests): the heaviest set with a rep, before the day; a missed rep doesn't count. */
  const bests = async (q) => (await asClient("GET", `/me/bests?${q}`)).body.bests;
  assert.deepEqual(await bests(`ids=${DEADLIFT},exr000zzz000&before=${day(0)}`), { [DEADLIFT]: 155 * LB });
  assert.deepEqual(await bests(`ids=${DEADLIFT}&before=${day(-11)}`), {}, "nothing before it");
  logLift(sam, day(-20), 100, 1);
  assert.deepEqual(await bests(`ids=${DEADLIFT}&before=${day(-20)}`), { [DEADLIFT]: 100 * LB });
  assert.deepEqual(await bests(`ids=${DEADLIFT}&before=${day(-20)}&latest=1`), {}, "latest=1 leaves out that day's newest log, the one just saved");
  assert.equal((await call("GET", `/me/bests?ids=${DEADLIFT}`, null, ria)).status, 401, "a client's route");
});

test("now and on track, from Coach's logs and from Studio's session numbers", async () => {
  logLift(sam, day(0), 170, 1);
  let g = (await call("GET", `/clients/${sam}/goal?today=${day(0)}`, null, ria)).body.goal;
  assert.equal(g.text.now, "170 lb × 1");
  assert.equal(g.onTrack, true);
  assert.equal(g.text.start, "155 lb × 1", "the start is kept as it was");
  /* Sixty days in of eighty-four: the line from 155 to 185 is at about 176, so 170 is behind. */
  sql(`UPDATE coach_goals SET set_on = ?, look_back = ? WHERE client_id = ?`, day(-60), day(24), sam);
  g = (await call("GET", `/clients/${sam}/goal?today=${day(0)}`, null, ria)).body.goal;
  assert.deepEqual([g.onTrack, g.weeksIn, g.weeks], [false, 8, 12]);
  assert.ok(g.share > 0.4 && g.share < 0.6);

  /* A Studio client: their best is read from Studio's session numbers (the missed 175 doesn't count). */
  const s2 = await call("PUT", `/clients/s2/goal?today=${day(0)}`, lift(), ria);
  assert.equal(s2.status, 200, JSON.stringify(s2.body));
  assert.equal(s2.body.goal.start.text, "170 lb × 1");
  assert.equal(s2.body.goal.text.now, "170 lb × 1");
  assert.equal(s2.body.goal.nudgeSet.reps, 1);
  assert.equal(Math.round(s2.body.goal.nudgeSet.kg / LB), 175, "from 170 towards 185 over 12 weeks: 175");

  /* Switched off for the client: no nudge. */
  const off = (await call("PUT", `/clients/s2/goal/nudge?today=${day(0)}`, { on: false }, ria)).body.goal;
  assert.deepEqual([off.nudge, off.nudgeSet], [false, undefined]);
  /* Changing the words or the date keeps the goal and its start; a new target starts the next one. */
  const again = (await call("PUT", `/clients/s2/goal?today=${day(0)}`, lift({ words: "185 by summer", lookBack: day(100), nudge: false }), ria)).body;
  assert.deepEqual([again.goal.words, again.goal.lookBack, again.history.length], ["185 by summer", day(100), 0]);
  const next = (await call("PUT", `/clients/s2/goal?today=${day(0)}`, lift({ targetKg: 200 * LB }), ria)).body;
  assert.equal(next.history.length, 1);
  assert.deepEqual([next.history[0].met, next.history[0].answeredOn], [false, day(0)]);
  assert.equal(next.goal.text.target, "Barbell deadlift 200 lb");
});

test("the nudge's step: rounding, the 10% cap, none at the target, metric", () => {
  const g = (o) => ({ kind: "lift", targetKg: 185 * LB, targetReps: 1, lookBack: day(84), setOn: day(0), ...o });
  const lb = (n) => ({ kg: n * LB, reps: 1 });
  const round = (x) => Math.round(x.kg / LB);
  assert.equal(round(nudgeOf(g(), { best: lb(170), perWeek: 1, today: day(0) })), 175, "12 sessions left: 171.25, up to one step");
  assert.equal(round(nudgeOf(g({ lookBack: day(1) }), { best: lb(170), perWeek: 3, today: day(0) })), 185, "one session left: straight to the target");
  assert.equal(round(nudgeOf(g({ targetKg: 300 * LB, lookBack: day(1) }), { best: lb(100), perWeek: 1, today: day(0) })), 110, "never more than 10% above the best");
  assert.equal(nudgeOf(g(), { best: lb(185), perWeek: 1, today: day(0) }), null, "none at the target");
  assert.equal(nudgeOf(g(), { best: lb(190), perWeek: 1, today: day(0) }), null, "none past it");
  assert.equal(nudgeOf(g({ lookBack: day(-1) }), { best: lb(170), perWeek: 1, today: day(0) }), null, "none after the date");
  assert.equal(nudgeOf(g({ kind: "bodyweight" }), { best: lb(170), today: day(0) }), null, "lifts only");
  assert.equal(nudgeOf(g(), { best: null, today: day(0) }), null, "nothing to start from");
  const kg = nudgeOf(g({ targetKg: 100, lookBack: day(28) }), { best: { kg: 80, reps: 1 }, perWeek: 1, today: day(0), units: "metric" });
  assert.equal(kg.kg, 85, "80 to 100 kg over 4 sessions: 85");
  assert.equal(nudgeOf(g({ targetKg: 100, lookBack: day(84) }), { best: { kg: 80, reps: 1 }, perWeek: 1, today: day(0), units: "metric" }).kg, 82.5, "to 2.5 kg");
  /* Body weight coming down, and a time to beat: lower is better. */
  const bw = { kind: "bodyweight", targetKg: 80, start: { value: 90 }, setOn: day(-42), lookBack: day(42) };
  assert.equal(standing(bw, { weights: [84], today: day(0) }).onTrack, true);
  assert.equal(standing(bw, { weights: [88], today: day(0) }).onTrack, false);
});

test("the summary Studio reads: each client's goal, and the look-backs due", async () => {
  sql(`UPDATE coach_goals SET set_on = ?, look_back = ? WHERE client_id = 's2' AND live = 1`, day(-84), day(0));
  const r = await fetch(`${base}/api/client-link/trainer-summary?trainerId=${A}&today=${day(0)}`, { headers: { Authorization: `Bearer ${SECRET}` } });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.deepEqual(body.clients.s2.goal, {
    words: "I want to deadlift 185 before my birthday",
    measure: { kind: "lift", exerciseId: DEADLIFT, name: "Barbell deadlift", target: "Barbell deadlift 200 lb" },
    start: "170 lb × 1", now: "170 lb × 1", lookBack: day(0), onTrack: false, met: null,
    line: `Barbell deadlift 170 of 200 lb · by ${new Date(`${day(0)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} · behind`,
  });
  assert.equal(body.lookBacks.length, 1, "Jo is kept in Coach, so left out");
  assert.deepEqual([body.lookBacks[0].clientId, body.lookBacks[0].name, body.lookBacks[0].sessions, body.lookBacks[0].url], ["s2", "Sam Okafor", 2, "/clients/s2"]);
  /* Kai sees neither. */
  const k = await (await fetch(`${base}/api/client-link/trainer-summary?trainerId=${B}&today=${day(0)}`, { headers: { Authorization: `Bearer ${SECRET}` } })).json();
  assert.deepEqual([k.lookBacks, k.clients.s3.goal], [[], null]);
  /* At a glance's Time to look back, then Met it: into its history, and the summary shows it met. */
  const due = (await call("GET", `/goals/due?today=${day(0)}`, null, ria)).body.due;
  assert.deepEqual(due.map(d => [d.clientId, d.target, d.reached]), [["s2", "Barbell deadlift 200 lb", false]], "Jo's look-back is in 24 days");
  const met = (await call("POST", `/clients/s2/goal/answer?today=${day(0)}`, { met: true }, ria)).body;
  assert.deepEqual([met.goal, met.history[0].met, met.history[0].answeredOn], [null, true, day(0)]);
  const after = await (await fetch(`${base}/api/client-link/trainer-summary?trainerId=${A}&today=${day(0)}`, { headers: { Authorization: `Bearer ${SECRET}` } })).json();
  assert.deepEqual([after.lookBacks, after.clients.s2.goal.met, after.clients.s2.goal.onTrack], [[], true, null]);
  assert.match(after.clients.s2.goal.line, /· met$/);
});
