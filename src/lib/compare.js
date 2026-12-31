import { setsDone, doneExerciseId, minutesBetween } from "./workout-log.js";

/*
 * A session against the earlier ones of the same workout, and an exercise against its last time, for the
 * Workout done summary (Glenn, 31 Dec 2026: "once we have multiple sessions of the same workouts or exercises, it
 * would be good to compare them there on the summary as well"). Shared by the page and the server. Pure.
 */

/** One entry's working sets in numbers: { sets, reps, seconds, topKg, bw }. Ticked as planned counts its plan. */
export function entryTotals(entry) {
  if (!entry?.done) return { sets: 0, reps: 0, seconds: 0, topKg: 0, bw: false };
  const work = entry.sets?.length ? entry.sets.filter(s => !s.warmup) : setsDone(entry);
  return {
    sets: work.length,
    reps: work.reduce((t, s) => t + (s.reps || 0), 0),
    seconds: work.reduce((t, s) => t + (s.seconds || 0), 0),
    topKg: Math.max(0, ...work.filter(s => !s.bodyweight).map(s => s.weightKg || 0)),
    bw: work.some(s => s.bodyweight),
  };
}

/** A logged session in numbers: { id, doneOn, minutes, sets, reps, volumeKg, done, total }. */
export function sessionTotals(log) {
  const work = log.entries.flatMap(e => (e.done ? (e.sets?.length ? e.sets.filter(s => !s.warmup) : setsDone(e)) : []));
  return {
    id: log.id, doneOn: log.doneOn,
    minutes: minutesBetween(log.details?.start, log.details?.end) || null,
    sets: work.length,
    reps: work.reduce((t, s) => t + (s.reps || 0), 0),
    volumeKg: Math.round(work.reduce((t, s) => t + (!s.bodyweight && s.reps && s.weightKg ? s.reps * s.weightKg : 0), 0)),
    done: log.details?.marked ? log.entries.length : log.entries.filter(e => e.done).length,
    total: log.entries.length,
  };
}

/**
 * What changed on one exercise since its last time, the first that differs of: the heaviest weight, the working
 * sets, the reps, the seconds held. { kind: "weight" | "sets" | "reps" | "seconds" | "same", by, dir: 1 | -1 | 0 },
 * `by` always positive (kg for a weight); null when either wasn't done.
 */
export function exerciseChange(now, before) {
  if (!now?.done || !before?.done) return null;
  const a = entryTotals(now), b = entryTotals(before);
  if (!a.sets || !b.sets) return null;
  const tests = [["weight", a.topKg, b.topKg, 0.01], ["sets", a.sets, b.sets, 0], ["reps", a.reps, b.reps, 0], ["seconds", a.seconds, b.seconds, 0]];
  for (const [kind, x, y, slack] of tests) {
    if (kind === "weight" && (!x || !y)) continue;
    if (Math.abs(x - y) > slack) return { kind, by: Math.round(Math.abs(x - y) * 100) / 100, dir: x > y ? 1 : -1 };
  }
  return { kind: "same", by: 0, dir: 0 };
}

/**
 * From a client's sessions (newest first, as logsOf), what came before `log`: the same workout's earlier
 * sessions (up to `most`, newest first, in sessionTotals) and each exercise's last entry before it
 * (exercise id → { doneOn, entry }). A session marked as done has no sets to compare.
 */
export function earlierThan(logs, log, { most = 3 } = {}) {
  const at = logs.findIndex(l => l.id === log.id);
  const before = (at < 0 ? logs.filter(l => l.doneOn < log.doneOn) : logs.slice(at + 1)).filter(l => !l.details?.marked);
  const sessions = before.filter(l => l.dayId && l.dayId === log.dayId).slice(0, most).map(sessionTotals);
  const byExercise = new Map();
  for (const l of before) {
    for (const e of l.entries) {
      const id = e.done ? doneExerciseId(e) : null;
      if (id && !byExercise.has(id)) byExercise.set(id, { doneOn: l.doneOn, entry: e });
    }
  }
  return { sessions, byExercise };
}
