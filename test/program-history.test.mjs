import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * A program's history (program-history.js), through the real server: each kind of change kept in words with its
 * before and after, who, where it came from and why. A stand-in Studio that knows nobody, a scratch database.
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-history-"));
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

test("every change to a program is kept, with who, where from and why", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  const c = await call("POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery@example.test", phone: "415-555-0144" });
  const p = await call("POST", "/programs/build", { clientId: c.body.clientId, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "intermediate", name: "Kept" });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const id = p.body.id;
  let full = (await call("GET", `/programs/${id}`)).body;
  const day = full.days[0], [e1, e2] = day.exercises;
  const history = async () => (await call("GET", `/programs/${id}/history`)).body.history;
  assert.deepEqual(await history(), []);

  assert.equal((await call("PATCH", `/program-exercises/${e1.id}`, { sets: "5", why: "More volume for the meet" })).status, 200);
  let h = await history();
  assert.equal(h.length, 1);
  assert.match(h[0].what, new RegExp(`${day.name}, ${e1.name}: sets ${e1.sets} → 5`));
  assert.equal(h[0].why, "More volume for the meet");
  assert.equal(h[0].source, "you");
  assert.equal(h[0].by, "Ria Dee");
  assert.deepEqual(h[0].after, { sets: "5" });

  assert.equal((await call("PATCH", `/program-days/${day.id}`, { minutes: 75, source: "summary", why: "Took about 75 minutes the last 3 times." })).status, 200);
  h = await history();
  assert.match(h[0].what, /Planned time (none|\d+ min) → 75 min/);
  assert.equal(h[0].source, "summary");

  assert.equal((await call("DELETE", `/program-exercises/${e2.id}`)).status, 200);
  h = await history();
  assert.equal(h[0].what, `${day.name}: took off ${e2.name}`);
  assert.equal(h[0].why, "");

  assert.equal((await call("PATCH", `/programs/${id}`, { name: "Kept Again" })).status, 200);
  h = await history();
  assert.equal(h[0].what, "Name Kept → Kept Again");
  assert.equal(h.length, 4);

  /* A change that changes nothing keeps nothing. */
  assert.equal((await call("PATCH", `/program-exercises/${e1.id}`, { sets: "5" })).status, 200);
  assert.equal((await history()).length, 4);
  /* A source the page may not claim is kept as the trainer's own. */
  assert.equal((await call("PATCH", `/program-exercises/${e1.id}`, { sets: "4", source: "template" })).status, 200);
  assert.equal((await history())[0].source, "you");
});

test("the summary's time check: three timed sessions, then Plan N min or Take off sets, kept with why", async () => {
  const c = await call("POST", "/clients", { firstName: "Jo", lastName: "Reyes", email: "jo@example.test", phone: "415-555-0145" });
  const p = await call("POST", "/programs/build", { clientId: c.body.clientId, aim: "strength", days: [{ kind: "full", minutes: 45 }], level: "intermediate", name: "Timed" });
  const full = (await call("GET", `/programs/${p.body.id}`)).body;
  const day = full.days[0];
  const check = async () => (await call("GET", `/program-days/${day.id}/time-check`)).body;
  const log = (doneOn, start, end) => call("POST", `/clients/${c.body.clientId}/sessions`, { programId: full.id, dayId: day.id, doneOn, units: "imperial",
    details: { start, end }, entries: [{ peId: day.exercises[0].id, done: true, sets: [{ reps: 5, weightKg: 60 }] }] });
  const first = await log("2026-12-20", "09:00", "10:05");
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal((await log("2026-12-23", "09:00", "10:00")).status, 200);
  let t = await check();
  assert.equal(t.count, 2);
  assert.equal(t.off, undefined);
  assert.equal((await log("2026-12-27", "09:00", "10:10")).status, 200);
  t = await check();
  assert.equal(t.planned, 45);
  assert.equal(t.average, 65);
  assert.equal(t.off, true);
  assert.equal(t.useMinutes, 60);
  assert.ok(t.cut.sets.length > 0);
  /* The last exercise is the first to lose a set. */
  assert.equal(t.cut.sets[0].id, day.exercises[day.exercises.length - 1].id);

  const why = `The last 3 sessions took 70, 60, 65 minutes, about 65 on average, against 45 planned.`;
  assert.equal((await call("PATCH", `/program-days/${day.id}`, { minutes: 60, source: "summary", why })).status, 200);
  const h = (await call("GET", `/programs/${full.id}/history`)).body.history;
  assert.equal(h[0].what, `${day.name}: Planned time 45 min → 60 min`);
  assert.equal(h[0].source, "summary");
  assert.equal(h[0].why, why);
  /* Now within 10 minutes of its plan, it says nothing. */
  assert.equal((await check()).off, false);
});
