import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { inviteEmail, inviteUrl, INVITE_DAYS } from "../server/invitations.js";

/*
 * Who may make a Coach account, and invitations (server/invitations.js; Glenn, 2 Jan 2027): the Primary Master's
 * switch and tick box; an invitation sent, sent again (the same link, its days over), cancelled, used once, for its
 * email only, working with the switch off; a trainer inviting only once the box is ticked; the kind it makes.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir;
const jar = {};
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-invites-"));
  const port = 5600 + Math.floor(Math.random() * 90);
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
const call = async (who, method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(jar[who] ? { Cookie: jar[who] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) jar[who] = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

const db = () => new DatabaseSync(path.join(dir, "coach.sqlite"));
const tokenOf = (email) => { const d = db(); const r = d.prepare(`SELECT token FROM coach_invitations WHERE email = ? ORDER BY sent_at DESC`).get(email); d.close(); return r?.token; };
const sign = (who, email, extra = {}) => call(who, "POST", "/auth/signup", { name: `${who} Lee`, email, password: "goodpassword", country: "US", ...extra });

test("the email: who sent it, the kind, the button, the days", () => {
  const url = inviteUrl("tok123", "https://coach.test/");
  assert.equal(url, "https://coach.test/?invite=tok123");
  const t = inviteEmail({ name: "Sam Park", from: "Glenn Pineda", kind: "trainer", url });
  assert.equal(t.subject, "Glenn Pineda invited you to Trainability Coach");
  assert.match(t.text, /Hi Sam,/); assert.match(t.text, /trainer's account/); assert.ok(t.text.includes(url));
  assert.match(t.text, new RegExp(`works for ${INVITE_DAYS} days`));
  assert.ok(t.html.includes("Create your account"));
  const p = inviteEmail({ name: "", from: "Glenn Pineda", kind: "personal", url });
  assert.match(p.text, /Hi there,/); assert.match(p.text, /your own Trainability Coach account/);
});

test("the switch, the tick box, and invitations through the server", async () => {
  /* Open to start, as Coach has always been. */
  assert.equal((await sign("master", "master@example.test")).status, 200);
  assert.equal((await sign("trainer", "trainer@example.test")).status, 200);
  assert.equal((await call("master", "GET", "/signup-rules")).status, 404, "a trainer's account: not theirs");
  assert.deepEqual((await call("trainer", "GET", "/invitations")).body, { may: false, invitations: [] });
  assert.equal((await call("trainer", "POST", "/invitations", { email: "x@example.test", kind: "trainer" })).status, 403);
  const d = db(); d.prepare(`UPDATE coach_accounts SET studio_key = 'x', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("master@example.test"); d.close();

  let r = await call("master", "GET", "/signup-rules");
  assert.deepEqual(r.body, { open: true, trainersInvite: false });
  r = await call("master", "PUT", "/signup-rules", { open: false });
  assert.deepEqual(r.body, { open: false, trainersInvite: false });

  /* Closed: the door says so, and a sign-up sent straight to the server is refused. */
  assert.equal((await call("anon", "POST", "/auth/door", { email: "new@example.test" })).body.signupOpen, false);
  r = await sign("anon", "new@example.test");
  assert.equal(r.status, 403); assert.equal(r.body.code, "signup_closed");
  /* Signing in still works. */
  assert.equal((await call("trainer2", "POST", "/auth/login", { email: "trainer@example.test", password: "goodpassword" })).status, 200);

  /* A master invites; the checks. */
  assert.equal((await call("master", "POST", "/invitations", { email: "nope", kind: "trainer" })).body.field, "email");
  assert.equal((await call("master", "POST", "/invitations", { email: "sam@example.test", kind: "boss" })).body.field, "kind");
  r = await call("master", "POST", "/invitations", { email: "trainer@example.test", kind: "trainer" });
  assert.equal(r.status, 409); assert.equal(r.body.code, "account_exists");
  r = await call("master", "POST", "/invitations", { email: "Sam@Example.test", name: "Sam Park", kind: "personal" });
  assert.equal(r.status, 200);
  const inv = r.body.invitation;
  assert.equal(inv.email, "sam@example.test"); assert.equal(inv.kind, "personal"); assert.equal(inv.state, "waiting");
  assert.match(inv.id, /^inv\d{3}[a-z]{3}\d{3}$/);
  assert.equal(JSON.stringify(r.body).includes("token"), false, "the link never comes back to the page");
  const first = tokenOf("sam@example.test");

  /* Sent again: the same link, its days started over, one row. */
  const d2 = db(); d2.prepare(`UPDATE coach_invitations SET expires_at = ? WHERE id = ?`).run(new Date(Date.now() + 86400000).toISOString(), inv.id); d2.close();
  r = await call("master", "POST", `/invitations/${inv.id}/again`);
  assert.equal(r.status, 200); assert.equal(r.body.invitation.id, inv.id);
  assert.equal(tokenOf("sam@example.test"), first);
  assert.ok(Date.parse(r.body.invitation.expiresAt) > Date.now() + (INVITE_DAYS - 1) * 86400000, "its days start over");
  assert.equal((await call("master", "GET", "/invitations")).body.invitations.length, 1);

  /* The page reads it; a wrong link is gone. */
  r = await call("anon", "GET", `/auth/invite/${first}`);
  assert.deepEqual(r.body, { email: "sam@example.test", name: "Sam Park", kind: "personal", from: "master Lee" });
  assert.equal((await call("anon", "GET", "/auth/invite/nothing")).status, 410);

  /* Used for its email only, with the switch off, once; it makes the kind it says. */
  r = await sign("sam", "other@example.test", { invite: first });
  assert.equal(r.status, 400); assert.equal(r.body.code, "invite_email");
  r = await sign("sam", "sam@example.test", { invite: first });
  assert.equal(r.status, 200); assert.equal(r.body.user.kind, "personal");
  assert.equal((await call("master", "GET", "/invitations")).body.invitations[0].state, "joined");
  assert.equal((await sign("sam2", "sam@example.test", { invite: first })).status, 410, "once");
  assert.equal((await call("master", "POST", `/invitations/${inv.id}/cancel`)).status, 409, "joined: nothing to cancel");

  /* Cancelled: the link stops working. */
  r = await call("master", "POST", "/invitations", { email: "kit@example.test", kind: "trainer" });
  const kit = tokenOf("kit@example.test");
  assert.equal((await call("master", "POST", `/invitations/${r.body.invitation.id}/cancel`)).body.invitation.state, "cancelled");
  assert.equal((await call("anon", "GET", `/auth/invite/${kit}`)).status, 410);
  /* Sent again after a cancel: a new link. */
  const kitId = r.body.invitation.id;
  r = await call("master", "POST", `/invitations/${kitId}/again`);
  assert.equal(r.status, 200); assert.equal(r.body.invitation.id, kitId, "the same row"); assert.equal(r.body.invitation.state, "waiting");
  assert.notEqual(tokenOf("kit@example.test"), kit, "with a new link");

  /* The tick box: a trainer may invite, and sees only their own. */
  assert.equal((await call("master", "PUT", "/signup-rules", { trainersInvite: true })).body.trainersInvite, true);
  r = await call("trainer", "POST", "/invitations", { email: "ash@example.test", name: "Ash", kind: "trainer" });
  assert.equal(r.status, 200);
  r = await call("trainer", "GET", "/invitations");
  assert.equal(r.body.may, true); assert.deepEqual(r.body.invitations.map(i => i.email), ["ash@example.test"]);
  assert.equal((await call("trainer", "POST", `/invitations/${inv.id}/cancel`)).status, 404, "not theirs");
  assert.equal((await call("master", "GET", "/invitations")).body.invitations.length, 3, "a master sees every one");
  r = await sign("ash", "ash@example.test", { invite: tokenOf("ash@example.test") });
  assert.equal(r.body.user.kind, "trainer");
  /* A personal account can't invite, ticked or not. */
  assert.equal((await call("sam", "POST", "/invitations", { email: "z@example.test", kind: "trainer" })).status, 403);

  /* Open again: anybody signs up, a trainer's account. */
  await call("master", "PUT", "/signup-rules", { open: true });
  assert.equal((await call("anon", "POST", "/auth/door", { email: "new@example.test" })).body.signupOpen, true);
  r = await sign("anon", "new@example.test");
  assert.equal(r.status, 200); assert.equal(r.body.user.kind, "trainer");
});

/* Personal accounts (Glenn, 2 Jan 2027: "Yes, trainers and personal accounts"): chosen at sign-up, their own training
   only; a trainer's routes are refused with one message. */
test("a personal account: chosen at sign-up, its own training, no trainer's routes", async () => {
  const me = await sign("solo", "solo@example.com", { kind: "personal" });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  assert.equal(me.body.user.kind, "personal");
  assert.equal((await call("solo", "GET", "/auth/me")).body.user?.kind, "personal");
  /* Its own record, made on arrival, and a program for it. */
  const self = await call("solo", "GET", "/self");
  assert.equal(self.status, 200);
  assert.ok(self.body.client?.id);
  const p = await call("solo", "POST", "/programs", { clientId: self.body.client.id, name: "My program", goal: "general", level: "beginner" });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const pid = p.body.program?.id || p.body.id;
  /* A trainer's, refused. */
  for (const [m, r, b] of [["POST", "/clients", { firstName: "Ann", lastName: "Lee", email: "ann@example.com" }], ["GET", "/payouts"], ["POST", "/payouts/start", {}],
    ["POST", `/programs/${pid}/template`, {}], ["POST", "/link/start", {}]]) {
    const out = await call("solo", m, r, b);
    assert.equal(out.status, 403, `${m} ${r}: ${out.status}`);
    assert.equal(out.body.code, "personal_account");
    assert.equal(out.body.error, "That's for trainer accounts. Yours is a personal account.");
  }
  assert.equal((await call("solo", "GET", "/invitations")).body.may, false);
  /* Anything else sent as a kind makes a trainer's. */
  const odd = await sign("odd", "odd@example.com", { kind: "admin" });
  assert.equal(odd.body.user.kind, "trainer");
});

/* Your own record (Glenn, 2 Jan 2027): every session on it is yours to delete, from Coach or your own page, and a
   renamed program or day renames the sessions logged on it. */
test("your own record: delete any session from either page; renames reach logged sessions", async () => {
  const self = (await call("solo", "GET", "/self")).body.client.id;
  const p = (await call("solo", "POST", "/programs/build", { clientId: self, aim: "strength", days: [{ kind: "full", minutes: 60 }], level: "beginner", name: "Standard Build" })).body;
  assert.ok(p.id, JSON.stringify(p));
  const d = p.days[0];
  const entries = [{ peId: d.exercises[0].id, done: true }];
  const fromCoach = await call("solo", "POST", `/clients/${self}/sessions`, { programId: p.id, dayId: d.id, doneOn: "2026-12-30", units: "imperial", entries });
  assert.equal(fromCoach.status, 200, JSON.stringify(fromCoach.body));
  const as = await fetch(`${base}/api/me/as-self`, { method: "POST", headers: { Cookie: jar.solo } });
  const page = (as.headers.getSetCookie?.() || []).find(c => c.startsWith("cx_client=")).split(";")[0];
  const me = (method, route, body) => fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", Cookie: page }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }));
  assert.equal((await me("POST", "/me/sessions", { programId: p.id, dayId: d.id, doneOn: "2026-12-31", units: "imperial", entries })).status, 200);
  assert.equal((await me("POST", "/me/sessions", { programId: p.id, dayId: d.id, doneOn: "2027-01-01", units: "imperial", entries })).status, 200);
  /* Renamed: the program and its day, and every session logged on them says so. */
  assert.equal((await call("solo", "PATCH", `/programs/${p.id}`, { name: "BXB27" })).status, 200);
  assert.equal((await call("solo", "PATCH", `/program-days/${d.id}`, { name: "Chest & Triceps Day" })).status, 200);
  let list = (await me("GET", "/me")).body.sessions;
  assert.equal(list.length, 3);
  assert.deepEqual([...new Set(list.map(s => `${s.programName}, ${s.dayName}`))], ["BXB27, Chest & Triceps Day"]);
  /* From your page, the one logged in Coach; from Coach, one logged on your page. */
  const coachOne = list.find(s => !s.byClient), pageOne = list.find(s => s.byClient);
  assert.equal((await me("DELETE", `/me/sessions/${coachOne.id}`)).status, 200);
  assert.equal((await call("solo", "DELETE", `/sessions/${pageOne.id}`)).status, 200);
  list = (await me("GET", "/me")).body.sessions;
  assert.equal(list.length, 1);
});
