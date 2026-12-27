import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * System health (Glenn, 27 Dec 2026: "Something that checked everything like Studio does?"): /api/health asks the
 * database; /api/health/all answers yes or no for each thing Coach depends on, 503 when any is wrong, with nothing
 * but verdicts; /api/system-health gives the detail to the Primary Master alone; the watcher's key, as Studio's.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, cookie = "";
const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    /* Studio answering a linked account's request with its own failure: noted as Studio's. */
    if (req.url.startsWith("/api/auth/door")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ door: "code" })); }
    res.writeHead(502, { "Content-Type": "application/json" }); res.end("{}");
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
before(async () => {
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-health-"));
  const port = 5400 + Math.floor(Math.random() * 90);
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

test("/api/health asks the database and says what is off", async () => {
  const r = await call("GET", "/health");
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true); assert.equal(r.body.app, "coach"); assert.equal(r.body.database, "sqlite");
  assert.equal(r.body.payouts, "off", "no Stripe key: said");
});

test("/api/health/all: a verdict each, nothing more, 503 when one is wrong", async () => {
  const r = await call("GET", "/health/all");
  assert.equal(r.status, 503, "email isn't set up here, and it is needed");
  assert.equal(r.body.ok, false);
  for (const k of ["hosting", "database", "files"]) assert.equal(r.body[k], true, k);
  assert.equal(r.body.email, false);
  for (const k of ["texts", "payouts", "billy", "notifications"]) assert.equal(r.body[k], "not used", k);
  for (const v of Object.values(r.body)) assert.ok(["boolean", "string"].includes(typeof v) || v === null, "only verdicts");
  assert.equal(JSON.stringify(r.body).includes("error"), false, "no reasons to a stranger");
});

test("the detail is the Primary Master's alone; the watcher's key", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  assert.equal((await call("GET", "/system-health")).status, 404, "a trainer: nothing here");
  /* Made the Primary Master, as a link from Studio would (accounts.js asUser). */
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'x', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("ria@example.test");
  db.close();
  let r = await call("GET", "/system-health");
  assert.equal(r.status, 200);
  assert.equal(r.body.areas.database.ok, true); assert.equal(r.body.areas.database.dialect, "sqlite");
  assert.equal(r.body.areas.email.configured, false);
  assert.equal(r.body.areas.watcher.keyed, false);
  /* Nothing has asked with a key, so every call counts, and it was heard. */
  assert.ok(r.body.areas.watcher.lastAt, "the earlier /health/all counted as the watcher");

  r = await call("POST", "/system-health/watcher-key");
  assert.equal(r.status, 200); assert.ok(r.body.key.length > 30);
  assert.equal(r.body.allUrl, `https://coach.test/api/health/all?key=${encodeURIComponent(r.body.key)}`);
  assert.equal((await call("GET", "/system-health")).body.areas.watcher.keyed, true);
  assert.equal((await fetch(`${base}/api/health/all?key=${encodeURIComponent(r.body.key)}`)).status, 503, "still answered, with the key");
  r = await call("DELETE", "/system-health/watcher-key");
  assert.equal(r.body.keyed, false);
  cookie = "";
  assert.equal((await call("GET", "/system-health")).status, 401, "signed out");
});

test("noted, never probed: a failure is the latest word until the next success", async () => {
  process.env.COACH_SQLITE_PATH = path.join(dir, "unit.sqlite");
  process.env.DB_HOST = "";
  await (await import("../server/db.js")).migrate();
  const { noteHeard, systemHealth, publicHealth } = await import("../server/health.js");
  const uses = { email: true, texts: true, filesDir: path.join(dir, "files") };
  await noteHeard("email", true, null, new Date("2026-12-27T01:00:00Z"));
  await noteHeard("email", false, "535 login refused", new Date("2026-12-27T02:00:00Z"));
  let h = await systemHealth({ uses });
  assert.equal(h.areas.email.ok, false); assert.equal(h.areas.email.reason, "535 login refused");
  assert.equal(publicHealth(h).email, false);
  assert.equal(publicHealth(h).billy, "not used");
  await noteHeard("email", true, null, new Date("2026-12-27T03:00:00Z"));
  h = await systemHealth({ uses });
  assert.equal(h.areas.email.ok, true); assert.equal(h.areas.email.reason, null);
  assert.equal(h.areas.texts.ok, true, "never used yet: not broken");
});
