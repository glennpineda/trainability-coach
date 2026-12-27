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
  assert.deepEqual(rows, ["Notifications", "Settings", "Review Coach IQ", "Installation", "Log out"]);
  const page = read("src/tabs/SettingsTab.jsx");
  for (const t of ["Payouts", "Account", "Trainability account", "Units and measurements", "My equipment", "My exercises", "Notifications", "Accessibility"]) {
    assert.match(page, new RegExp(`title="${t}"`), `${t} is a line on Settings`);
  }
  for (const g of ["Money", "Sign in", "Coaching", "Messages", "App"]) assert.match(page, new RegExp(`<SettingsGroup title="${g}">`));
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
