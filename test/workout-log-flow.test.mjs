import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * The fuller log (phase 1), through the real server: a Coach account and
 * a client kept in Coach, a program Coach IQ builds, and a session logged
 * with every new part. A stand-in Studio that knows nobody, a scratch
 * database, no Stripe.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir;

const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});

before(async () => {
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-log-flow-"));
  const port = 5000 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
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

let clientId, program, day;
const lift = () => day.exercises.find(e => /^\d+(–\d+)?$/.test(e.reps || ""));

test("a trainer, a client and a built program to log", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  const c = await call("POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery@example.test", phone: "415-555-0144" });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  clientId = c.body.clientId;
  const p = await call("POST", "/programs/build", { clientId, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "intermediate", name: "Logged" });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  program = p.body;
  day = program.days[0];
  assert.ok(day.exercises.length >= 3);
  assert.ok(lift(), "a lift written in reps");
});

test("a session with every new part is kept as sent", async () => {
  const [a, b, c] = day.exercises.filter(e => e !== lift()).slice(0, 2).concat([lift()]).sort((x, y) => (x === lift()) - (y === lift()));
  const steps = await call("GET", `/exercises/${encodeURIComponent(c.exerciseId)}/steps`);
  assert.equal(steps.status, 200);
  const found = await call("GET", `/programs-find?q=${encodeURIComponent("goblet squat")}`);
  const to = found.body.found.find(x => x.id !== c.exerciseId);
  assert.ok(to, "something to swap to");
  const body = {
    programId: program.id, dayId: day.id, doneOn: "2026-12-01", units: "metric", note: "Good day",
    details: { readiness: { sleep: 4, energy: 3, soreness: 2, stress: 1 }, effort: 7, felt: "right", start: "07:00", end: "08:02" },
    entries: [
      { peId: c.id, done: true, sets: [{ reps: 10, weightKg: 20, warmup: true }, { reps: 5, weightKg: 40, feel: "up" }, { reps: 5, weightKg: 40, form: true, feel: "sideways" }],
        change: { kind: "swapped", exerciseId: to.id, reason: "busy" } },
      { peId: a.id, done: true, pain: { joints: ["knees"], level: 4 }, note: "sharp on the way down" },
      { peId: b.id, done: true, change: { kind: "range", reason: "pain", exerciseId: "ignored" } },
    ],
  };
  const r = await call("POST", `/clients/${clientId}/sessions`, body);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const log = r.body.sessions[0];
  assert.deepEqual(log.details.readiness, { sleep: 4, energy: 3, soreness: 2, stress: 1 });
  assert.equal(log.details.effort, 7);
  assert.equal(log.details.felt, "right");
  assert.equal(log.details.start, "07:00");
  assert.ok(log.details.plannedMinutes > 0);
  const swapped = log.entries.find(e => e.peId === c.id);
  assert.deepEqual(swapped.change, { kind: "swapped", reason: "busy", exerciseId: to.id, exerciseName: to.name });
  assert.equal(swapped.sets[0].warmup, true);
  assert.equal(swapped.sets[2].form, true);
  assert.equal(swapped.sets[1].feel, "up", "how the set felt is kept");
  assert.equal(swapped.sets[2].feel, undefined, "an answer it doesn't know isn't");
  assert.deepEqual(log.entries.find(e => e.peId === a.id).pain, { joints: ["knees"], level: 4 });
  /* "Less range" names no exercise: an id sent with it isn't kept. */
  assert.deepEqual(log.entries.find(e => e.peId === b.id).change, { kind: "range", reason: "pain" });

  /* The sets were done on the lift it was swapped for: its estimated 1RM, from the working sets only. */
  const tests = await call("GET", `/clients/${clientId}/tests`);
  const est = tests.body.tests.find(t => t.kind === "onerm" && t.data.fromSession === log.id);
  if (to.id && !to.theirOwnExercise) {
    assert.ok(est, "an estimated 1RM from the session");
    assert.equal(est.data.exerciseId, to.id);
    assert.equal(est.data.weightKg, 40);
  }
});

test("what doesn't make sense is refused, in words", async () => {
  const e = day.exercises[0];
  const send = (entry, details = {}) => call("POST", `/clients/${clientId}/sessions`, { programId: program.id, dayId: day.id, doneOn: "2026-12-01", units: "metric", details, entries: [{ peId: e.id, done: true, ...entry }] });
  const cases = [
    [{}, { effort: 11 }, /1 to 10/],
    [{}, { readiness: { sleep: 6 } }, /Sleep: choose 1 to 5/],
    [{}, { felt: "meh" }, /How it went/],
    [{}, { start: "7am" }, /hours and minutes/],
    [{ pain: { joints: ["toes"] } }, {}, /where it hurt/],
    [{ pain: { level: 0 } }, {}, /how bad/],
    [{ change: { kind: "teleported" } }, {}, /what was changed/],
    [{ change: { kind: "range", reason: "bored" } }, {}, /why it was changed/],
    [{ change: { kind: "swapped", exerciseId: e.exerciseId } }, {}, /different exercise/],
    [{ sets: [{ reps: 10, warmup: true }] }, {}, /warm-up set needs a working set/],
    [{ sets: [{ seconds: 1.5 }] }, {}, /whole seconds/],
    [{ sets: [{ distance: -1 }] }, {}, /distance/],
  ];
  for (const [entry, details, words] of cases) {
    const r = await call("POST", `/clients/${clientId}/sessions`, { programId: program.id, dayId: day.id, doneOn: "2026-12-01", units: "metric", details, entries: [{ peId: e.id, done: true, ...entry }] });
    assert.equal(r.status, 400, JSON.stringify({ entry, details }));
    assert.match(r.body.error, words);
  }
  /* A session with none of it still saves, as before. */
  assert.equal((await send({})).status, 200);
});

test("Mark it done keeps that it was done, and nothing about the exercises (Glenn, 30 Dec 2026)", async () => {
  const r = await call("POST", `/clients/${clientId}/sessions`, {
    programId: program.id, dayId: day.id, doneOn: "2026-12-03", units: "metric", note: "dropped",
    details: { marked: true, effort: 9 },
    entries: day.exercises.map(e => ({ peId: e.id, done: true, sets: [{ reps: 5, weightKg: 200 }], note: "dropped" })),
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const log = r.body.sessions.find(l => l.doneOn === "2026-12-03");
  assert.equal(log.details.marked, true);
  assert.equal(log.entries.length, day.exercises.length);
  for (const e of log.entries) { assert.equal(e.done, false); assert.equal(e.sets, null); assert.equal(e.note, ""); }
});

test("a log sent twice with its phone mark is kept once (Ideas scout, 2 Jan 2027, idea 6)", async () => {
  const body = { programId: program.id, dayId: day.id, doneOn: "2026-12-04", units: "metric", mark: "abc123def456ghi",
    entries: day.exercises.map(e => ({ peId: e.id, done: true, sets: [{ reps: 5, weightKg: 60 }] })) };
  const a = await call("POST", `/clients/${clientId}/sessions`, body);
  assert.equal(a.status, 200, JSON.stringify(a.body));
  const b = await call("POST", `/clients/${clientId}/sessions`, body);
  assert.equal(b.status, 200);
  const kept = b.body.sessions.filter(l => l.doneOn === "2026-12-04");
  assert.equal(kept.length, 1);
  assert.equal(kept[0].details.mark, "abc123def456ghi");
  /* Another mark is another log; a mark that isn't one is left off. */
  const c = await call("POST", `/clients/${clientId}/sessions`, { ...body, mark: "zzz999yyy888xxx" });
  assert.equal(c.body.sessions.filter(l => l.doneOn === "2026-12-04").length, 2);
  const d = await call("POST", `/clients/${clientId}/sessions`, { ...body, doneOn: "2026-12-05", mark: "<script>" });
  assert.equal(d.body.sessions.find(l => l.doneOn === "2026-12-05").details.mark, undefined);
});

test("Unlink takes one out of a giant set; the rest stay together (Glenn, 30 Dec 2026)", async () => {
  const p = await call("POST", "/programs/build", { clientId, aim: "muscle", days: [{ kind: "push", minutes: 60 }], level: "intermediate", name: "Unlink" });
  const ex = p.body.days[0].exercises;
  assert.ok(ex.length >= 5);
  for (const k of [2, 3]) assert.equal((await call("PATCH", `/program-exercises/${ex[k].id}`, { superset: true })).status, 200);
  const shape = async () => (await call("GET", `/programs/${p.body.id}`)).body.days[0].exercises.map(e => (e.superset ? "+" : "") + ex.findIndex(x => x.id === e.id)).join(" ");
  assert.ok((await shape()).startsWith("0 1 +2 +3 4"));
  /* The middle one goes just after the set; the other two stay a superset. */
  assert.equal((await call("PATCH", `/program-exercises/${ex[2].id}`, { unlink: true })).status, 200);
  assert.ok((await shape()).startsWith("0 1 +3 2 4"), await shape());
  /* The first of a superset stays before it, and the one left is on its own. */
  await call("PATCH", `/program-exercises/${ex[1].id}`, { unlink: true });
  assert.ok((await shape()).startsWith("0 1 3 2 4"), await shape());
  /* One in no set: nothing changes. */
  await call("PATCH", `/program-exercises/${ex[4].id}`, { unlink: true });
  assert.ok((await shape()).startsWith("0 1 3 2 4"), await shape());
});

test("a day can be Not specified: Coach IQ still suggests, upper and lower alike (Glenn, 30 Dec 2026)", async () => {
  const p = await call("POST", "/programs/build", { clientId, aim: "muscle", days: [{ kind: "push", minutes: 60 }], level: "intermediate", name: "Open day" });
  const d = p.body.days[0];
  const list = (await call("GET", "/programs")).body;
  assert.ok(list.dayKinds.some(k => k.key === "any" && k.label === "Not specified" && k.designOnly));
  const r = await call("PATCH", `/program-days/${d.id}`, { kind: "any" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const day = r.body.days.find(x => x.id === d.id);
  assert.equal(day.kind, "any");
  assert.equal(day.kindLabel, "");
  const s = await call("GET", `/program-days/${d.id}/suggestions`);
  assert.equal(s.status, 200);
  assert.ok(JSON.stringify(s.body).length > 50, "something suggested");
  /* Coach IQ won't build a program from a day nobody said the use of. */
  const b = await call("POST", "/programs/build", { clientId, aim: "muscle", days: [{ kind: "any", minutes: 60 }], level: "intermediate", name: "No" });
  assert.equal(b.status, 400);
});

test("a program shows the name typed toward; the search shows the proper name (Glenn, 30 Dec 2026)", async () => {
  const f = await call("GET", "/programs-find?q=skull%20crush");
  const x = f.body.found[0];
  assert.equal(x.master, "Triceps Extension — Supine, Bench, Barbell");
  assert.equal(x.matched, "Skull crusher");
  assert.ok(x.also.includes("Lying triceps extension"));
  assert.equal((await call("GET", "/programs-find?q=lying%20tri")).body.found.find(y => y.id === x.id).matched, "Lying triceps extension");
  const d = program.days[0];
  let r = await call("POST", `/program-days/${d.id}/exercises`, { exerciseId: x.id, displayName: x.matched, sets: "3", reps: "10" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  let e = r.body.days[0].exercises.find(y => y.exerciseId === x.id);
  assert.equal(e.name, "Skull crusher"); assert.equal(e.displayName, "Skull crusher"); assert.equal(e.master, x.master);
  r = await call("PATCH", `/program-exercises/${e.id}`, { displayName: "Skulls" });
  assert.equal(r.body.days[0].exercises.find(y => y.id === e.id).name, "Skulls");
  /* Nothing given: the common name. */
  r = await call("PATCH", `/program-exercises/${e.id}`, { displayName: "" });
  assert.equal(r.body.days[0].exercises.find(y => y.id === e.id).name, "Skull crusher");
  /* Swapped: the new one's own name, not the old one's. */
  await call("PATCH", `/program-exercises/${e.id}`, { displayName: "Skulls" });
  const alt = (await call("GET", `/program-exercises/${e.id}/swaps`)).body.alternatives[0];
  r = await call("PATCH", `/program-exercises/${e.id}`, { exerciseId: alt.id });
  e = r.body.days[0].exercises.find(y => y.id === e.id);
  assert.equal(e.displayName, ""); assert.notEqual(e.name, "Skulls");
  await call("DELETE", `/program-exercises/${e.id}`);
  program = (await call("GET", `/programs/${program.id}`)).body; day = program.days[0];
});

test("changing a session keeps its new parts", async () => {
  const list = (await call("GET", `/clients/${clientId}/sessions`)).body.sessions;
  const log = list.find(l => l.details.effort === 7);
  const r = await call("PUT", `/sessions/${log.id}`, { doneOn: log.doneOn, units: "metric", details: { effort: 5, felt: "easy" },
    entries: log.entries.map(e => ({ peId: e.peId, done: e.done, sets: e.sets, change: e.change ? { ...e.change } : undefined, pain: e.pain })) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const again = r.body.sessions.find(l => l.id === log.id);
  assert.equal(again.details.effort, 5);
  assert.equal(again.details.felt, "easy");
  assert.equal(again.details.readiness, undefined);
  assert.ok(again.entries.some(e => e.pain?.level === 4));
});

test("next time (phase 2): every set at the top says go up, and Use it puts it in the program", async () => {
  const e = lift();
  const top = Number(String(e.reps).split("–").pop());
  assert.equal((await call("PATCH", `/program-exercises/${e.id}`, { load: "100 lb" })).status, 200);
  const sets = Array.from({ length: Number(e.sets) || 3 }, () => ({ reps: top, weightKg: 45.359 }));
  const today = new Date().toISOString().slice(0, 10);
  const r = await call("POST", `/clients/${clientId}/sessions`, { programId: program.id, dayId: day.id, doneOn: today, units: "imperial", entries: [{ peId: e.id, done: true, sets }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const seen = (await call("GET", `/programs/${program.id}`)).body.days[0].exercises.find(x => x.id === e.id);
  assert.equal(seen.nextTime?.action, "up", JSON.stringify(seen.nextTime));
  assert.ok(seen.nextTime.weightKg > 45.4);
  const kg = seen.nextTime.weightKg;
  assert.equal((await call("PATCH", `/program-exercises/${e.id}`, { load: `${Math.round(kg * 2.20462262 * 2) / 2} lb` })).status, 200);
  const after = (await call("GET", `/programs/${program.id}`)).body.days[0].exercises.find(x => x.id === e.id);
  assert.ok(!after.nextTime, "said once, then the plan has moved on");
});
