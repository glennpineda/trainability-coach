import { test } from "node:test";
import assert from "node:assert/strict";
import { regrouped } from "../server/programs.js";

/* "+" before an id: with the one above (in a superset or giant set with it). */
const rows = (s) => s.split(" ").map(t => ({ id: t.replace("+", ""), superset: t.startsWith("+") ? 1 : 0 }));
const move = (was, order, moved) => {
  const before = rows(was);
  const after = order.split(" ").map(id => before.find(r => r.id === id));
  const links = regrouped(before, after, moved);
  return after.map(r => (links.get(r.id) ? "+" : "") + r.id).join(" ");
};

test("moved to the top of its giant set, it stays in it (Glenn, 30 Dec 2026)", () => {
  assert.equal(move("x a +b +dip y", "x dip a b y", "dip"), "x dip +a +b y");
  assert.equal(move("x a +b +c y", "x a c b y", "c"), "x a +c +b y");
});

test("moved out of a group, it stands alone, and the rest stay together", () => {
  assert.equal(move("x a +b +c y", "c x a b y", "c"), "c x a +b y");
  assert.equal(move("x a +b y", "a x b y", "a"), "a x b y");
  assert.equal(move("x a +b +c y", "x b +c y a".replace("+", ""), "a"), "x b +c y a");
});

test("dropped between two of another group, it joins it; beside one, it doesn't", () => {
  assert.equal(move("x a +b y", "a x b y", "x"), "a +x +b y");
  assert.equal(move("x a +b y", "a b x y", "x"), "a +b x y");
});
