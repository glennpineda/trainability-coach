import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { suggest, checkTargets, checkHabit } from "../server/nutrition.js";

/*
 * A client's nutrition (Glenn, 29 Dec 2026: "Build it", of the mock-ups of daily targets and habits), through the real
 * server: Coach IQ's suggestion, the targets saved, habits added, and the client ticking one on their own page.
 */
/*
 * Coach IQ's Next exercise helper (Glenn, 29 Dec 2026: "lets say we already did upper chest, let coach iq suggest lower
 * chest or mid chest etc.", "i want the trainer to focus it more"), through the real server: an Upper day with an
 * incline dumbbell press and a seated cable row.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, log = "";
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-nutrition-"));
  const port = 6200 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "", COACH_LINK_SECRET: "nutrition-test-secret-0123456789ab" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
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

let client = "";
const asClient = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(client ? { Cookie: client } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_client=")) client = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const iso = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

test("Coach IQ's targets: Mifflin-St Jeor, the goal, protein per kg, a quarter fat, carbs the rest", () => {
  /* 62 kg, 165 cm, 34, a woman training 4 days: 1,320 at rest × 1.55 = 2,046, so 2,050 to stay the same. */
  const keep = suggest({ sex: "female", age: 34, heightCm: 165, weightKg: 62, days: 4, goal: "keep" });
  assert.equal(keep.stay, 2050);
  assert.equal(keep.kcal, 2050);
  assert.equal(keep.protein, 100);   // 1.6 g per kg, to the nearest 5
  assert.equal(keep.waterMl, 2500);
  const build = suggest({ sex: "female", age: 34, heightCm: 165, weightKg: 62, days: 4, goal: "build" });
  assert.equal(build.kcal, 2250);
  assert.ok(Math.abs(build.protein * 4 + build.carbs * 4 + build.fat * 9 - build.kcal) <= 30);
  const lose = suggest({ sex: "male", age: 40, heightCm: 180, weightKg: 90, days: 0, goal: "lose" });
  assert.equal(lose.protein, 180);
  assert.equal(lose.waterMl, 2500);
  assert.ok(lose.kcal < lose.stay);
  assert.match(suggest({ sex: "", age: 30, heightCm: 170, weightKg: 70, days: 3, goal: "keep" }).error, /women's or men's/);
  assert.match(suggest({ sex: "male", age: 30, heightCm: 0, weightKg: 70, days: 3, goal: "keep" }).error, /height/);
  assert.match(checkTargets({ mode: "full", kcal: "2000", protein: "100" }).error, /Fill in calories, protein, carbs and fat/);
  assert.equal(checkTargets({ mode: "protein", protein: "120", waterMl: 2500 }).change.kcal, null);
  assert.match(checkHabit({ name: "x", when: "days", days: [] }).error, /at least one day/);
});

test("targets saved from Coach IQ, habits added, and the client ticks one on their page", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.nut@example.test", password: "goodpassword", country: "US" })).status, 200);
  const id = (await call("POST", "/clients", { firstName: "Priya", lastName: "Shah", email: "priya.nutrition@example.test", phone: "415-555-0194", gender: "Female", dateOfBirth: "1992-03-14" })).body.clientId;
  await call("POST", `/clients/${id}/measurements`, { units: "metric", takenOn: iso(-3), values: { weight: 62, height: 165 } });
  await call("POST", "/programs", { clientId: id, name: "Priya's", goal: "muscle", level: "intermediate", kind: "upper-lower", daysPerWeek: 4, minutes: 60 });

  const first = (await call("GET", `/clients/${id}/nutrition?today=${iso(0)}`)).body;
  assert.equal(first.targets, null);
  assert.deepEqual({ ...first.known }, { sex: "female", age: first.known.age, heightCm: 165, weightKg: 62, days: 4, goal: "build" });
  const s = (await call("POST", `/clients/${id}/nutrition/suggest`, first.known)).body;
  assert.equal(s.kcal, 2250);
  const bad = await call("PUT", `/clients/${id}/nutrition/targets`, { mode: "full", kcal: 90000, protein: 100, carbs: 200, fat: 60 });
  assert.equal(bad.status, 400);
  const saved = (await call("PUT", `/clients/${id}/nutrition/targets?today=${iso(0)}`, { mode: "full", kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, waterMl: s.waterMl, note: "Protein first.", basis: { ...first.known, fromCoachIQ: true } })).body;
  assert.equal(saved.targets.kcal, 2250);
  assert.equal(saved.targets.setBy, "Ria Dee");
  assert.equal(saved.targets.basis.fromCoachIQ, true);

  for (const name of ["Protein at every meal", "Vegetables at two meals"]) assert.equal((await call("POST", `/clients/${id}/habits?today=${iso(0)}`, { name })).status, 200);
  assert.match((await call("POST", `/clients/${id}/habits`, { name: "protein at every meal" })).body.error, /already one of their habits/);
  const weekdays = (await call("POST", `/clients/${id}/habits?today=${iso(0)}`, { name: "Plan tomorrow's food", when: "days", days: [0] })).body;
  assert.equal(weekdays.habits.length, 3);
  const veg = weekdays.habits.find(h => h.name === "Vegetables at two meals").key;
  assert.equal((await call("DELETE", `/clients/${id}/habits/${veg}`)).status, 200);

  /* The client, signed in with the code. */
  await asClient("POST", "/me/code", { email: "priya.nutrition@example.test", channel: "email" });
  let code = null;
  for (let i = 0; i < 40 && !code; i++) { code = /sign-in code for priya\.nutrition@example\.test: (\d{6})/.exec(log)?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a sign-in code in the log");
  assert.equal((await asClient("POST", "/me/verify", { email: "priya.nutrition@example.test", code })).status, 200);
  const mine = (await asClient("GET", `/me/nutrition?today=${iso(0)}`)).body;
  assert.equal(mine.targets.protein, s.protein);
  assert.deepEqual(mine.habits.map(h => h.name).sort(), ["Plan tomorrow's food", "Protein at every meal"]);
  const protein = mine.habits.find(h => h.name === "Protein at every meal");
  const ticked = (await asClient("POST", `/me/habits/${protein.key}/tick`, { day: iso(0), on: true })).body;
  assert.equal(ticked.habits.find(h => h.key === protein.key).week.at(-1).kept, true);
  assert.equal(ticked.units, mine.units);   // the water stays in the trainer's units after a tick
  assert.equal((await asClient("POST", `/me/habits/${protein.key}/tick`, { day: iso(-5), on: true })).status, 400);
  assert.equal((await asClient("POST", `/me/habits/${veg}/tick`, { day: iso(0), on: true })).status, 404);

  /* The trainer sees it. */
  const seen = (await call("GET", `/clients/${id}/nutrition?today=${iso(0)}`)).body;
  const p = seen.habits.find(h => h.key === protein.key);
  assert.equal(p.kept, 1);
  assert.equal(p.streak, 1);
  /* Studio's /me asks for the same, server to server with the client link's secret (Studio prompt 14). */
  const link = async (method, route, body, key = "nutrition-test-secret-0123456789ab") => {
    const r = await fetch(`${base}/api/client-link${route}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  assert.equal((await link("GET", `/nutrition?clientId=${id}`, null, "wrong")).status, 401);
  const fromStudio = (await link("GET", `/nutrition?clientId=${id}&today=${iso(0)}`)).body;
  assert.equal(fromStudio.targets.kcal, 2250);
  assert.equal(fromStudio.targets.setBy, "Ria Dee");
  assert.equal(fromStudio.units, mine.units);
  assert.equal(fromStudio.ideas, undefined);
  assert.deepEqual(Object.keys(fromStudio.habits[0]).sort(), ["dueToday", "key", "name", "streak", "week"]);
  const plan = fromStudio.habits.find(h => h.name === "Plan tomorrow's food");
  const after = (await link("POST", `/habits/${plan.key}/tick`, { clientId: id, day: iso(0), on: true })).body;
  assert.equal(after.habits.find(h => h.key === plan.key).week.at(-1).kept, true);
  assert.equal((await link("POST", `/habits/${plan.key}/tick`, { clientId: id, day: iso(-6), on: true })).status, 400);
  assert.equal((await link("POST", `/habits/${veg}/tick`, { clientId: id, day: iso(0), on: true })).status, 404);
  const none = (await link("GET", `/nutrition?clientId=cli000zzz000&today=${iso(0)}`)).body;
  assert.equal(none.targets, null); assert.deepEqual(none.habits, []);

  /* Another trainer's client is not this trainer's to see. */
  assert.equal((await call("GET", `/clients/cli000aaa000/nutrition`)).status, 404);
});
