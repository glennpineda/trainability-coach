import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/*
 * A Studio member opening their program in Coach (Studio's Coach prompt 8, as Glenn changed it, 29 Dec 2026), through
 * the real server with a stand-in Studio answering /api/coach-handover/profile: their page made the first time with
 * their look copied, signed in on their program, Back to Studio; Studio's look again on every hand-over; tickets used,
 * run out or badly signed sign nobody in; a member Studio no longer lets in is sent back with words.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SECRET = "handover-test-secret-0123456789abcdef01";
const MEMBER = "kla482mbr901";
let studio, server, base, dbPath, log = "";
const asked = [];
let studioMood = "";
const profiles = {
  [MEMBER]: { clientId: MEMBER, firstName: "Mara", lastName: "Quinn", email: "Mara.Quinn@example.test", phone: "415-555-0177",
    appearance: { theme: "dark", tone: "", contrast: "system", motion: "reduced", color: "full", textSize: "large", language: "en" } },
};

const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});

before(async () => {
  studio = await listen((req, res) => {
    const u = new URL(req.url, "http://x");
    if (u.pathname === "/api/coach-handover/profile") {
      asked.push(req.headers.authorization);
      /* Studio having a bad moment: too slow (past Coach's 5 seconds), or failing. */
      if (studioMood === "slow") { setTimeout(() => { try { res.writeHead(200); res.end("{}"); } catch { /* gone */ } }, 6500); return; }
      if (studioMood === "down") { res.writeHead(500); return res.end("{}"); }
      if (req.headers.authorization !== `Bearer ${SECRET}`) { res.writeHead(401); return res.end("{}"); }
      const p = profiles[u.searchParams.get("clientId")];
      res.writeHead(p ? 200 : 404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(p || { error: "Not found" }));
    }
    res.writeHead(u.pathname.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(u.pathname.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-handover-"));
  dbPath = path.join(dir, "coach.sqlite");
  const port = 5300 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: dbPath, COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STUDIO_PUBLIC_URL: "https://studio.test", STRIPE_SECRET_KEY: "", COACH_LINK_SECRET: SECRET,
      NODE_ENV: "test", MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", ANTHROPIC_API_KEY: "" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

let trainer = "";
const call = async (method, route, body, cookie = trainer) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) trainer = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const ticket = (clientId, { exp = Date.now() + 600000, key = SECRET } = {}) => {
  const b = Buffer.from(JSON.stringify({ clientId, exp })).toString("base64url");
  return `${b}.${crypto.createHmac("sha256", key).update(b).digest("hex")}`;
};
/* Studio's Open your program: where Coach sends them, and the /me cookie it sets. */
const open = async (t) => {
  const r = await fetch(`${base}/me/studio?ticket=${encodeURIComponent(t)}`, { redirect: "manual" });
  const c = (r.headers.getSetCookie?.() || []).find(x => x.startsWith("cx_client="));
  /* The look rides in the fragment (index.html puts it on before anything is drawn). */
  const [to, fragment = ""] = String(r.headers.get("location") || "").split("#");
  return { status: r.status, to, fragment, cookie: c ? c.split(";")[0] : "" };
};
let programId;

test("a trainer's program for a Studio member", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Casey Lane", email: "casey.handover@example.test", password: "goodpassword", country: "US" })).status, 200);
  const kept = (await call("POST", "/clients", { firstName: "Mara", lastName: "Quinn", email: "placeholder.mara@example.test", phone: "415-555-0100" })).body.clientId;
  const p = (await call("POST", "/programs/build", { clientId: kept, aim: "muscle", days: [{ kind: "full", minutes: 45 }], level: "beginner", name: "Studio block" })).body;
  programId = p.id;
  /* As a Trainability trainer's program for a client Studio keeps: under the Studio client id. */
  const db = new DatabaseSync(dbPath);
  db.prepare(`UPDATE coach_programs SET client_id = ? WHERE id = ?`).run(MEMBER, programId);
  db.close();
});

test("tickets badly signed, run out or made up sign nobody in", async () => {
  for (const t of [ticket(MEMBER, { key: "not-the-secret" }), ticket(MEMBER, { exp: Date.now() - 1000 }), "made-up"]) {
    const r = await open(t);
    assert.deepEqual([r.status, r.to, r.cookie], [302, "/me/studio?gone=1", ""]);
  }
  assert.equal(asked.length, 0, "Studio not asked for a ticket that doesn't check");
});

let first;
test("the first hand-over makes their page, copies their look once, and lands them on their program", async () => {
  const t = ticket(MEMBER);
  first = await open(t);
  assert.equal(first.to, "/me?from=studio");
  assert.ok(first.cookie);
  assert.deepEqual(asked, [`Bearer ${SECRET}`]);
  const me = (await call("GET", "/me", null, first.cookie)).body;
  assert.equal(me.client.id, MEMBER);
  assert.equal(me.client.firstName, "Mara");
  assert.equal(me.client.email, "mara.quinn@example.test");
  assert.equal(me.trainerName, "Casey Lane");
  assert.equal(me.programs[0].id, programId);
  assert.equal(me.studio, true);
  assert.equal(me.backToStudio, "https://studio.test/me");
  assert.deepEqual(me.look, { theme: "dark", tone: "", contrast: "system", motion: "reduced", color: "full", textSize: "large" });
  /* The same ticket again opens nothing. */
  const again = await open(t);
  assert.deepEqual([again.to, again.cookie], ["/me/studio?gone=1", ""]);
  /* No trainer's list shows them as a client of Coach's. */
  assert.ok(!(await call("GET", "/clients")).body.clients?.some?.(c => c.id === MEMBER));
});

test("they log a session on their program, as any client", async () => {
  const me = (await call("GET", "/me", null, first.cookie)).body;
  const d = me.programs[0].days[0];
  const entries = d.exercises.map(e => ({ peId: e.id, done: true }));
  const r = await call("POST", "/me/sessions", { programId, dayId: d.id, doneOn: new Date().toISOString().slice(0, 10), units: "imperial", entries, details: {} }, first.cookie);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.sessions.length, 1);
});

test("every hand-over brings Studio's look again; a code sign-in finds the same page without Back to Studio", async () => {
  assert.equal((await call("POST", "/me/look", { key: "textSize", value: "small" }, first.cookie)).body.look.textSize, "small");
  assert.equal((await call("POST", "/me/look", { key: "textSize", value: "huge" }, first.cookie)).status, 400);
  profiles[MEMBER].appearance.textSize = "xlarge";
  profiles[MEMBER].phone = "415-555-0178";
  const second = await open(ticket(MEMBER));
  const me = (await call("GET", "/me", null, second.cookie)).body;
  assert.equal(me.look.textSize, "xlarge", "Studio's, on every hand-over (Glenn, 30 Dec 2026)");
  assert.equal(me.look.theme, "dark");
  /* By code, in Coach: the same member, no Back to Studio. */
  await call("POST", "/me/code", { email: "mara.quinn@example.test", channel: "email" }, "");
  let code = null;
  for (let i = 0; i < 40 && !code; i++) { code = /sign-in code for mara\.quinn@example\.test: (\d{6})/.exec(log)?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a code was sent to the member's email");
  const v = await fetch(`${base}/api/me/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "mara.quinn@example.test", code }) });
  const cookie = (v.headers.getSetCookie?.() || []).find(x => x.startsWith("cx_client=")).split(";")[0];
  const byCode = (await call("GET", "/me", null, cookie)).body;
  assert.equal(byCode.client.id, MEMBER);
  assert.equal(byCode.backToStudio, undefined);
  assert.equal(byCode.sessions.length, 1);
});

test("Studio's habits card opens Coach on their habits (Studio's prompt 14, as B)", async () => {
  const r = await fetch(`${base}/me/studio?ticket=${encodeURIComponent(ticket(MEMBER))}&to=nutrition`, { redirect: "manual" });
  assert.equal(r.headers.get("location").split("#")[0], "/me?from=studio&to=nutrition");
  const other = await fetch(`${base}/me/studio?ticket=${encodeURIComponent(ticket(MEMBER))}&to=elsewhere`, { redirect: "manual" });
  assert.equal(other.headers.get("location").split("#")[0], "/me?from=studio");
});

test("a member Studio no longer lets in is sent back with words", async () => {
  const r = await open(ticket("zzz000zzz000"));
  assert.deepEqual([r.to, r.cookie], ["/me/studio?unknown=1", ""]);
  profiles.nomail00000 = { clientId: "nomail00000", firstName: "No", lastName: "Mail", email: "", phone: "", appearance: {} };
  assert.equal((await open(ticket("nomail00000"))).to, "/me/studio?noemail=1");
});

test("every open takes Studio's look onto an account Coach already has; name, email and phone stay", async () => {
  profiles[MEMBER] = { ...profiles[MEMBER], firstName: "Renamed", lastName: "InStudio", email: "new.address@example.test", phone: "415-555-0199",
    appearance: { theme: "light", tone: "green", contrast: "more", motion: "full", color: "reduced", textSize: "small", language: "es" } };
  const r = await open(ticket(MEMBER));
  assert.equal(r.to, "/me?from=studio");
  const me = (await call("GET", "/me", null, r.cookie)).body;
  assert.deepEqual(me.look, { theme: "light", tone: "green", contrast: "more", motion: "full", color: "reduced", textSize: "small" },
    "theme, tone, contrast, motion, colour and text size (Coach has no language setting)");
  assert.deepEqual(JSON.parse(decodeURIComponent(r.fragment.replace(/^look=/, ""))), me.look, "the same look in the fragment, put on before drawing");
  assert.deepEqual([me.client.firstName, me.client.lastName, me.client.email], ["Mara", "Quinn", "mara.quinn@example.test"], "copied only at creation");
});

test("Studio failing or slow still signs them in with the look they had", async () => {
  const had = (await call("GET", "/me", null, (await open(ticket(MEMBER))).cookie)).body.look;
  profiles[MEMBER].appearance = { theme: "dark", tone: "orange", contrast: "standard", motion: "reduced", color: "full", textSize: "xlarge" };
  for (const mood of ["down", "slow"]) {
    studioMood = mood;
    const started = Date.now();
    const r = await open(ticket(MEMBER));
    studioMood = "";
    assert.equal(r.to, "/me?from=studio", mood);
    assert.ok(Date.now() - started < 6000, `${mood}: not held past Coach's 5 seconds`);
    const me = (await call("GET", "/me", null, r.cookie)).body;
    assert.equal(me.client.id, MEMBER, mood);
    assert.deepEqual(me.look, had, `${mood}: their own look, unchanged`);
  }
});

test("opening Coach without a ticket changes nothing", async () => {
  const before = (await call("GET", "/me", null, (await open(ticket(MEMBER))).cookie)).body.look;
  profiles[MEMBER].appearance = { theme: "light", tone: "purple", contrast: "standard", motion: "full", color: "full", textSize: "large" };
  const plain = await fetch(`${base}/me/studio`, { redirect: "manual" });
  assert.notEqual(plain.status, 302, "the page that says what went wrong, no sign-in");
  const me = await fetch(`${base}/me`, { redirect: "manual" });
  assert.equal(me.status, 200);
  /* Nothing asked of Studio, nothing written: the look stays until the next open from Studio. */
  const db = new DatabaseSync(dbPath);
  assert.deepEqual(JSON.parse(db.prepare(`SELECT look FROM coach_client_looks WHERE client_id = ?`).get(MEMBER).look), before);
  db.close();
});
