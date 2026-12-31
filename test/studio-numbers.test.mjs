import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sessionsFrom, together, bestsFrom, typedNames } from "../server/studio-numbers.js";

/*
 * Numbers from Studio's sessions (Studio build 3.1.6909): read with the
 * trainer's Studio sign-in, shown read-only "from sessions", used by Last
 * time, Next time and the 1RM, never kept in Coach. The pure parts, then
 * through the real server with the stand-in Studio (scripts/standin-studio.mjs),
 * whose Avery has numbers on her two completed sessions.
 */
const SQUAT = "exr047jkx219", PLANK = "exr700kkl254", GOBLET = "exr453uze970";
const row = (over) => ({ id: "snm1", appointmentId: "apt1", clientId: "cl1", trainerId: "usr1", day: "2026-11-30", exerciseId: SQUAT, name: "Barbell back squat",
  set: 1, weightKg: null, reps: null, seconds: null, distanceM: null, calories: null, perSide: false, ...over });

test("Studio's rows become read-only sessions, newest first", () => {
  const rows = [
    row({ id: "snm1", weightKg: 60, reps: 8 }), row({ id: "snm2", set: 2, weightKg: 60, reps: 7 }),
    row({ id: "snm3", exerciseId: PLANK, name: "Plank", seconds: 40 }),
    row({ id: "snm4", appointmentId: "apt2", day: "2026-12-02", exerciseId: null, name: "goblet squats", weightKg: 16, reps: 12 }),
    row({ id: "snm5", appointmentId: "apt2", day: "2026-12-02", exerciseId: null, name: "Farmer walk", distanceM: 40, perSide: true }),
  ];
  assert.deepEqual(typedNames(rows), ["goblet squats", "Farmer walk"]);
  const out = sessionsFrom(rows, { units: "imperial", ids: new Map([["goblet squats", GOBLET]]) });
  assert.equal(out.length, 2);
  assert.equal(out[0].doneOn, "2026-12-02");
  assert.ok(out.every(s => s.fromSessions && !s.mine && s.id.startsWith("studio:")));
  const [goblet, walk] = out[0].entries;
  assert.equal(goblet.exerciseId, GOBLET, "a typed name matched");
  assert.equal(walk.exerciseId, null, "one not matched stays a name");
  assert.deepEqual(walk.planned, { measure: "distance", unit: "yd", sets: 1 });
  assert.equal(walk.sets[0].distance, 44, "40 m in yards");
  assert.equal(walk.note, "Each side");
  const [squat, plank] = out[1].entries;
  assert.deepEqual(squat.sets.map(s => s.reps), [8, 7]);
  assert.equal(plank.planned.measure, "time");
  assert.equal(sessionsFrom(rows, { units: "metric" })[0].entries[1].sets[0].distance, 40);
});

test("a session also logged in Coach is left to Coach's for the record", () => {
  const studio = sessionsFrom([row({ weightKg: 60, reps: 8 }), row({ id: "snm9", appointmentId: "apt7", day: "2026-11-01", weightKg: 50, reps: 8 })]);
  const logs = [{ id: "wkl1", appointmentId: "apt1", doneOn: "2026-11-30", entries: [], createdAt: "2026-11-30T09:00:00Z" }];
  assert.equal(together(logs, studio).length, 3, "all three in the list");
  assert.deepEqual(together(logs, studio, { forHistory: true }).map(l => l.id), ["wkl1", "studio:apt7"]);
});

test("the best 1RM from sets of 10 or fewer, a library lift only", () => {
  const studio = sessionsFrom([
    row({ weightKg: 60, reps: 8 }), row({ id: "snm2", set: 2, weightKg: 40, reps: 15 }),
    row({ id: "snm3", exerciseId: null, name: "Something", weightKg: 100, reps: 1 }),
  ]);
  const bests = bestsFrom(studio);
  assert.deepEqual([...bests.keys()], [SQUAT]);
  assert.equal(bests.get(SQUAT).kg, Math.round(60 * 36 / 29 * 100) / 100);
  assert.equal(bests.get(SQUAT).fromSessions, true);
});

/* ------------------------------------------------- through the server */

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let standin, server, base, dir;
const up = async (url, what, logOf) => {
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(url)).status < 500) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`${what} didn't start:\n${logOf()}`);
};
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-numbers-"));
  const port = 5100 + Math.floor(Math.random() * 90), studioPort = port + 100;
  base = `http://127.0.0.1:${port}`;
  let slog = "", log = "";
  standin = spawn(process.execPath, ["scripts/standin-studio.mjs"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, STANDIN_PORT: String(studioPort) } });
  standin.stdout.on("data", d => { slog += d; }); standin.stderr.on("data", d => { slog += d; });
  await up(`http://127.0.0.1:${studioPort}/api/auth/me`, "The stand-in Studio", () => slog);
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: `http://127.0.0.1:${studioPort}`, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test" },
  });
  server.stdout.on("data", d => { log += d; }); server.stderr.on("data", d => { log += d; });
  await up(`${base}/api/health`, "Coach", () => log);
});
after(() => { server?.kill(); standin?.kill(); });

const jar = new Map();
const call = async (method, route, body) => {
  const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(";"); const at = kv.indexOf("="); jar.set(kv.slice(0, at), kv.slice(at + 1)); }
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

let program, squat;

/* Coach on its own (25 Dec 2026): a Studio trainer's clients are read from Studio only once their Coach account is
   linked on Studio's Link Coach page. Done here the way a person does it: Coach's start, Studio's Link Coach (the
   stand-in's form, posted with the state and challenge from Coach's address), and Coach's done with the code. */
const linkToStudio = async () => {
  const started = await call("POST", "/link/start");
  assert.equal(started.status, 200, JSON.stringify(started.body));
  const q = new URL(started.body.url).searchParams;
  const studio = new URL(started.body.url).origin;
  const approved = await fetch(`${studio}/link/coach/approve`, {
    method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ state: q.get("state") || "", challenge: q.get("challenge") || "" }).toString(),
  });
  const back = new URL(approved.headers.get("location"));
  const done = await call("POST", "/link/done", { code: back.searchParams.get("code"), state: back.searchParams.get("state") });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.linked, true);
};

test("a Studio trainer sees a client's Studio sessions, read-only", async () => {
  assert.equal((await call("POST", "/auth/login", { email: "alex@fixture.test", password: "fixture-pass" })).status, 200);
  await linkToStudio();
  const got = await call("GET", "/clients/cl1/sessions");
  assert.equal(got.status, 200, JSON.stringify(got.body));
  const studio = got.body.sessions.filter(s => s.fromSessions);
  assert.equal(studio.length, 2);
  assert.ok(studio[0].doneOn > studio[1].doneOn, "newest first");
  assert.ok(studio.every(s => !s.mine));
  const goblet = studio[0].entries.find(e => e.name === "goblet squats");
  assert.equal(goblet.exerciseId, GOBLET, "the typed name matched by findExercise");
  assert.equal(studio[1].entries.find(e => e.exerciseId === PLANK).planned.measure, "time");
  assert.equal((await call("GET", "/clients/cl2/sessions")).body.sessions.length, 0, "a client with none");
});

test("Last time, Next time and the 1RM read them; nothing is kept", async () => {
  const built = await call("POST", "/programs/build", { clientId: "cl1", aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "intermediate", name: "From Studio" });
  assert.equal(built.status, 200, JSON.stringify(built.body));
  program = built.body;
  const added = await call("POST", `/program-days/${program.days[0].id}/exercises`, { exerciseId: SQUAT, sets: "3", reps: "8", load: "135 lb" });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  squat = added.body.days[0].exercises.filter(e => e.exerciseId === SQUAT).at(-1);
  assert.equal(squat.lastTime.fromSessions, true);
  assert.equal(squat.lastTime.entry.sets.length, 3);
  assert.equal(squat.nextTime?.action, "up", JSON.stringify(squat.nextTime));
  assert.ok(squat.nextTime.weightKg > 61.3);
  assert.equal(added.body.oneRms[SQUAT].fromSessions, true);
  const tests = await call("GET", "/clients/cl1/tests");
  assert.ok(!(tests.body.tests || []).some(t => t.kind === "onerm"), "never copied into Fitness tests");
  /* The plan moved on (the suggestion used): it asks nothing more of that session. */
  const moved = await call("PATCH", `/program-exercises/${squat.id}`, { load: "140 lb" });
  assert.equal(moved.status, 200, JSON.stringify(moved.body));
  assert.equal(moved.body.days[0].exercises.find(e => e.id === squat.id).nextTime, undefined);
});
