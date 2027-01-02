import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Glenn's client programs from Studio 2 (server/restore/studio2-clients.js; Glenn, 2 Jan 2027: "Approve the list,
 * build the upload page"): the Primary Master's alone; the file checked and each old client matched by email, then by
 * name, archived clients too; each person brought in once onto the client chosen, none made current, supersets and
 * giant sets kept, both rounds of the library added once. The people here are made up.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, cookie = "";
const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    /* Studio answering a linked account's request with its own failure: noted as Studio's. */
    /* The client list: the key refused, so the clients kept in Coach. */
    if (req.url.includes("/clients")) { res.writeHead(409, { "Content-Type": "application/json" }); return res.end("{}"); }
    if (req.url.startsWith("/api/auth/door")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ door: "code" })); }
    res.writeHead(502, { "Content-Type": "application/json" }); res.end("{}");
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
before(async () => {
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-studio2c-"));
  const port = 5500 + Math.floor(Math.random() * 90);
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

const L1 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/restore/studio2-library.json"), "utf8"));
const L2 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/restore/studio2-library-2.json"), "utf8"));
const ex = (old, shown, sets, reps, joined = 0, note = "") => [old, shown, sets, reps, "", "", 60, joined, note];
const FILE = {
  kind: "studio2-client-programs", version: 1,
  clients: {
    old1: ["Sam", "Rivera", "sam.rivera@example.test"],
    old2: ["Alex", "Kim", "alex.old@example.test"],
    old3: ["Jo", "Park", "jo.park@example.test"],
    old4: ["Nobody", "Here", "nobody@example.test"],
  },
  programs: [
    ["old1", "Fat Burner", "2016-03-04", "Four weeks to lean out.", [
      ["Day 1: Legs", "Warm up 5 minutes first.", [
        ex("Prisoner Squat", "", "3", "15"),
        ex("BOSU Toe Taps", "", "3", "30 s", 0),
        ex("Dumbbell Lunge to Biceps Curl", "", "3", "12", 0, "Slow on the way down"),
      ]],
      ["Day 2: Circuit", "", [
        ex("Kettlebell Figure 8", "", "3", "10"),
        ex("Lying Windshield Wiper", "", "3", "10", 1),
        ex("Crab Touch", "", "3", "20", 1),
        ex("Abductor Knee Raise", "", "3", "15", 1),
      ]],
      ["Empty", "", []],
    ]],
    ["old1", "Strength 101", "2016-05-01", "", [["Full body", "", [ex("Barbell Deadlift", "", "5", "5")]]]],
    ["old2", "Mobility", "2015-01-02", "Stretch and foam roll.", [["Day 1", "", [ex("Side Plank", "", "2", "30 s")]]]],
    ["old3", "Old", "2015-02-02", "", [["Day 1", "", [ex("Machine Pull-up", "", "3", "8")]]]],
    ["old4", "Lost", "2015-02-02", "", [["Day 1", "", [ex("Machine Pull-up", "", "3", "8")]]]],
  ],
};
const person = (oldId) => FILE.programs.filter(p => p[0] === oldId);

test("both rounds' old names are linked, and the second round's ids are fresh", () => {
  const start = JSON.parse(fs.readFileSync(path.join(ROOT, "coach-iq/exercises.json"), "utf8"));
  const there = new Set([...start.exercises.map(x => x.id), ...L1.exercises.map(x => x.id)]);
  for (const x of L2.exercises) assert.equal(there.has(x.id), false, x.id);
  for (const id of Object.values(L2.links)) assert.ok(there.has(id) || L2.exercises.some(x => x.id === id), id);
  assert.equal(Object.keys(L2.links).length, 234);
  for (const n of Object.keys(L2.links)) assert.equal(L1.links[n], undefined, `only in one round: ${n}`);
});

test("matched by email, then name; each person once onto the client chosen", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  for (const [first, last, email, phone] of [["Sam", "Rivera", "sam.rivera@example.test", "415-555-0101"], ["Alex", "Kim", "alex.kim@example.test", "415-555-0102"],
    ["Jo", "Park", "jo.new@example.test", "415-555-0103"], ["Jo", "Park", "jo.other@example.test", "415-555-0104"]]) {
    assert.equal((await call("POST", "/clients", { firstName: first, lastName: last, email, phone })).status, 200);
  }
  assert.equal((await call("POST", "/restore/studio2-clients", { file: FILE })).status, 404, "a trainer: nothing here");
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_clients SET archived = 1 WHERE email = ?`).run("alex.kim@example.test");
  db.prepare(`UPDATE coach_accounts SET studio_key = 'x', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("ria@example.test");
  const id = (email) => db.prepare(`SELECT id FROM coach_clients WHERE email = ?`).get(email).id;

  assert.equal((await call("POST", "/restore/studio2-clients", { file: { kind: "other" } })).status, 400);
  let r = await call("POST", "/restore/studio2-clients", { file: FILE });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const by = Object.fromEntries(r.body.people.map(p => [p.oldId, p]));
  assert.equal(by.old1.clientId, id("sam.rivera@example.test")); assert.equal(by.old1.how, "email"); assert.equal(by.old1.programs, 2);
  assert.equal(by.old2.clientId, id("alex.kim@example.test"), "an archived client, by name"); assert.equal(by.old2.how, "name");
  assert.equal(by.old3.clientId, "", "two clients with that name: asked");
  assert.equal(by.old4.clientId, "");
  assert.deepEqual(r.body.unknown, []);
  assert.equal(r.body.clients.length, 4, "their own record left out");
  assert.equal(r.body.clients.find(c => c.name === "Alex Kim").archived, true);

  /* One person: the library first, once. */
  const before = db.prepare(`SELECT COUNT(*) AS n FROM coach_iq_docs WHERE kind = 'exercise'`).get().n;
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old1", clientId: by.old1.clientId, programs: person("old1") });
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 600));
  assert.equal(r.body.made, 2);
  assert.equal(r.body.library.exercises, 35, "both rounds: 30 and 5");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_iq_docs WHERE kind = 'exercise'`).get().n, before + 35);
  const rows = db.prepare(`SELECT * FROM coach_programs WHERE client_id = ? ORDER BY created_at`).all(by.old1.clientId);
  assert.equal(rows.length, 2);
  assert.equal(rows.filter(p => Number(p.current)).length, 0, "none made current");
  const burner = rows.find(p => p.name === "Fat Burner");
  assert.equal(burner.goal, "fat-loss"); assert.equal(rows.find(p => p.name === "Strength 101").level, "beginner");
  assert.match(burner.notes, /Four weeks to lean out\.\s+From Studio 2, made Mar 4, 2016\./);
  const days = db.prepare(`SELECT * FROM coach_program_days WHERE program_id = ? ORDER BY pos`).all(burner.id);
  assert.deepEqual(days.map(d => d.name), ["Day 1: Legs", "Day 2: Circuit"], "the empty day left out");
  assert.deepEqual(days.map(d => d.kind), ["legs", "circuit"]);
  assert.equal(days[0].notes, "Warm up 5 minutes first.");
  const items = db.prepare(`SELECT pe.* FROM coach_program_exercises pe JOIN coach_program_days d ON d.id = pe.day_id WHERE pe.program_id = ? ORDER BY d.pos, pe.pos`).all(burner.id);
  assert.equal(items.length, 7);
  const lib = new Map(db.prepare(`SELECT id, data FROM coach_iq_docs WHERE kind = 'exercise'`).all().map(x => [x.id, JSON.parse(x.data)]));
  for (const it of items) assert.ok(lib.has(it.exercise_id), `linked: ${it.display_name}`);
  assert.equal(lib.get(items[1].exercise_id).name, "Toe tap", "a new exercise");
  assert.equal(items[2].display_name, "Dumbbell Lunge to Biceps Curl", "the name as written");
  assert.equal(items[2].note, "Slow on the way down");
  assert.deepEqual(items.slice(3).map(it => Number(it.superset)), [0, 1, 1, 1], "a giant set: the three after the first joined");

  /* Once; a wrong client; somebody brought in later. */
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old1", clientId: by.old1.clientId, programs: person("old1") });
  assert.equal(r.status, 400); assert.match(r.body.error, /already been brought in/);
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old2", clientId: "cli000nop000xyz", programs: person("old2") });
  assert.equal(r.status, 400); assert.match(r.body.error, /Choose one of your clients/);
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old2", clientId: by.old2.clientId, programs: person("old1") });
  assert.equal(r.status, 400, "another person's programs");
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old2", clientId: by.old2.clientId, programs: person("old2") });
  assert.equal(r.status, 200); assert.equal(r.body.made, 1); assert.equal(r.body.library, null, "the library only once");
  assert.equal(db.prepare(`SELECT goal FROM coach_programs WHERE client_id = ?`).get(by.old2.clientId).goal, "mobility");
  r = await call("POST", "/restore/studio2-clients", { file: FILE });
  const now = Object.fromEntries(r.body.people.map(p => [p.oldId, p]));
  assert.ok(now.old1.done && now.old2.done); assert.equal(now.old3.done, null);
  r = await call("GET", "/restore/studio2-clients");
  assert.deepEqual(r.body, { people: 2, programs: 3 });

  /* And their own programs after: the library's first round already there. */
  r = await call("POST", "/restore/studio2");
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 400));
  assert.equal(r.body.done.programs, 29); assert.equal(r.body.done.library.exercises, 0);
  db.close();
});
