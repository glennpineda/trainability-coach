/**
 * A client's goal with a date (Glenn, 1 Jan 2027, Studio's prompt "Coach: a goal with a date, in the client's words,
 * measured by the trainer"; its mock, Studio's docs/goal-with-a-date-mock.html). Pure, shared by the server (goals.js,
 * the summary Studio reads, Billy) and the page (the editor, Progress, the nudge in the log).
 *
 * A goal: `{ words, kind, exerciseId, exerciseName, targetKg, targetReps, targetSeconds, targetM, targetSessions,
 * start, lookBack, setOn }`, kept metric. Kinds:
 *   - "lift": an exercise, a weight and reps ("185 lb × 1");
 *   - "timed": an exercise, and a time, a distance or both ("5 km in 25:00", "plank 2:00");
 *   - "bodyweight": a weight, from the body measurements;
 *   - "sessions": logged sessions a week, over the last 4 weeks;
 *   - "words": nothing measured.
 *
 * Where the numbers come from: the logs, newest first, in workout-logs' shape (Coach's own, and Studio's session
 * numbers as logs, studio-numbers.js sessionsFrom). The best set counts as Studio's new bests do: heavier for at least
 * as many reps, or the same weight for more reps; without a weight, more reps, further or longer.
 */
import { doneExerciseId } from "./workout-log.js";

export const KINDS = ["lift", "timed", "bodyweight", "sessions", "words"];
export const KIND_LABELS = { lift: "A lift", timed: "A time or distance", bodyweight: "Body weight", sessions: "Sessions a week", words: "Just the words" };
export const WORDS_MAX = 200;
export const LOOK_BACK_WEEKS = 12;
const LB = 2.20462262;
const DAY = 864e5;

const dayMs = (d) => Date.parse(`${d}T12:00:00Z`);
export const daysBetween = (a, b) => Math.round((dayMs(b) - dayMs(a)) / DAY);
export const plusDays = (d, n) => new Date(dayMs(d) + n * DAY).toISOString().slice(0, 10);

/* A logged distance in metres: Coach's units (m, km, yd, mi), never calories. */
const METRES = { m: 1, km: 1000, yd: 0.9144, mi: 1609.344 };
function metresOf(entry, set) {
  if (set.distance == null || set.distance === "") return null;
  const unit = entry.planned?.unit || "m";
  return METRES[unit] ? Number(set.distance) * METRES[unit] : null;
}

/* Every working set of one exercise, oldest first: `{ day, kg, reps, seconds, m }`. */
export function setsOf(logs, exerciseId) {
  const out = [];
  for (const log of [...logs].reverse()) {
    for (const e of log.entries || []) {
      if (!e.done || doneExerciseId(e) !== exerciseId) continue;
      for (const s of e.sets || []) {
        if (s.warmup) continue;
        const one = { day: log.doneOn, kg: Number(s.weightKg) > 0 ? Number(s.weightKg) : null, reps: s.reps != null ? Number(s.reps) : null,
          seconds: s.seconds != null ? Number(s.seconds) : null, m: metresOf(e, s) };
        if (one.reps != null || one.seconds != null || one.m != null) out.push(one);
      }
    }
  }
  return out;
}

/** Sessions a week over the 4 weeks to `today`, to one place. */
export function perWeek(logs, today) {
  const from = plusDays(today, -27);
  const n = logs.filter(l => l.doneOn >= from && l.doneOn <= today).length;
  return Math.round((n / 4) * 10) / 10;
}

/** Whether lower is better: a time to cover a distance, or a body weight to come down to. */
export const lowerBetter = (g, start = g.start) =>
  (g.kind === "timed" && g.targetM != null && g.targetSeconds != null) || (g.kind === "bodyweight" && start?.value != null && g.targetKg < start.value);

/**
 * The client's best for the goal's measure, to `today`: `{ value, ...what shows it }` or null.
 * - lift: the heaviest weight lifted for at least the target's reps (`{ value: kg, kg, reps }`);
 * - timed: with a distance and a time, the quickest time over at least the distance; with a distance only, the
 *   furthest; with a time only, the longest (`{ value, seconds, m }`);
 * - bodyweight: the latest weight (`weights`: newest first, kg);
 * - sessions: sessions a week, the last 4 weeks.
 */
export function bestOf(g, { logs = [], weights = [], today }) {
  if (g.kind === "lift") {
    const need = g.targetReps || 1;
    let best = null;
    for (const s of setsOf(logs, g.exerciseId)) {
      if (s.kg == null || (s.reps || 0) < need || (today && s.day > today)) continue;
      if (!best || s.kg > best.kg || (s.kg === best.kg && s.reps > best.reps)) best = { value: s.kg, kg: s.kg, reps: s.reps, day: s.day };
    }
    return best;
  }
  if (g.kind === "timed") {
    let best = null;
    for (const s of setsOf(logs, g.exerciseId)) {
      if (today && s.day > today) continue;
      if (g.targetM != null && g.targetSeconds != null) {
        if (s.m == null || s.seconds == null || s.m < g.targetM - 0.5) continue;
        if (!best || s.seconds < best.value) best = { value: s.seconds, seconds: s.seconds, m: s.m, day: s.day };
      } else if (g.targetM != null) {
        if (s.m != null && (!best || s.m > best.value)) best = { value: s.m, m: s.m, seconds: s.seconds, day: s.day };
      } else if (s.seconds != null && (!best || s.seconds > best.value)) best = { value: s.seconds, seconds: s.seconds, day: s.day };
    }
    return best;
  }
  if (g.kind === "bodyweight") return weights.length ? { value: weights[0], kg: weights[0] } : null;
  if (g.kind === "sessions") return { value: perWeek(logs, today) };
  return null;
}

/** The goal's target as one number, in the measure's own terms (kg, seconds, metres or sessions). */
export function targetOf(g) {
  if (g.kind === "lift" || g.kind === "bodyweight") return g.targetKg;
  if (g.kind === "timed") return g.targetSeconds != null && g.targetM == null ? g.targetSeconds : g.targetM != null && g.targetSeconds == null ? g.targetM : g.targetSeconds;
  if (g.kind === "sessions") return g.targetSessions;
  return null;
}

/**
 * Where they stand, to `today`: `{ now, weeks, weeksIn, onTrack, reached, share }`.
 * onTrack: now at or past the straight line from the start to the target by the look-back date (past it counts,
 * lower or higher as the measure goes). share: how far from the start to the target now is, 0 to 1, for the bar.
 */
export function standing(g, { logs = [], weights = [], today }) {
  const weeks = Math.max(1, Math.round(daysBetween(g.setOn, g.lookBack) / 7));
  const weeksIn = Math.min(weeks, Math.max(0, Math.floor(daysBetween(g.setOn, today) / 7)));
  if (g.kind === "words") return { now: null, weeks, weeksIn, onTrack: null, reached: false, share: null };
  const now = bestOf(g, { logs, weights, today });
  const target = targetOf(g), start = g.start?.value ?? null;
  if (now == null || target == null) return { now, weeks, weeksIn, onTrack: null, reached: false, share: null };
  const low = lowerBetter(g);
  const reached = low ? now.value <= target : now.value >= target;
  let onTrack = reached, share = reached ? 1 : null;
  if (!reached && start != null && start !== target) {
    const total = Math.max(1, daysBetween(g.setOn, g.lookBack));
    const part = Math.min(1, Math.max(0, daysBetween(g.setOn, today) / total));
    const line = start + (target - start) * part;
    onTrack = low ? now.value <= line + 1e-9 : now.value >= line - 1e-9;
    share = Math.min(1, Math.max(0, (now.value - start) / (target - start)));
  } else if (!reached) onTrack = null;
  return { now, weeks, weeksIn, onTrack, reached, share };
}

/* Words for amounts, in the reader's units. */
export const kgText = (kg, units, unit = true) => {
  const v = units === "metric" ? Math.round(kg * 2) / 2 : Math.round(kg * LB);
  return unit ? `${v} ${units === "metric" ? "kg" : "lb"}` : String(v);
};
export const clockText = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
export const metresText = (m, units) => {
  if (units === "metric") return m >= 1000 ? `${Math.round(m / 100) / 10} km` : `${Math.round(m)} m`;
  return m >= 1609.344 / 2 ? `${Math.round((m / 1609.344) * 10) / 10} mi` : `${Math.round(m / 0.9144)} yd`;
};
const sessionsText = (n) => `${n} ${n === 1 ? "session" : "sessions"} a week`;

/** A best or a start, in words: "155 lb × 1", "25:40", "4.2 km", "178 lb", "2.5 sessions a week". */
export function valueText(g, v, units) {
  if (!v) return "";
  if (g.kind === "lift") return `${kgText(v.kg, units)} × ${v.reps}`;
  if (g.kind === "timed") return g.targetM != null && g.targetSeconds == null ? metresText(v.m, units) : clockText(v.seconds);
  if (g.kind === "bodyweight") return kgText(v.kg ?? v.value, units);
  if (g.kind === "sessions") return sessionsText(v.value);
  return "";
}

/** A number for the bar's ends: "155", "25:40", "4.2 km", "2.5". */
export function shortText(g, value, units) {
  if (value == null) return "";
  if (g.kind === "lift" || g.kind === "bodyweight") return kgText(value, units, false);
  if (g.kind === "timed") return g.targetM != null && g.targetSeconds == null ? metresText(value, units) : clockText(value);
  return String(value);
}

/** The target in words: "Deadlift 185 lb × 1", "5 km in 25:00", "Plank 2:00", "Body weight 170 lb", "3 sessions a week". */
export function targetText(g, units) {
  const name = g.exerciseName || "";
  if (g.kind === "lift") return `${name} ${kgText(g.targetKg, units)}${g.targetReps > 1 ? ` × ${g.targetReps}` : ""}`.trim();
  if (g.kind === "timed") {
    const parts = [g.targetM != null ? metresText(g.targetM, units) : null, g.targetSeconds != null ? clockText(g.targetSeconds) : null].filter(Boolean);
    return `${name} ${parts.join(" in ")}`.trim();
  }
  if (g.kind === "bodyweight") return `Body weight ${kgText(g.targetKg, units)}`;
  if (g.kind === "sessions") return sessionsText(g.targetSessions);
  return "";
}

/** "Mar 30", and "Mar 30, 2028" in another year than `today`. */
export function dateText(d, today) {
  const t = new Date(`${d}T12:00:00Z`);
  const s = t.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return today && d.slice(0, 4) !== today.slice(0, 4) ? `${s}, ${d.slice(0, 4)}` : s;
}

/**
 * The nudge when logging the goal's lift (the prompt's step 4): from the best so far to the target, in even steps over
 * the sessions left before the look-back date (their usual sessions a week, at least one), rounded to 5 lb or 2.5 kg,
 * never more than 10% above their best, never past the target. `{ kg, reps }` or null: not a lift goal, nothing to
 * start from, the target already reached, or the look-back date gone.
 */
export function nudgeOf(g, { best, perWeek: pw = 1, today, units = "imperial" }) {
  if (g.kind !== "lift" || !best || best.kg == null || !g.targetKg) return null;
  if (best.kg >= g.targetKg - 1e-9) return null;
  const daysLeft = daysBetween(today, g.lookBack);
  if (daysLeft < 0) return null;
  const sessionsLeft = Math.max(1, Math.round((daysLeft / 7) * Math.max(1, pw)));
  const raw = best.kg + (g.targetKg - best.kg) / sessionsLeft;
  /* In the reader's units, to the gym's step: at least one step up, no more than 10% up, no more than the target. */
  const toU = (kg) => (units === "metric" ? kg : kg * LB), fromU = (v) => (units === "metric" ? v : v / LB);
  const stepU = units === "metric" ? 2.5 : 5;
  const bestU = toU(best.kg), targetU = toU(g.targetKg);
  let v = Math.max(Math.ceil((bestU + 1e-6) / stepU) * stepU, Math.round(toU(raw) / stepU) * stepU);
  v = Math.min(v, Math.floor((bestU * 1.1 + 1e-6) / stepU) * stepU, Math.round(targetU / stepU) * stepU);
  if (v <= bestU + 1e-6) return null;
  return { kg: Math.round(fromU(v) * 1000) / 1000, reps: g.targetReps || 1 };
}
