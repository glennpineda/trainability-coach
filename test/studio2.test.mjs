import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Glenn's programs from Studio 2 (server/restore/studio2.js; Glenn, 2 Jan 2027: "Approve the list, build the import"):
 * the Primary Master's alone, once; the library gains what was approved, checked clean and undoable; the 29 programs
 * land on their own record with every exercise linked, the old names kept as written, joined ones as supersets.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, cookie = "";
const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    /* Studio answering a linked account's request with its own failure: noted as Studio's. */
    if (req.url.startsWith("/api/auth/door")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ door: "code" })); }
    res.writeHead(502, { "Content-Type": "application/json" }); res.end("{}");
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
before(async () => {
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-studio2-"));
  const port = 5400 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", ANTHROPIC_API_KEY: "", SMTP_HOST: "", EMAIL_GATEWAY_URL: "", TWILIO_ACCOUNT_SID: "",
      VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

const PROGRAMS = JSON.parse(fs.readFileSync(path.join(ROOT, "server/restore/studio2-programs.json"), "utf8"));
const LIBRARY = JSON.parse(fs.readFileSync(path.join(ROOT, "server/restore/studio2-library.json"), "utf8"));

test("every old name is linked, and the file's own ids are fresh", () => {
  const names = new Set(PROGRAMS.flatMap(p => p[3].flatMap(d => d[2].map(i => i[0]))));
  assert.equal(PROGRAMS.length, 29);
  for (const n of names) assert.ok(LIBRARY.links[n], `linked: ${n}`);
  const start = JSON.parse(fs.readFileSync(path.join(ROOT, "coach-iq/exercises.json"), "utf8"));
  const there = new Set(start.exercises.map(x => x.id));
  for (const x of LIBRARY.exercises) assert.equal(there.has(x.id), false, x.id);
  for (const id of Object.values(LIBRARY.links)) assert.ok(there.has(id) || LIBRARY.exercises.some(x => x.id === id), id);
});

test("the Primary Master's alone, once, onto their own record", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  assert.equal((await call("GET", "/restore/studio2")).status, 404, "a trainer: nothing here");
  assert.equal((await call("POST", "/restore/studio2")).status, 404);
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'x', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("ria@example.test");
  let r = await call("GET", "/restore/studio2");
  assert.equal(r.status, 200); assert.equal(r.body.programs, 29); assert.equal(r.body.done, null);
  const libOf = () => ({ exercises: db.prepare(`SELECT id, data FROM coach_iq_docs WHERE kind = 'exercise'`).all().map(r => ({ id: r.id, ...JSON.parse(r.data) })) });
  const before = libOf();
  r = await call("POST", "/restore/studio2");
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 800));
  assert.equal(r.body.done.programs, 29);
  assert.equal(r.body.done.library.exercises, 30);
  assert.ok(r.body.done.library.named > 50, `names added on ${r.body.done.library.named}`);
  assert.ok(r.body.done.history?.startsWith("lih"), "one change in the library's history");
  const self = r.body.clientId;
  assert.equal(db.prepare(`SELECT self FROM coach_clients WHERE id = ?`).get(self).self, 1);

  /* The programs, as written in the old app. */
  const rows = db.prepare(`SELECT * FROM coach_programs WHERE client_id = ? ORDER BY created_at`).all(self);
  assert.equal(rows.length, 29);
  assert.equal(rows.filter(p => Number(p.current)).length, 0, "none made current");
  const grim = rows.find(p => p.name === "The Grim");
  assert.match(grim.notes, /From Studio 2, made Jun 20, 2015\./);
  const ignition = rows.find(p => p.name === "Ignition");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_program_days WHERE program_id = ?`).get(ignition.id).n, 3, "the empty test day left out");
  const items = db.prepare(`SELECT pe.*, d.name AS day FROM coach_program_exercises pe JOIN coach_program_days d ON d.id = pe.day_id WHERE pe.program_id IN (${rows.map(() => "?").join(",")})`).all(...rows.map(p => p.id));
  assert.equal(items.length, PROGRAMS.reduce((n, p) => n + p[3].reduce((m, d) => m + d[2].length, 0), 0));
  const lib = libOf();
  const ids = new Set(lib.exercises.map(x => x.id));
  for (const it of items) assert.ok(ids.has(it.exercise_id), `linked to the library: ${it.display_name}`);
  const warm = items.find(it => it.program_id === grim.id && it.display_name === "Barbell Squat (Warm-up)");
  assert.equal(warm.sets, "2"); assert.equal(warm.reps, "15"); assert.equal(warm.tempo, "2-0-2-0"); assert.equal(warm.effort, "Light"); assert.equal(warm.rest_seconds, 60);
  const arc = rows.find(p => p.name === "The ARC");
  const joined = items.filter(it => it.program_id === arc.id && Number(it.superset)).length;
  assert.equal(joined, 5, "joined to the one before: a superset");
  const solid = items.find(it => it.program_id === rows.find(p => p.name === "Solid Muscle").id && it.display_name === "Treadmill Interval Training");
  assert.equal(solid.note, "10 percent grade, 30-second sprints and 1 minute rest");
  assert.equal(rows.find(p => p.name === "SMR Techniques").goal, "mobility");

  /* The library: the new exercises, the names, the way up. */
  assert.equal(lib.exercises.length, before.exercises.length + 30);
  const kick = lib.exercises.find(x => x.name === "Triceps kickback" || x.name === "Dumbbell triceps kickback");
  assert.ok(kick, "a new exercise");
  assert.ok(lib.exercises.some(x => (x.aliases || []).includes("e-z bar biceps curl") || (x.aliases || []).some(a => /ez[- ]?bar curl/i.test(a)) || /EZ-bar curl/i.test(x.name)));

  /* Once. */
  r = await call("POST", "/restore/studio2");
  assert.equal(r.status, 400); assert.match(r.body.error, /already been brought in/);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ?`).get(self).n, 29);
  r = await call("GET", "/restore/studio2");
  assert.equal(r.body.done.programs, 29);
  db.close();
});
