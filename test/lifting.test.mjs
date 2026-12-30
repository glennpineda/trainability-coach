// Your lifting (src/lib/lifting.js): the last six months from logged sessions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { liftingOf, groupsOf } from "../src/lib/lifting.js";

const set = (weightKg, reps) => ({ weightKg, reps });
const entry = (exerciseId, name, sets) => ({ exerciseId, name, done: true, sets });
const log = (doneOn, ...entries) => ({ doneOn, entries });
const MUSCLES = { squat: ["quads", "glutes"], row: ["lats", "upper back", "biceps"], plank: ["core"] };
const KIT = { squat: "Barbell", row: "Dumbbell", plank: null };
const run = (logs, today = "2026-12-30") => liftingOf({ logs, primaryOf: (id) => MUSCLES[id] || [], implementOf: (id) => KIT[id] ?? null, today });

test("nothing lifted: no card", () => {
  assert.equal(run([]), null);
  assert.equal(run([log("2026-12-01", entry("plank", "Plank", [{ reps: 60 }]))]), null, "a plank lifts nothing");
  assert.equal(run([log("2026-01-05", entry("squat", "Back squat", [set(100, 5)]))]), null, "older than six months");
});

test("six months, by month, the best month, and the six before to compare", () => {
  const l = run([
    log("2026-12-02", entry("squat", "Back squat", [set(100, 5), set(100, 5)]), entry("plank", "Plank", [{ reps: 60 }, { reps: 60 }, { reps: 60 }, { reps: 60 }])),
    log("2026-11-10", entry("squat", "Back squat", [set(90, 5)])),
    log("2026-09-10", entry("row", "Dumbbell row", [set(30, 10), { ...set(10, 10), warmup: true }])),
    log("2026-03-10", entry("squat", "Back squat", [set(80, 5)])),
  ]);
  assert.deepEqual(l.months.map(m => m.label), ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
  assert.deepEqual(l.months.map(m => m.kg), [0, 0, 300, 0, 450, 1000], "warm-ups left out");
  assert.equal(l.totalKg, 1750);
  assert.equal(l.best.name, "December");
  assert.equal(l.changePct, Math.round(((1750 - 400) / 400) * 100));
  assert.equal(l.thisMonth.bestYet, true);
  assert.equal(l.thisMonth.changePct, Math.round(((1000 - 450) / 450) * 100));
  assert.deepEqual(l.mostLogged, { name: "Plank", sets: 4 }, "a plank counts as logged");
  assert.deepEqual(l.heaviest, { kg: 100, name: "Back squat" });
  assert.deepEqual(l.equipment, { label: "Barbell", times: 2 }, "bodyweight isn't equipment");
});

test("by muscle: shared by the groups an exercise works, typed exercises under Other", () => {
  assert.deepEqual(groupsOf(["lats", "upper back", "biceps"]), ["Back", "Arms"]);
  const l = run([log("2026-12-02", entry("squat", "Back squat", [set(100, 10)]), entry("row", "Dumbbell row", [set(50, 10)]), entry(null, "Sled push", [set(100, 5)]))]);
  assert.deepEqual(l.muscles.map(m => [m.label, m.kg]), [["Quads", 500], ["Glutes", 500], ["Back", 250], ["Arms", 250], ["Other", 500]]);
  assert.equal(l.muscles.reduce((a, m) => a + m.pct, 0), 100);
});

test("most improved: estimated 1RM, first day to best since, the three that rose most", () => {
  const l = run([
    log("2026-08-01", entry("squat", "Back squat", [set(100, 5)]), entry("row", "Dumbbell row", [set(30, 10)])),
    log("2026-12-01", entry("squat", "Back squat", [set(110, 5)]), entry("row", "Dumbbell row", [set(40, 10)])),
    log("2026-12-20", entry("squat", "Back squat", [set(105, 5)])),
  ]);
  assert.deepEqual(l.improved.map(x => [x.name, x.pct]), [["Dumbbell row", 33], ["Back squat", 10]]);
  assert.ok(l.improved[1].toKg > l.improved[1].fromKg);
});

test("a month without a best yet, and the first month alone isn't a best yet", () => {
  const l = run([log("2026-11-02", entry("squat", "Back squat", [set(100, 10)])), log("2026-12-02", entry("squat", "Back squat", [set(100, 5)]))]);
  assert.equal(l.thisMonth.bestYet, false);
  assert.equal(l.thisMonth.changePct, -50);
  assert.equal(run([log("2026-12-02", entry("squat", "Back squat", [set(100, 5)]))]).thisMonth.bestYet, false);
});
