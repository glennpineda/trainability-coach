import { test } from "node:test";
import assert from "node:assert/strict";
import { matchWorkouts } from "../src/lib/trackers.js";
import { activityWords, localMinutes } from "../src/lib/oura.js";

/*
 * A tracker's workout matched to the session it was (Glenn, 2 Jan 2027: "can we match a workout we set on Oura with a
 * session made here?"): by time, the most overlap first, or starting within 20 minutes; one each way. And the start
 * Log it as a session fills in.
 */
const s = (key, start, end) => ({ key, day: start.slice(0, 10), start, end, label: "Push" });
const w = (id, start, end, extra = {}) => ({ id, day: start.slice(0, 10), start, end, activity: "Strength training", minutes: Math.round((Date.parse(end) - Date.parse(start)) / 60000), intensity: "moderate", calories: 286, ...extra });

test("matched by overlap, the most first; one workout a session", () => {
  const sessions = [s("a", "2026-12-29T18:00:00Z", "2026-12-29T19:00:00Z"), s("b", "2026-12-31T07:00:00Z", "2026-12-31T08:00:00Z")];
  const workouts = [w("x", "2026-12-29T18:05:00Z", "2026-12-29T18:58:00Z"), w("y", "2026-12-29T18:50:00Z", "2026-12-29T19:30:00Z"), w("z", "2027-01-01T10:00:00Z", "2027-01-01T11:00:00Z")];
  const m = matchWorkouts(sessions, workouts);
  assert.deepEqual(m.sessions[0].workout, { id: "x", activity: "Strength training", minutes: 53, intensity: "moderate", calories: 286 });
  assert.equal(m.sessions[1].workout, undefined);
  assert.deepEqual(m.workouts.map(x => x.sessionKey || null), ["a", null, null]);
});

test("no overlap: one starting within 20 minutes matches, further doesn't", () => {
  const near = matchWorkouts([s("a", "2026-12-29T18:00:00Z", "2026-12-29T18:30:00Z")], [w("x", "2026-12-29T18:45:00Z", "2026-12-29T19:30:00Z")]);
  assert.equal(near.workouts[0].sessionKey, undefined);   // 45 minutes after its start
  const close = matchWorkouts([s("a", "2026-12-29T18:00:00Z", "2026-12-29T18:10:00Z")], [w("x", "2026-12-29T18:15:00Z", "2026-12-29T19:00:00Z")]);
  assert.equal(close.workouts[0].sessionKey, "a");
  assert.equal(matchWorkouts([], [w("x", "2026-12-29T18:15:00Z", "2026-12-29T19:00:00Z")]).workouts[0].sessionKey, undefined);
});

test("two sessions, two workouts: each to its own", () => {
  const m = matchWorkouts([s("a", "2026-12-29T18:00:00Z", "2026-12-29T19:00:00Z"), s("b", "2026-12-29T19:10:00Z", "2026-12-29T20:00:00Z")],
    [w("y", "2026-12-29T19:12:00Z", "2026-12-29T19:58:00Z"), w("x", "2026-12-29T17:58:00Z", "2026-12-29T19:02:00Z")]);
  assert.deepEqual(m.workouts.map(x => x.sessionKey), ["b", "a"]);
});

test("Oura's camelCase activity, and the wall time of a workout's start", () => {
  assert.equal(activityWords("strengthTraining"), "Strength training");
  assert.equal(activityWords("strength_training"), "Strength training");
  assert.equal(activityWords("tableTennis"), "Table tennis");
  assert.equal(activityWords(""), "Workout");
  const off = new Date("2026-12-29T18:05:00.000-08:00");   // on this device's clock, wherever it is
  assert.equal(localMinutes("2026-12-29T18:05:00.000-08:00"), off.getHours() * 60 + off.getMinutes());
  assert.equal(localMinutes("2026-12-29T18:05:00"), 18 * 60 + 5, "no zone: as written");
  assert.equal(localMinutes(null), null);
  const z = new Date("2026-12-29T18:05:00Z");
  assert.equal(localMinutes("2026-12-29T18:05:00Z"), z.getHours() * 60 + z.getMinutes());
});
