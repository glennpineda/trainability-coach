import { test } from "node:test";
import assert from "node:assert/strict";
import { timeCheck, setsToCut } from "../src/lib/time-fit.js";

/* The summary's time check (src/lib/time-fit.js). */
test("three timed sessions are needed, and the average is against the plan", () => {
  assert.equal(timeCheck([70, 72], 60), null);
  assert.equal(timeCheck([70, 72, 74], null), null);
  assert.deepEqual(timeCheck([80, 72, 74, 30], 60), { last: [80, 72, 74], average: 75, planned: 60, off: 15 });
});

test("sets come off the last exercises first, a group together, never under two", () => {
  const day = [
    { id: "a", name: "Squat", sets: "4", reps: "5", rest: 180 },
    { id: "b", name: "Row", sets: "3–4", reps: "8", rest: 90 },
    { id: "c", name: "Curl", sets: "3", reps: "10", rest: 60 },
    { id: "d", name: "Pushdown", sets: "3", reps: "10", rest: 60, superset: true },
  ];
  /* Ten per cent over: one round from the end is enough. */
  const little = setsToCut(day, { planned: 60, average: Math.round(60 * 1.1) });
  assert.deepEqual(little.sets.map(x => [x.id, x.from, x.to]), [["c", "3", "2"], ["d", "3", "2"], ["b", "3–4", "3"]]);
  assert.ok(little.fits);
  /* Far over: everything goes down, a range to its bottom, none under 2, and it says it still won't fit. */
  const lots = setsToCut(day, { planned: 30, average: 90 });
  assert.deepEqual(lots.sets.map(x => [x.id, x.from, x.to]), [["c", "3", "2"], ["d", "3", "2"], ["b", "3–4", "2"], ["a", "4", "2"]]);
  for (const x of lots.sets) assert.ok(Number(x.to) >= 2);
  assert.equal(lots.fits, false);
  /* Nothing over, nothing to take off. */
  assert.equal(setsToCut(day, { planned: 60, average: 55 }), null);
  assert.equal(setsToCut([{ id: "x", sets: "2", reps: "5" }], { planned: 30, average: 60 }), null);
});
