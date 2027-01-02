import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

/* Sessions saved with no signal (src/lib/log-outbox.js; Ideas scout, 2 Jan 2027, idea 6), on a stand-in phone. */
const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
globalThis.dispatchEvent = () => true;
const box = await import("../src/lib/log-outbox.js");

beforeEach(() => mem.clear());
const item = (mark, owner = "me:cli1", extra = {}) => ({ owner, self: true, method: "POST", path: "/me/sessions", body: { mark }, dayName: "Day 1: Legs", who: "", ...extra });
const noSignal = () => { throw new TypeError("Failed to fetch"); };

test("kept for the account that saved it, once a mark, gone after 7 days", () => {
  assert.ok(box.keep(item("aaaaaaaaaaaa")));
  assert.ok(box.keep(item("aaaaaaaaaaaa")));
  assert.ok(box.keep(item("bbbbbbbbbbbb", "app:usr1")));
  assert.equal(box.waitingFor("me:cli1").length, 1);
  assert.equal(box.waitingFor("app:usr1").length, 1);
  assert.equal(box.waitingFor("me:cli2").length, 0);
  assert.equal(box.readAll(Date.now() + box.KEEP_MS + 1000).length, 0);
  assert.match(box.newMark(), /^[a-z0-9]{12,40}$/);
});

test("sent oldest first; no signal stops and keeps it; a refusal is kept with why", async () => {
  box.keep(item("aaaaaaaaaaaa"), Date.now() - 2000);
  box.keep(item("bbbbbbbbbbbb"), Date.now() - 1000);
  let r = await box.sendWaiting("me:cli1", noSignal);
  assert.deepEqual(r, { sent: 0, signedOut: false });
  assert.equal(box.waitingFor("me:cli1")[0].tries, 1);
  const got = [];
  r = await box.sendWaiting("me:cli1", async (m, p, b) => { got.push(b.mark); if (b.mark === "bbbbbbbbbbbb") throw Object.assign(new Error("That program is no longer there."), { status: 404 }); return { ok: true }; });
  assert.deepEqual(got, ["aaaaaaaaaaaa", "bbbbbbbbbbbb"]);
  assert.equal(r.sent, 1);
  const left = box.waitingFor("me:cli1");
  assert.equal(left.length, 1);
  assert.equal(left[0].refused, "That program is no longer there.");
  /* A refused one isn't sent again; Discard drops it. */
  r = await box.sendWaiting("me:cli1", async () => { throw new Error("not called"); });
  assert.equal(r.sent, 0);
  box.drop("bbbbbbbbbbbb");
  assert.equal(box.waitingFor("me:cli1").length, 0);
});

test("a 401 stops until they sign in; the owner is set per side", async () => {
  box.keep(item("aaaaaaaaaaaa"));
  const r = await box.sendWaiting("me:cli1", async () => { throw Object.assign(new Error("Sign in"), { status: 401 }); });
  assert.equal(r.signedOut, true);
  assert.equal(box.waitingFor("me:cli1").length, 1);
  box.setOwner(true, "cli9"); box.setOwner(false, "usr9");
  assert.equal(box.ownerOf(true), "me:cli9");
  assert.equal(box.ownerOf(false), "app:usr9");
  box.setOwner(false, null);
  assert.equal(box.ownerOf(false), null);
  assert.equal(box.isNoSignal(new TypeError("Failed to fetch")), true);
  assert.equal(box.isNoSignal({ status: 400 }), false);
});
