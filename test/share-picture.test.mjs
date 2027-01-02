import { test } from "node:test";
import assert from "node:assert/strict";
import { topOf, factsOf, SHAPES, shapeOf } from "../src/lib/share-picture.js";

/* Share my workout's picture (src/lib/share-picture.js; Glenn, 2 Jan 2027): what it says, from the summary. */
const LB = 0.45359237;
const sets = (...xs) => xs.map(([reps, lb]) => ({ reps, weightKg: lb == null ? null : lb * LB }));

test("each exercise's set that tells it: the heaviest, or sets × the most reps, a time or a distance", () => {
  assert.deepEqual(topOf(sets([12, 135], [12, 155], [1, 175]), "imperial"), { kg: 175 * LB, reps: 1, text: "175 × 1" });
  assert.equal(topOf(sets([5, 100], [8, 100]), "imperial").text, "100 × 8", "the same weight: the most reps");
  assert.equal(topOf([{ reps: 8, weightKg: 80 }], "metric").text, "80 × 8");
  assert.equal(topOf([{ reps: 8, weightKg: 81.3 }], "metric").text, "81.5 × 8", "to half a kg");
  assert.equal(topOf(sets([8, null], [10, null], [9, null])).text, "3 × 10", "no weight: sets × the most reps");
  assert.equal(topOf([{ seconds: 45 }, { seconds: 40 }]).text, "2 × 0:45");
  assert.equal(topOf([{ distance: 5, unit: "km" }]).text, "5 km");
  assert.equal(topOf([{ reps: 10, weightKg: 20, warmup: true }]), null, "warm-ups don't count");
  assert.equal(topOf([{ reps: 10, weightKg: 0, bodyweight: true }]).text, "1 × 10", "body weight: no weight shown");
  assert.equal(topOf([]), null);
});

const summary = (o = {}) => ({
  dayName: "Day A", doneOn: "2027-01-02", startMs: new Date("2027-01-02T07:02:00").getTime(), endMs: new Date("2027-01-02T07:54:00").getTime(),
  units: "imperial", sets: 14, reps: 120, volumeKg: 6420 * LB,
  items: [
    { name: "Front squat", ex: "exrSQ", work: sets([1, 175], [3, 155]) },
    { name: "Barbell row", ex: "exrRW", work: sets([8, 135]) },
    { name: "Walking lunge", ex: "exrLG", work: sets([12, 40]) },
    { name: "Pull-up", ex: "exrPU", work: sets([8, null], [8, null], [8, null]) },
    { name: "Plank", ex: "exrPL", work: [] },
  ],
  ...o,
});

test("the facts: the day, the minutes, the sets, the weight lifted; each exercise done", () => {
  const f = factsOf(summary());
  assert.equal(f.day, "Day A");
  assert.equal(f.date, "Sat, Jan 2");
  assert.deepEqual(f.stats, [{ big: "52", small: "minutes" }, { big: "14", small: "sets" }, { big: "6,420", small: "lb lifted" }]);
  assert.deepEqual(f.items.map(x => `${x.name} ${x.text}`), ["Front squat 175 × 1", "Barbell row 135 × 8", "Walking lunge 40 × 12", "Pull-up 3 × 8"], "the plank, not done, left out");
  assert.equal(f.best, "", "no bests known: no New best");
  assert.equal(f.goal, null);
  assert.deepEqual(factsOf(summary({ startMs: null, endMs: null, volumeKg: 0 })).stats, [{ big: "14", small: "sets" }, { big: "120", small: "reps" }], "no times, nothing lifted");
  assert.equal(factsOf(summary({ units: "metric" })).stats[2].big, "2,912", "in kg");
  assert.equal(factsOf(summary({ units: "metric" })).stats[2].small, "kg lifted");
});

test("a New best: heavier than every set before it; the one most above its best; a first time isn't one", () => {
  assert.equal(factsOf(summary(), { bests: { exrSQ: 170 * LB, exrRW: 135 * LB } }).best, "Front squat 175 lb × 1");
  assert.equal(factsOf(summary(), { bests: { exrSQ: 170 * LB, exrRW: 120 * LB } }).best, "Barbell row 135 lb × 8", "12.5% above beats 3%");
  assert.equal(factsOf(summary(), { bests: { exrSQ: 175 * LB } }).best, "", "equal isn't a best");
  assert.equal(factsOf(summary(), { bests: { exrSQ: 185 * LB } }).best, "", "under it isn't");
  assert.equal(factsOf(summary(), { bests: { exrPU: 10 } }).best, "", "no weight, no best");
  assert.equal(factsOf(summary({ units: "metric" }), { bests: { exrSQ: 75 } }).best, "Front squat 79.5 kg × 1");
});

test("the goal line, with a target; not for a goal of just words", () => {
  const goal = { kind: "lift", share: 0.62, text: { target: "Front squat 185 lb", by: "Feb 20" } };
  assert.deepEqual(factsOf(summary(), { goal }).goal, { line: "Towards front squat 185 lb by Feb 20", share: 0.62 });
  assert.equal(factsOf(summary(), { goal: { ...goal, share: 1.4 } }).goal.share, 1);
  assert.equal(factsOf(summary(), { goal: { kind: "words", text: { target: "", by: "Feb 20" } } }).goal, null);
});

test("the shapes: a Story 1080 × 1920 and a Square 1080 × 1080", () => {
  assert.deepEqual(SHAPES.map(s => [s.key, s.w, s.h]), [["story", 1080, 1920], ["square", 1080, 1080]]);
  assert.equal(shapeOf("nope").key, "story");
});
