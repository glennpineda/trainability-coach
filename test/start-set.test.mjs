import test from "node:test";
import assert from "node:assert/strict";
import { nextTime, startSet } from "../src/lib/next-time.js";
import { exerciseChange, sessionTotals, earlierThan } from "../src/lib/compare.js";

/* Where the next session's first set starts, and the summary's comparison (Glenn, 31 Dec 2026). */
const LB = 2.20462262;
const e = { exerciseId: "x1", sets: "3", reps: "8–12", load: "50 lb", loadKg: 50 / LB };
const planned = { sets: "3", reps: "8–12", load: "50 lb", weightKg: 50 / LB, measure: "reps" };
const at = (reps, kg = 50 / LB) => reps.map(r => ({ reps: r, weightKg: kg }));
const h = (sets, doneOn = "2026-12-28", extra = {}) => ({ doneOn, entry: { done: true, planned, sets, ...extra } });
const start = (history, plan = e) => startSet({ e: plan, history, next: nextTime({ e: plan, history, today: "2026-12-31" }) });

test("every set at the top: up a weight, back to the bottom of the reps", () => {
  const s = start([h(at([12, 12, 12]))]);
  assert.ok(s.weightKg * LB > 50.5, "heavier");
  assert.equal(s.reps, 8);
});
test("met but not topped: the same weight, one rep more than last time's first set", () => {
  const s = start([h(at([10, 9, 9]))]);
  assert.equal(Math.round(s.weightKg * LB), 50);
  assert.equal(s.reps, 11);
});
test("a missed set or rep: the same again", () => {
  const s = start([h(at([7, 6]))]);
  assert.equal(Math.round(s.weightKg * LB), 50);
  assert.equal(s.reps, 7);
  assert.match(s.why, /same again/);
});
test("missed three sessions running: down about 5%", () => {
  const s = start([h(at([7, 6, 6]), "2026-12-29"), h(at([7, 6, 6]), "2026-12-26"), h(at([7, 6, 6]), "2026-12-23")]);
  assert.ok(s.weightKg * LB < 49.5, "lighter");
});
test("pain: the same, never up", () => {
  const s = start([h(at([12, 12, 12]), "2026-12-28", { pain: { joints: ["knees"], level: 2 } })]);
  assert.equal(Math.round(s.weightKg * LB), 50);
  assert.equal(s.reps, 12);
});
test("a timed hold: 5 s more after every set held the top", () => {
  const plan = { exerciseId: "x2", sets: "3", reps: "30–45 s" };
  const p2 = { sets: "3", reps: "30–45 s", weightKg: null, measure: "time" };
  const s = startSet({ e: plan, history: [{ doneOn: "2026-12-28", entry: { done: true, planned: p2, sets: [{ seconds: 45 }, { seconds: 45 }, { seconds: 45 }] } }] });
  assert.equal(s.seconds, 50);
  const t = startSet({ e: plan, history: [{ doneOn: "2026-12-28", entry: { done: true, planned: p2, sets: [{ seconds: 38 }, { seconds: 37 }, { seconds: 37 }] } }] });
  assert.equal(t.seconds, 43, "met, not held to the top: 5 s on");
  const u = startSet({ e: plan, history: [{ doneOn: "2026-12-28", entry: { done: true, planned: p2, sets: [{ seconds: 35 }, { seconds: 30 }] } }] });
  assert.equal(u.seconds, 35, "a set short: the same again");
});
test("the plan changed since, or nothing written: the plan's own numbers", () => {
  assert.equal(start([h(at([12, 12, 12]))], { ...e, reps: "6–8" }), null);
  assert.equal(start([]), null);
});
test("the summary's comparison: weight first, then sets, then reps", () => {
  const was = { done: true, sets: at([10, 10, 8]) };
  assert.deepEqual(exerciseChange({ done: true, sets: at([10, 10, 8], 55 / LB) }, was).kind, "weight");
  assert.deepEqual(exerciseChange({ done: true, sets: at([10, 10]) }, was), { kind: "sets", by: 1, dir: -1 });
  assert.deepEqual(exerciseChange({ done: true, sets: at([10, 10, 10]) }, was), { kind: "reps", by: 2, dir: 1 });
  assert.equal(exerciseChange({ done: true, sets: at([10, 10, 8]) }, was).kind, "same");
  const logs = [
    { id: "b", dayId: "d1", doneOn: "2026-12-30", details: { start: "17:00", end: "17:50" }, entries: [{ exerciseId: "x1", done: true, sets: at([12, 12]) }] },
    { id: "a", dayId: "d1", doneOn: "2026-12-23", details: {}, entries: [{ exerciseId: "x1", done: true, sets: at([10, 10]) }] },
  ];
  const t = sessionTotals(logs[0]);
  assert.equal(t.minutes, 50); assert.equal(t.sets, 2); assert.equal(t.reps, 24);
  const before = earlierThan(logs, logs[0]);
  assert.equal(before.sessions.length, 1); assert.equal(before.byExercise.get("x1").doneOn, "2026-12-23");
});

/* A set at body weight keeps only what was added in weightKg (31 Dec 2026): not a weight to progress. */
test("body weight with 25 lb added: reps go up, never a weight", () => {
  const pull = { exerciseId: "pu", sets: "3", reps: "6–10" };
  const plan = { sets: "3", reps: "6–10", weightKg: null, measure: "reps" };
  const bw = (reps) => reps.map(r => ({ reps: r, weightKg: 25 / LB, bodyweight: true }));
  const history = [{ doneOn: "2026-12-28", entry: { done: true, planned: plan, sets: bw([10, 10, 10]) } }];
  const n = nextTime({ e: pull, history, today: "2026-12-31" });
  assert.notEqual(n?.action, "up", JSON.stringify(n));
  assert.equal(n.weightKg, undefined, "no weight suggested");
  const st = startSet({ e: pull, history, next: n });
  assert.equal(st.bw, true);
  assert.equal(st.weightKg, undefined);
  assert.equal(st.reps, 12, "every set at the top: 2 reps more");
  const met = [{ doneOn: "2026-12-28", entry: { done: true, planned: plan, sets: bw([8, 7, 7]) } }];
  assert.equal(startSet({ e: pull, history: met, next: nextTime({ e: pull, history: met, today: "2026-12-31" }) }).reps, 9);
});
