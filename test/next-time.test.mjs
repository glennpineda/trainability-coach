import { test } from "node:test";
import assert from "node:assert/strict";
import { nextTime, lighterWeek, steadySwap, bottomReps, percentForReps, toStep } from "../src/lib/next-time.js";
import { plannedOf } from "../src/lib/workout-log.js";

/* Coach IQ's next time (workout logging, phase 2): the rules, one by one. */

const LB = 2.20462262;
const lb = (n) => n / LB;
const TODAY = "2026-12-03";
const ex = (over = {}) => ({ id: "pe1", exerciseId: "exr1", name: "Back squat", sets: "3", reps: "8–12", load: "135 lb", ...over });
const entry = (e, sets, more = {}) => ({ peId: e.id, exerciseId: e.exerciseId, name: e.name, planned: plannedOf(e), done: true, sets, ...more });
const at = (kg, reps, n = 3) => Array.from({ length: n }, () => ({ reps, weightKg: kg }));
const log = (doneOn, en) => ({ doneOn, entry: en, units: "imperial" });

test("every set to the top of the range: up about 2.5%, at least a step, reps back to the bottom", () => {
  const e = ex();
  const n = nextTime({ e, goal: "muscle", today: TODAY, history: [log("2026-12-01", entry(e, at(lb(135), 12)))] });
  assert.equal(n.action, "up");
  assert.equal(Math.round(n.weightKg * LB), 140);
  assert.equal(n.backTo, 8);
  assert.match(n.why, /Every set reached 12 at 135 lb: go up to 140 lb, starting again at 8 reps\./);
});

test("strength goes up from the estimated 1RM, but never more than about 10% at once", () => {
  const e = ex({ reps: "5", load: "100 lb" });
  const n = nextTime({ e, goal: "strength", today: TODAY, oneRmKg: lb(160), history: [log("2026-12-01", entry(e, at(lb(100), 5)))] });
  assert.equal(n.action, "up");
  /* 5 reps with two to spare is 80% of 160 lb, 128 lb: capped at 110 lb. */
  assert.equal(Math.round(n.weightKg * LB), 110);
  assert.match(n.why, /1RM is about 160 lb/);
  assert.equal(n.reps, undefined);
});

test("missed reps hold; three sessions running at the same weight drop about 5%", () => {
  const e = ex({ reps: "8", load: "200 lb" });
  const miss = (d) => log(d, entry(e, [{ reps: 8, weightKg: lb(200) }, { reps: 6, weightKg: lb(200) }, { reps: 5, weightKg: lb(200) }]));
  assert.equal(nextTime({ e, today: TODAY, history: [miss("2026-12-01")] }).action, "hold");
  const n = nextTime({ e, today: TODAY, history: [miss("2026-12-01"), miss("2026-11-28"), miss("2026-11-25")] });
  assert.equal(n.action, "down");
  assert.equal(Math.round(n.weightKg * LB), 190);
});

test("pain holds it; 4 or more, or twice running, alerts the trainer", () => {
  const e = ex();
  const sore = (d, level) => log(d, entry(e, at(lb(135), 12), { pain: { joints: ["knees"], level } }));
  const mild = nextTime({ e, today: TODAY, history: [sore("2026-12-01", 2)] });
  assert.equal(mild.action, "hold");
  assert.equal(mild.alert, undefined);
  assert.match(mild.why, /^Pain in the knees, 2 out of 10 last time\. Keep it as it is/);
  assert.deepEqual(nextTime({ e, today: TODAY, history: [sore("2026-12-01", 5)] }).alert, { joints: ["knees"], level: 5, doneOn: "2026-12-01", twice: false });
  assert.equal(nextTime({ e, today: TODAY, history: [sore("2026-12-01", 2), sore("2026-11-28", 1)] }).alert.twice, true);
});

test("after more than two weeks away, back about 10% lighter", () => {
  const e = ex({ reps: "8", load: "200 lb" });
  const n = nextTime({ e, today: TODAY, history: [log("2026-11-01", entry(e, at(lb(200), 8)))] });
  assert.equal(n.action, "back");
  assert.equal(Math.round(n.weightKg * LB), 180);
  assert.match(n.why, /^Last done 4 weeks ago, at 200 lb/);
});

test("a change last time, or the form breaking down, holds it", () => {
  const e = ex();
  assert.match(nextTime({ e, today: TODAY, history: [log("2026-12-01", entry(e, at(lb(135), 12), { change: { kind: "range", reason: "pain" } }))] }).why, /^Less range \(pain\) last time/);
  const broke = at(lb(135), 12); broke[2] = { ...broke[2], form: true };
  assert.match(nextTime({ e, today: TODAY, history: [log("2026-12-01", entry(e, broke))] }).why, /form broke down/);
});

test("once the plan has moved on, nothing more is said", () => {
  const e = ex();
  const h = [log("2026-12-01", entry(e, at(lb(135), 12)))];
  assert.equal(nextTime({ e: { ...e, load: "140 lb" }, today: TODAY, history: h }), null);
  assert.equal(nextTime({ e: { ...e, reps: "10–14" }, today: TODAY, history: h }), null);
});

test("the same weight and reps three sessions running is a stall", () => {
  const e = ex();
  const same = (d) => log(d, entry(e, at(lb(135), 10)));
  assert.equal(nextTime({ e, today: TODAY, history: [same("2026-12-01"), same("2026-11-28"), same("2026-11-25")] }).action, "stall");
  assert.equal(nextTime({ e, today: TODAY, history: [same("2026-12-01")] }).action, "hold");
});

test("bodyweight reps and timed holds: a little more, then the harder version", () => {
  const push = ex({ name: "Push-up", reps: "8–12", load: "" });
  const top = log("2026-12-01", entry(push, at(null, 12)));
  assert.deepEqual(nextTime({ e: push, today: TODAY, history: [top] }), { action: "reps", reps: "10–14", why: "Every set reached 12 reps: 2 more a set." });
  assert.equal(nextTime({ e: push, today: TODAY, history: [top], harder: { id: "exr9", name: "Decline push-up" } }).action, "harder");
  const plank = ex({ name: "Plank", reps: "30–45 s", load: "" });
  const held = log("2026-12-01", entry(plank, [{ seconds: 45 }, { seconds: 45 }, { seconds: 50 }]));
  assert.deepEqual(nextTime({ e: plank, today: TODAY, history: [held], harder: { id: "exr8", name: "Side plank" } }).reps, "35–50 s");
});

test("no suggestion from nothing, or for a distance", () => {
  assert.equal(nextTime({ e: ex(), today: TODAY, history: [] }), null);
  const run = ex({ reps: "400 m", load: "" });
  assert.equal(nextTime({ e: run, today: TODAY, history: [log("2026-12-01", entry(run, [{ distance: 400 }]))] }), null);
});

test("a lighter week when they're worn down and nothing is going up", () => {
  const l = (doneOn, effort, sleep, kg) => ({ doneOn, details: { effort, readiness: { sleep, energy: sleep } }, entries: [{ done: true, exerciseId: "exr1", sets: [{ reps: 5, weightKg: kg }] }] });
  assert.match(lighterWeek([l("2026-12-01", 9, 2, 100), l("2026-11-28", 8, 2, 100), l("2026-11-25", 7, 3, 100)], TODAY).why, /effort 7, 8, 9/);
  assert.equal(lighterWeek([l("2026-12-01", 9, 2, 105), l("2026-11-28", 8, 2, 100), l("2026-11-25", 7, 3, 100)], TODAY), null, "a lift went up");
  assert.equal(lighterWeek([l("2026-12-01", 9, 4, 100), l("2026-11-28", 8, 4, 100), l("2026-11-25", 7, 4, 100)], TODAY), null, "well rested");
});

test("the same swap twice running offers to keep it", () => {
  const sw = (id) => ({ entry: { done: true, change: { kind: "swapped", exerciseId: id, exerciseName: "Goblet squat" } } });
  assert.deepEqual(steadySwap([sw("exr5"), sw("exr5")]), { exerciseId: "exr5", exerciseName: "Goblet squat", times: 2 });
  assert.equal(steadySwap([sw("exr5"), sw("exr6")]), null);
  assert.equal(steadySwap([sw("exr5")]), null);
});

test("helpers", () => {
  assert.equal(bottomReps("8–12"), 8);
  assert.equal(bottomReps("5"), 5);
  assert.equal(percentForReps(5), 80);
  assert.equal(Math.round(toStep(lb(137), "imperial") * LB), 135);
  assert.equal(toStep(61.3, "metric"), 62.5);
});

test("how the sets felt: one too heavy holds; every answered set able to do more goes up before the top", () => {
  const e = ex();
  const felt = (...feels) => [...feels.map(f => ({ reps: 10, weightKg: lb(135), ...(f ? { feel: f } : {}) }))];
  const heavy = nextTime({ e, goal: "muscle", today: TODAY, history: [log("2026-12-01", entry(e, felt("right", "down", null).map(s => ({ ...s, reps: 12 }))))] });
  assert.equal(heavy.action, "hold", "even with every set at the top");
  assert.match(heavy.why, /A set was too heavy last time at 135 lb/);
  const more = nextTime({ e, goal: "muscle", today: TODAY, history: [log("2026-12-01", entry(e, felt("up", "up", null)))] });
  assert.equal(more.action, "up", "10 of 8–12 on each, but both answered sets could do more; the last set isn't asked");
  assert.match(more.why, /Every set could do more at 135 lb: go up to 140 lb/);
  assert.equal(nextTime({ e, goal: "muscle", today: TODAY, history: [log("2026-12-01", entry(e, felt("up", "right", null)))] }).action, "hold", "not every one");
  const missed = nextTime({ e, goal: "muscle", today: TODAY, history: [log("2026-12-01", entry(e, [{ reps: 10, weightKg: lb(135), feel: "up" }, { reps: 6, weightKg: lb(135), feel: "up" }, { reps: 5, weightKg: lb(135) }]))] });
  assert.equal(missed.action, "hold", "a rep missed still holds");
});
