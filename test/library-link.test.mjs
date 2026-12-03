import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { kindsFor, KINDS, FIELDS } from "../src/lib/numbers.js";

/* The library for Studio's numbers: GET /api/library-link/exercises, with the client link's secret. */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SECRET = "library-link-test-secret-0123456789abcdef";
let server, base;

before(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-library-link-"));
  const port = 5100 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: "http://127.0.0.1:9", COACH_LINK_SECRET: SECRET, STRIPE_SECRET_KEY: "", NODE_ENV: "test" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(() => server?.kill());

const get = (headers = {}) => fetch(`${base}/api/library-link/exercises`, { headers });

test("each exercise takes the kinds its measures and load allow", () => {
  assert.deepEqual(kindsFor({ measures: ["reps"], loaded: true }), ["onerm", "repmax"]);
  assert.deepEqual(kindsFor({ measures: ["reps"], loaded: false }), ["maxreps"]);
  assert.deepEqual(kindsFor({ measures: ["time"] }), ["longest"]);
  assert.deepEqual(kindsFor({ measures: ["distance"] }), ["farthest"]);
  assert.deepEqual(kindsFor({ measures: ["distance", "time", "calories"] }), ["longest", "farthest", "fastest", "calories"]);
  for (const k of KINDS) for (const f of k.fields) assert.ok(FIELDS[f.key], `${k.key} asks for ${f.key}`);
});

test("only with the secret", async () => {
  assert.equal((await get()).status, 401);
  assert.equal((await get({ Authorization: "Bearer nope" })).status, 401);
});

test("the library with ids, the kinds and what each asks for", async () => {
  const r = await get({ Authorization: `Bearer ${SECRET}` });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.match(body.version, /^[0-9a-f]{16}$/);
  assert.ok(body.exercises.length > 250);
  assert.deepEqual(body.how.map(h => h.key), ["tested", "estimated", "session"]);
  const byName = (n) => body.exercises.find(x => x.name === n);
  for (const x of body.exercises) {
    assert.match(x.id, /^exr\w+$/);
    assert.ok(x.kinds.length > 0, `${x.name} takes a kind of number`);
  }
  const squat = body.exercises.find(x => x.implement === "Barbell" && /squat/i.test(x.name));
  assert.deepEqual(squat.kinds, ["onerm", "repmax"]);
  assert.equal(squat.loaded, true);
  assert.deepEqual(byName("Plank").kinds, ["longest"]);
  assert.deepEqual(byName("Rowing machine").kinds, ["longest", "farthest", "fastest", "calories"]);
  assert.ok(byName("Farmer's carry").kinds.includes("farthest"));

  /* Unchanged, it says so. */
  const again = await get({ Authorization: `Bearer ${SECRET}`, "If-None-Match": `"${body.version}"` });
  assert.equal(again.status, 304);
});
