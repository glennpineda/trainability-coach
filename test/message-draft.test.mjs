import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Billy drafts a message (Ideas scout, 2 Jan 2027, idea 2), through the real server with Claude stood in by a local
 * fake: what Billy is given (sessions, goal, new bests, the last messages; never a client's health answers), the draft
 * back, nothing sent, and someone else's client refused.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, claude, server, base, dir, log = "", asked = "";
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  claude = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      let body = ""; req.on("data", c => { body += c; });
      req.on("end", () => {
        asked = body;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ id: "msg_test", type: "message", role: "assistant", model: "test", stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 },
          content: [{ type: "text", text: "\"Hey Jordan, I haven't seen a session from you since the 14th. Fancy Day 2 this week?\"" }] }));
      });
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-draft-"));
  const port = 6500 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "test-key", ASSISTANT_API_BASE: claude.url, COACH_LINK_SECRET: "draft-test-secret-0123456789abcdefgh" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); await claude?.close(); });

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

test("drafted from their record and the last messages, nothing sent", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Rae Kim", email: "rae.draft@example.test", password: "goodpassword", country: "US" })).status, 200);
  const id = (await call("POST", "/clients", { firstName: "Jordan", lastName: "Lee", email: "jordan.draft@example.test", phone: "415-555-0180" })).body.clientId;
  const p = (await call("POST", "/programs", { clientId: id, name: "Jordan's block", goal: "general", level: "beginner", kind: "upper-lower", daysPerWeek: 2 })).body;
  const day = (await call("GET", `/programs/${p.id}`)).body.days[0];
  const pe = (await call("POST", `/program-days/${day.id}/exercises`, { exerciseId: "exr542pkd769", sets: "3", reps: "10" })).body.days[0].exercises[0];
  assert.equal((await call("POST", `/clients/${id}/sessions`, { programId: p.id, dayId: day.id, doneOn: "2026-12-14", units: "metric", entries: [{ peId: pe.id, done: true, sets: [{ reps: 8, weightKg: 30 }] }] })).status, 200);
  await call("POST", `/clients/${id}/first-questions`);
  assert.equal((await call("POST", `/messages/${id}`, { text: "How was the week away?" })).status, 200);

  const r = await call("POST", `/messages/${id}/draft`, { why: "quiet", today: "2027-01-02" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.text, "Hey Jordan, I haven't seen a session from you since the 14th. Fancy Day 2 this week?");
  assert.deepEqual(r.body.from, ["sessions", "new bests", "your last messages"]);
  const sent = JSON.parse(asked);
  const words = sent.messages[0].content;
  assert.match(words, /Last session logged: 2026-12-14 \(19 days ago\)/);
  assert.match(words, /Current program: Jordan's block/);
  assert.match(words, /new best on 2026-12-14/);
  assert.match(words, /Trainer \(\d{4}-\d{2}-\d{2}\): How was the week away\?/);
  assert.match(words, /haven't logged a session for a while/);
  assert.match(sent.system, /send as their own/);
  assert.ok(!/PAR-Q|health question|doctor/i.test(words), "no health answers");
  /* Nothing sent by drafting. */
  const thread = (await call("GET", `/messages/${id}`)).body.messages.filter(m => m.text);
  assert.equal(thread.at(-1).text, "How was the week away?");
  /* Someone else's client. */
  await call("POST", "/auth/logout"); cookie = "";
  await call("POST", "/auth/signup", { name: "Other Trainer", email: "other.draft@example.test", password: "goodpassword", country: "US" });
  assert.equal((await call("POST", `/messages/${id}/draft`, {})).status, 404);
});
