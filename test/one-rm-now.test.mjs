/* A 1RM now (src/lib/one-rm-now.js; Glenn, 2 Jan 2027): taken down by the longest stretch without the lift since it
   was set, raised by the last 8 weeks of sets, too old to go by past a year; and Next time after a break on the same
   steps. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { keptAfter, longestBreak, recentBest, oneRmNow, awayWords } from "../src/lib/one-rm-now.js";
import { nextTime } from "../src/lib/next-time.js";
import { plannedOf } from "../src/lib/workout-log.js";

const TODAY = "2027-01-02";
const rec = (kg, takenOn) => ({ kg, takenOn, bodyWeightKg: 80 });

test("the steps: all of it under 3 weeks, then 90%, 85%, 80%, nothing past a year", () => {
  assert.deepEqual([0, 20, 21, 90, 91, 181, 182, 365, 366, 2000].map(keptAfter), [1, 1, 0.9, 0.9, 0.85, 0.85, 0.8, 0.8, null, null]);
  assert.equal(awayWords(10), "1 week"); assert.equal(awayWords(40), "5 weeks"); assert.equal(awayWords(150), "4 months"); assert.equal(awayWords(1500), "4 years");
});

test("the longest stretch without it counts, not only the last", () => {
  assert.equal(longestBreak("2026-12-20", [], TODAY), 13);
  /* Set in June, done every week until late August, then nothing: 3 months and more. */
  const weekly = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, 5, 8 + i * 7)).toISOString().slice(0, 10));
  assert.equal(longestBreak("2026-06-01", weekly, TODAY), 131);
  /* Back two weeks ago after six months off: the six months still count. */
  assert.equal(longestBreak("2026-06-01", ["2026-12-20", "2026-12-27"], TODAY), 202);
  /* Done through to now: nothing taken off. */
  assert.equal(longestBreak("2026-10-01", ["2026-10-10", "2026-10-20", "2026-10-30", "2026-11-10", "2026-11-25", "2026-12-10", "2026-12-28"], TODAY), 18);
});

test("a 1RM now: kept, taken down, raised by recent sets, or too old", () => {
  assert.equal(oneRmNow(rec(100, "2026-12-20"), [], TODAY).kg, 100);
  const down = oneRmNow(rec(100, "2026-09-01"), [], TODAY);
  assert.equal(down.kg, 85); assert.equal(down.share, 0.85); assert.equal(down.recordKg, 100); assert.equal(down.away, 123);
  const old = oneRmNow(rec(100, "2020-04-30"), [], TODAY);
  assert.equal(old.kg, null); assert.equal(old.tooOld, true);
  /* Back after the years: their sets of the last 8 weeks give it (80 kg × 5 works out to 90 kg). */
  const back = oneRmNow(rec(100, "2020-04-30"), [{ doneOn: "2026-12-28", sets: [{ reps: 5, weightKg: 80 }, { reps: 12, weightKg: 90 }] }], TODAY);
  assert.equal(back.kg, 90); assert.equal(back.fromRecent, true); assert.equal(back.recentOn, "2026-12-28");
  /* Recent sets lighter than what is kept: the kept one stays. */
  const kept = oneRmNow(rec(100, "2026-10-01"), [{ doneOn: "2026-12-28", sets: [{ reps: 5, weightKg: 60 }] }], TODAY);
  assert.equal(kept.kg, 90); assert.equal(kept.fromRecent, undefined);
  /* Sets older than 8 weeks, or over 10 reps, aren't recent bests. */
  assert.equal(recentBest([{ doneOn: "2026-10-01", sets: [{ reps: 5, weightKg: 80 }] }], TODAY), null);
  assert.equal(recentBest([{ doneOn: "2026-12-30", sets: [{ reps: 11, weightKg: 80 }, null, { reps: 5 }] }], TODAY), null);
  assert.equal(oneRmNow(null, [], TODAY), null);
});

test("Next time after a break: 5% under 3 weeks, then the same steps, no weight past a year", () => {
  const LB = 2.20462;
  const e = { id: "pe1", exerciseId: "bb-back-squat", sets: "3", reps: "8", load: "200 lb" };
  const at = (doneOn) => [{ doneOn, entry: { peId: "pe1", exerciseId: e.exerciseId, done: true, planned: plannedOf(e), sets: [1, 2, 3].map(() => ({ reps: 8, weightKg: 200 / LB })) }, units: "imperial" }];
  const after = (doneOn) => nextTime({ e, today: TODAY, history: at(doneOn), units: "imperial" });
  assert.match(after("2026-12-15").why, /start back about 5% lighter/);
  assert.equal(Math.round(after("2026-11-20").weightKg * LB), 180);
  assert.match(after("2026-08-01").why, /about 15% lighter/);
  assert.match(after("2026-03-01").why, /about 20% lighter/);
  const long = after("2020-04-30");
  assert.equal(long.action, "hold"); assert.equal(long.weightKg, undefined);
  assert.match(long.why, /too long ago to go by\. Start light and find the weight again\./);
});
