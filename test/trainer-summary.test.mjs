import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Two things for Studio (Glenn, 1 Jan 2027). A trainer's summary, server to server with the client link's secret
 * (GET /api/client-link/trainer-summary): refused without the secret or with a wrong one, 404 for a trainer with no
 * linked Coach account, and for a linked one only their own clients, lists at 0 left out, names capped at 3. And
 * /link/studio, in the browser: signed out, through sign-in to Studio's /link/coach; signed in, straight there;
 * linked already, Coach's home.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const A = "usr100sum100", B = "usr200sum200";
const SECRET = "summary-secret-0123456789abcdef0123";
let studio, server, base, dir, log = "";
const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
const person = (id, firstName, lastName, trainerIds, archivedBy = []) => ({ id, firstName, lastName, email: `${id}@example.test`, phone: "", trainerIds, archivedBy,
  linkedAt: Object.fromEntries(trainerIds.map(t => [t, day(-90)])), createdAt: day(-200), placeIds: [] });
const CLIENTS = [
  person("s1", "Avery", "Lane", [A]), person("s2", "Blake", "Moss", [A]), person("s3", "Casey", "North", [A, B]),
  person("s4", "Drew", "Oak", [A]), person("s5", "Emery", "Pine", [A]), person("s8", "Harper", "Sage", [A]),
  person("s6", "Finn", "Quill", [B]), person("s7", "Gray", "Rowe", [A], [A]),
];
before(async () => {
  studio = await listen((req, res) => {
    const send = (s, o) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    const url = req.url.split("?")[0];
    /* Studio's own Link Coach page, where /link/studio lands. */
    if (url === "/link/coach") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end("<!doctype html><title>Link Coach</title><h1>Studio's Link Coach</h1>"); }
    if (url.startsWith("/api/auth/door")) return send(200, { door: "code" });
    if (!/^Bearer plain-key-[ab]$/.test(req.headers.authorization || "")) return send(401, { error: "Not signed in" });
    if (url === "/api/clients") return send(200, { clients: CLIENTS });
    if (url === "/api/appointments") return send(200, { appointments: [], blocks: [] });
    if (url === "/api/locations") return send(200, { places: [], studios: [] });
    return send(404, { error: "Not here" });
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-summary-"));
  const port = 5800 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STUDIO_PUBLIC_URL: "", COACH_LINK_SECRET: SECRET, STRIPE_SECRET_KEY: "", APP_ORIGIN: base, NODE_ENV: "test",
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
const summary = async (trainerId, auth = `Bearer ${SECRET}`) => {
  const r = await fetch(`${base}/api/client-link/trainer-summary?trainerId=${encodeURIComponent(trainerId)}&today=${day(0)}`, { headers: auth ? { Authorization: auth } : {} });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const signUp = async (name, email) => {
  const up = await call("POST", "/auth/signup", { name, email, password: "goodpassword", country: "US" });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  return up.set.find(c => c.startsWith("cx_session="));
};

test("refused without the secret, with a wrong one, and for a trainer not linked", async () => {
  assert.equal((await summary(A, "")).status, 401);
  assert.equal((await summary(A, "Bearer not-the-secret")).status, 401);
  assert.equal((await summary(A)).status, 404, "nobody linked yet");
  await signUp("Sam Unlinked", "sam.summary@example.test");
  assert.equal((await summary("usr999zzz999")).status, 404);
});

let trainerA = "";
test("a linked trainer: only their clients, lists at 0 left out, names capped at 3", async () => {
  trainerA = await signUp("Ria Dee", "ria.summary@example.test");
  const trainerB = await signUp("Kai Bo", "kai.summary@example.test");
  let db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'plain.plain-key-a', studio_user_id = ?, studio_role = 'trainer' WHERE email = ?`).run(A, "ria.summary@example.test");
  db.prepare(`UPDATE coach_accounts SET studio_key = 'plain.plain-key-b', studio_user_id = ?, studio_role = 'trainer' WHERE email = ?`).run(B, "kai.summary@example.test");
  db.close();
  /* Avery: a one-week program made three days ago (ending this week), and a message not yet read. Blake: a program
     with no end, and a habit slipping. Casey: only Kai's program, so none of Ria's. Finn is Kai's alone. */
  const build = async (clientId, name, cookie) => {
    const b = await call("POST", "/programs/build", { clientId, aim: "strength", days: [{ kind: "full", minutes: 45 }], level: "beginner", name }, cookie);
    assert.equal(b.status, 200, JSON.stringify(b.body));
    return b.body.program?.id || b.body.id;
  };
  const p1 = await build("s1", "Strength block", trainerA);
  const p2 = await build("s2", "Open ended", trainerA);
  await build("s3", "Kai's plan", trainerB);
  await build("s6", "Finn's plan", trainerB);
  db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_programs SET weeks = 1, created_at = ? WHERE id = ?`).run(new Date(Date.now() - 3 * 864e5).toISOString(), p1);
  db.prepare(`UPDATE coach_programs SET weeks = NULL WHERE id = ?`).run(p2);
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO coach_conversations (id, trainer_id, trainer_name, client_id, client_name, created_at, last_at) VALUES (?,?,?,?,?,?,?)`).run("cnv1", A, "Ria Dee", "s1", "Avery Lane", now, now);
  db.prepare(`INSERT INTO coach_messages (id, conversation_id, author_kind, author_id, author_name, text, created_at) VALUES (?,?,?,?,?,?,?)`).run("msg1", "cnv1", "client", "s1", "Avery Lane", "Can we move Thursday?", now);
  db.prepare(`INSERT INTO coach_conversations (id, trainer_id, trainer_name, client_id, client_name, created_at, last_at) VALUES (?,?,?,?,?,?,?)`).run("cnv2", B, "Kai Bo", "s6", "Finn Quill", now, now);
  db.prepare(`INSERT INTO coach_messages (id, conversation_id, author_kind, author_id, author_name, text, created_at) VALUES (?,?,?,?,?,?,?)`).run("msg2", "cnv2", "client", "s6", "Finn Quill", "Hi Kai", now);
  db.prepare(`INSERT INTO coach_nutrition (client_id, trainer_id, trainer_name, mode, habits, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`)
    .run("s2", A, "Ria Dee", "full", JSON.stringify([{ key: "h1", name: "Walk 20 minutes", when: "daily", days: [], from: day(-10) }]), now, now);
  db.close();

  const r = await summary(A);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const lists = Object.fromEntries(r.body.lists.map(l => [l.key, l]));
  assert.deepEqual(r.body.lists.map(l => l.key), ["messages", "ending", "noprogram", "habits"], "in order, and nothing at 0 (no asks, nothing ended)");
  assert.deepEqual(lists.messages, { key: "messages", label: "Messages to answer", count: 1, names: ["Avery Lane"], url: "/messages" });
  assert.equal(lists.ending.count, 1);
  assert.deepEqual(lists.ending.names, ["Avery Lane"]);
  assert.match(lists.ending.note, /^ends (Sun|Mon|Tue|Wed|Thu|Fri|Sat)$/);
  assert.equal(lists.ending.url, "/clients?ending=1");
  assert.equal(lists.noprogram.count, 4, "Casey (only Kai's program), Drew, Emery and Harper");
  assert.deepEqual(lists.noprogram.names, ["Casey North", "Drew Oak", "Emery Pine"], "names capped at 3");
  assert.equal(lists.noprogram.url, "/clients?noprogram=1");
  assert.deepEqual(lists.habits.names, ["Blake Moss"]);
  assert.ok(!r.body.lists.some(l => "ids" in l), "ids stay in Coach");

  /* Only Ria's clients, by their Studio id: not Finn (Kai's), not Gray (archived). */
  assert.deepEqual(Object.keys(r.body.clients).sort(), ["s1", "s2", "s3", "s4", "s5", "s8"]);
  assert.deepEqual(r.body.lookBacks, [], "no goal due");
  assert.deepEqual(r.body.clients.s1, { program: "Strength block", weeks: 1, week: 1, endsOn: day(4), unread: 1, goal: null, url: "/clients/s1" });
  assert.equal(r.body.clients.s2.program, "Open ended");
  /* No length of its own: the trainer's New program every (its default), as At a glance counts it. */
  assert.ok(r.body.clients.s2.weeks > 1 && r.body.clients.s2.week === 1 && r.body.clients.s2.endsOn > day(6), JSON.stringify(r.body.clients.s2));
  assert.equal(r.body.clients.s2.habitsKept, 0);
  assert.ok(r.body.clients.s2.habitsDue > 0);
  assert.deepEqual(r.body.clients.s3, { noProgram: true, goal: null, url: "/clients/s3" });

  /* Kai's: Finn's message and program, nothing of Ria's. */
  const k = await summary(B);
  assert.deepEqual(k.body.lists.find(l => l.key === "messages")?.names, ["Finn Quill"]);
  assert.deepEqual(Object.keys(k.body.clients).sort(), ["s3", "s6"]);
  assert.equal(k.body.clients.s3.program, "Kai's plan");

  /* The same lists for Coach's own Clients page, which a link opens filtered. */
  const own = await call("GET", `/summary?today=${day(0)}`, null, trainerA);
  assert.equal(own.status, 200);
  assert.deepEqual(own.body.lists.find(l => l.key === "noprogram").ids.sort(), ["s3", "s4", "s5", "s8"]);
});

let logDay = "";
test("self: left out with no own page; noProgram with none; program, week, next to log and progress", async () => {
  assert.ok(!("self" in (await summary(A)).body), "no own page yet");
  const as = await call("POST", "/me/as-self", null, trainerA);
  const own = as.set.find(c => c.startsWith("cx_client="));
  assert.ok(own, JSON.stringify(as.body));
  assert.deepEqual((await summary(A)).body.self, { noProgram: true, url: "/training?start=1" });
  const selfId = (await call("GET", "/self", null, trainerA)).body.client.id;
  const r0 = await summary(A);
  assert.ok(!(selfId in r0.body.clients) && !r0.body.lists.some(l => l.names.includes("Ria Dee")), "their own page is never one of their clients");
  const b = await call("POST", "/programs/build", { clientId: selfId, aim: "muscle", days: [{ kind: "upper", minutes: 45 }, { kind: "lower", minutes: 45 }], level: "beginner", name: "Hypertrophy block" }, trainerA);
  assert.equal(b.status, 200, JSON.stringify(b.body));
  const me = (await call("GET", "/me", null, own)).body;
  const [d1, d2] = me.programs[0].days;
  const logged = await call("POST", "/me/sessions", { programId: me.programs[0].id, dayId: d1.id, doneOn: day(0), units: "imperial", entries: d1.exercises.map(e => ({ peId: e.id, done: true })), details: {} }, own);
  assert.equal(logged.status, 200, JSON.stringify(logged.body));
  for (const [n, w] of [[-9, 180], [-2, 178]]) {
    const m = await call("POST", `/clients/${selfId}/measurements`, { units: "imperial", takenOn: day(n), values: { weight: w } }, trainerA);
    assert.equal(m.status, 200, JSON.stringify(m.body));
  }
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`INSERT INTO coach_nutrition (client_id, trainer_id, trainer_name, mode, habits, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`)
    .run(selfId, A, "Ria Dee", "full", JSON.stringify([{ key: "h1", name: "Sleep 8 hours", when: "daily", days: [], from: day(-10) }]), new Date().toISOString(), new Date().toISOString());
  db.close();
  const self = (await summary(A)).body.self;
  assert.equal(self.program, "Hypertrophy block");
  assert.equal(self.week, 1);
  assert.ok(self.weeks >= 1);
  assert.equal(self.doneThisWeek, 1);
  assert.equal(self.plannedThisWeek, 2);
  assert.deepEqual(self.next, { name: d2.name, exercises: d2.exercises.length, url: `/training?log=${d2.id}` }, "the day after the one logged");
  assert.deepEqual(self.progress, [{ text: "Habits 0 of 7" }, { text: "Bodyweight 178 lb · −2 lb" }], "a muscle program losing weight isn't good news");
  assert.equal(self.url, "/training");
  assert.ok(self.progress.every(p => p.text.length <= 60));
  logDay = d2.id;
});

/* /link/studio in a browser, where Chromium is installed (the cloud's, a Mac with Playwright) and the page is built. */
let chromium = null;
try { chromium = createRequire(import.meta.url)("playwright").chromium; } catch { /* not here */ }
const browserHere = !!chromium && fs.existsSync(path.join(ROOT, "dist", "index.html"));
test("/link/studio: through sign-in to Studio's Link Coach; signed in, straight there; linked, home", { skip: !browserHere && "no Chromium or no dist/" }, async () => {
  await signUp("Lee Park", "lee.summary@example.test");
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext()).newPage();
    /* Signed out: Coach's sign-in, then on to Studio. */
    await page.goto(`${base}/link/studio`);
    await page.fill("#login-email", "lee.summary@example.test");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator('input[type="password"]').fill("goodpassword");
    await page.locator('input[type="password"]').press("Enter");
    await page.waitForURL(`${studio.url}/link/coach?**`, { timeout: 20000 });
    const at = new URL(page.url());
    assert.ok(at.searchParams.get("state") && at.searchParams.get("challenge"), "with a state and a challenge");
    /* Signed in: straight there. */
    await page.goto(`${base}/link/studio`);
    await page.waitForURL(`${studio.url}/link/coach?**`, { timeout: 20000 });
    /* Linked already: Coach's home. */
    const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
    db.prepare(`UPDATE coach_accounts SET studio_key = 'plain.plain-key-a', studio_user_id = ?, studio_role = 'trainer' WHERE email = ?`).run("usr300sum300", "lee.summary@example.test");
    db.close();
    await page.goto(`${base}/link/studio`);
    await page.waitForURL(`${base}/`, { timeout: 20000 });
    await page.getByText("At a glance").first().waitFor({ timeout: 20000 });
  } finally { await browser.close(); }
});

test("/training: through sign-in to their own page at the workout to log; ?start=1 to Programs", { skip: !browserHere && "no Chromium or no dist/" }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${base}/training?log=${logDay}`);
    await page.fill("#login-email", "ria.summary@example.test");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.locator('input[type="password"]').fill("goodpassword");
    await page.locator('input[type="password"]').press("Enter");
    await page.waitForURL(`${base}/me`, { timeout: 20000 });
    await page.getByText("Start the workout?").first().waitFor({ timeout: 20000 });
    /* No program of their own: Programs, with a new one started for them. */
    await page.goto(`${base}/training?start=1`);
    await page.waitForURL(`${base}/`, { timeout: 20000 });
    assert.equal(await page.evaluate(() => sessionStorage.getItem("coach-tab")), "programs");
  } finally { await browser.close(); }
});
