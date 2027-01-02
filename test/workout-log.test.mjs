import { test } from "node:test";
import assert from "node:assert/strict";
import {
  measureOf, topAmount, plannedOf, setsToFill, entryText, changeText, painText, detailsWords, minutesBetween,
  setsDone, nextLoadKg, doneExerciseId, PAIN_JOINTS, tickOf, plannedSetCount, doneLine,
} from "../src/lib/workout-log.js";
import { JOINTS } from "../server/coach-iq.js";

/* The fuller log (phase 1): the shared rules, page and server alike. */

test("a set is counted the way the exercise is written", () => {
  assert.equal(measureOf("8–12").measure, "reps");
  assert.equal(measureOf("12 each side").measure, "reps");
  assert.equal(measureOf("30–45 s").measure, "time");
  assert.equal(measureOf("1 min").measure, "time");
  assert.deepEqual(measureOf("500 m"), { measure: "distance", unit: "m" });
  assert.deepEqual(measureOf("2 km"), { measure: "distance", unit: "km" });
  assert.deepEqual(measureOf("40 yd"), { measure: "distance", unit: "yd" });
  assert.deepEqual(measureOf("12 cal"), { measure: "distance", unit: "cal" });
  assert.equal(topAmount("30–45 s"), 45);
  assert.equal(topAmount("1–2 min"), 120);
});

test("a timed exercise is filled in with its time, a distance with its distance", () => {
  assert.deepEqual(setsToFill(plannedOf({ sets: "3", reps: "30–45 s" })).map(s => s.seconds), [45, 45, 45]);
  assert.deepEqual(setsToFill(plannedOf({ sets: "2", reps: "500 m" })).map(s => s.distance), [500, 500]);
  assert.deepEqual(setsToFill(plannedOf({ sets: "3", reps: "8–12", load: "135 lb" })).map(s => s.reps), [12, 12, 12]);
});

test("warm-up sets aren't counted, and say so", () => {
  const e = { done: true, planned: plannedOf({ sets: "2", reps: "8", load: "100 kg" }), sets: [
    { reps: 10, weightKg: 50, warmup: true }, { reps: 8, weightKg: 100 }, { reps: 8, weightKg: 100, form: true },
  ] };
  assert.equal(setsDone(e).length, 2);
  assert.match(entryText(e, "metric"), /^2 × 8 at 100 kg \(a warm-up set; form broke down on one set\)$/);
  assert.equal(entryText({ done: true, planned: plannedOf({ reps: "45 s" }), sets: [{ seconds: 45 }, { seconds: 90 }] }), "45 s, 1 min 30 s");
});

test("no next load after a change, pain or the form breaking down", () => {
  const planned = plannedOf({ sets: "2", reps: "8", load: "100 kg" });
  const full = [{ reps: 8, weightKg: 100 }, { reps: 8, weightKg: 100 }];
  assert.ok(nextLoadKg({ done: true, planned, sets: full }, "metric"));
  assert.equal(nextLoadKg({ done: true, planned, sets: full, pain: { joints: ["knees"], level: 3 } }, "metric"), null);
  assert.equal(nextLoadKg({ done: true, planned, sets: full, change: { kind: "range", reason: "pain" } }, "metric"), null);
  assert.equal(nextLoadKg({ done: true, planned, sets: [full[0], { ...full[1], form: true }] }, "metric"), null);
  /* A warm-up set with its form gone doesn't hold the working sets back. */
  assert.ok(nextLoadKg({ done: true, planned, sets: [{ reps: 10, weightKg: 50, warmup: true, form: true }, ...full] }, "metric"));
});

test("a swapped exercise counts for the one that was done", () => {
  const e = { exerciseId: "back-squat", name: "Back squat", change: { kind: "swapped", exerciseId: "goblet-squat", exerciseName: "Goblet squat", reason: "busy" } };
  assert.equal(doneExerciseId(e), "goblet-squat");
  assert.equal(doneExerciseId({ ...e, change: { kind: "range", reason: "pain" } }), "back-squat");
  assert.equal(changeText(e), "Swapped for Goblet squat (equipment busy)");
  assert.equal(changeText({ change: { kind: "easier", exerciseName: "Box squat" } }), "Made easier: Box squat");
  assert.equal(changeText({ change: { kind: "tempo", reason: "" } }), "Different tempo");
});

test("pain, the session's details and the time it took, in words", () => {
  assert.equal(painText({ pain: { joints: ["knees", "lower-back"], level: 4 } }), "Pain in the knees and lower back, 4 out of 10");
  assert.equal(painText({ pain: { joints: [], level: 2 } }), "Pain, 2 out of 10");
  assert.equal(minutesBetween("07:00", "08:02"), 62);
  assert.equal(minutesBetween("23:30", "00:40"), 70);
  assert.equal(minutesBetween("07:00", ""), null);
  const w = detailsWords({ readiness: { sleep: 2, stress: 5 }, effort: 7, felt: "hard", start: "07:00", end: "07:58", plannedMinutes: 55 });
  assert.equal(w.cameIn, "Sleep 2 of 5 (1 poor, 5 great), Stress 5 of 5 (1 low, 5 high)");
  assert.equal(w.effort, "7 out of 10, very hard");
  assert.equal(w.felt, "Too hard");
  assert.equal(w.took, "58 min, planned about 55");
  assert.deepEqual(detailsWords({}), {});
});

test("the page's joints are the ones Limitations knows", () => {
  assert.deepEqual(PAIN_JOINTS, JOINTS);
});

test("an exercise ticks itself from its sets (Glenn, 30 Dec 2026)", () => {
  const planned = { sets: "3–4", reps: "8", measure: "reps" };
  assert.equal(plannedSetCount(planned), 3);
  assert.equal(plannedSetCount({ sets: "" }), 1);
  assert.equal(tickOf({ planned, working: 0 }), "none");
  assert.equal(tickOf({ planned, working: 2 }), "part");
  assert.equal(tickOf({ planned, working: 3 }), "done");
  assert.equal(tickOf({ planned, working: 0, change: { kind: "swapped" } }), "swapped");
  assert.equal(tickOf({ planned, working: 3, change: { kind: "easier" } }), "swapped");
  /* A change that keeps the exercise (less range) doesn't make it red. */
  assert.equal(tickOf({ planned, working: 3, change: { kind: "range" } }), "done");
});

test("a session marked as done says so in the lists", () => {
  assert.equal(doneLine({ details: { marked: true }, entries: [{ done: false }] }), "marked as done");
  assert.equal(doneLine({ details: {}, entries: [{ done: true }, { done: false }] }), "1 of 2 done");
});

test("Different equipment is no longer offered, but old logs with it still read", async () => {
  const { CHANGES, CHANGE_CHOICES, changeText: said } = await import("../src/lib/workout-log.js");
  assert.deepEqual(CHANGE_CHOICES.map(([k]) => k), ["swapped", "easier", "harder", "range", "tempo"]);
  assert.ok(CHANGES.some(([k]) => k === "equipment"), "still known, so a log that has it can be saved again");
  assert.equal(said({ change: { kind: "equipment", reason: "time" } }), "Different equipment (short on time)");
});

test("How was set 1?: where the next set starts after each answer", async () => {
  const { feelNext, feelMark, FEELS } = await import("../src/lib/workout-log.js");
  assert.deepEqual(FEELS.map(([k, w]) => `${k} ${w}`), ["down Too heavy", "right Just right", "up Could do more"]);
  assert.equal(feelMark("up"), "↑");
  const set = { reps: "10", weight: "135", seconds: "", distance: "" };
  assert.deepEqual(feelNext({ set, feel: "right" }), { patch: {}, field: null, why: "" }, "just right: the same, no pad");
  assert.deepEqual(feelNext({ set, feel: "up", setNo: 1 }), { patch: { weight: "140" }, field: "weight", why: "Set 1 could do more: 5 lb more." });
  assert.deepEqual(feelNext({ set, feel: "down", setNo: 2 }), { patch: { weight: "130" }, field: "weight", why: "Set 2 was too heavy: 5 lb less." });
  assert.equal(feelNext({ set: { ...set, weight: "60" }, feel: "up", units: "metric" }).patch.weight, "62.5");
  assert.equal(feelNext({ set: { ...set, weight: "2.5" }, feel: "down", units: "metric" }).patch.weight, "", "never under nothing");
  assert.deepEqual(feelNext({ set: { ...set, weight: "" }, feel: "up" }).patch, { reps: "12" }, "no weight: 2 reps more");
  assert.deepEqual(feelNext({ set: { ...set, weight: "", reps: "2" }, feel: "down" }).patch, { reps: "1" }, "at least one rep");
  assert.deepEqual(feelNext({ set: { seconds: "30", weight: "" }, feel: "up", measure: "time" }), { patch: { seconds: "35" }, field: "amount", why: "Set 1 could do more: 5 s more." });
  assert.deepEqual(feelNext({ set: { distance: "400", weight: "" }, feel: "up", measure: "distance" }).patch, {}, "a distance stays");
});
