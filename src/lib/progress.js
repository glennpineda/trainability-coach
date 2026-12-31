import { setsDone, doneExerciseId, doneExerciseName, minutesBetween } from "./workout-log.js";
import { brzycki, MAX_REPS } from "./fitness-tests.js";
import { oneRmText, topReps } from "./one-rm.js";
import { measureOf, shownText } from "./measures.js";

/*
 * Progress towards the client's goal, from their logged sessions and
 * measurements (workout logging, phase 2's rest; Glenn, 26 Dec 2026: "Logging:
 * progress", then "As recommended"): what is measured follows the goal of the
 * program.
 *
 * - Strength and power: each main lift's estimated 1RM, session by session
 *   (Brzycki's, from its best set of 10 reps or fewer, as Fitness tests and
 *   Next time work it out).
 * - Muscle size: hard sets for each muscle a week, over the last four weeks,
 *   against 10 to 20 (Glenn's pick; no Coach IQ principle says it yet).
 *   Every set done counts for the muscles the exercise mainly works.
 * - Fat loss and conditioning: the session load a week (effort, 1 to 10,
 *   times minutes: Foster's session RPE), with weight and waist from
 *   Measurements.
 * - General fitness, strength endurance and mobility: sessions a week, and
 *   the lifts' estimated 1RMs.
 *
 * Every card carries its own words; the client's trainer and the client on
 * /me read the same. Weights are kept in kg and shown in `units`.
 */

const DAY = 86400000;
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / DAY);
const shiftDays = (iso, n) => new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * DAY).toISOString().slice(0, 10);
/* The Monday of an ISO day's week. */
const mondayOf = (iso) => { const d = new Date(`${iso}T00:00:00Z`); return shiftDays(iso, -((d.getUTCDay() + 6) % 7)); };

export const SETS_LOW = 10;
export const SETS_HIGH = 20;
const WEEKS = 4;

/** "6 weeks", "10 days", "a week" */
export function spanText(days) {
  if (days < 7) return days === 1 ? "a day" : `${days} days`;
  if (days < 14) return days < 10 ? "a week" : `${days} days`;
  return `${Math.round(days / 7)} weeks`;
}

/** "Up 8% in 6 weeks", "Down 3% in 10 days", "About the same for 4 weeks". */
export function changeText(first, last, days) {
  if (!first) return "";
  const pct = Math.round(((last - first) / first) * 100);
  if (Math.abs(pct) < 2) return `About the same for ${spanText(days)}`;
  return `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% in ${spanText(days)}`;
}

/* An entry's sets as done, or as many as planned when ticked with nothing to count them by. */
function setCount(e) {
  if (!e.done) return 0;
  const sets = setsDone(e);
  if (sets.length) return sets.length;
  const planned = parseInt(String(e.planned?.sets || ""), 10);
  return Number.isFinite(planned) && planned > 0 ? planned : 0;
}

/** Each lift's estimated 1RM by day (kg, best of the day), lifts with two days or more, most logged first. */
export function liftTrends(logs) {
  const byLift = new Map();
  for (const log of logs) {
    for (const e of log.entries || []) {
      if (!e.done) continue;
      const id = doneExerciseId(e);
      if (!id) continue;
      const best = Math.max(0, ...setsDone(e).filter(s => !s.bodyweight && s.weightKg && s.reps && s.reps <= MAX_REPS).map(s => brzycki(s.weightKg, s.reps)));
      if (!best) continue;
      if (!byLift.has(id)) byLift.set(id, { id, name: doneExerciseName(e), days: new Map() });
      const days = byLift.get(id).days;
      days.set(log.doneOn, Math.max(days.get(log.doneOn) || 0, best));
    }
  }
  return [...byLift.values()]
    .map(l => ({ id: l.id, name: l.name, points: [...l.days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, value]) => ({ date, value: Math.round(value * 100) / 100 })) }))
    .filter(l => l.points.length >= 2)
    /* The most logged first; then the heaviest, the main lifts before the smaller ones. */
    .sort((a, b) => b.points.length - a.points.length || b.points[b.points.length - 1].value - a.points[a.points.length - 1].value || (a.name < b.name ? -1 : 1));
}

function liftsCard(logs, units, most = 6) {
  const lifts = liftTrends(logs).slice(0, most).map(l => {
    const first = l.points[0], last = l.points[l.points.length - 1];
    const days = daysBetween(first.date, last.date);
    return { ...l, verdict: `${oneRmText(first.value, units)} → ${oneRmText(last.value, units)}: ${changeText(first.value, last.value, days).replace(/^./, c => c.toLowerCase())}`,
      line: `${l.name} ${oneRmText(first.value, units)} → ${oneRmText(last.value, units)} in ${spanText(days)}` };
  });
  if (!lifts.length) return null;
  return { kind: "lifts", title: "Estimated 1RM", lifts,
    about: "From the best set of 10 reps or fewer in each session, as Fitness tests works it out." };
}

/** Hard sets for each muscle a week over the last four weeks (or since the first session, if sooner). */
export function setsPerMuscle(logs, primaryOf, today) {
  const from = shiftDays(today, -WEEKS * 7 + 1);
  const recent = logs.filter(l => l.doneOn >= from && l.doneOn <= today);
  if (!recent.length) return null;
  const oldest = recent.reduce((a, l) => (l.doneOn < a ? l.doneOn : a), today);
  const weeks = Math.min(WEEKS, Math.max(1, Math.ceil((daysBetween(oldest, today) + 1) / 7)));
  const sets = new Map();
  for (const log of recent) {
    for (const e of log.entries || []) {
      const n = setCount(e);
      if (!n) continue;
      for (const m of primaryOf(doneExerciseId(e)) || []) sets.set(m, (sets.get(m) || 0) + n);
    }
  }
  const rows = [...sets].map(([muscle, n]) => {
    const a = Math.round((n / weeks) * 10) / 10;
    return { muscle, label: muscle.charAt(0).toUpperCase() + muscle.slice(1), sets: a, verdict: a < SETS_LOW ? "under" : a > SETS_HIGH ? "over" : "in" };
  }).sort((x, y) => y.sets - x.sets);
  return rows.length ? { weeks, rows } : null;
}

const setsWords = (n) => `${n % 1 ? n.toFixed(1) : n} ${n === 1 ? "set" : "sets"}`;

function musclesCard(logs, primaryOf, today) {
  const s = setsPerMuscle(logs, primaryOf, today);
  if (!s) return null;
  const under = s.rows.filter(r => r.verdict === "under").length;
  return { kind: "muscles", title: "Hard sets a week", low: SETS_LOW, high: SETS_HIGH, weeks: s.weeks,
    rows: s.rows.map(r => ({ ...r, text: `${setsWords(r.sets)} a week${r.verdict === "under" ? `, under ${SETS_LOW}` : r.verdict === "over" ? `, over ${SETS_HIGH}` : ""}` })),
    about: `Each set done, for the muscles an exercise mainly works, over ${s.weeks === 1 ? "the last week" : `the last ${s.weeks} weeks`}. ${SETS_LOW} to ${SETS_HIGH} a week builds muscle for most people.`,
    line: `Hard sets a week: ${s.rows.slice(0, 4).map(r => `${r.label} ${r.sets % 1 ? r.sets.toFixed(1) : r.sets}`).join(", ")}${under ? ` (${under} ${under === 1 ? "muscle" : "muscles"} under ${SETS_LOW})` : ""}` };
}

/** How long a session took: its start and end, else what the plan said. */
export const minutesOf = (log) => minutesBetween(log.details?.start, log.details?.end) || log.details?.plannedMinutes || null;

/** Effort × minutes for each week with a rated session, oldest first: [{ date (its Monday), value }]. */
export function weeklyLoad(logs, today, weeks = 8) {
  const from = mondayOf(shiftDays(today, -(weeks - 1) * 7));
  const by = new Map();
  for (const l of logs) {
    if (l.doneOn < from || l.doneOn > today || !l.details?.effort) continue;
    const m = minutesOf(l);
    if (!m) continue;
    const w = mondayOf(l.doneOn);
    by.set(w, (by.get(w) || 0) + l.details.effort * m);
  }
  return [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, value]) => ({ date, value }));
}

function loadCard(logs, today) {
  const points = weeklyLoad(logs, today);
  if (points.length < 2) return null;
  const sum = (from, to) => points.filter(p => p.date >= from && p.date <= to).reduce((n, p) => n + p.value, 0);
  const lastFrom = mondayOf(shiftDays(today, -(WEEKS - 1) * 7));
  const recent = Math.round(sum(lastFrom, today) / WEEKS);
  const before = Math.round(sum(mondayOf(shiftDays(lastFrom, -WEEKS * 7)), shiftDays(lastFrom, -1)) / WEEKS);
  const pct = before ? Math.round(((recent - before) / before) * 100) : null;
  const vs = pct == null ? "" : Math.abs(pct) < 5 ? ", about the same as the 4 weeks before" : `, ${pct > 0 ? "up" : "down"} ${Math.abs(pct)}% on the 4 weeks before`;
  return { kind: "load", title: "Session load", points,
    verdict: `About ${recent} a week over the last 4 weeks${vs}.`,
    about: "Each session's effort (1 to 10) times its minutes, added up for the week.",
    line: `Session load about ${recent} a week${pct == null || Math.abs(pct) < 5 ? "" : `, ${pct > 0 ? "up" : "down"} ${Math.abs(pct)}%`}` };
}

/** A measurement over time, oldest first, from Measurements' sets (newest first). */
function measureCard(sets, key, units, today) {
  const m = measureOf(key);
  const points = sets.filter(s => s.values?.[key] != null).map(s => ({ date: s.takenOn, value: s.values[key] })).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (points.length < 2) return null;
  /* The last 12 weeks, as a goal's progress is read; older ones stay on Measurements. */
  const from = shiftDays(today, -84);
  const shown = points.filter(p => p.date >= from).length >= 2 ? points.filter(p => p.date >= from) : points.slice(-2);
  const first = shown[0], last = shown[shown.length - 1];
  const diff = last.value - first.value;
  const days = daysBetween(first.date, last.date);
  const change = Math.abs(diff) < (m.kind === "mass" ? 0.25 : 0.5) ? `about the same for ${spanText(days)}` : `${diff < 0 ? "down" : "up"} ${shownText(m, Math.abs(diff), units)} over ${spanText(days)}`;
  return { kind: "measure", key, title: m.label, mass: m.kind === "mass", points: shown,
    verdict: `${shownText(m, first.value, units)} → ${shownText(m, last.value, units)}: ${change}.`,
    line: `${m.label} ${change}` };
}

function sessionsCard(logs, today) {
  const from = shiftDays(today, -WEEKS * 7 + 1);
  const n = logs.filter(l => l.doneOn >= from && l.doneOn <= today).length;
  const a = Math.round((n / WEEKS) * 10) / 10;
  const words = `${a % 1 ? a.toFixed(1) : a} ${a === 1 ? "session" : "sessions"} a week`;
  return { kind: "sessions", title: "Sessions", perWeek: a,
    verdict: n ? `${words} over the last 4 weeks (${n} logged).` : "None logged in the last 4 weeks.",
    line: n ? words : "No sessions in the last 4 weeks" };
}

const GROUPS = { strength: "strength", power: "strength", muscle: "muscle", "fat-loss": "conditioning", endurance: "general", general: "general", mobility: "general" };

/**
 * `logs`: newest first, any trainer's and Studio's ({ doneOn, entries, details }).
 * `measurements`: Measurements' sets, newest first. `primaryOf(exerciseId)`: the muscles it mainly works.
 * Null when there is nothing to show yet; else { goal, cards, line }.
 */
export function progressOf({ goal = "general", logs = [], measurements = [], primaryOf = () => [], units = "imperial", today }) {
  const group = GROUPS[goal] || "general";
  const cards = [];
  if (group === "strength") cards.push(liftsCard(logs, units));
  if (group === "muscle") cards.push(musclesCard(logs, primaryOf, today), liftsCard(logs, units, 3));
  if (group === "conditioning") cards.push(loadCard(logs, today), measureCard(measurements, "weight", units, today), measureCard(measurements, "waist", units, today));
  if (group === "general") cards.push(sessionsCard(logs, today), liftsCard(logs, units, 3));
  const shown = cards.filter(Boolean);
  if (!shown.length || (shown.length === 1 && shown[0].kind === "sessions" && !shown[0].perWeek)) return null;
  /* The designer's one line: the goal's own measure first. */
  const lead = shown[0];
  const line = lead.kind === "lifts" ? lead.lifts.slice(0, 2).map(l => l.line).join(" · ")
    : [lead.line, shown[1]?.kind === "measure" ? shown[1].line : group === "general" && shown[1]?.kind === "lifts" ? shown[1].lifts[0].line : ""].filter(Boolean).join(" · ");
  return { goal, cards: shown, line };
}

/* ------------------------------------------------- the next block */

/*
 * When most main lifts have stalled (Glenn: "Note + Next block"): a new
 * program from this one with the next rep scheme, from Planning over time
 * (periodization.md): waves, alternating a block of more volume with a
 * block of heavier work, "avoids the stall that comes from doing one thing
 * too long".
 */
/* Only the reps change, and the weight with them; the sets stay as they are,
   so a heavier block is less work, not more ("volume falls and intensity
   rises"), and Coach IQ's sets check isn't tipped over by it. */
const SCHEMES = {
  strength: { heavy: "3–5", volume: "6–8", split: 5 },
  muscle: { heavy: "6–8", volume: "10–12", split: 8 },
  general: { heavy: "6–8", volume: "10–12", split: 8 },
  conditioning: { heavy: "8–10", volume: "12–15", split: 10 },
};

/** The next block's reps for a lift now at `reps`: heavier after volume, more volume after heavy. */
export function nextScheme(goal, reps) {
  const s = SCHEMES[GROUPS[goal] || "general"] || SCHEMES.general;
  const top = topReps(reps);
  const heavier = top == null || top > s.split;
  return { reps: heavier ? s.heavy : s.volume, heavier };
}

/** "Day A, block 2" → "…, block 3"; "Strength" → "Strength, block 2". */
export function nextBlockName(name) {
  const m = /^(.*), block (\d+)$/.exec(String(name || ""));
  return (m ? `${m[1]}, block ${Number(m[2]) + 1}` : `${name}, block 2`).slice(0, 120);
}

/** "Back squat, bench press and row" */
export function namesText(names) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
