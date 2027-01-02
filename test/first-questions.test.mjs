import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { checkAnswers, yesOf, yesWords, whereWords, PARQ_QUESTIONS } from "../src/lib/first-questions.js";

/*
 * A client's nutrition (Glenn, 29 Dec 2026: "Build it", of the mock-ups of daily targets and habits), through the real
 * server: Coach IQ's suggestion, the targets saved, habits added, and the client ticking one on their own page.
 */
/*
 * Coach IQ's Next exercise helper (Glenn, 29 Dec 2026: "lets say we already did upper chest, let coach iq suggest lower
 * chest or mid chest etc.", "i want the trainer to focus it more"), through the real server: an Upper day with an
 * incline dumbbell press and a seated cable row.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, log = "";
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-first-"));
  const port = 6200 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "", COACH_LINK_SECRET: "first-qs-test-secret-0123456789abcd" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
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

let client = "";
const asClient = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(client ? { Cookie: client } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_client=")) client = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

/* A new client's first questions (Ideas scout, 2 Jan 2027, idea 4; Glenn: "Studio's PAR-Q only"). */
test("answers are checked, and a yes found as Studio's", () => {
  assert.equal(PARQ_QUESTIONS.length, 7);
  assert.match(checkAnswers({}).error, /at least one/);
  assert.match(checkAnswers({ days: 9 }).error, /1 to 7/);
  assert.match(checkAnswers({ parq: ["yes"] }).error, /each health question/);
  assert.match(checkAnswers({ parq: PARQ_QUESTIONS.map(() => "maybe") }).error, /Yes or No/);
  const ok = checkAnswers({ goal: " Hike Mount Tam ", days: 3, where: ["gym", "home", "moon"], parq: PARQ_QUESTIONS.map((_, i) => (i === 4 ? "yes" : "no")) });
  assert.equal(ok.answers.goal, "Hike Mount Tam");
  assert.deepEqual(ok.answers.where, ["gym", "home"]);
  assert.deepEqual(yesOf(ok.answers), [PARQ_QUESTIONS[4]]);
  assert.equal(yesWords(1), "Answered yes to 1 health question");
  assert.equal(whereWords(["gym", "home", "outdoors"]), "A gym, at home and outdoors");
  assert.equal(checkAnswers({ injuries: "Left knee" }).answers.parq, null);
});

test("sent by the trainer, answered on /me, the yes on At a glance until Noted", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Rae Kim", email: "rae.first@example.test", password: "goodpassword", country: "US" })).status, 200);
  const id = (await call("POST", "/clients", { firstName: "Jordan", lastName: "Lee", email: "jordan.first@example.test", phone: "415-555-0177", gender: "Female", dateOfBirth: "1990-05-02" })).body.clientId;
  assert.equal((await call("GET", `/clients/${id}/first-questions`)).body.questions, null);
  const sent = (await call("POST", `/clients/${id}/first-questions`)).body.questions;
  assert.ok(sent.askedAt && !sent.answeredAt);
  /* Told in their messages. */
  const thread = (await call("GET", `/messages/${id}`)).body;
  assert.match(thread.messages.at(-1).text, /few questions/);
  /* Taken back, and sent again. */
  assert.equal((await call("DELETE", `/clients/${id}/first-questions`)).body.questions, null);
  await call("POST", `/clients/${id}/first-questions`);

  await asClient("POST", "/me/code", { email: "jordan.first@example.test", channel: "email" });
  let code = null;
  for (let i = 0; i < 40 && !code; i++) { code = /sign-in code for jordan\.first@example\.test: (\d{6})/.exec(log)?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a sign-in code in the log");
  assert.equal((await asClient("POST", "/me/verify", { email: "jordan.first@example.test", code })).status, 200);
  const me = (await asClient("GET", "/me")).body;
  assert.equal(me.firstQuestions.trainerName, "Rae Kim");
  assert.equal((await asClient("POST", "/me/first-questions", { days: 0 })).status, 400);
  const parq = PARQ_QUESTIONS.map((_, i) => (i === 1 ? "yes" : "no"));
  const after = (await asClient("POST", "/me/first-questions", { goal: "Hike Mount Tam", days: 3, where: ["gym"], injuries: "Sprained left ankle last year", parq })).body;
  assert.equal(after.firstQuestions, undefined);
  assert.equal((await asClient("POST", "/me/first-questions", { goal: "Again" })).status, 409);

  /* The trainer: the answers, the yes on the clients list for At a glance, then Noted. */
  const q = (await call("GET", `/clients/${id}/first-questions`)).body.questions;
  assert.equal(q.answers.goal, "Hike Mount Tam");
  assert.equal(q.answers.parq[1].answer, "yes");
  assert.equal((await call("GET", "/clients")).body.clients.find(c => c.id === id).healthYes, 1);
  assert.equal((await call("DELETE", `/clients/${id}/first-questions`)).status, 409);
  const noted = (await call("POST", `/clients/${id}/first-questions/noted`)).body.questions;
  assert.equal(noted.notedBy, "Rae Kim");
  assert.equal((await call("GET", "/clients")).body.clients.find(c => c.id === id).healthYes, undefined);
  /* Someone else's client: not found. */
  await call("POST", "/auth/logout");
  cookie = "";
  await call("POST", "/auth/signup", { name: "Other Trainer", email: "other.first@example.test", password: "goodpassword", country: "US" });
  assert.equal((await call("GET", `/clients/${id}/first-questions`)).status, 404);
  assert.equal((await call("POST", `/clients/${id}/first-questions`)).status, 404);
});
