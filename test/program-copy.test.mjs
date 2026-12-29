import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * One program used for another client (Ideas scout, 28 Dec 2026, idea 1; Glenn, 29 Dec 2026: "Yeah"), through the
 * real server: an advanced program of Avery's, copied for Jordan as a beginner, with a weight on two lifts and a 1RM
 * for only one of them. Nothing is made until asked; Avery's stays as it is.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir;
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-program-copy-"));
  const port = 6200 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "" },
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

test("Avery's advanced program, copied for Jordan as a beginner: swaps said, weights from Jordan's 1RM or left out", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.copy@example.test", password: "goodpassword", country: "US" })).status, 200);
  assert.equal((await call("PUT", "/my-settings", { units: "metric" })).status, 200);
  const avery = (await call("POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "avery.copy@example.test", phone: "415-555-0191" })).body.clientId;
  const jordan = (await call("POST", "/clients", { firstName: "Jordan", lastName: "Reyes", email: "jordan.copy@example.test", phone: "415-555-0192" })).body.clientId;
  const p = (await call("POST", "/programs/build", { clientId: avery, aim: "strength", days: [{ kind: "full", minutes: 60 }, { kind: "full", minutes: 60 }], level: "advanced", name: "Avery's strength" })).body;
  const rows = p.days.flatMap(d => d.exercises.filter(e => !e.part));
  const lifts = rows.filter(e => /^\d+(–\d+)?$/.test(e.reps || "")).slice(0, 2);
  assert.equal(lifts.length, 2);
  for (const e of lifts) assert.equal((await call("PATCH", `/program-exercises/${e.id}`, { sets: "3", reps: "5", load: "100 kg" })).status, 200);
  /* A 1RM for Jordan on the first lift only. */
  const t = await call("POST", `/clients/${jordan}/tests`, { kind: "onerm", takenOn: new Date().toISOString().slice(0, 10), units: "metric", exerciseId: lifts[0].exerciseId, method: "tested", weight: "80" });
  assert.equal(t.status, 200, JSON.stringify(t.body));

  const ask = { clientId: jordan, placeId: "", name: "Jordan's strength", level: "beginner" };
  assert.equal((await call("POST", `/programs/${p.id}/copy`, { ...ask, level: "pro" })).status, 400);
  assert.equal((await call("POST", `/programs/${p.id}/copy`, { ...ask, clientId: "cli000aaa000aaa" })).status, 400);
  /* As advanced as Avery: nothing swapped, so the weights alone. Jordan's 1RM, 80 kg, at 5 reps is worked out; the
     other lift has none, so Avery's 100 kg is left out and said. */
  const same = await call("POST", `/programs/${p.id}/copy`, { ...ask, level: "advanced" });
  assert.equal(same.status, 200, JSON.stringify(same.body));
  assert.equal(same.body.id, undefined, "nothing made by looking");
  assert.equal(same.body.total, p.days.reduce((n, d) => n + d.exercises.length, 0));
  assert.deepEqual(same.body.changes.map(c => c.from), [`${lifts[0].name}: 100 kg`], JSON.stringify(same.body.changes));
  assert.match(same.body.changes[0].why, /of Jordan's 1RM \(80 kg\) for 5 reps/);
  assert.notEqual(same.body.changes[0].to, "100 kg");
  assert.equal(same.body.notes.length, 1);
  assert.match(same.body.notes[0], new RegExp(`^${lifts[1].name} \\(Day .\\): Jordan has no 1RM for it, so Avery's 100 kg is left out`));
  /* As a beginner: what is above it swapped, each with why, never twice in a day. */
  const look = await call("POST", `/programs/${p.id}/copy`, ask);
  const swaps = look.body.changes.filter(c => !c.from.includes(":"));
  assert.ok(swaps.length > 0);
  for (const c of swaps) assert.match(c.why, /above Jordan's level \(beginner\)/);
  const made = await call("POST", `/programs/${p.id}/copy`, { ...ask, make: true });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.ok(made.body.id);
  const copy = (await call("GET", `/programs/${made.body.id}`)).body;
  assert.equal(copy.name, "Jordan's strength");
  assert.equal(copy.clientId, jordan);
  assert.equal(copy.level, "beginner");
  assert.equal(copy.days.length, 2);
  assert.equal(copy.days.reduce((n, d) => n + d.exercises.length, 0), look.body.total);
  for (const d of copy.days) {
    const ids = d.exercises.map(e => e.exerciseId);
    assert.equal(new Set(ids).size, ids.length, `${d.name}: no exercise twice`);
  }
  const was = new Set(rows.map(e => e.exerciseId));
  assert.equal(copy.days.flatMap(d => d.exercises).filter(e => !was.has(e.exerciseId)).length, new Set(swaps.map(c => `${c.day}|${c.to}`)).size);
  /* Avery's is as it was. */
  const still = (await call("GET", `/programs/${p.id}`)).body;
  assert.equal(still.clientId, avery);
  assert.equal(still.level, "advanced");
  assert.deepEqual(still.days.flatMap(d => d.exercises.map(e => e.exerciseId)), rows.length ? p.days.flatMap(d => d.exercises.map(e => e.exerciseId)) : []);
});
