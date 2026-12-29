import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { stopWords } from "../src/lib/how-to.js";

/*
 * How to do it, on /me (Ideas scout, 28 Dec 2026, idea 3; Glenn, 29 Dec 2026: "Build it"; words only, shown only
 * once reviewed), through the real server: Coach IQ's drafts for every family, a client who sees none of them, the
 * Primary Master approving one family on Review Coach IQ, the client then seeing it under that family's exercise only,
 * and changing the words taking it away again until approved.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const DRAFTS = JSON.parse(fs.readFileSync(path.join(ROOT, "coach-iq/how-to.json"), "utf8"));
const LIB = JSON.parse(fs.readFileSync(path.join(ROOT, "coach-iq/exercises.json"), "utf8"));
let studio, server, base, dir, log = "";

before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-how-to-"));
  const port = 6300 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", COACH_LINK_SECRET: "how-to-test-secret-0123456789abcdef0123", NODE_ENV: "test",
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", ANTHROPIC_API_KEY: "" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

const jar = { trainer: "", master: "", client: "" };
const call = async (who, method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(jar[who] ? { Cookie: jar[who] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) {
    if (c.startsWith("cx_session=") && who !== "client") jar[who] = c.split(";")[0];
    if (c.startsWith("cx_client=")) jar.client = c.split(";")[0];
  }
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const codeFor = async (email) => {
  for (let i = 0; i < 60; i++) {
    const m = [...log.matchAll(new RegExp(`sign-in code for ${email.replace(/[.]/g, "\\.")}: (\\d{6})`, "g"))];
    if (m.length) return m.at(-1)[1];
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error("no code in the log");
};

test("Coach IQ's drafts: one for every family, 3 or 4 steps and what to feel, within the library's limits", () => {
  assert.deepEqual(Object.keys(DRAFTS).sort(), Object.keys(LIB.movements).sort());
  for (const [id, d] of Object.entries(DRAFTS)) {
    assert.ok(d.steps.length >= 3 && d.steps.length <= 4, id);
    for (const s of [...d.steps, d.feel]) assert.ok(s.trim() && s.length <= 160, `${id}: ${s}`);
  }
});

test("stop words name the joints, or anything", () => {
  assert.equal(stopWords(["knees"]), "Your knees hurt (a sharp pain, not just effort).");
  assert.equal(stopWords(["lower-back"]), "Your lower back hurts (a sharp pain, not just effort).");
  assert.equal(stopWords(["knees", "hips", "lower-back"]), "Your knees, hips or lower back hurt (a sharp pain, not just effort).");
  assert.equal(stopWords([]), "Anything hurts (a sharp pain, not just effort).");
});

test("hidden until approved; approved shows under that family only; changed words hide it again", async () => {
  assert.equal((await call("trainer", "POST", "/auth/signup", { name: "Ria Dee", email: "ria.how@example.test", password: "goodpassword", country: "US" })).status, 200);
  const email = "sam.how@example.test";
  const id = (await call("trainer", "POST", "/clients", { firstName: "Sam", lastName: "Park", email, phone: "415-555-0177" })).body.clientId;
  const p = (await call("trainer", "POST", "/programs/build", { clientId: id, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "beginner", name: "Strength block" })).body;
  const first = p.days[0].exercises[0];
  assert.equal((await call("trainer", "PATCH", `/program-exercises/${first.id}`, { note: "Use the grey chair." })).status, 200);
  const family = LIB.exercises.find(e => e.id === first.exerciseId).movement;

  await call("client", "POST", "/me/code", { email, channel: "email" });
  assert.equal((await call("client", "POST", "/me/verify", { email, code: await codeFor(email) })).status, 200);
  const exercisesOnMe = async () => (await call("client", "GET", "/me")).body.programs[0].days[0].exercises;
  assert.ok((await exercisesOnMe()).every(e => !e.howTo), "nothing before it is reviewed");

  /* A trainer is not the Primary Master. */
  assert.equal((await call("trainer", "PUT", `/coach-iq/review/howto/${family}`, { mark: "approve" })).status, 404);
  assert.equal((await call("master", "POST", "/auth/signup", { name: "Glen Master", email: "glen.how@example.test", password: "goodpassword", country: "US" })).status, 200);
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'x', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("glen.how@example.test");
  db.close();

  const seen = (await call("master", "GET", `/coach-iq/review/families/${family}`)).body;
  assert.deepEqual(seen.howTo.steps, DRAFTS[family].steps);
  assert.equal(seen.howTo.status, "draft");
  assert.equal(seen.howTo.mark, null);
  assert.equal((await call("master", "PUT", `/coach-iq/review/howto/${family}`, { mark: "flag" })).status, 400, "a flag says what's wrong");
  assert.equal((await call("master", "PUT", "/coach-iq/review/howto/exf000aaa000", { mark: "approve" })).status, 404);
  const ok = await call("master", "PUT", `/coach-iq/review/howto/${family}`, { mark: "approve" });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.mark.mark, "approve");

  const after = await exercisesOnMe();
  const shown = after.find(e => e.id === first.id);
  assert.deepEqual(shown.howTo.steps, DRAFTS[family].steps);
  assert.equal(shown.howTo.feel, DRAFTS[family].feel);
  assert.deepEqual(shown.howTo.joints, LIB.exercises.find(e => e.id === first.exerciseId).cautions?.joints || []);
  for (const e of after.filter(e => e.id !== first.id)) {
    assert.equal(!!e.howTo, LIB.exercises.find(x => x.id === e.exerciseId)?.movement === family, `${e.name}: only ${family}'s`);
  }

  /* Changed words are a draft again. Too few steps is refused. */
  const few = await call("master", "PUT", `/coach-iq/library/families/${family}/how-to`, { steps: ["Just one."], feel: "Legs." });
  assert.equal(few.status, 400);
  assert.ok(few.body.problems.some(x => /2 to 5 steps/.test(x)), JSON.stringify(few.body));
  const changed = await call("master", "PUT", `/coach-iq/library/families/${family}/how-to`, { steps: ["Sit tall.", "Stand up.", "Sit down slowly."], feel: "Your thighs working." });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.equal(changed.body.howTo.status, "draft");
  assert.equal(changed.body.howTo.mark, null);
  assert.ok((await exercisesOnMe()).every(e => !e.howTo), "hidden again until approved");
  await call("master", "PUT", `/coach-iq/review/howto/${family}`, { mark: "approve" });
  assert.deepEqual((await exercisesOnMe()).find(e => e.id === first.id).howTo.steps, ["Sit tall.", "Stand up.", "Sit down slowly."]);
  /* Taking the approval back hides it. */
  await call("master", "PUT", `/coach-iq/review/howto/${family}`, { mark: "clear" });
  assert.ok((await exercisesOnMe()).every(e => !e.howTo));
});
