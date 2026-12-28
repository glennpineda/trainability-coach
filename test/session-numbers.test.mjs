import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { cutAnswer, exercisesOf, setWords, forBilly, weightWords, distanceWords, clockOf } from "../src/lib/session-numbers.js";

/*
 * Session numbers · from Studio (Studio's Run 38, I-7): a client's numbers and Studio's new bests, read only on the
 * Tests tab and by Billy. The pure part, then the route through the real server with a stand-in Studio that can be
 * switched off: the trainer's own client, a client not on their list, a Coach-only account, Studio down.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = day(0);
const SQUAT = "exr047jkx219", PLANK = "exr700kkl254";
const LB = 0.45359237;
const row = (over) => ({ id: `snm${Math.random()}`, appointmentId: "apt1", clientId: "cl1", trainerId: "usr100tst100", day: day(-60), exerciseId: SQUAT, name: "Barbell back squat",
  set: 1, weightKg: null, reps: null, seconds: null, distanceM: null, calories: null, perSide: false, ...over });
/* The squat: 120 lb × 8 sixty days ago, 135 lb × 8 twenty, 145 lb × 8 five days ago (a new best); a plank going from
   1:30 to 1:45 (a best long ago); a farmer walk once; three more exercises, for "All N exercises". */
const NUMBERS = [
  row({ day: day(-60), weightKg: 120 * LB, reps: 8 }), row({ day: day(-60), set: 2, weightKg: 120 * LB, reps: 7 }),
  row({ day: day(-60), exerciseId: PLANK, name: "Plank", seconds: 90 }),
  row({ day: day(-45), exerciseId: PLANK, name: "Plank", seconds: 105 }),
  row({ day: day(-20), weightKg: 135 * LB, reps: 8 }),
  row({ day: day(-5), weightKg: 145 * LB, reps: 8 }), row({ day: day(-5), set: 2, weightKg: 145 * LB, reps: 6 }),
  row({ day: day(-3), exerciseId: null, name: "Farmer walk", distanceM: 40, perSide: true }),
  row({ day: day(-10), exerciseId: null, name: "Push-up", reps: 15 }),
  row({ day: day(-11), exerciseId: null, name: "Row", weightKg: 30, reps: 10 }),
  row({ day: day(-12), exerciseId: null, name: "Step-up", weightKg: 10, reps: 10, perSide: true }),
];
const set = (n) => NUMBERS[n];
const BESTS = [
  { exerciseId: PLANK, name: "Plank", day: day(-45), set: set(3), was: { set: set(2), day: day(-60) } },
  { exerciseId: SQUAT, name: "Barbell back squat", day: day(-20), set: set(4), was: { set: set(0), day: day(-60) } },
  { exerciseId: SQUAT, name: "Barbell back squat", day: day(-5), set: set(5), was: { set: set(4), day: day(-20) } },
];

test("words in the trainer's units, as Studio shows them", () => {
  assert.equal(weightWords(145 * LB), "145 lb");
  assert.equal(weightWords(145 * LB, "metric"), "66 kg");
  assert.equal(distanceWords(40), "44 yd");
  assert.equal(distanceWords(40, "metric"), "40 m");
  assert.equal(distanceWords(2000), "1.24 mi");
  assert.equal(clockOf(105), "1:45");
  assert.equal(clockOf(40), "40 s");
  assert.equal(setWords({ weightKg: 145 * LB, reps: 8 }), "145 lb × 8");
  assert.equal(setWords({ distanceM: 40, perSide: true }), "44 yd a side");
  assert.equal(setWords({ distanceM: 400, seconds: 90 }), "437 yd in 1:30");
});

test("each exercise, latest first: its best set, how far it has come, and Studio's best within 30 days", () => {
  const cut = cutAnswer({ numbers: NUMBERS, bests: BESTS });
  assert.ok(cut.numbers.every(r => !("appointmentId" in r) && !("trainerId" in r) && !("clientId" in r) && !("id" in r)), "cut to what is shown");
  const list = exercisesOf(cut, { units: "imperial", today: TODAY });
  assert.deepEqual(list.map(e => e.name), ["Farmer walk", "Barbell back squat", "Push-up", "Row", "Step-up", "Plank"]);
  const squat = list[1];
  assert.equal(setWords(squat.shown.set), "145 lb × 8");
  assert.deepEqual([squat.since.up, squat.since.words, squat.since.day], [true, "25 lb", day(-60)]);
  assert.equal(squat.best.day, day(-5));
  assert.equal(setWords(squat.best.was.set), "135 lb × 8");
  assert.equal(list.find(e => e.name === "Plank").best, null, "a best longer than 30 days ago isn't gold");
  assert.equal(list.find(e => e.name === "Plank").since.words, "15 s");
  assert.equal(list[0].firstTime, true);
  /* Coach never works a best out: with none from Studio, none is shown. */
  assert.ok(exercisesOf(cutAnswer({ numbers: NUMBERS }), { today: TODAY }).every(e => !e.best));
  /* Billy reads what the section shows. */
  const billy = forBilly(cut, { units: "metric", today: TODAY });
  assert.deepEqual(billy[1], { exercise: "Barbell back squat", latest: "66 kg × 8", on: day(-5), since: `up 11.5 kg since ${day(-60)}`,
    newBest: `66 kg × 8 on ${day(-5)}, was 61 kg × 8 on ${day(-20)}` });
});

/* ------------------------------------------------- through the server */

let studio, claude, server, base, dir, cookie = "", studioDown = false, asked = [];
const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
const CLIENTS = [{ id: "cl1", firstName: "Avery", lastName: "Lane", gender: "female", email: "avery@example.test", phone: "", pronouns: "", dateOfBirth: "",
  trainerIds: ["usr100tst100"], archivedBy: [], linkedAt: { usr100tst100: day(-90) }, createdAt: day(-200), homePlaceId: null, placeIds: [], lastSessionOn: day(-3), latestSessionOn: day(-3), photoUrl: null }];
before(async () => {
  studio = await listen((req, res) => {
    const send = (s, o) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    const url = req.url.split("?")[0];
    if (url.startsWith("/api/auth/door")) return send(200, { door: "code" });
    if (!/^Bearer plain-key$/.test(req.headers.authorization || "")) return send(401, { error: "Not signed in" });
    if (url === "/api/clients") return send(200, { clients: CLIENTS });
    const m = /^\/api\/clients\/([^/]+)\/session-numbers$/.exec(url);
    if (m) {
      if (studioDown) return send(502, {});
      if (m[1] !== "cl1") return send(403, { error: "Only the client's trainers, or somebody who manages them, see their numbers.", code: "forbidden" });
      return send(200, { numbers: NUMBERS, bests: BESTS });
    }
    if (url === "/api/appointments") return send(200, { appointments: [], blocks: [] });
    if (url === "/api/locations") return send(200, { places: [], studios: [] });
    return send(404, { error: "Not here" });
  });
  claude = await listen((req, res) => {
    let body = ""; req.on("data", d => { body += d; });
    req.on("end", () => {
      const b = JSON.parse(body); asked.push(b);
      const done = b.messages.some(x => Array.isArray(x.content) && x.content.some(c => c.type === "tool_result"));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "stand-in", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
        ...(done ? { stop_reason: "end_turn", content: [{ type: "text", text: "Avery's squat is up 25 lb." }] }
          : { stop_reason: "tool_use", content: [{ type: "tool_use", id: "tu1", name: "client_progress", input: { client: "Avery" } }] }) }));
    });
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-sessnum-"));
  const port = 5700 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test",
      ANTHROPIC_API_KEY: "sk-test-stand-in", ASSISTANT_API_BASE: claude.url },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); await claude?.close(); });
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

test("a Coach-only account: none, and the section isn't there", async () => {
  assert.equal((await call("GET", "/clients/cl1/session-numbers")).status, 401, "signed in only");
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.nums@example.test", password: "goodpassword", country: "US" })).status, 200);
  const kept = await call("POST", "/clients", { firstName: "Jordan", lastName: "Reyes", email: "jordan.nums@example.test", phone: "415-555-0142" });
  assert.equal(kept.status, 200, JSON.stringify(kept.body));
  const r = await call("GET", `/clients/${kept.body.clientId}/session-numbers`);
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.numbers, r.body.bests], [[], []]);
});

test("linked to Studio: their own client's numbers and Studio's bests, as given; a client not theirs refused", async () => {
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'plain.plain-key', studio_user_id = 'usr100tst100', studio_role = 'trainer' WHERE email = ?`).run("ria.nums@example.test");
  db.close();
  const r = await call("GET", "/clients/cl1/session-numbers");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.numbers.length, NUMBERS.length);
  assert.equal(r.body.units, "imperial");
  assert.ok(r.body.numbers.every(x => !("appointmentId" in x) && !("trainerId" in x)), "cut to what is shown");
  assert.deepEqual(r.body.bests.map(b => [b.day, setWords(b.set), setWords(b.was.set)]),
    [[day(-45), "1:45", "1:30"], [day(-20), "135 lb × 8", "120 lb × 8"], [day(-5), "145 lb × 8", "135 lb × 8"]]);
  assert.equal(r.body.studioDown, undefined);
  /* Not on their list: refused, and Studio isn't asked for it. */
  assert.equal((await call("GET", "/clients/cl9/session-numbers")).status, 404);
});

test("Billy reads only what the section shows", async () => {
  asked = [];
  const r = await call("POST", "/assistant", { messages: [{ role: "user", content: "How is Avery's squat going?" }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const result = asked.at(-1).messages.flatMap(x => (Array.isArray(x.content) ? x.content : [])).find(c => c.type === "tool_result");
  const read = JSON.parse(typeof result.content === "string" ? result.content : result.content[0].text);
  const squat = read.sessionNumbers.find(e => e.exercise === "Barbell back squat");
  assert.deepEqual(squat, { exercise: "Barbell back squat", latest: "145 lb × 8", on: day(-5), since: `up 25 lb since ${day(-60)}`,
    newBest: `145 lb × 8 on ${day(-5)}, was 135 lb × 8 on ${day(-20)}` });
  assert.equal(JSON.stringify(read.sessionNumbers).includes("apt1"), false, "no appointment ids");
});

test("Studio down: a plain flag for the section, nothing else fails", async () => {
  studioDown = true;
  const r = await call("GET", "/clients/cl1/session-numbers");
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.numbers, r.body.bests, r.body.studioDown], [[], [], true]);
  assert.equal((await call("GET", "/clients/cl1/tests")).status, 200, "the rest of the client still answers");
  studioDown = false;
});
