/**
 * Making a day fit its planned time (Glenn, 1 Jan 2027: "if we've done this workout 3 times, compare the total time
 * taken and suggest if we need to decrease sets to meet the planned time (or increase planned time based on the
 * average total time calculated)"). Pure, so the server and the tests read it alike.
 */
import { sessionSeconds, setCount } from "./session-time.js";

export const TIMES_NEEDED = 3;   // the last three timed sessions of the day
export const OFF_BY = 10;        // minutes off the plan, on average, before the summary says anything
export const MIN_SETS = 2;       // an exercise keeps at least two sets

/** The average of the last timed sessions, and how far off the plan; null until there are three. */
export function timeCheck(minutesList, planned) {
  const last = (minutesList || []).filter(m => Number(m) > 0).slice(0, TIMES_NEEDED);
  if (last.length < TIMES_NEEDED || !planned) return null;
  const average = Math.round(last.reduce((n, m) => n + Number(m), 0) / last.length);
  return { last, average, planned, off: average - planned };
}

/** A set count written one lower: "4" is "3", "3–4" is "3" (the top of the range off). */
function oneFewer(sets) {
  const m = /^\s*(\d+)\s*(?:[–—-]|to)\s*(\d+)\s*$/.exec(String(sets || ""));
  if (m && Number(m[2]) > Number(m[1])) return String(Number(m[1]));
  const n = Number(String(sets || "").trim());
  return Number.isFinite(n) && n > MIN_SETS ? String(n - 1) : null;
}

/**
 * Sets to take off so it fits: the day's pace taken from how long it really took against how long its plan reads
 * (sessionSeconds), then a set off each group, from the last group back to the first, round and round, until the plan
 * would fit. Every exercise in a group loses one together, so the rounds stay even; none goes under MIN_SETS.
 * Answers [{ id, name, from, to }] and the minutes it would then take, or null when nothing can come off.
 */
export function setsToCut(exercises, { planned, average }) {
  const list = (exercises || []).map(e => ({ ...e }));
  const est = sessionSeconds(list);
  if (!est || average <= planned) return null;
  const pace = (average * 60) / est;
  const groups = [];
  for (let i = 0; i < list.length;) { let j = i + 1; while (j < list.length && list[j].superset) j++; groups.push(list.slice(i, j)); i = j; }
  const cut = new Map();
  const fits = () => sessionSeconds(list) * pace <= planned * 60;
  let changed = true;
  while (!fits() && changed) {
    changed = false;
    for (let g = groups.length - 1; g >= 0 && !fits(); g--) {
      const group = groups[g];
      if (group.some(e => !oneFewer(e.sets) || setCount(e) <= MIN_SETS)) continue;
      for (const e of group) {
        if (!cut.has(e.id)) cut.set(e.id, { id: e.id, name: e.name, from: String(e.sets) });
        e.sets = oneFewer(e.sets);
        cut.get(e.id).to = e.sets;
      }
      changed = true;
    }
  }
  if (!cut.size) return null;
  return { sets: [...cut.values()], minutes: Math.round((sessionSeconds(list) * pace) / 60), fits: fits() };
}
