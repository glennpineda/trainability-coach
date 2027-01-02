import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { weekFor, weekToAsk, exampleFor, checkAnswers, soreLine } from "../src/lib/checkin.js";

/*
 * The weekly check-in (Ideas scout, 2 Jan 2027, idea 3; Glenn: "Should be added for every client now", "don't ask
 * twice"), through the real server: the trainer turns it on for Sundays, the client logs Monday and Wednesday, and on
 * Sunday their page asks about Wednesday only (Monday's soreness came in on Wednesday), energy (Monday answered sleep),
 * the week and Anything else; the day not logged is named; At a glance reads the answers.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, log = "";
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-checkin-"));
  const port = 6300 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "", COACH_LINK_SECRET: "checkin-test-secret-0123456789abcdef" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

let cookie = "";
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

let client = "";
const asClient = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(client ? { Cookie: client } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_client=")) client = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

test("the week's days, what isn't asked twice, the example and the checks", () => {
  assert.deepEqual(weekFor("2027-01-10", 0), { weekOf: "2027-01-10", from: "2027-01-04", to: "2027-01-10" });
  assert.deepEqual(weekFor("2027-01-12", 0), { weekOf: "2027-01-10", from: "2027-01-04", to: "2027-01-10" });
  const logs = [
    { id: "a", doneOn: "2027-01-04", dayId: "d1", dayName: "Day 1: Legs", details: { readiness: { sleep: 4 } } },
    { id: "b", doneOn: "2027-01-06", dayId: "d2", dayName: "Day 2: Upper", details: { readiness: { soreness: 4 } } },
  ];
  const w = weekToAsk({ logs, days: [{ id: "d1", name: "Day 1: Legs" }, { id: "d2", name: "Day 2: Upper" }, { id: "d3", name: "Day 3: Full" }], perWeek: 3, from: "2027-01-04", to: "2027-01-10", groupsOf: (l) => (l.id === "a" ? ["Quads", "Glutes"] : ["Chest"]) });
  assert.deepEqual(w.sessions[0].fromNext, { on: "2027-01-06", sore: "very" });
  assert.equal(w.sessions[1].fromNext, undefined);
  assert.deepEqual(w.notLogged, [{ dayId: "d3", dayName: "Day 3: Full" }]);
  /* Two a week of three, taken in turn: the last before the week was Day 2, so this week is Day 3 then Day 1. */
  const turn = weekToAsk({ logs: [{ id: "z", doneOn: "2027-01-01", dayId: "d2" }, logs[0]], days: [{ id: "d1", name: "Day 1" }, { id: "d2", name: "Day 2" }, { id: "d3", name: "Day 3" }], perWeek: 2, from: "2027-01-04", to: "2027-01-10" });
  assert.deepEqual([turn.planned, turn.notLogged.map(d => d.dayName)], [2, ["Day 3"]]);
  assert.equal(weekToAsk({ logs: [], days: [{ id: "d1", name: "Day 1" }, { id: "d2", name: "Day 2" }], perWeek: 1, from: "2027-01-04", to: "2027-01-10" }).notLogged.length, 1);
  /* No days a week kept: the busiest of the four weeks before, else nothing named. */
  const two = [{ id: "d1", name: "Day 1" }, { id: "d2", name: "Day 2" }, { id: "d3", name: "Day 3" }];
  assert.equal(weekToAsk({ logs: [], days: two, from: "2027-01-04", to: "2027-01-10" }).notLogged.length, 0);
  assert.equal(weekToAsk({ logs: [{ id: "p", doneOn: "2026-12-28", dayId: "d1" }, { id: "q", doneOn: "2026-12-30", dayId: "d2" }], days: two, from: "2027-01-04", to: "2027-01-10" }).planned, 2);
  assert.equal(w.askSleep, false);
  assert.equal(w.askEnergy, true);
  assert.equal(exampleFor(w), "e.g. Very sore in the quads after Day 1: Legs on Monday");
  assert.equal(exampleFor(w, { b: { sore: "little", where: ["Chest"] } }), "e.g. Very sore in the quads after Day 1: Legs on Monday");
  assert.match(checkAnswers({}, w).error, /overall/);
  assert.match(checkAnswers({ week: "great" }, w).error, /each question/);
  const ok = checkAnswers({ week: "good", energy: "low", sleep: "good", sore: { a: { sore: "no" }, b: { sore: "little", where: ["Chest", "Calves"] } }, note: "  Busy week " }, w).answers;
  assert.deepEqual(ok, { sore: { b: { sore: "little", where: ["Chest"] } }, energy: "low", sleep: null, week: "good", note: "Busy week" });
  assert.equal(soreLine(w.sessions[0], ok), "Day 1: Legs, Mon: very sore, from how they came in on Wed");
  assert.equal(soreLine(w.sessions[1], ok), "Day 2: Upper, Wed: a little sore (Chest)");
});

test("turned on by the trainer, asked on /me on the day, sent once, read on At a glance", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Rae Kim", email: "rae.checkin@example.test", password: "goodpassword", country: "US" })).status, 200);
  const id = (await call("POST", "/clients", { firstName: "Jordan", lastName: "Lee", email: "jordan.checkin@example.test", phone: "415-555-0178" })).body.clientId;
  const p = (await call("POST", "/programs", { clientId: id, name: "Jordan's", goal: "muscle", level: "intermediate", kind: "upper-lower", daysPerWeek: 4, minutes: 60 })).body;
  const days = (await call("GET", `/programs/${p.id}`)).body.days;
  const pe = [];
  for (const d of days.slice(0, 3)) pe.push((await call("POST", `/program-days/${d.id}/exercises`, { exerciseId: "exr542pkd769", sets: "3", reps: "10" })).body);
  const program = (await call("GET", `/programs/${p.id}`)).body;
  const peOf = (i) => program.days[i].exercises[0].id;
  { const r = await call("POST", `/clients/${id}/sessions`, { programId: p.id, dayId: days[0].id, doneOn: "2026-12-21", units: "metric", details: { readiness: { sleep: 4 } }, entries: [{ peId: peOf(0), done: true, sets: [{ reps: 10, weightKg: 20 }] }] }); assert.equal(r.status, 200, JSON.stringify(r.body)); }
  assert.equal((await call("POST", `/clients/${id}/sessions`, { programId: p.id, dayId: days[1].id, doneOn: "2026-12-23", units: "metric", details: { readiness: { soreness: 2 } }, entries: [{ peId: peOf(1), done: true, sets: [{ reps: 10, weightKg: 20 }] }] })).status, 200);

  assert.equal((await call("GET", `/clients/${id}/checkin`)).body.plan, null);
  assert.equal((await call("PUT", `/clients/${id}/checkin`, { on: true, weekday: 9 })).status, 400);
  assert.equal((await call("PUT", `/clients/${id}/checkin`, { on: true, weekday: 0 })).body.plan.weekday, 0);

  await asClient("POST", "/me/code", { email: "jordan.checkin@example.test", channel: "email" });
  let code = null;
  for (let i = 0; i < 40 && !code; i++) { code = /sign-in code for jordan\.checkin@example\.test: (\d{6})/.exec(log)?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a sign-in code in the log");
  assert.equal((await asClient("POST", "/me/verify", { email: "jordan.checkin@example.test", code })).status, 200);
  const w = (await asClient("GET", "/me?today=2026-12-27")).body.checkin;
  assert.equal(w.trainerName, "Rae Kim");
  assert.equal(w.weekOf, "2026-12-27");
  assert.deepEqual(w.sessions.map(s => [s.doneOn, !!s.fromNext]), [["2026-12-21", true], ["2026-12-23", false]]);
  assert.ok(w.sessions[1].where.length > 0, "the muscles Wednesday worked");
  assert.equal(w.notLogged.length, 1);
  assert.equal(w.askSleep, false);
  assert.equal(w.askEnergy, true);

  assert.equal((await asClient("POST", "/me/checkin", { today: "2026-12-27" })).status, 400);
  const where = w.sessions[1].where[0];
  const after = (await asClient("POST", "/me/checkin", { today: "2026-12-27", week: "ok", energy: "low", sore: { [w.sessions[1].logId]: { sore: "very", where: [where] } }, note: "Long week at work" })).body;
  assert.equal(after.checkin, undefined);
  assert.equal((await asClient("POST", "/me/checkin", { today: "2026-12-27", week: "good" })).status, 409);
  /* The answers never fill a session log. */
  const logs = (await call("GET", `/clients/${id}/sessions`)).body;
  assert.ok(JSON.stringify(logs).indexOf("Long week") < 0);

  const glance = (await call("GET", "/checkins/week?today=2026-12-27")).body.checkins;
  assert.equal(glance.length, 1);
  assert.equal(glance[0].status, "sent");
  assert.equal(glance[0].answers.note, "Long week at work");
  assert.deepEqual(glance[0].lines, [`${days[0].name}, Mon: a little sore, from how they came in on Wed`, `${days[1].name}, Wed: very sore (${where})`]);
  assert.deepEqual([glance[0].plannedLogged, glance[0].planned], [2, 3]);
  assert.equal((await call("GET", `/clients/${id}/checkin`)).body.recent[0].weekOf, "2026-12-27");

  /* Stopped by the client: no longer asked, and the trainer sees it stopped. */
  assert.equal((await asClient("POST", "/me/checkin/stop", { today: "2027-01-03" })).body.checkin, undefined);
  assert.equal((await asClient("GET", "/me?today=2027-01-03")).body.checkin, undefined);
  assert.ok((await call("GET", `/clients/${id}/checkin`)).body.plan.stoppedAt);
  assert.equal((await call("GET", "/checkins/week?today=2027-01-03")).body.checkins.length, 0);
  /* Someone else's client: not found. */
  await call("POST", "/auth/logout");
  cookie = "";
  await call("POST", "/auth/signup", { name: "Other Trainer", email: "other.checkin@example.test", password: "goodpassword", country: "US" });
  assert.equal((await call("GET", `/clients/${id}/checkin`)).status, 404);
  assert.equal((await call("PUT", `/clients/${id}/checkin`, { on: false, weekday: 1 })).status, 404);
});
