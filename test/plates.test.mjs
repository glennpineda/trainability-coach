import { test } from "node:test";
import assert from "node:assert/strict";
import { platesFor, totalOf, sideWords, plateMatch, PLATES, BARS } from "../src/lib/plates.js";

test("Glenn's plates, with their kg matches", () => {
  assert.deepEqual(PLATES.lb, [55, 45, 35, 25, 15, 10, 5, 2.5, 1]);
  assert.equal(plateMatch(45, "lb"), 20);
  assert.equal(plateMatch(1.25, "kg"), 2.5);
  assert.deepEqual(BARS.lb, [45, 35, 15, 0]);
});

test("the usual plates where the count ties: 185 lb is 45 + 25 a side, not 55 + 15", () => {
  const r = platesFor(185, 45, "lb");
  assert.equal(sideWords(r.counts), "45 + 25");
  assert.equal(r.total, 185);
  assert.equal(r.exact, true);
});

test("the fewest plates, odd ones when they save one", () => {
  assert.equal(sideWords(platesFor(225, 45, "lb").counts), "45 + 45");
  assert.equal(sideWords(platesFor(155, 45, "lb").counts), "55");
  assert.equal(sideWords(platesFor(47, 45, "lb").counts), "1");
  assert.equal(sideWords(platesFor(100, 20, "kg").counts), "20 + 20");
  assert.equal(sideWords(platesFor(62.5, 20, "kg").counts), "20 + 1.25");
});

test("the bar alone, the nearest under when it can't be made, and nothing under the bar", () => {
  assert.deepEqual(platesFor(45, 45, "lb"), { counts: {}, total: 45, exact: true });
  const r = platesFor(46, 45, "lb");
  assert.equal(r.total, 45);
  assert.equal(r.exact, false);
  assert.equal(platesFor(40, 45, "lb"), null);
  assert.equal(platesFor("", 45, "lb"), null);
  assert.equal(sideWords(platesFor(50, 0, "lb").counts), "25");
});

test("totalOf counts both sides", () => {
  assert.equal(totalOf(45, { 45: 2, 2.5: 1 }), 230);
  assert.equal(totalOf(20, { 1.25: 1 }), 22.5);
});
