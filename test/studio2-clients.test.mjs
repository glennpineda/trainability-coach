import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
let s101Id = "";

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
const ex = (old, shown, sets, reps, joined = 0, note = "", lb = 0) => [old, shown, sets, reps, "", "", 60, joined, note, lb];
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
    ["old1", "Strength 101", "2016-05-01", "Five by five.", [["Full body", "", [ex("Barbell Deadlift", "", "5", "5", 0, "", 225)]]], ["Increase strength", "Intermediate", 9, 1],
      /* Its logged sessions: [day, done on, start, end, logged by (0 them, 1 the client, or a trainer's name),
         [[exercise, [[reps, lb, seconds, rpe]], notes]], [[added on the day, sets, notes]]] */
      [[0, "2016-05-03", "07:00", "", 1, [], []],
       [0, "2016-05-10", "07:00", "07:45", 0, [[0, [[5, 225, 0, 8], [5, 235, 0, 9], [5, 245, 0, 9]], "Felt strong"]], [["Plank", [[0, 0, 60, 0]], ""]]],
       [0, "2016-05-17", "", "", "Pat Doe", [[0, [[3, 265, 0, 0]], ""]], []],
       [3, "2016-05-20", "", "", 0, [[0, [[5, 200, 0, 0]], ""]], []]]],
    ["old2", "Mobility", "2015-01-02", "Stretch and foam roll.", [["Day 1", "", [ex("Side Plank", "", "2", "30 s")]]]],
    ["old3", "Old", "2015-02-02", "", [["Day 1", "", [ex("Machine Pull-up", "", "3", "8")]]]],
    ["old4", "Lost", "2015-02-02", "", [["Day 1", "", [ex("Machine Pull-up", "", "3", "8")]]]],
  ],
  others: [
    ["Pat Doe", 1, "Arm Day", "2017-04-04", "Pump.", [["Arms", "", [ex("Ez bar bicep curl", "", "3", "12", 0, "", 7.5), ex("Skullcrushers", "", "3", "12", 1)]]], null],
    ["Pat Doe", 0, "Burner", "2018-01-01", "Sweat it out.", [["Go", "", [ex(" Bosu burpee ", "", "3", "10"), ex("Goblet squts", "", "3", "12")]]], ["Fat loss", "Beginner", 0, 1]],
  ],
  /* [day, weight lb, body fat, neck, shoulders, chest, waist, hips, arm L R, thigh L R, calf L R (in), heart rate, bp top,
     bottom, forearm L R (in), notes] */
  measurements: { old1: [
    ["2016-02-01", 188, 20, 15, 46, 40, 36, 38, 14, 14.25, 22, 22, 15, 15, 62, 120, 80, 11.5, 11.75, "Felt good"],
    ["2016-05-01", 185, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 130, 0, 0, 0, ""],
    ["2016-06-01", 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ""],
  ] },
  ownMeasurements: [["2019-01-01", 170, 12, 0, 0, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ""]],
  ownStore: [["The Grim", "2015-06-20", ["Increase strength", "Intermediate", 0, 1]], ["F19", "2019-07-10", ["Muscle building", "Advanced", 9, 1]], ["Not there", "2010-01-01", ["Other", "Beginner", 0, 0]]],
};
const person = (oldId) => FILE.programs.filter(p => p[0] === oldId);

test("both rounds' old names are linked, and the second round's ids are fresh", () => {
  const start = JSON.parse(fs.readFileSync(path.join(ROOT, "coach-iq/exercises.json"), "utf8"));
  const there = new Set([...start.exercises.map(x => x.id), ...L1.exercises.map(x => x.id)]);
  for (const x of L2.exercises) assert.equal(there.has(x.id), false, x.id);
  for (const id of Object.values(L2.links)) assert.ok(there.has(id) || L2.exercises.some(x => x.id === id), id);
  assert.equal(Object.keys(L2.links).length, 234);
  const L3 = JSON.parse(fs.readFileSync(path.join(ROOT, "server/restore/studio2-library-3.json"), "utf8"));
  assert.equal(Object.keys(L3.links).length, 148);
  for (const id of Object.values(L3.links)) assert.ok(there.has(id) || L2.exercises.some(x => x.id === id), id);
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
  assert.deepEqual(r.body.others, { programs: 2, trainers: 1, listed: 1, done: null });
  assert.deepEqual(r.body.listings, { own: 3, clients: 1, done: null });
  assert.deepEqual(r.body.ownMeasured, { sets: 1, done: null });
  assert.equal(by.old1.measured, 3); assert.equal(by.old2.measured, 0); assert.equal(by.old1.logs, 4);
  assert.equal(r.body.clients.length, 4, "their own record left out");
  assert.equal(r.body.clients.find(c => c.name === "Alex Kim").archived, true);

  /* One person: the library first, once. */
  const before = db.prepare(`SELECT COUNT(*) AS n FROM coach_iq_docs WHERE kind = 'exercise'`).get().n;
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old1", clientId: by.old1.clientId, programs: person("old1"), measurements: FILE.measurements.old1 });
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 600));
  assert.equal(r.body.made, 2);
  /* Their measurements: pounds and inches kept in metric, forearm too; a waist of 3 in and a lone top number left out;
     a set with no numbers skipped. */
  assert.deepEqual(r.body.measured, { sets: 2, skipped: 1, dropped: 2 });
  const sets = db.prepare(`SELECT * FROM coach_measurements WHERE client_id = ? ORDER BY taken_on`).all(by.old1.clientId);
  assert.equal(sets.length, 2);
  assert.equal(sets[0].taken_on, "2016-02-01"); assert.ok(Math.abs(sets[0].weight - 85.28) < 0.01, String(sets[0].weight));
  assert.equal(sets[0].waist, 91.44); assert.equal(sets[0].forearm_l, 29.21); assert.equal(sets[0].forearm_r, 29.84);
  assert.equal(sets[0].shoulders, 116.84); assert.equal(sets[0].heart_rate, 62); assert.equal(sets[0].bp_sys, 120); assert.equal(sets[0].bp_dia, 80);
  assert.equal(sets[0].note, "Felt good · From Studio 2."); assert.equal(sets[1].note, "From Studio 2.");
  assert.equal(sets[1].waist, null); assert.equal(sets[1].bp_sys, null); assert.ok(sets[1].weight > 83);
  /* Their logged sessions, on the program and day, oldest first; one whose day isn't there skipped. */
  assert.deepEqual(r.body.logs, { saved: 3, skipped: 1 });
  assert.equal(r.body.library.exercises, 35, "the rounds: 30, 5 and none");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_iq_docs WHERE kind = 'exercise'`).get().n, before + 35);
  const rows = db.prepare(`SELECT * FROM coach_programs WHERE client_id = ? ORDER BY created_at`).all(by.old1.clientId);
  assert.equal(rows.length, 2);
  assert.equal(rows.filter(p => Number(p.current)).length, 0, "none made current");
  const burner = rows.find(p => p.name === "Fat Burner");
  assert.equal(burner.goal, "fat-loss");
  /* Strength 101 was in the old store: its goal and level from there (not "beginner" from its name), and a template
     with the listing filled in, not on sale. */
  const s101 = rows.find(p => p.name === "Strength 101");
  s101Id = s101.id;
  assert.equal(s101.created_at, "2016-05-01T12:00:00.000Z", "dated as made in Studio 2 (Program_T created)");
  assert.equal(s101.goal, "strength"); assert.equal(s101.level, "intermediate");
  /* The old weight, in pounds; none where there was none. */
  assert.equal(db.prepare(`SELECT load_text FROM coach_program_exercises WHERE program_id = ?`).get(s101.id).load_text, "225 lb");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_program_exercises WHERE load_text != '' AND program_id != ?`).get(s101.id).n, 0);
  const tpl = db.prepare(`SELECT * FROM coach_programs WHERE template = 1 AND from_program_id = ?`).get(s101.id);
  assert.ok(tpl, "a template of it"); assert.equal(Number(tpl.store_on), 0, "not on sale");
  const listing = JSON.parse(tpl.store_listing);
  const logs = db.prepare(`SELECT * FROM coach_workout_logs WHERE program_id = ? ORDER BY done_on`).all(s101.id).map(l => ({ ...l, entries: JSON.parse(l.entries), details: JSON.parse(l.details) }));
  assert.deepEqual(logs.map(l => l.done_on), ["2016-05-03", "2016-05-10", "2016-05-17"]);
  assert.equal(logs[0].logged_by, "client"); assert.equal(logs[0].trainer_name, "Sam Rivera"); assert.equal(logs[0].details.marked, true);
  assert.equal(logs[0].entries[0].done, false); assert.equal(logs[0].details.start, "07:00");
  const dl = logs[1].entries[0];
  assert.equal(dl.done, true); assert.equal(dl.sets.length, 3); assert.equal(dl.sets[0].reps, 5); assert.equal(dl.sets[0].weightKg, 102.06);
  assert.equal(dl.note, "Felt strong · RPE 8, 9, 9"); assert.equal(dl.planned.load, "225 lb");
  assert.deepEqual(logs[1].details, { start: "07:00", end: "07:45" });
  assert.equal(logs[1].note, "Also done: Plank (60 s) · From Studio 2."); assert.equal(logs[1].units, "imperial"); assert.equal(logs[1].logged_by, "");
  assert.equal(logs[2].trainer_name, "Pat Doe"); assert.equal(logs[2].day_id, logs[1].day_id);
  /* And their estimated 1RMs, as any logged session makes: 245 lb × 5, then beaten by 265 lb × 3. */
  const rms = db.prepare(`SELECT taken_on FROM coach_fitness_tests WHERE client_id = ? AND kind = 'onerm' ORDER BY taken_on`).all(by.old1.clientId);
  assert.deepEqual(rms.map(t => t.taken_on), ["2016-05-10", "2016-05-17"]);
  /* Years without it since: too old to go by, said under it on Fitness tests (src/lib/one-rm-now.js). */
  const tests = await call("GET", `/clients/${by.old1.clientId}/tests`);
  const rmNow = Object.values(tests.body.oneRmNow);
  assert.equal(rmNow.length, 1); assert.equal(rmNow[0].tooOld, true); assert.equal(rmNow[0].kg, null); assert.ok(rmNow[0].recordKg > 120);
  assert.equal(listing.title, "Strength 101"); assert.equal(listing.about, "Five by five."); assert.equal(listing.priceCents, 900); assert.equal(listing.category, "strength");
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
  assert.deepEqual(r.body, { people: 2, programs: 3, measured: 2, logs: 3 });

  /* A step cut off (the server stopped): its work made, its done marker never saved, its started mark left. The next
     try clears what it left, then brings them in once. A mark left by a step that did finish clears nothing. */
  const setting = (name) => JSON.parse(db.prepare(`SELECT value FROM coach_settings WHERE name = ?`).get(name)?.value || "{}");
  const put = (name, v) => {
    if (db.prepare(`SELECT 1 FROM coach_settings WHERE name = ?`).get(name)) db.prepare(`UPDATE coach_settings SET value = ? WHERE name = ?`).run(JSON.stringify(v), name);
    else db.prepare(`INSERT INTO coach_settings (name, value, updated_at) VALUES (?, ?, ?)`).run(name, JSON.stringify(v), new Date().toISOString());
  };
  const onOld2 = () => db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ?`).get(by.old2.clientId).n;
  const at2 = db.prepare(`SELECT MIN(created_at) AS at FROM coach_programs WHERE client_id = ?`).get(by.old2.clientId).at;
  const had2 = setting("studio2_client_programs"); delete had2.people.old2; had2.programs -= 1; put("studio2_client_programs", had2);
  put("studio2_pending", { "person old2": { at: at2, recordId: by.old2.clientId } });
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old2", clientId: by.old2.clientId, programs: person("old2") });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(onOld2(), 1, "no doubles after a cut-off try");
  assert.deepEqual(setting("studio2_pending"), {});
  const onOld1 = db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ?`).get(by.old1.clientId).n;
  put("studio2_pending", { "person old1": { at: "2000-01-01T00:00:00.000Z", recordId: by.old1.clientId } });
  r = await call("POST", "/restore/studio2-clients/person", { oldId: "old1", clientId: by.old1.clientId, programs: person("old1") });
  assert.equal(r.status, 400); assert.match(r.body.error, /already been brought in/);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ?`).get(by.old1.clientId).n, onOld1, "finished work kept");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_measurements WHERE client_id = ?`).get(by.old1.clientId).n, 2);
  assert.deepEqual(setting("studio2_pending"), {});

  /* The other trainers' programs, on their own record, saying who made them; once. */
  assert.equal((await call("POST", "/restore/studio2-clients/others", { programs: [["x"]] })).status, 400);
  r = await call("POST", "/restore/studio2-clients/others", { programs: FILE.others });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.made, 2);
  const self = db.prepare(`SELECT id FROM coach_clients WHERE self = 1`).get().id;
  const arm = db.prepare(`SELECT * FROM coach_programs WHERE client_id = ? AND name = 'Arm Day'`).get(self);
  assert.match(arm.notes, /Pump\.\s+Made by Pat Doe in Studio 2 for a client, made Apr 4, 2017\./);
  const burn = db.prepare(`SELECT * FROM coach_programs WHERE client_id = ? AND name = 'Burner'`).get(self);
  assert.match(burn.notes, /Made by Pat Doe in Studio 2, made Jan 1, 2018\./);
  assert.equal(burn.level, "beginner");
  const bl = JSON.parse(db.prepare(`SELECT store_listing FROM coach_programs WHERE template = 1 AND from_program_id = ?`).get(burn.id).store_listing);
  assert.equal(bl.priceCents, 0, "free"); assert.equal(bl.category, "fat-loss");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_program_exercises WHERE program_id = ?`).get(arm.id).n, 2);
  assert.equal(db.prepare(`SELECT load_text FROM coach_program_exercises WHERE program_id = ? AND load_text != ''`).get(arm.id).load_text, "7.5 lb");
  r = await call("POST", "/restore/studio2-clients/others", { programs: FILE.others });
  assert.equal(r.status, 400); assert.match(r.body.error, /already been brought in/);

  /* Their own measurements, on their own record; once. */
  r = await call("POST", "/restore/studio2-clients/own-measurements", { measurements: FILE.ownMeasurements });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.sets, 1);
  assert.equal(db.prepare(`SELECT waist FROM coach_measurements WHERE client_id = ?`).get(self).waist, 81.28);
  r = await call("POST", "/restore/studio2-clients/own-measurements", { measurements: FILE.ownMeasurements });
  assert.equal(r.status, 400); assert.match(r.body.error, /already been brought in/);

  /* Their own listings need their own programs first. */
  r = await call("POST", "/restore/studio2-clients/own-listings", { listings: FILE.ownStore });
  assert.equal(r.status, 400); assert.match(r.body.error, /own programs from Studio 2 first/);

  /* And their own programs after: the library's first round already there. */
  r = await call("POST", "/restore/studio2");
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 400));
  assert.equal(r.body.done.programs, 29); assert.equal(r.body.done.library.exercises, 0);
  /* Their own, cut off the same way: 29 again, not 58, and the other trainers' programs on the same record kept. */
  const ownCount = () => db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ? AND notes LIKE '%From Studio 2, made%'`).get(self).n;
  const othersCount = () => db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ? AND notes LIKE '%Made by %'`).get(self).n;
  assert.equal(ownCount(), 29); assert.equal(othersCount(), 2);
  /* Dated as made in the old app once done (Program_T's created), the others' too. */
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE client_id = ? AND created_at < '2027' AND notes LIKE '%Studio 2%' AND template = 0`).get(self).n, 31);
  /* A broken try never gets to that: its programs keep the time they were made. */
  const atOwn = new Date().toISOString();
  db.prepare(`UPDATE coach_programs SET created_at = ? WHERE client_id = ? AND notes LIKE '%From Studio 2, made%'`).run(atOwn, self);
  db.prepare(`DELETE FROM coach_settings WHERE name = 'studio2_programs'`).run();
  put("studio2_pending", { own: { at: atOwn, recordId: self } });
  r = await call("POST", "/restore/studio2");
  assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 400)); assert.equal(r.body.done.programs, 29);
  assert.equal(ownCount(), 29, "no doubles"); assert.equal(othersCount(), 2, "the others' programs kept");
  assert.deepEqual(setting("studio2_pending"), {});
  r = await call("POST", "/restore/studio2-clients/own-listings", { listings: FILE.ownStore });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(r.body, { listings: 2, missing: 1 });
  /* Programs brought in before they were dated as made (an older build): dated once from their descriptions, and
     not again. Run as the server does at start (restore/studio2.js dateEarlier). */
  const stamp = new Date().toISOString();
  db.prepare(`UPDATE coach_programs SET created_at = ? WHERE template = 0 AND notes LIKE '%Studio 2%'`).run(stamp);
  db.prepare(`UPDATE coach_programs SET created_at = ? WHERE id = ?`).run(stamp, s101Id);
  const dateEarlier = () => new Promise((resolve) => {
    const p = spawn(process.execPath, ["--input-type=module", "-e", `import("./server/restore/studio2.js").then(m => m.dateEarlier()).then(n => { console.log("dated", n); process.exit(0); })`],
      { cwd: process.cwd(), env: { ...process.env, DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite") } });
    let out = ""; p.stdout.on("data", d => { out += d; }); p.stderr.on("data", () => {}); p.on("exit", () => resolve(out));
  });
  assert.match(await dateEarlier(), /dated 3[0-9]/);
  assert.equal(db.prepare(`SELECT created_at FROM coach_programs WHERE id = ?`).get(s101Id).created_at, "2016-05-01T12:00:00.000Z");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE template = 0 AND notes LIKE '%Studio 2%' AND created_at > '2026-12-01'`).get().n, 0);
  assert.match(await dateEarlier(), /dated 0/, "once");
  const grim = db.prepare(`SELECT * FROM coach_programs WHERE client_id = ? AND name = 'The Grim' AND template = 0`).get(self);
  assert.equal(grim.goal, "strength"); assert.equal(grim.level, "intermediate", "the store's level, not the guess");
  const gl = JSON.parse(db.prepare(`SELECT store_listing FROM coach_programs WHERE template = 1 AND from_program_id = ?`).get(grim.id).store_listing);
  assert.equal(gl.title, "The Grim"); assert.doesNotMatch(gl.about, /From Studio 2/); assert.ok(gl.about.length > 20, gl.about);
  const f19 = db.prepare(`SELECT id FROM coach_programs WHERE client_id = ? AND name = 'F19' AND template = 0`).get(self);
  assert.equal(JSON.parse(db.prepare(`SELECT store_listing FROM coach_programs WHERE template = 1 AND from_program_id = ?`).get(f19.id).store_listing).priceCents, 900);
  r = await call("POST", "/restore/studio2-clients/own-listings", { listings: FILE.ownStore });
  assert.equal(r.status, 400); assert.match(r.body.error, /already been brought in/);
  db.close();
});
