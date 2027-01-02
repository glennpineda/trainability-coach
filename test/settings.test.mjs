import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Settings, Studio's page, and the short account menu (Glenn, 27 Dec 2026): a Coach account's own name, email and
 * phone saved through the real server, with Studio's rules; the menu down to Notifications, Settings and Log out.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

test("the account menu is Studio's short one; the rest are lines on Settings", () => {
  const menu = read("src/chrome/AccountMenu.jsx");
  const rows = [...menu.matchAll(/<MenuRow[^>]*label="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(rows, ["Notifications", "My training page", "Settings", "Review Coach IQ", "Installation", "Log out"]);
  const page = read("src/tabs/SettingsTab.jsx");
  for (const t of ["Payouts", "Account", "Trainability account", "Units and measurements", "My equipment", "My exercises", "Notifications", "Accessibility"]) {
    assert.match(page, new RegExp(`title="${t}"`), `${t} is a line on Settings`);
  }
  for (const g of ["Money", "Sign in", "Messages", "App"]) assert.match(page, new RegExp(`<SettingsGroup title="${g}">`));
  /* Training for a personal account (2 Jan 2027). */
  assert.match(page, /<SettingsGroup title=\{personal \? "Training" : "Coaching"\}>/);
});

/* Through the real server: a Coach account saves it, and keeps its Light beside it. */
let studio, server, base, dir, cookie = "";
const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
before(async () => {
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-settings-"));
  const port = 5300 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test" },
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

test("their name, email and phone, saved with Studio's rules", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  let r = await call("GET", "/auth/me");
  assert.equal(r.body.user.phone, "", "no phone at sign-up");
  r = await call("POST", "/auth/profile", { name: "Ria Delgado", phone: "415-555-0100" });
  assert.equal(r.status, 200); assert.equal(r.body.user.name, "Ria Delgado"); assert.equal(r.body.user.phone, "415-555-0100");
  r = await call("POST", "/auth/profile", { phone: "12345" });
  assert.equal(r.status, 400); assert.equal(r.body.field, "phone");
  r = await call("POST", "/auth/profile", { name: "  " });
  assert.equal(r.status, 400); assert.equal(r.body.field, "name");
  r = await call("POST", "/auth/profile", { email: "ria@" });
  assert.equal(r.status, 400); assert.equal(r.body.field, "email");
  /* Another Coach account's email: refused. */
  const mine = cookie; cookie = "";
  assert.equal((await call("POST", "/auth/signup", { name: "Sam Lee", email: "sam@example.test", password: "goodpassword", country: "US" })).status, 200);
  cookie = mine;
  r = await call("POST", "/auth/profile", { email: "SAM@example.test" });
  assert.equal(r.status, 409); assert.equal(r.body.code, "email_taken");
  /* A new one: saved, and they sign in with it. */
  r = await call("POST", "/auth/profile", { name: "Ria Delgado", email: "Ria.New@Example.test", phone: "" });
  assert.equal(r.status, 200); assert.equal(r.body.user.email, "ria.new@example.test"); assert.equal(r.body.user.phone, "");
  cookie = "";
  assert.equal((await call("POST", "/auth/profile", { name: "X" })).status, 401, "signed out: refused");
  assert.equal((await call("POST", "/auth/login", { email: "ria@example.test", password: "goodpassword" })).status, 401, "the old email no longer signs in");
  r = await call("POST", "/auth/login", { email: "ria.new@example.test", password: "goodpassword" });
  assert.equal(r.status, 200); assert.equal(r.body.user.name, "Ria Delgado");
});

/* At a glance's Your clients (Glenn, 27 Dec 2026): New program every, beside Measurements every; programs say when
   they were made; the schedule is gone from Home. */
test("New program every: 6 weeks to start, 1 to 12 or Off, and programs carry when they were made", async () => {
  cookie = "";
  assert.equal((await call("POST", "/auth/login", { email: "ria.new@example.test", password: "goodpassword" })).status, 200);
  let r = await call("GET", "/my-settings");
  assert.equal(r.body.programEvery, 6);
  r = await call("PUT", "/my-settings", { programEvery: 8 });
  assert.equal(r.status, 200); assert.equal(r.body.programEvery, 8); assert.equal(r.body.measureEvery, 5, "the other kept");
  assert.equal((await call("PUT", "/my-settings", { programEvery: 13 })).status, 400);
  assert.equal((await call("PUT", "/my-settings", { programEvery: 0 })).body.programEvery, 0, "Off");
  const home = read("src/tabs/HomeTab.jsx");
  assert.doesNotMatch(home, /TodayCard/, "no schedule on Home");
  assert.match(home, /title="New program"/); assert.match(home, /title="Measurements"/);
  assert.match(read("server/programs.js"), /createdAt: r\.created_at/);
});

/* Per client and per program (Glenn, 27 Dec 2026, "Program length, as you recommended"): a client's own Measurements
   every, kept for this trainer, in the client list; a program's Runs for, 1 to 16 weeks or the trainer's. */
test("a client's own Measurements every, and a program's Runs for", async () => {
  cookie = "";
  assert.equal((await call("POST", "/auth/login", { email: "ria.new@example.test", password: "goodpassword" })).status, 200);
  let r = await call("POST", "/clients", { firstName: "Casey", lastName: "Brooks", email: "casey@example.test", phone: "415-555-0199" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const id = r.body.clientId || r.body.clients.find(c => c.firstName === "Casey").id;
  r = await call("GET", `/clients/${id}/measurements`);
  assert.equal(r.body.measureEvery, null); assert.equal(r.body.trainerEvery, 5);
  r = await call("PUT", `/clients/${id}/measure-every`, { weeks: 3 });
  assert.equal(r.status, 200); assert.equal(r.body.measureEvery, 3);
  assert.equal((await call("GET", "/clients")).body.clients.find(c => c.id === id).measureEvery, 3, "on the list");
  assert.equal((await call("PUT", `/clients/${id}/measure-every`, { weeks: 13 })).status, 400);
  assert.equal((await call("PUT", `/clients/${id}/measure-every`, { weeks: 0 })).body.measureEvery, 0, "off for them");
  r = await call("PUT", `/clients/${id}/measure-every`, { weeks: null });
  assert.equal(r.body.measureEvery, null, "back to the trainer's");
  assert.equal((await call("GET", "/clients")).body.clients.find(c => c.id === id).measureEvery, undefined);

  r = await call("POST", "/programs", { clientId: id, name: "Casey block", goal: "general", level: "beginner", weeks: 4 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const pid = r.body.id || r.body.program?.id;
  assert.equal((await call("GET", `/programs/${pid}`)).body.weeks ?? (await call("GET", `/programs/${pid}`)).body.program?.weeks, 4);
  assert.equal((await call("GET", "/programs")).body.programs.find(p => p.id === pid).weeks, 4, "on the list");
  assert.equal((await call("PATCH", `/programs/${pid}`, { weeks: 17 })).status, 400);
  assert.equal((await call("PATCH", `/programs/${pid}`, { weeks: null })).status, 200);
  assert.equal((await call("GET", "/programs")).body.programs.find(p => p.id === pid).weeks, null);
});

test("when a program ends: its own length, else the trainer's", async () => {
  const { endNote, runsWords } = await import("../src/lib/program-end.js");
  const { measurementsDue } = await import("../src/lib/measures.js");
  const now = Date.parse("2026-12-27T12:00:00Z");
  const made = (weeksAgo, weeks = null) => ({ createdAt: new Date(now - weeksAgo * 7 * 864e5).toISOString(), weeks });
  assert.equal(endNote(made(5.5), 6, now).note, "Ends this week");
  assert.equal(endNote(made(4), 6, now), null);
  assert.equal(endNote(made(9), 6, now).note, "Ended 3 weeks ago");
  assert.equal(endNote(made(4, 4), 6, now).note, "Ended this week", "its own 4 weeks first");
  assert.equal(endNote(made(9, 12), 6, now), null);
  assert.equal(endNote(made(20), 0, now), null, "no length, no setting: never ends");
  assert.match(runsWords(made(1), 6, now), /^runs 6 weeks \(your setting\), to /);
  assert.match(runsWords(made(9, 8), 6, now), /^ran 8 weeks, ended /);
  const old = { lastMeasuredOn: "2026-11-01" };
  assert.equal(measurementsDue(old, 12), false);
  assert.equal(measurementsDue({ ...old, measureEvery: 3 }, 12), true, "the client's own first");
  assert.equal(measurementsDue({ ...old, measureEvery: 0 }, 1), false, "off for them");
});

/* A trainer's own page (Glenn, 28 Dec 2026: "create a /me for a trainer as well", "I don't want to have a client as
   myself, so if we can somewhat hide that"): one hidden record, kept out of the lists, opened on /me with no code. */
test("a trainer's own record: made once, hidden, programs like a client's, and /me without a code", async () => {
  cookie = "";
  assert.equal((await call("POST", "/auth/login", { email: "ria.new@example.test", password: "goodpassword" })).status, 200);
  let r = await call("GET", "/self");
  assert.equal(r.status, 200); const id = r.body.client.id;
  assert.equal(r.body.client.self, true); assert.equal(r.body.client.email, "ria.new@example.test");
  assert.equal((await call("GET", "/self")).body.client.id, id, "the same record every time");
  const list = (await call("GET", "/clients")).body.clients;
  assert.equal(list.filter(c => c.self).length, 1, "on the list once, marked, for the screens to hide");
  /* Not someone to write to, nor a client to add again with their own email. */
  assert.equal((await call("POST", `/messages/${id}`, { text: "hello me" })).status, 404, "nobody to write to");
  r = await call("POST", "/clients", { firstName: "Ria", lastName: "Delgado", email: "ria.new@example.test", phone: "415-555-0177" });
  assert.equal(r.status, 200); assert.notEqual(r.body.clientId, id, "a client with the trainer's email is a new record");
  await call("POST", `/clients/${id}/archive`, { archived: true });
  assert.equal((await call("GET", "/clients")).body.clients.find(c => c.id === id).archived, false, "can't be archived");
  /* A program for themselves, as for anybody. */
  r = await call("POST", "/programs", { clientId: id, name: "My block", goal: "strength", level: "intermediate" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  /* /me, signed in by being signed in: their own page, no trainer, no welcome. */
  const trainer = cookie;
  r = await fetch(`${base}/api/me/as-self`, { method: "POST", headers: { Cookie: trainer } });
  assert.equal(r.status, 200);
  const client = (r.headers.getSetCookie?.() || []).find(c => c.startsWith("cx_client=")).split(";")[0];
  const me = await (await fetch(`${base}/api/me`, { headers: { Cookie: client } })).json();
  assert.equal(me.client.id, id); assert.equal(me.self, true); assert.equal(me.trainerName, null); assert.equal(me.welcomed, true);
  /* Back to Coach (1.0.353), Studio's staffHere: only while this browser is signed in to Coach as them too. */
  assert.equal(me.coachHere, undefined, "the /me cookie alone: no way back offered");
  const both = await (await fetch(`${base}/api/me`, { headers: { Cookie: `${client}; ${trainer}` } })).json();
  assert.equal(both.coachHere, true, "signed in to Coach as well: Back to Coach");
  assert.equal((await fetch(`${base}/api/me/as-self`, { method: "POST" })).status, 401, "only a signed-in trainer");
});
