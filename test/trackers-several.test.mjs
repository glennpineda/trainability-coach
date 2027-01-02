import test from "node:test";
import assert from "node:assert/strict";
import { picksOf, askOrder, mergeDays, mergeWorkouts, sourceChanges, namesOf } from "../src/lib/trackers.js";

/* Several trackers at once (Glenn, 2 Jan 2027: "Build two trackers at once"): the rules, without a server. */

test("mornings from the first connected, workouts from a watch, unless they chose", () => {
  assert.deepEqual(picksOf([]), { mornings: null, workouts: null });
  assert.deepEqual(picksOf(["oura"]), { mornings: "oura", workouts: "oura" });
  assert.deepEqual(picksOf(["oura", "garmin"]), { mornings: "oura", workouts: "garmin" });
  assert.deepEqual(picksOf(["garmin", "oura"]), { mornings: "garmin", workouts: "garmin" });
  assert.deepEqual(picksOf(["oura", "garmin"], { mornings: "garmin", workouts: "oura" }), { mornings: "garmin", workouts: "oura" });
  assert.deepEqual(picksOf(["oura"], { mornings: "garmin" }), { mornings: "oura", workouts: "oura" }, "a choice no longer connected is passed over");
  assert.deepEqual(askOrder(["oura", "garmin", "whoop"], "garmin"), ["garmin", "oura", "whoop"]);
});

test("a morning from the chosen one, another filling its gaps; never an average", () => {
  const oura = [{ day: "2027-01-03", score: 80 }, { day: "2027-01-01", score: 70 }];
  const garmin = [{ day: "2027-01-03", score: 40 }, { day: "2027-01-02", score: 55 }];
  const days = mergeDays([["oura", oura], ["garmin", garmin]]);
  assert.deepEqual(days.map(d => [d.day, d.score, d.tracker]), [["2027-01-03", 80, "oura"], ["2027-01-02", 55, "garmin"], ["2027-01-01", 70, "oura"]]);
  assert.deepEqual(sourceChanges(days), { "2027-01-02": "garmin", "2027-01-03": "oura" });
  assert.deepEqual(sourceChanges(mergeDays([["oura", oura]])), {}, "one source, no marks");
  assert.equal(mergeDays([["oura", null], ["garmin", null]]), null, "none connected");
  assert.deepEqual(mergeDays([["oura", null], ["garmin", garmin]]).map(d => d.tracker), ["garmin", "garmin"], "a key refused: the other has it");
});

test("a workout both recorded shows once, with Also on; the chosen one's ids kept", () => {
  const w = (id, start, min, activity = "Strength training") => ({ id, day: start.slice(0, 10), start, end: new Date(Date.parse(start) + min * 60000).toISOString(), activity, minutes: min });
  const garmin = [w("g1", "2027-01-02T17:00:00.000Z", 60), w("g2", "2027-01-01T07:00:00.000Z", 30, "Running")];
  const oura = [w("o1", "2027-01-02T17:04:00.000Z", 55), w("o2", "2027-01-02T20:00:00.000Z", 40, "Walking")];
  const all = mergeWorkouts([["garmin", garmin], ["oura", oura]]);
  assert.deepEqual(all.map(x => [x.id, x.tracker, x.also]), [["oura-o2", "oura", []], ["g1", "garmin", ["oura"]], ["g2", "garmin", []]]);
  assert.equal(namesOf(["oura", "garmin"]), "Oura and Garmin");
  assert.equal(namesOf(["oura", "whoop", "garmin"]), "Oura, WHOOP and Garmin");
});
