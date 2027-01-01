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
 * selfOf (Studio's server/coach-handover.js, 1 Jan 2027): a member who is also on Studio's team gets their own Coach
 * page (the self record, filed under the team account's id) added to what Studio asks for, and opens on it. Adapted
 * from studio-handover.test.mjs. Before that, the hand-over's own note:
 *
 * A Studio member opening their program in Coach (Studio's Coach prompt 8, as Glenn changed it, 29 Dec 2026), through
 * the real server with a stand-in Studio answering /api/coach-handover/profile: their page made the first time with
 * their look copied, signed in on their program, Back to Studio; Studio's look again on every hand-over; tickets used,
 * run out or badly signed sign nobody in; a member Studio no longer lets in is sent back with words.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SECRET = "selfof-test-secret-0123456789abcdef0123";
const MEMBER = "kla482mbr902";
let studio, server, base, dbPath, log = "";
const asked = [];
const profiles = {
  [MEMBER]: { clientId: MEMBER, firstName: "Mara", lastName: "Quinn", email: "casey.self@example.test", phone: "415-555-0177",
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
      if (req.headers.authorization !== `Bearer ${SECRET}`) { res.writeHead(401); return res.end("{}"); }
      const p = profiles[u.searchParams.get("clientId")];
      res.writeHead(p ? 200 : 404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(p || { error: "Not found" }));
    }
    res.writeHead(u.pathname.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(u.pathname.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-selfof-"));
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
const ticket = (clientId, { exp = Date.now() + 600000, key = SECRET, selfOf } = {}) => {
  const b = Buffer.from(JSON.stringify({ clientId, ...(selfOf ? { selfOf } : {}), exp })).toString("base64url");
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
const link = async (route) => {
  const r = await fetch(`${base}/api/client-link${route}`, { headers: { Authorization: `Bearer ${SECRET}` } });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const iso = () => new Date().toISOString().slice(0, 10);
let teamId, selfId, clientProgram, selfProgram;

test("a trainer's own page, and a program from another trainer for their Studio client record", async () => {
  /* The team account: its own page (ensureSelf, made when Coach first asks for it). */
  assert.equal((await call("POST", "/auth/signup", { name: "Casey Lane", email: "casey.self@example.test", password: "goodpassword", country: "US" })).status, 200);
  selfId = (await call("GET", "/self")).body.client.id;
  const db = new DatabaseSync(dbPath);
  teamId = db.prepare(`SELECT trainer_id FROM coach_clients WHERE id = ?`).get(selfId).trainer_id;
  selfProgram = (await call("POST", "/programs/build", { clientId: selfId, aim: "strength", days: [{ kind: "full", minutes: 45 }], level: "intermediate", name: "My own block" })).body.id;
  assert.equal((await call("PUT", `/clients/${selfId}/nutrition/targets?today=${iso()}`, { mode: "full", kcal: 2400, protein: 160, carbs: 250, fat: 70 })).status, 200);
  assert.equal((await call("POST", `/clients/${selfId}/habits?today=${iso()}`, { name: "Walk after lunch" })).status, 200);
  /* Another trainer's program for the Studio client record (as a Trainability trainer's, under the Studio client id). */
  const other = trainer; trainer = "";
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.self@example.test", password: "goodpassword", country: "US" })).status, 200);
  const kept = (await call("POST", "/clients", { firstName: "Casey", lastName: "Lane", email: "placeholder.casey@example.test", phone: "415-555-0101" })).body.clientId;
  const built = await call("POST", "/programs/build", { clientId: kept, aim: "muscle", days: [{ kind: "full", minutes: 45 }], level: "beginner", name: "Ria's block" });
  assert.equal(built.status, 200, JSON.stringify([kept, built.body]));
  clientProgram = built.body.id;
  db.prepare(`UPDATE coach_programs SET client_id = ? WHERE id = ?`).run(MEMBER, clientProgram);
  db.close();
  trainer = other;
});

test("programs and habits: the self record's with selfOf, and only with it", async () => {
  const plain = (await link(`/programs?clientId=${MEMBER}`)).body;
  assert.deepEqual(plain.programs.map(p => p.id), [clientProgram], "no selfOf: today's answer");
  const both = (await link(`/programs?clientId=${MEMBER}&selfOf=${teamId}`)).body;
  assert.deepEqual(both.programs.map(p => p.id), [clientProgram, selfProgram], "the client's first, then their own");
  assert.equal(both.programs[1].trainerId, teamId);
  assert.deepEqual((await link(`/programs?clientId=${MEMBER}&selfOf=usr000nobody0`)).body.programs.map(p => p.id), [clientProgram], "an unknown selfOf adds nothing");

  const n0 = (await link(`/nutrition?clientId=${MEMBER}&today=${iso()}`)).body;
  assert.deepEqual([n0.targets, n0.habits.length], [null, 0], "no selfOf: nothing of theirs");
  const n1 = (await link(`/nutrition?clientId=${MEMBER}&today=${iso()}&selfOf=${teamId}`)).body;
  assert.equal(n1.targets.kcal, 2400, "their own targets, the client having none");
  assert.equal(n1.targets.setBy, "Casey Lane");
  assert.deepEqual(n1.habits.map(h => [h.key, h.name]), [["self-h1", "Walk after lunch"]]);
  assert.equal((await link(`/nutrition?clientId=${MEMBER}&today=${iso()}&selfOf=usr000nobody0`)).body.habits.length, 0);
  /* Ticked from Studio: on their own page. */
  const r = await fetch(`${base}/api/client-link/habits/self-h1/tick`, { method: "POST", headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: MEMBER, selfOf: teamId, day: iso(), on: true }) });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).habits[0].week.find(d => d.day === iso())?.kept, true);
  /* Without the secret, selfOf is nobody's to give. */
  assert.equal((await fetch(`${base}/api/client-link/programs?clientId=${MEMBER}&selfOf=${teamId}`)).status, 401);
});

test("a ticket with selfOf opens their own page; Switch offers the Studio record with another trainer's program", async () => {
  const r = await open(ticket(MEMBER, { selfOf: teamId }));
  assert.equal(r.to, "/me?from=studio");
  const me = await (await fetch(`${base}/api/me`, { headers: { Cookie: r.cookie } })).json();
  assert.equal(me.client.id, selfId, "their own page, not Which one are you");
  assert.equal(me.self, true);
  /* Studio's look onto their own page too (every open from Studio). */
  assert.deepEqual(me.look, { theme: "dark", tone: "", contrast: "system", motion: "reduced", color: "full", textSize: "large" });
  assert.deepEqual(me.others.map(o => o.id).sort(), [MEMBER, selfId].sort(), "the Studio record in Switch, Ria's program on it");
  /* to=nutrition: their own page's habits. */
  assert.equal((await fetch(`${base}/me/studio?ticket=${encodeURIComponent(ticket(MEMBER, { selfOf: teamId }))}&to=nutrition`, { redirect: "manual" })).headers.get("location").split("#")[0], "/me?from=studio&to=nutrition");
  /* Without selfOf, as before: the Studio record. */
  const plain = await open(ticket(MEMBER));
  assert.equal((await (await fetch(`${base}/api/me`, { headers: { Cookie: plain.cookie } })).json()).client.id, MEMBER);
});

test("a ticket whose selfOf was changed fails the signature", async () => {
  const good = ticket(MEMBER, { selfOf: teamId });
  const [, sig] = good.split(".");
  const forged = `${Buffer.from(JSON.stringify({ clientId: MEMBER, selfOf: "usr999other99", exp: Date.now() + 600000 })).toString("base64url")}.${sig}`;
  assert.deepEqual([(await open(forged)).to, (await open(forged)).cookie], ["/me/studio?gone=1", ""]);
});
