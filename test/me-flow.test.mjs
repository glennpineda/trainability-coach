import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import webpush from "web-push";

/*
 * A client's own page, /me (workout logging, phase 3), through the real
 * server: a Coach account, its client, a program; the client signs in with
 * a code (written to the log, as a copy that sends nothing does), sees the
 * program, logs a session with pain, which tells the trainer by push (a
 * fake push service); what the trainer and the client may each change; and
 * Studio's side, the client link's programs and sessions.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SECRET = "me-flow-test-secret-0123456789abcdef0123";
let studio, pushSvc, server, base, log = "";
const pushed = [];

const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});

before(async () => {
  studio = await listen((req, res) => {
    res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  pushSvc = await listen((req, res) => { req.resume(); req.on("end", () => { pushed.push(req.url); res.writeHead(201); res.end(); }); });
  const vapid = webpush.generateVAPIDKeys();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-me-"));
  dbPath = path.join(dir, "coach.sqlite");
  const port = 5200 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", COACH_LINK_SECRET: SECRET, NODE_ENV: "test", MESSAGES_OFF: "",
      SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "",
      VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_SUBJECT: "mailto:test@example.test", PUSH_FAKE_ORIGIN: pushSvc.url },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); await pushSvc?.close(); });

const jar = { trainer: "", other: "", client: "" };
const call = async (who, method, route, body, headers = {}) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(jar[who] ? { Cookie: jar[who] } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) {
    if (c.startsWith("cx_session=") && who !== "client") jar[who] = c.split(";")[0];
    if (c.startsWith("cx_client=")) jar.client = /Max-Age=0/.test(c) ? "" : c.split(";")[0];
  }
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const codesFor = (email) => [...log.matchAll(new RegExp(`sign-in code for ${email.replace(/[.]/g, "\\.")}: (\\d{6})`, "g"))];
/* The newest code, waiting for one beyond the `seen` already logged. */
const codeFor = async (email, seen = 0) => {
  for (let i = 0; i < 40; i++) {
    const m = codesFor(email);
    if (m.length > seen) return m.at(-1)[1];
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error("no code in the log");
};
const today = () => new Date().toISOString().slice(0, 10);

let clientId, program, day, signIn, dbPath;

test("a trainer with a phone to tell, a client and a program", async () => {
  assert.equal((await call("trainer", "POST", "/auth/signup", { name: "Casey Lane", email: "casey@example.test", password: "goodpassword", country: "US" })).status, 200);
  const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
  const sub = { endpoint: `${pushSvc.url}/device-1`, keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
  const on = await call("trainer", "PUT", "/push", { subscription: sub });
  assert.equal(on.status, 200, JSON.stringify(on.body));
  assert.deepEqual(on.body.kinds, ["client_message", "client_pain", "client_change", "client_answers", "library_answer", "store_review", "store_bought"], "a Coach account's device carries messages from clients, pain alerts, asked changes, library answers store listings and programs got from the store");
  const c = await call("trainer", "POST", "/clients", { firstName: "Avery", lastName: "Stone", email: "Avery@Example.test", phone: "415-555-0144" });
  clientId = c.body.clientId;
  program = (await call("trainer", "POST", "/programs/build", { clientId, aim: "muscle", days: [{ kind: "full", minutes: 45 }], level: "beginner", name: "Home block" })).body;
  day = program.days[0];
  assert.ok(day.exercises.length >= 2);
});

/* A device keeps what it was turned off for, so a kind added later is on for it at once (31 Dec 2026). */
test("a device's unticked kinds stay off; a kind added since it was turned on is on", async () => {
  const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
  const sub = { endpoint: `${pushSvc.url}/device-2`, keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
  const on = await call("trainer", "PUT", "/push", { subscription: sub, kinds: ["client_message", "client_pain"] });
  assert.deepEqual(on.body.kinds, ["client_message", "client_pain"]);
  const seen = async () => (await call("trainer", "POST", "/push/lookup", { endpoint: sub.endpoint })).body.kinds;
  assert.deepEqual(await seen(), ["client_message", "client_pain"], "the two unticked stay off");
  /* A row saved before kinds_off (its ticks only, from before Program changes clients ask for). */
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(dbPath);
  db.prepare("UPDATE coach_push_subscriptions SET kinds = 'client_message,client_pain', kinds_off = NULL WHERE endpoint LIKE '%/device-2'").run();
  db.close();
  assert.deepEqual(await seen(), ["client_message", "client_pain", "client_change", "client_answers", "store_review", "store_bought"], "library answers stay off; the new kinds are on");
  await call("trainer", "POST", "/push/off", { endpoint: sub.endpoint });
});

test("asking for a code answers alike for anybody, and is limited", async () => {
  for (const email of ["avery@example.test", "nobody@example.test"]) {
    const r = await call("client", "POST", "/me/code", { email, channel: "text" });
    assert.deepEqual([r.status, r.body], [200, { ok: true }]);
  }
  assert.equal((await call("client", "POST", "/me/code", { email: "not an email" })).status, 400);
  await codeFor("avery@example.test");
  assert.doesNotMatch(log, /sign-in code for nobody@example\.test/, "nobody behind it, nothing sent");
  /* Three an address in fifteen minutes. */
  await call("client", "POST", "/me/code", { email: "limit@example.test" });
  await call("client", "POST", "/me/code", { email: "limit@example.test" });
  await call("client", "POST", "/me/code", { email: "limit@example.test" });
  assert.equal((await call("client", "POST", "/me/code", { email: "limit@example.test" })).status, 429);
});

test("a wrong code, a replaced one, and the right one", async () => {
  const first = await codeFor("avery@example.test");
  log = log.replace(/sign-in code for avery/g, "spent code for avery");
  await call("client", "POST", "/me/code", { email: "avery@example.test", channel: "email" });
  signIn = await codeFor("avery@example.test");
  if (first !== signIn) {
    const old = await call("client", "POST", "/me/verify", { email: "avery@example.test", code: first });
    assert.equal(old.body.code, "code_replaced");
  }
  const wrong = await call("client", "POST", "/me/verify", { email: "avery@example.test", code: signIn === "000000" ? "111111" : "000000" });
  assert.deepEqual([wrong.status, wrong.body.code], [400, "code_wrong"]);
  assert.equal((await call("client", "POST", "/me/verify", { email: "someone@example.test", code: "123456" })).body.code, "code_address");
  const right = await call("client", "POST", "/me/verify", { email: "AVERY@example.test ", code: signIn });
  assert.equal(right.status, 200, JSON.stringify(right.body));
  assert.ok(jar.client.startsWith("cx_client="));
  assert.equal(right.body.client.firstName, "Avery");
  assert.equal(right.body.trainerName, "Casey Lane");
  assert.equal(right.body.programs.length, 1);
  assert.equal((await call("client", "POST", "/me/verify", { email: "avery@example.test", code: signIn })).body.code, "code_expired", "used once");
});

test("they see their program, never Coach IQ's, and reach nothing of the trainer's", async () => {
  const me = await call("client", "GET", "/me");
  assert.equal(me.status, 200);
  const text = JSON.stringify(me.body);
  for (const word of ["nextTime", "steadySwap", "lighterWeek", "\"check\""]) assert.ok(!text.includes(word), word);
  assert.equal(me.body.programs[0].days[0].exercises.length, day.exercises.length);
  const trainerOnly = { Cookie: jar.client };
  for (const route of ["/programs", `/clients/${clientId}/sessions`, "/auth/me"]) {
    const r = await fetch(`${base}/api${route}`, { headers: trainerOnly });
    assert.equal(r.status, 401, route);
  }
});

test("a session logged on /me: kept as the client's, pain told to the trainer", async () => {
  const [a, b] = day.exercises;
  pushed.length = 0;
  const r = await call("client", "POST", "/me/sessions", {
    programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", note: "On my own",
    details: { readiness: { sleep: 3 }, effort: 6, felt: "right" },
    entries: [{ peId: a.id, done: true, pain: { joints: ["knees"], level: 5 } }, { peId: b.id, done: false }],
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const mine = r.body.sessions[0];
  assert.equal(mine.byClient, true);
  assert.equal(mine.loggedBy, "Avery Stone");
  assert.equal(mine.details.effort, 6);
  for (let i = 0; i < 40 && !pushed.length; i++) await new Promise(res => setTimeout(res, 50));
  assert.deepEqual(pushed, ["/device-1"], "the trainer's device was told");

  /* Mild pain once tells nobody. */
  pushed.length = 0;
  await call("client", "POST", "/me/sessions", { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", entries: [{ peId: b.id, done: true, pain: { joints: ["hips"], level: 2 } }] });
  await new Promise(res => setTimeout(res, 300));
  assert.deepEqual(pushed, []);

  const bad = await call("client", "POST", "/me/sessions", { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", details: { effort: 11 }, entries: [{ peId: b.id, done: true }] });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /1 to 10/);
  const elsewhere = await call("client", "POST", "/me/sessions", { programId: "prg000aaa000bbb", dayId: day.id, doneOn: today(), entries: [] });
  assert.equal(elsewhere.status, 404);
});

test("the trainer sees it, and may not change it; the client may delete only their own", async () => {
  const list = (await call("trainer", "GET", `/clients/${clientId}/sessions`)).body.sessions;
  const theirs = list.find(l => l.note === "On my own");
  assert.equal(theirs.byClient, true);
  assert.equal(theirs.mine, false);
  const put = await call("trainer", "PUT", `/sessions/${theirs.id}`, { doneOn: theirs.doneOn, units: "imperial", entries: [] });
  assert.deepEqual([put.status, put.body.error], [403, "Avery Stone logged this one, so only they can change it."]);
  assert.equal((await call("trainer", "DELETE", `/sessions/${theirs.id}`)).status, 403);
  /* The designer's Last time says who logged it. */
  const full = (await call("trainer", "GET", `/programs/${program.id}`)).body;
  assert.equal(full.days[0].exercises[0].lastTime?.byClient, true);

  const trainers = await call("trainer", "POST", `/clients/${clientId}/sessions`, { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", entries: [{ peId: day.exercises[0].id, done: true }] });
  const ours = trainers.body.sessions.find(l => !l.byClient);
  const refused = await call("client", "DELETE", `/me/sessions/${ours.id}`);
  assert.deepEqual([refused.status, refused.body.error], [403, "Your trainer logged this one, so only they can delete it."]);
  const gone = await call("client", "DELETE", `/me/sessions/${theirs.id}`);
  assert.equal(gone.status, 200);
  assert.ok(!gone.body.sessions.some(l => l.id === theirs.id));
});

test("a permanent change: asked in the client's log, answered on the program; the trainer's own put on at once", async () => {
  const fresh = (await call("trainer", "GET", `/programs/${program.id}`)).body;
  const [a, b] = fresh.days[0].exercises;
  const found = (await call("client", "GET", `/me/programs-find?q=${encodeURIComponent("press")}`)).body.found.filter(x => x.id !== a.exerciseId && x.id !== b.exerciseId);
  assert.ok(found.length >= 2, "the library has presses to swap to");
  const [x, y] = found;
  pushed.length = 0;
  const asked = await call("client", "POST", "/me/sessions", { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", note: "Asking",
    entries: [{ peId: a.id, done: true, change: { kind: "swapped", exerciseId: x.id, reason: "pain", permanent: true } }, { peId: b.id, done: true, change: { kind: "tempo", permanent: true } }] });
  assert.equal(asked.status, 200, JSON.stringify(asked.body));
  const kept = asked.body.sessions.find(l => l.note === "Asking");
  assert.deepEqual(kept.entries.map(e => e.change.answer), ["open", "open"]);
  for (let i = 0; i < 40 && !pushed.length; i++) await new Promise(res => setTimeout(res, 50));
  assert.deepEqual(pushed, ["/device-1"], "one push for the log's asks");
  /* Nothing on the program yet; the asks on it, and counted in the list for Needs you now. */
  let p = (await call("trainer", "GET", `/programs/${program.id}`)).body;
  assert.equal(p.days[0].exercises[0].exerciseId, a.exerciseId);
  assert.deepEqual(p.asks.map(q => [q.peId, q.change.kind]), [[a.id, "swapped"], [b.id, "tempo"]]);
  assert.equal((await call("trainer", "GET", "/programs")).body.programs.find(q => q.id === program.id).asks, 2);

  const yes = await call("trainer", "POST", `/programs/${program.id}/asks`, { logId: kept.id, peId: a.id, answer: "approve" });
  assert.equal(yes.status, 200, JSON.stringify(yes.body));
  assert.equal(yes.body.days[0].exercises[0].exerciseId, x.id, "approved: the program's exercise is now the one swapped to");
  assert.equal(yes.body.asks.length, 1);
  const no = await call("trainer", "POST", `/programs/${program.id}/asks`, { logId: kept.id, peId: b.id, answer: "dismiss" });
  assert.equal(no.body.asks.length, 0);
  assert.equal(no.body.days[0].exercises[1].note || "", b.note || "", "dismissed: left as it was");
  assert.equal((await call("trainer", "POST", `/programs/${program.id}/asks`, { logId: kept.id, peId: b.id, answer: "approve" })).status, 404, "answered once");
  assert.equal((await call("trainer", "GET", "/programs")).body.programs.find(q => q.id === program.id).asks, undefined);
  const answered = (await call("client", "GET", "/me")).body;
  assert.ok(answered, "the client still reads their page");

  /* Change it: answered, the program left for the trainer to change their way. */
  await call("client", "POST", "/me/sessions", { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", note: "Again",
    entries: [{ peId: b.id, done: true, change: { kind: "range", permanent: true } }] });
  const again = (await call("trainer", "GET", `/programs/${program.id}`)).body.asks[0];
  const mine = await call("trainer", "POST", `/programs/${program.id}/asks`, { logId: again.logId, peId: b.id, answer: "change" });
  assert.deepEqual([mine.status, mine.body.asks.length, mine.body.days[0].exercises[1].note || ""], [200, 0, b.note || ""]);

  /* A swap needs the exercise to be permanent; without one, it is kept as a change for that day only. */
  const bare = await call("client", "POST", "/me/sessions", { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", note: "Bare",
    entries: [{ peId: b.id, done: true, change: { kind: "swapped", permanent: true } }] });
  assert.equal(bare.body.sessions.find(l => l.note === "Bare").entries[0].change.permanent, undefined);

  /* The trainer's own: on the program as the log is saved, no ask. */
  const own = await call("trainer", "POST", `/clients/${clientId}/sessions`, { programId: program.id, dayId: day.id, doneOn: today(), units: "imperial", note: "Ours",
    entries: [{ peId: b.id, done: true, change: { kind: "swapped", exerciseId: y.id, permanent: true } }, { peId: a.id, done: true, change: { kind: "range", reason: "pain", permanent: true } }] });
  assert.equal(own.status, 200, JSON.stringify(own.body));
  const ours = own.body.sessions.find(l => l.note === "Ours");
  assert.deepEqual(ours.entries.map(e => e.change.answer), ["applied", "applied"]);
  p = (await call("trainer", "GET", `/programs/${program.id}`)).body;
  assert.equal(p.days[0].exercises[1].exerciseId, y.id);
  assert.match(p.days[0].exercises[0].note, /Less range \(pain\)$/);
  assert.equal(p.asks.length, 0);
  /* Changed again, the same change isn't put on twice, and the swap to what is now planned isn't refused. */
  const noteWas = p.days[0].exercises[0].note;
  const put = await call("trainer", "PUT", `/sessions/${ours.id}`, { doneOn: today(), units: "imperial", note: "Ours, changed",
    entries: [{ peId: b.id, done: true, change: { kind: "swapped", exerciseId: y.id, permanent: true } }, { peId: a.id, done: true, change: { kind: "range", reason: "pain", permanent: true } }] });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  const changed = put.body.sessions.find(l => l.note === "Ours, changed");
  assert.equal(changed.entries.find(e => e.peId === b.id).name, b.name, "the log keeps what was planned then");
  assert.equal((await call("trainer", "GET", `/programs/${program.id}`)).body.days[0].exercises[0].note, noteWas);
});

test("two people at one address choose; an archived client is signed out", async () => {
  /* One trainer keeps one client an address; another trainer's client may share it. */
  assert.equal((await call("other", "POST", "/auth/signup", { name: "Dana Fox", email: "dana@example.test", password: "goodpassword", country: "US" })).status, 200);
  const twin = await call("other", "POST", "/clients", { firstName: "Robin", lastName: "Stone", email: "avery@example.test", phone: "415-555-0145" });
  assert.equal(twin.status, 200, JSON.stringify(twin.body));
  const me = await call("client", "GET", "/me");
  assert.equal(me.body.client.firstName, "Avery", "already chosen");
  /* The others at the address, for the account menu's switch (review phase 6). */
  assert.deepEqual(me.body.others.map(c => c.firstName).sort(), ["Avery", "Robin"], JSON.stringify(me.body).slice(0, 300));
  jar.client = "";
  const seen = codesFor("avery@example.test").length;
  const asked = await call("client", "POST", "/me/code", { email: "avery@example.test" });
  assert.equal(asked.status, 200, JSON.stringify(asked.body));
  const choose = await call("client", "POST", "/me/verify", { email: "avery@example.test", code: await codeFor("avery@example.test", seen) });
  assert.ok(choose.body.choose, JSON.stringify(choose.body).slice(0, 300));
  assert.deepEqual(choose.body.choose.map(c => c.firstName).sort(), ["Avery", "Robin"]);
  assert.equal((await call("client", "POST", "/me/sessions", { programId: program.id })).status, 409);
  assert.equal((await call("client", "POST", "/me/choose", { clientId: "cli000aaa000bbb" })).status, 400);
  const picked = await call("client", "POST", "/me/choose", { clientId: twin.body.clientId });
  assert.equal(picked.body.client.firstName, "Robin");
  assert.equal(picked.body.programs.length, 0);
  const archived = await call("other", "POST", `/clients/${twin.body.clientId}/archive`, { archived: true });
  assert.ok(archived.status < 300, JSON.stringify(archived.body));
  assert.equal((await call("client", "GET", "/me")).status, 401);
  assert.equal(jar.client, "", "the cookie is cleared");
  assert.equal((await call("client", "POST", "/me/logout")).status, 200);
});

test("Studio's /me: programs and sessions through the client link", async () => {
  const auth = { Authorization: `Bearer ${SECRET}` };
  assert.equal((await call("client", "GET", `/client-link/programs?clientId=${clientId}`)).status, 401);
  const got = await call("client", "GET", `/client-link/programs?clientId=${clientId}`, null, auth);
  assert.equal(got.status, 200);
  assert.equal(got.body.programs[0].id, program.id);
  assert.equal(got.body.programs[0].units, "imperial");
  assert.ok(got.body.programs[0].trainerId);
  assert.ok(!JSON.stringify(got.body).includes("nextTime"));
  const [a] = day.exercises;
  const sent = await call("client", "POST", "/client-link/sessions", { clientId, clientName: "Avery Stone", programId: program.id, dayId: day.id, doneOn: today(), units: "metric",
    entries: [{ peId: a.id, done: true }] }, auth);
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  const logged = sent.body.sessions.find(l => l.byClient && l.units === "metric");
  assert.equal(logged.loggedBy, "Avery Stone");
  assert.equal((await call("client", "POST", "/client-link/sessions", { clientId: "cli999zzz999zzz", programId: program.id, dayId: day.id, doneOn: today(), entries: [] }, auth)).status, 404, "another client's program");
  assert.equal((await call("client", "DELETE", `/client-link/sessions/${logged.id}?clientId=cli999zzz999zzz`, null, auth)).status, 404);
  assert.equal((await call("client", "DELETE", `/client-link/sessions/${logged.id}?clientId=${clientId}`, null, auth)).status, 200);
});
