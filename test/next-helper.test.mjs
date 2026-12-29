import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Coach IQ's Next exercise helper (Glenn, 29 Dec 2026: "lets say we already did upper chest, let coach iq suggest lower
 * chest or mid chest etc.", "i want the trainer to focus it more"), through the real server: an Upper day with an
 * incline dumbbell press and a seated cable row.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir;
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-next-helper-"));
  const port = 6200 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

let cookie = "";
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

test("nothing until a muscle is chosen; then the parts not yet worked, the equipment, the week's sets, a superset", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.helper@example.test", password: "goodpassword", country: "US" })).status, 200);
  const priya = (await call("POST", "/clients", { firstName: "Priya", lastName: "Shah", email: "priya.helper@example.test", phone: "415-555-0193" })).body.clientId;
  const p = (await call("POST", "/programs", { clientId: priya, name: "Priya's", goal: "muscle", level: "intermediate", kind: "upper-lower", daysPerWeek: 4, minutes: 60 })).body;
  const day = (await call("GET", `/programs/${p.id}`)).body.days[0];
  assert.equal(day.kind, "upper");
  for (const [exerciseId, sets] of [["exr542pkd769", "3–4"], ["exr273kld150", "3"]]) assert.equal((await call("POST", `/program-days/${day.id}/exercises`, { exerciseId, sets, reps: "10" })).status, 200);

  const none = (await call("GET", `/program-days/${day.id}/helper`)).body;
  assert.equal(none.suggestions.length, 0);
  assert.deepEqual(none.groups.filter(g => g.shown).map(g => g.key), ["chest", "shoulders", "back", "arms"]);
  assert.deepEqual(none.groups.filter(g => !g.shown).map(g => g.key), ["core", "legs"]);
  assert.ok(none.groups.find(g => g.key === "chest").done);
  assert.equal(none.supersetWith.name, "Seated cable row");

  const chest = (await call("GET", `/program-days/${day.id}/helper?groups=chest`)).body;
  assert.deepEqual(chest.parts.map(x => [x.label, x.done]), [["Upper", true], ["Mid", false], ["Lower", false]]);
  assert.equal(chest.already[0].name, "Incline dumbbell press");
  assert.ok(chest.suggestions.length >= 3);
  /* The parts not yet worked come first, taking turns; the same exercise never. */
  assert.ok(chest.suggestions.slice(0, 2).every(s => /^(Mid|Lower) chest$/.test(s.tags[0])), JSON.stringify(chest.suggestions.map(s => s.tags)));
  assert.ok(chest.suggestions.some(s => s.tags[0] === "Lower chest") && chest.suggestions.some(s => s.tags[0] === "Mid chest"));
  assert.ok(!chest.suggestions.some(s => s.id === "exr542pkd769"));
  assert.match(chest.suggestions[0].why, /isn't worked yet today/);
  assert.match(chest.weekly, /^Chest this week: 3 sets so far\. For size, about 10 to 20 a week/);
  assert.ok(chest.equipment.some(e => e.key === "barbell"));

  const lower = (await call("GET", `/program-days/${day.id}/helper?groups=chest&parts=chest:lower`)).body;
  assert.ok(lower.suggestions.length && lower.suggestions.every(s => s.tags[0] === "Lower chest"));
  /* The chest's parts follow what the exercise is; a push-up the other way round (hands up works the lower chest). */
  assert.ok(lower.suggestions.some(s => /^Decline (barbell|dumbbell) press$/.test(s.name)), lower.suggestions.map(s => s.name).join());
  assert.ok(!lower.suggestions.some(s => /^Incline (barbell|dumbbell) press$|^Decline push-up$/.test(s.name)));
  const upper = (await call("GET", `/program-days/${day.id}/helper?groups=chest&parts=chest:upper`)).body;
  assert.ok(upper.suggestions.every(s => s.tags[0] === "Upper chest") && upper.suggestions.some(s => /Incline barbell press|Landmine press|Decline push-up/.test(s.name)), upper.suggestions.map(s => s.name).join());
  const barbell = (await call("GET", `/program-days/${day.id}/helper?groups=chest&parts=chest:lower&equipment=barbell`)).body;
  assert.ok(barbell.suggestions.length && barbell.suggestions.every(s => s.tags.includes("barbell")));
  const cable = (await call("GET", `/program-days/${day.id}/helper?groups=chest&parts=chest:lower&equipment=cable`)).body;
  assert.equal(cable.suggestions.length, 0);
  assert.match(cable.none, /Nothing for that with cable/);

  /* The superset switch with nothing chosen: the opposite of the row above. */
  const opp = (await call("GET", `/program-days/${day.id}/helper?superset=1`)).body;
  assert.ok(opp.suggestions.length > 0);
  assert.match(opp.suggestions[0].why, /opposite to Seated cable row/);
  /* Added as a superset, it is joined to the one above. */
  const s = opp.suggestions[0];
  const after = (await call("POST", `/program-days/${day.id}/exercises`, { exerciseId: s.id, sets: s.dose.sets, reps: s.dose.reps, rest: s.dose.restText, superset: true })).body;
  const last = after.days.find(d => d.id === day.id).exercises.at(-1);
  assert.equal(last.exerciseId, s.id);
  assert.equal(last.superset, true);
});
