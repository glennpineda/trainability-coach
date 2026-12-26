import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Progress, the next block and session times (workout logging, phase 2's
 * rest), through the real server: a Coach account and a client kept in
 * Coach, a strength program, and three sessions with its lifts stuck at the
 * same weight that each ran 20 minutes long. A stand-in Studio that knows
 * nobody, a scratch database, no Stripe.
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-progress-flow-"));
  const port = 5200 + Math.floor(Math.random() * 90);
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

let clientId, program, day, lifts;
const ago = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

test("a strength program with its lifts at 100 kg for 5 to 8", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  assert.equal((await call("PUT", "/my-settings", { units: "metric" })).status, 200);
  const c = await call("POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery@example.test", phone: "415-555-0144" });
  clientId = c.body.clientId;
  const p = await call("POST", "/programs/build", { clientId, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "intermediate", name: "Avery's strength" });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  program = p.body;
  day = program.days[0];
  lifts = day.exercises.filter(e => /^\d+(–\d+)?$/.test(e.reps || "")).slice(0, 2);
  assert.equal(lifts.length, 2, "two lifts written in reps");
  for (const e of lifts) {
    const r = await call("PATCH", `/program-exercises/${e.id}`, { sets: "3", reps: "5–8", load: "100 kg" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  }
  program = (await call("GET", `/programs/${program.id}`)).body;
  day = program.days[0];
  lifts = lifts.map(l => day.exercises.find(e => e.id === l.id));
});

test("three sessions the same, each 80 minutes", async () => {
  for (const n of [9, 6, 3]) {
    const r = await call("POST", `/clients/${clientId}/sessions`, {
      programId: program.id, dayId: day.id, doneOn: ago(n), units: "metric",
      details: { effort: 8, start: "07:00", end: "08:20" },
      entries: day.exercises.map(e => (lifts.includes(e)
        ? { peId: e.id, done: true, sets: [1, 2, 3].map(() => ({ reps: 5, weightKg: 100 })) }
        : { peId: e.id, done: true })),
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  }
});

test("the client's page: progress towards strength, the lifts' estimated 1RMs", async () => {
  const s = await call("GET", `/clients/${clientId}/sessions`);
  assert.equal(s.status, 200);
  const p = s.body.progress;
  assert.equal(p.goalLabel, "Strength");
  assert.equal(p.cards[0].kind, "lifts");
  assert.equal(p.cards[0].lifts.length, 2);
  /* 100 kg × 5 is about 112.5 kg (Brzycki), every time. */
  assert.match(p.cards[0].lifts[0].verdict, /^112\.5 kg → 112\.5 kg: about the same for (6 days|a week)$/);
});

test("the designer: the progress line, the next block, and the day's real time", async () => {
  const p = (await call("GET", `/programs/${program.id}`)).body;
  assert.match(p.progressLine, /112\.5 kg → 112\.5 kg/);
  assert.ok(p.nextBlock, "most main lifts stalled");
  assert.deepEqual(p.nextBlock.stalled.sort(), lifts.map(e => e.name).sort());
  assert.equal(p.nextBlock.reps, "3–5", "heavier after 5 to 8");
  assert.match(p.nextBlock.why, /have stalled: the same for three sessions\. Time for the next block\.$/);
  const real = p.days[0].realTime;
  assert.equal(real.minutes, 80);
  assert.equal(real.planned, 60);
  assert.equal(real.use, 75);
  assert.match(real.why, /^Day A has taken Avery about 80 minutes the last 3 times, not the 60 planned\. Or make it fit/);
  const used = await call("PATCH", `/program-days/${day.id}`, { minutes: 75 });
  assert.equal(used.status, 200);
  assert.equal(used.body.days[0].realTime, undefined, "75 planned, 80 taken: close enough");
});

test("Start the next block: a new program, heavier, its weights from the 1RMs; this one left as it was", async () => {
  const made = await call("POST", `/programs/${program.id}/next-block`);
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const next = (await call("GET", `/programs/${made.body.id}`)).body;
  assert.equal(next.name, "Avery's strength, block 2");
  assert.equal(next.clientId, clientId);
  assert.equal(next.days.length, 1);
  assert.equal(next.days[0].exercises.length, day.exercises.length);
  assert.equal(next.days[0].minutes, 75, "the day as it is now");
  for (const l of lifts) {
    const e = next.days[0].exercises.find(x => x.exerciseId === l.exerciseId);
    assert.deepEqual([e.sets, e.reps], ["3", "3–5"], "the sets as they were");
    /* 80% (5 reps with two to spare) of 112.5 kg is 90 kg. */
    assert.equal(e.load, "90 kg");
  }
  const old = (await call("GET", `/programs/${program.id}`)).body;
  assert.deepEqual(lifts.map(l => old.days[0].exercises.find(e => e.id === l.id).reps), ["5–8", "5–8"]);
  assert.ok(made.body.programs.some(x => x.id === program.id), "still on the list");
  /* The new block's plan has moved on from what was done: nothing to stall on. */
  assert.equal((await call("POST", `/programs/${made.body.id}/next-block`)).status, 409);
});
