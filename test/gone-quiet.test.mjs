import { test } from "node:test";
import assert from "node:assert/strict";
import { goneQuiet, QUIET_DAYS, RED_DAYS } from "../src/lib/gone-quiet.js";

/* Gone quiet (Ideas scout idea 4; Studio's Stopped training: 14 days, red at 28), as At a glance works it out. */
const today = "2026-12-28";
const program = { createdAt: "2026-10-01T10:00:00.000Z" };
const c = (x = {}) => ({ id: "cli1", since: "2026-09-01", ...x });

test("Studio's numbers", () => { assert.equal(QUIET_DAYS, 14); assert.equal(RED_DAYS, 28); });

test("no program, archived, their own record or muted: never", () => {
  assert.equal(goneQuiet(c(), null, today), null);
  assert.equal(goneQuiet(c({ archived: true }), program, today), null);
  assert.equal(goneQuiet(c({ self: true }), program, today), null);
  assert.equal(goneQuiet(c({ muted: ["quiet"] }), program, today), null);
});

test("two weeks since the last session logged in Coach, by anyone", () => {
  assert.equal(goneQuiet(c({ lastLoggedOn: "2026-12-15" }), program, today), null, "13 days");
  const q = goneQuiet(c({ lastLoggedOn: "2026-12-14" }), program, today);
  assert.deepEqual(q, { days: 14, late: false, last: "2026-12-14", note: "2 weeks · last Dec 14" });
  const red = goneQuiet(c({ lastLoggedOn: "2026-11-24" }), program, today);
  assert.equal(red.late, true);
  assert.equal(red.note, "4 weeks · last Nov 24");
});

test("a Studio session counts, numbers written or not", () => {
  assert.equal(goneQuiet(c({ lastLoggedOn: "2026-11-01", lastSessionOn: "2026-12-20" }), program, today), null);
  assert.equal(goneQuiet(c({ lastLoggedOn: "2026-11-01", lastSessionOn: "2026-12-07" }), program, today).note, "3 weeks · last Dec 7");
});

test("a new program or a new client gets its two weeks", () => {
  assert.equal(goneQuiet(c({ lastLoggedOn: "2026-10-01" }), { createdAt: "2026-12-20T09:00:00Z" }, today), null);
  assert.equal(goneQuiet(c({ since: "2026-12-20" }), program, today), null);
  const never = goneQuiet(c(), { createdAt: "2026-12-07T09:00:00Z" }, today);
  assert.deepEqual(never, { days: 21, late: false, last: null, note: "3 weeks · nothing logged yet" });
});
