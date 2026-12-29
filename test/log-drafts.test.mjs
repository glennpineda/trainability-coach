import test from "node:test";
import assert from "node:assert/strict";

/* A phone's localStorage, for lib/log-drafts.js (idea 2, 29 Dec 2026: a session log kept a day as it's typed). */
const mem = new Map();
globalThis.window = { localStorage: {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; },
} };
const { draftKey, readDraft, writeDraft, dropDraft, dropDrafts, draftSummary, sinceWords, KEEP_MS } = await import("../src/lib/log-drafts.js");

test("kept as typed, offered back within a day, forgotten after", () => {
  mem.clear();
  const k = draftKey({ programId: "prg1", dayId: "d1" });
  assert.equal(k, "cx-log:trainer:prg1:d1:new");
  assert.notEqual(draftKey({ programId: "prg1", dayId: "d1", self: true }), k, "the client's own log apart from the trainer's");
  assert.notEqual(draftKey({ programId: "prg1", dayId: "d1", existingId: "log9" }), k, "changing a saved one apart from a new one");
  const t0 = Date.parse("2026-12-29T17:42:00Z");
  writeDraft(k, { note: "a" }, t0);
  writeDraft(k, { note: "ab" }, t0 + 60000);
  assert.deepEqual(readDraft(k, t0 + 120000), { since: t0, at: t0 + 60000, data: { note: "ab" } }, "since the first keep");
  assert.equal(readDraft(k, t0 + 60000 + KEEP_MS + 1), null, "a day on: forgotten");
  assert.equal(mem.has(k), false);
});

test("dropped one by one, all at logging out, or only the old ones", () => {
  mem.clear();
  const now = Date.now();
  writeDraft("cx-log:me:p:d:new", { x: 1 }, now);
  writeDraft("cx-log:trainer:p:d:new", { x: 1 }, now - KEEP_MS - 5);
  mem.set("coach-look", "kept");
  dropDrafts({ oldOnly: true, now });
  assert.deepEqual([...mem.keys()].sort(), ["coach-look", "cx-log:me:p:d:new"]);
  dropDraft("cx-log:me:p:d:new");
  assert.equal(mem.has("cx-log:me:p:d:new"), false);
  writeDraft("cx-log:me:p:d:new", { x: 1 }, now);
  dropDrafts();
  assert.deepEqual([...mem.keys()], ["coach-look"], "logging out leaves nothing of a log, and nothing else touched");
});

test("what was written, said plainly", () => {
  const row = (peId, extra = {}) => ({ peId, done: true, note: "", sets: [{ reps: "" }], pain: null, ...extra });
  const fresh = { note: "", details: { effort: null }, rows: [row("a"), row("b"), row("c")] };
  const kept = { note: "", details: { effort: null }, rows: [row("a", { sets: [{ reps: "8" }] }), row("b", { done: false }), row("c")] };
  assert.equal(draftSummary(kept, fresh), "2 of 3 exercises written");
  assert.equal(draftSummary({ ...fresh, note: "tired" }, fresh), "a note on the session", "no exercise touched: not said");
  assert.equal(draftSummary({ ...fresh, doneOn: "2026-12-28" }, fresh), "the day or a time changed");
  kept.rows[2] = row("c", { pain: { joints: ["knee"], level: 3 } });
  kept.note = "tired";
  assert.equal(draftSummary(kept, fresh), "3 of 3 exercises written, a note on the session, and a note about pain");
  const at = new Date(2026, 11, 29, 9, 42).getTime();
  assert.equal(sinceWords(at, new Date(2026, 11, 29, 10, 0).getTime()), "at 9:42 AM");
  assert.equal(sinceWords(at, new Date(2026, 11, 30, 8, 0).getTime()), "yesterday at 9:42 AM");
});
