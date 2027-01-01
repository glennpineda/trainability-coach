import { test } from "node:test";
import assert from "node:assert/strict";
import { clockOf, digitsOfTime, secondsOfDigits } from "../src/lib/padkeys.js";

test("the number pad's time: shown as min:sec, typed from the right", () => {
  assert.equal(clockOf(45), "0:45");
  assert.equal(clockOf(90), "1:30");
  assert.equal(clockOf(""), "0:00");
  assert.equal(secondsOfDigits("4"), "4");
  assert.equal(secondsOfDigits("45"), "45");
  assert.equal(secondsOfDigits("130"), "90");
  assert.equal(secondsOfDigits("200"), "120");
  assert.equal(secondsOfDigits("90"), "90");
  assert.equal(secondsOfDigits(""), "");
  assert.equal(digitsOfTime(90), "130");
  assert.equal(digitsOfTime("45"), "45");
  assert.equal(digitsOfTime(""), "");
  for (const s of [5, 45, 60, 90, 125, 600]) assert.equal(secondsOfDigits(digitsOfTime(s)), String(s));
});
