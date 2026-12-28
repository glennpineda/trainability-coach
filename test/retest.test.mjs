import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { testsDue } from "../src/lib/measures.js";

/*
 * Retest reminders for fitness tests (Run 1, I-7; Glenn, 28 Dec 2026): a Retest every setting, off until the trainer
 * sets it; Tests due when a client's newest test is that old, or they have none; a Coach IQ note on a load worked out
 * from a 1RM older than that.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SQUAT = "exr047jkx219";
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

test("testsDue: off, never tested, old enough, not yet", () => {
  assert.equal(testsDue({ lastTestedOn: null }, 0), false, "off: nobody");
  assert.equal(testsDue({ lastTestedOn: null }, 8), true, "never tested");
  assert.equal(testsDue({ lastTestedOn: daysAgo(57) }, 8), true);
  assert.equal(testsDue({ lastTestedOn: daysAgo(50) }, 8), false);
  assert.equal(testsDue({ lastTestedOn: null, archived: true }, 8), false, "archived: never");
});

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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-retest-"));
  const port = 5800 + Math.floor(Math.random() * 90);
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
const retestNotes = (p) => (p.check || []).filter(c => /retest/i.test(c.text));

test("the setting, Tests due on the list, and Coach IQ's note", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.retest@example.test", password: "goodpassword", country: "US" })).status, 200);
  /* Off until set; 1 to 26 weeks or off. */
  let r = await call("GET", "/my-settings");
  assert.equal(r.body.retestEvery, 0);
  assert.equal((await call("PUT", "/my-settings", { retestEvery: 27 })).status, 400);
  assert.equal((await call("PUT", "/my-settings", { retestEvery: 1.5 })).status, 400);

  const kate = (await call("POST", "/clients", { firstName: "Kate", lastName: "Liu", email: "kate.retest@example.test", phone: "415-555-0150" })).body.client
    || (await call("GET", "/clients")).body.clients.find(c => c.firstName === "Kate");
  assert.ok(kate?.id);
  let listed = (await call("GET", "/clients")).body.clients.find(c => c.id === kate.id);
  assert.equal(listed.lastTestedOn, null, "never tested");

  /* A 1RM ten weeks ago. */
  const t = await call("POST", `/clients/${kate.id}/tests`, { kind: "onerm", takenOn: daysAgo(70), units: "imperial", exerciseId: SQUAT, method: "tested", weight: "185" });
  assert.equal(t.status, 200, JSON.stringify(t.body));
  listed = (await call("GET", "/clients")).body.clients.find(c => c.id === kate.id);
  assert.equal(listed.lastTestedOn, daysAgo(70));

  /* A program with the squat at 75% of it. */
  const made = await call("POST", "/programs", { clientId: kate.id, name: "Block 1", goal: "strength", level: "intermediate", kind: "full", daysPerWeek: 1 });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const added = await call("POST", `/program-days/${made.body.days[0].id}/exercises`, { exerciseId: SQUAT, sets: "3", reps: "5", load: "75%" });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  assert.equal(retestNotes(added.body).length, 0, "off: no note");

  /* Every 8 weeks: the note, naming how old it is. */
  r = await call("PUT", "/my-settings", { retestEvery: 8 });
  assert.equal(r.status, 200); assert.equal(r.body.retestEvery, 8);
  let p = (await call("GET", `/programs/${made.body.id}`)).body;
  const notes = retestNotes(p);
  assert.equal(notes.length, 1, JSON.stringify(p.check));
  assert.equal(notes[0].level, "note");
  assert.match(notes[0].text, /75% of a 1RM tested 10 weeks ago, longer than your 8-week retest/);

  /* Every 12: not yet. */
  await call("PUT", "/my-settings", { retestEvery: 12 });
  p = (await call("GET", `/programs/${made.body.id}`)).body;
  assert.equal(retestNotes(p).length, 0);

  /* A new 1RM today: nothing to retest. */
  await call("PUT", "/my-settings", { retestEvery: 8 });
  assert.equal((await call("POST", `/clients/${kate.id}/tests`, { kind: "onerm", takenOn: daysAgo(0), units: "imperial", exerciseId: SQUAT, method: "tested", weight: "195" })).status, 200);
  p = (await call("GET", `/programs/${made.body.id}`)).body;
  assert.equal(retestNotes(p).length, 0);
  listed = (await call("GET", "/clients")).body.clients.find(c => c.id === kate.id);
  assert.equal(listed.lastTestedOn, daysAgo(0));
});

test("a reminder muted for one client, and back on", async () => {
  const kate = (await call("GET", "/clients")).body.clients.find(c => c.firstName === "Kate");
  assert.equal(kate.muted, undefined, "nothing muted to start");
  assert.equal((await call("PUT", `/clients/${kate.id}/reminders`, { kind: "nope", muted: true })).status, 400);
  assert.equal((await call("PUT", `/clients/${kate.id}/reminders`, { kind: "retest", muted: "yes" })).status, 400);
  assert.equal((await call("PUT", "/clients/cli000nope000/reminders", { kind: "retest", muted: true })).status, 404, "not theirs");
  let r = await call("PUT", `/clients/${kate.id}/reminders`, { kind: "retest", muted: true });
  assert.equal(r.status, 200); assert.deepEqual(r.body.muted, ["retest"]);
  r = await call("PUT", `/clients/${kate.id}/reminders`, { kind: "program", muted: true });
  assert.deepEqual(r.body.muted, ["program", "retest"]);
  let listed = (await call("GET", "/clients")).body.clients.find(c => c.id === kate.id);
  assert.deepEqual(listed.muted, ["program", "retest"]);
  /* The rule: never due while muted, even never tested. */
  assert.equal(testsDue({ ...listed, lastTestedOn: null }, 8), false);
  r = await call("PUT", `/clients/${kate.id}/reminders`, { kind: "retest", muted: false });
  assert.deepEqual(r.body.muted, ["program"]);
  r = await call("PUT", `/clients/${kate.id}/reminders`, { kind: "program", muted: false });
  listed = (await call("GET", "/clients")).body.clients.find(c => c.id === kate.id);
  assert.equal(listed.muted, undefined, "all back on");
});

test("the screens use it: Settings, the Clients list, At a glance and the Tests tab", () => {
  const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  assert.match(read("src/chrome/SettingsDialog.jsx"), /htmlFor="retest-every">Retest every</);
  assert.match(read("src/tabs/ClientsTab.jsx"), /data-tests-due="">Tests due</);
  assert.match(read("src/tabs/HomeTab.jsx"), /kind="retest"/);
  assert.match(read("src/clients/FitnessTests.jsx"), /data-retest-due/);
  assert.match(read("src/tabs/HomeTab.jsx"), /onMute=\{mute\}/);
  assert.match(read("src/tabs/ClientsTab.jsx"), /<Reminders client=\{c\}/);
});
