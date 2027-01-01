import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Today's "Your next session" card (Glenn, 1 Jan 2027: "Another card that should be shown is their next session (if
 * they have a trainer)"): GET /me/next-session reads the trainer's Studio schedule with the trainer's link, through the
 * real server and a stand-in Studio. A member of a linked trainer sees their own next booking (not a past one, not a
 * cancelled one, not somebody else's); none when nothing is booked; none when Studio fails, and the page still works.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const TRAINER = "usr100tst100";
let studio, server, base, dir, log = "", studioDown = false, appointments = [];
const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
const CLIENTS = [{ id: "cl1", firstName: "Avery", lastName: "Lane", email: "avery.next@example.test", phone: "", trainerIds: [TRAINER], archivedBy: [],
  linkedAt: { [TRAINER]: day(-90) }, createdAt: day(-200), placeIds: [] }];
before(async () => {
  studio = await listen((req, res) => {
    const send = (s, o) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    const url = req.url.split("?")[0];
    if (url.startsWith("/api/auth/door")) return send(200, { door: "code" });
    if (!/^Bearer plain-key$/.test(req.headers.authorization || "")) return send(401, { error: "Not signed in" });
    if (url === "/api/clients") return send(200, { clients: CLIENTS });
    if (url === "/api/appointments") return studioDown ? send(502, {}) : send(200, { appointments, blocks: [] });
    if (url === "/api/locations") return send(200, { places: [], studios: [] });
    return send(404, { error: "Not here" });
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-nextsession-"));
  const port = 5600 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test",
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
const call = async (method, route, body, cookie) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const set = (r.headers.getSetCookie?.() || []).map(c => c.split(";")[0]);
  return { status: r.status, body: await r.json().catch(() => ({})), set };
};

let member = "";
test("a linked trainer's member signs in on /me", async () => {
  const up = await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.next@example.test", password: "goodpassword", country: "US" });
  assert.equal(up.status, 200);
  const trainer = up.set.find(c => c.startsWith("cx_session="));
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'plain.plain-key', studio_user_id = ?, studio_role = 'trainer' WHERE email = ?`).run(TRAINER, "ria.next@example.test");
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO coach_studio_members (studio_client_id, email, first_name, last_name, phone, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`)
    .run("cl1", "avery.next@example.test", "Avery", "Lane", "", now, now);
  db.close();
  const built = await call("POST", "/programs/build", { clientId: "cl1", aim: "strength", days: [{ kind: "full", minutes: 45 }], level: "beginner", name: "Spring" }, trainer);
  assert.equal(built.status, 200, JSON.stringify(built.body));
  await call("POST", "/me/code", { email: "avery.next@example.test", channel: "email" });
  let code = null;
  for (let i = 0; i < 40 && !code; i++) { code = /sign-in code for avery\.next@example\.test: (\d{6})/.exec(log)?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a code was sent");
  const v = await call("POST", "/me/verify", { email: "avery.next@example.test", code });
  member = v.set.find(c => c.startsWith("cx_client="));
  assert.ok(member);
  assert.equal((await call("GET", "/me", null, member)).body.trainerName, "Ria Dee");
});

test("their next booking, not a past, cancelled or somebody else's", async () => {
  assert.deepEqual((await call("GET", `/me/next-session?today=${day(0)}`, null, member)).body, { next: null }, "nothing booked");
  appointments = [
    { id: "a0", trainerId: TRAINER, clientId: "cl1", date: day(-2), start: 480, status: "completed" },
    { id: "a1", trainerId: TRAINER, clientId: "cl1", date: day(1), start: 420, status: "cancelled" },
    { id: "a2", trainerId: TRAINER, clientId: "cl9", date: day(1), start: 360 },
    { id: "a3", trainerId: TRAINER, clientId: "cl1", date: day(5), start: 540 },
    { id: "a4", trainerId: TRAINER, clientId: "cl1", date: day(3), start: 1020 },
  ];
  /* Kept two minutes per trainer: the first answer (nothing) still stands. */
  assert.deepEqual((await call("GET", `/me/next-session?today=${day(0)}`, null, member)).body, { next: null });
});

test("a fresh read finds it; Studio down gives none and /me still answers", async () => {
  /* A new server reads afresh: restart with the schedule already there. */
  server.kill();
  await new Promise(r => setTimeout(r, 300));
  const port = 5600 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test",
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", ANTHROPIC_API_KEY: "" },
  });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  assert.deepEqual((await call("GET", `/me/next-session?today=${day(0)}`, null, member)).body, { next: { date: day(3), start: 1020 } });
  /* Studio failing: a new server again, so nothing is kept from before. */
  server.kill();
  await new Promise(r => setTimeout(r, 300));
  studioDown = true;
  const port2 = 5700 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port2}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port2), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test",
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", ANTHROPIC_API_KEY: "" },
  });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) break; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  assert.deepEqual((await call("GET", `/me/next-session?today=${day(0)}`, null, member)).body, { next: null });
  assert.equal((await call("GET", "/me", null, member)).status, 200);
});

test("a trainer's own page has no next session", async () => {
  const up = await call("POST", "/auth/login", { email: "ria.next@example.test", password: "goodpassword" });
  const trainer = up.set.find(c => c.startsWith("cx_session="));
  const as = await call("POST", "/me/as-self", null, trainer);
  const own = as.set.find(c => c.startsWith("cx_client="));
  assert.ok(own, JSON.stringify(as.body));
  assert.deepEqual((await call("GET", `/me/next-session?today=${day(0)}`, null, own)).body, { next: null });
});
