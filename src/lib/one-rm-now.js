import { brzycki, MAX_REPS } from "./fitness-tests.js";

/**
 * A client's 1RM now, not only the last one recorded (Glenn, 2 Jan 2027: "if you haven't worked out in a while, what
 * should be your 1RM at that point?", then "Yes build it"). Strength holds for the first weeks without a lift and then
 * slowly goes, so the latest 1RM in Fitness tests is taken down by the longest stretch without the exercise since it
 * was set:
 *
 *   under 3 weeks        all of it
 *   3 weeks to 3 months  90%
 *   3 to 6 months        85%
 *   6 to 12 months       80%
 *   over a year          too old to go by: test it again, or find the weight from the first sets back
 *
 * Typical figures from the research on time off, not exact ones; age and years of training change them, so they are
 * kept here, in one place. Once they train again, their recent sets count: the best 1RM worked out from a set of 10
 * reps or fewer in the last 8 weeks (as a logged session's estimated 1RM is, Brzycki's formula), when it is more. It
 * is worked out, never saved: Fitness tests keep only the 1RMs they set. Used for a load written as a share of the 1RM,
 * the level from their lifts and Next time after a break. Shared by the page and the server. Pure.
 */
export const KEPT_AFTER = [[21, 1], [91, 0.9], [182, 0.85], [366, 0.8]];
export const RECENT_DAYS = 56;

const dayMs = 86400000;
export const daysFrom = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / dayMs);

/** The share of a 1RM kept after this many days without the lift, or null past a year. */
export function keptAfter(days) {
  for (const [under, share] of KEPT_AFTER) if (days < under) return share;
  return null;
}

/** The longest stretch without the exercise, in days, from `from` to `today` through the days it was done. */
export function longestBreak(from, doneDays, today) {
  const days = [from, ...doneDays.filter(d => d > from && d <= today).sort(), today];
  let most = 0;
  for (let i = 1; i < days.length; i++) most = Math.max(most, daysFrom(days[i - 1], days[i]));
  return most;
}

/** The best 1RM worked out from the sets of the last 8 weeks: { kg, on } or null. `done` [{ doneOn, sets }]. */
export function recentBest(done, today) {
  let best = null;
  for (const d of done) {
    if (d.doneOn > today || daysFrom(d.doneOn, today) > RECENT_DAYS) continue;
    for (const s of d.sets || []) {
      if (!s || !(s.weightKg > 0) || !(s.reps >= 1) || s.reps > MAX_REPS) continue;
      const kg = brzycki(s.weightKg, s.reps);
      if (!best || kg > best.kg) best = { kg, on: d.doneOn };
    }
  }
  return best;
}

/**
 * The 1RM now for one exercise. `record`: the latest 1RM recorded, { kg, takenOn, … }; `done`: the days the
 * exercise was done since, with their sets. Returns the record with `kg` the 1RM now and `recordKg`, `away` (the
 * longest stretch without it, in days), `share` and, when the recent sets give more, `fromRecent` and `recentOn`;
 * or, over a year away and nothing since, `kg: null` and `tooOld`. Null with no record.
 */
export function oneRmNow(record, done, today) {
  if (!record?.kg || !record.takenOn) return null;
  const away = longestBreak(record.takenOn, done.map(d => d.doneOn), today);
  const share = keptAfter(away);
  const kept = share ? Math.round(record.kg * share * 100) / 100 : 0;
  const recent = recentBest(done, today);
  const base = { ...record, recordKg: record.kg, away, share };
  if (recent && recent.kg > kept) return { ...base, kg: recent.kg, fromRecent: true, recentOn: recent.on };
  if (!kept) return { ...base, kg: null, tooOld: true };
  return { ...base, kg: kept };
}

/** A stretch of days in words: "5 weeks", "4 months", "3 years". */
export function awayWords(days) {
  if (days < 63) { const w = Math.max(1, Math.floor(days / 7)); return `${w} week${w === 1 ? "" : "s"}`; }
  if (days < 730) { const m = Math.floor(days / 30.44); return `${m} months`; }
  return `${Math.floor(days / 365.25)} years`;
}
