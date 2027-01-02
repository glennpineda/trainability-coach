/**
 * Plates on a barbell (Ideas scout idea 8; Glenn, 29 Dec 2026: "a weight calculator with this dialog as well standard
 * weight for a barbell (with no plates), +1/2.5/5/10/15/25/35/45/55 lb plates (and kg equivalent)"). Each lb plate's
 * kg match is the kg plate gyms have (a 45 lb plate is 20.4 kg; the kg plate is 20), so a kg total is a real kg
 * total. Pure: the Plates sheet (src/programs/Plates.jsx) and test/plates.test.mjs.
 */
export const PLATES = {
  lb: [55, 45, 35, 25, 15, 10, 5, 2.5, 1],
  kg: [25, 20, 15, 10, 7.5, 5, 2.5, 1.25, 0.5],
};
/* The plates nearly every gym has; the others are used only when they save a plate. */
const USUAL = { lb: new Set([45, 25, 10, 5, 2.5, 1]), kg: new Set([20, 10, 5, 2.5, 1.25, 0.5]) };
/* An Olympic bar, a women's bar, a technique bar, and none. */
export const BARS = { lb: [45, 35, 15, 0], kg: [20, 15, 7, 0] };
/* The plates' smallest step a side, so the sums are whole numbers. */
const STEP = { lb: 0.5, kg: 0.25 };
const MAX_SIDE = { lb: 600, kg: 300 };

/** The other unit's plate that matches one: 45 (lb) → 20 (kg). */
export const plateMatch = (plate, unit) => {
  const i = PLATES[unit].indexOf(plate);
  return i < 0 ? null : PLATES[unit === "lb" ? "kg" : "lb"][i];
};

/** The total of a bar and its plates, each plate counted on both sides: { 45: 1, 25: 1 } on a 45 lb bar → 185. */
export const totalOf = (bar, counts) => Math.round((bar + 2 * Object.entries(counts).reduce((t, [p, n]) => t + Number(p) * n, 0)) * 100) / 100;

/**
 * The plates for each side to make `total` on `bar`: the fewest plates, the usual ones where it ties, and, when the
 * total can't be made, the nearest under it. → { counts: { 45: 1, 25: 1 }, total, exact } or null under the bar.
 */
export function platesFor(total, bar, unit) {
  const want = Number(total);
  if (!Number.isFinite(want) || want < bar) return null;
  const step = STEP[unit];
  const side = Math.min(Math.floor(((want - bar) / 2) / step + 1e-9), MAX_SIDE[unit] / step);
  const plates = PLATES[unit].map(p => ({ p, u: Math.round(p / step), cost: USUAL[unit].has(p) ? 100 : 101 }));
  /* best[n] = the cheapest way to make n steps: its cost and the plate added last. */
  const cost = new Array(side + 1).fill(Infinity), last = new Array(side + 1).fill(null);
  cost[0] = 0;
  for (let n = 1; n <= side; n++) {
    for (const x of plates) {
      if (x.u <= n && cost[n - x.u] + x.cost < cost[n]) { cost[n] = cost[n - x.u] + x.cost; last[n] = x; }
    }
  }
  let n = side;
  while (n > 0 && cost[n] === Infinity) n--;
  const counts = {};
  for (let m = n; m > 0; m -= last[m].u) counts[last[m].p] = (counts[last[m].p] || 0) + 1;
  const made = totalOf(bar, counts);
  return { counts, total: made, exact: Math.abs(made - want) < 1e-6 };
}

/** "45 + 25" (largest first), or "" for none. */
export const sideWords = (counts) => Object.keys(counts).map(Number).sort((a, b) => b - a)
  .flatMap(p => Array(counts[p]).fill(String(p))).join(" + ");

/** A weight as the boxes show it: 2 decimals at most, no trailing zeros. */
export const weightShown = (v) => String(Math.round(v * 100) / 100);

/* The plates last used for each total, on this phone (Glenn, 2 Jan 2027: "is there a way to remember the plates we
   enter? The screenshot says 1x55 and 1x10 when it's actually 1x45 and 2x10"): the fewest plates is only a guess at
   how a weight was loaded, so the way it was loaded last is kept, by unit and total ("lb|175" → the bar and counts), and
   shown when the sheet opens on that weight again, for any set or exercise. The 40 newest are kept. */
const LOADS_KEY = "coach-plates-loads";
const store = () => (typeof localStorage === "undefined" ? null : localStorage);
const loadsKept = () => { try { return JSON.parse(store()?.getItem(LOADS_KEY) || "{}") || {}; } catch { return {}; } };
const loadKey = (unit, total) => `${unit}|${Math.round(Number(total) * 100) / 100}`;
export function loadFor(unit, total) {
  const k = loadsKept()[loadKey(unit, total)];
  if (!k || !BARS[unit].includes(k.bar) || typeof k.counts !== "object") return null;
  const counts = Object.fromEntries(Object.entries(k.counts).filter(([p, c]) => PLATES[unit].includes(Number(p)) && c > 0));
  return Math.abs(totalOf(k.bar, counts) - Number(total)) < 0.01 ? { bar: k.bar, counts } : null;
}
export function keepLoad(unit, bar, counts) {
  const total = totalOf(bar, counts);
  if (!(total > 0)) return;
  try {
    const all = loadsKept(); const k = loadKey(unit, total);
    delete all[k]; all[k] = { bar, counts };
    const keys = Object.keys(all); for (const old of keys.slice(0, Math.max(0, keys.length - 40))) delete all[old];
    store()?.setItem(LOADS_KEY, JSON.stringify(all));
  } catch { /* not kept */ }
}
