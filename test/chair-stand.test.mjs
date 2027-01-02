import { test } from "node:test";
import assert from "node:assert/strict";
import { chairRating, describe, changeOf, TEST_GROUPS, CHAIR_BELOW_WORDS } from "../src/lib/fitness-tests.js";
import { check } from "../server/fitness-tests.js";

/* The 30-second chair stand (Ideas scout, 2 Jan 2027, idea 7; Glenn: "Only below average for their age"). */

test("CDC's below-average counts, as on the sheet", () => {
  assert.deepEqual(chairRating(11, 72, "male"), { below: true, under: 12, lo: 70, hi: 74, table: "men" });
  assert.equal(chairRating(12, 72, "male").below, false);
  assert.equal(chairRating(13, 60, "male").below, true);
  assert.equal(chairRating(12, 64, "female").below, false);
  assert.equal(chairRating(3, 94, "female").below, true);
  assert.equal(chairRating(4, 94, "female").below, false);
  assert.equal(chairRating(10, 59, "female"), null);
  assert.equal(chairRating(10, 95, "male"), null);
  assert.ok(TEST_GROUPS.some(g => g.label === "Everyday strength" && g.kinds.includes("chair")));
});

test("the server checks it and keeps below average only", () => {
  const base = { kind: "chair", takenOn: "2027-01-02", age: "72", sex: "male" };
  const a = check({ ...base, stands: "11" });
  assert.equal(a.row.result, 11);
  assert.equal(a.row.rating, CHAIR_BELOW_WORDS);
  assert.equal(a.row.ratingAges, "70\u201374");
  assert.equal(check({ ...base, stands: "14" }).row.rating, null);
  const arms = check({ ...base, stands: "9", arms: true });
  assert.equal(arms.row.result, 0);
  assert.equal(arms.row.data.arms, true);
  assert.match(check({ ...base, stands: "" }).error, /full stands/);
  assert.match(check({ ...base, stands: "55" }).error, /doesn't look right/);
  assert.match(check({ ...base, stands: "4.5" }).error, /doesn't look right/);
  assert.match(check({ ...base, sex: "", stands: "11" }).error, /table/);
  const young = check({ ...base, age: "45", stands: "20" });
  assert.equal(young.row.rating, null);
  assert.equal(young.row.ratingAges, null);
});

test("shown as stands, with CDC's figure, never a word about falls", () => {
  const t = { kind: "chair", result: 11, age: 72, sex: "male", data: { stands: 11 } };
  const d = describe(t);
  assert.equal(d.text, "11 stands");
  assert.equal(d.rating, "Below average for their age");
  assert.equal(d.detail, "For men 70 to 74, below average is fewer than 12 (CDC)");
  assert.doesNotMatch(JSON.stringify(d), /fall/i);
  assert.equal(describe({ ...t, result: 1, age: 50 }).text, "1 stand");
  assert.equal(describe({ ...t, age: 50 }).detail, "Not rated: CDC's figures are for ages 60 to 94");
  assert.equal(describe({ ...t, result: 0, data: { stands: 0, arms: true } }).detail.startsWith("Needed their arms to stand · "), true);
  assert.equal(changeOf(t, { ...t, result: 9 }), "+2 stands");
  assert.equal(changeOf(t, { ...t, result: 12 }), "−1 stand");
});
