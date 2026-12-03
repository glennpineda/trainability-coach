import { brzycki, MAX_REPS } from "../src/lib/fitness-tests.js";
import { exerciseById } from "./library.js";

/**
 * Numbers from Studio's sessions (Studio build 3.1.6909; Glenn, 3 Dec 2026:
 * "All four, and mark prompt 7 replaced"). Studio's trainers write down each
 * set on a Studio session; Coach reads them with the trainer's own Studio
 * sign-in (GET /api/clients/:id/session-numbers), one row a set:
 * { id (snm…), appointmentId, clientId, trainerId, day, exerciseId (exr… or
 * null), name, set, weightKg, reps, seconds, distanceM, calories, perSide },
 * kept metric. Only Studio's clients have them.
 *
 * Shown read-only and marked "from sessions", never copied into Coach's own
 * records: each Studio session becomes a log in the shape of Coach's own
 * (workout-logs.js), with `fromSessions: true`, so the client's sessions, the
 * lift charts, Last time and Coach IQ's next time read it as they read
 * Coach's; a 1RM worked out from it is used, not kept. Pure.
 */

/* What a row counts: reps, a time, a distance or calories. */
function measureOf(rows) {
  if (rows.some(r => r.reps != null)) return { measure: "reps" };
  if (rows.some(r => r.seconds != null)) return { measure: "time" };
  if (rows.some(r => r.distanceM != null)) return { measure: "distance", unit: "m" };
  if (rows.some(r => r.calories != null)) return { measure: "distance", unit: "cal" };
  return { measure: "reps" };
}

/* A distance in the trainer's units: metres, or yards. */
const distanceIn = (m, units) => (units === "metric" ? Math.round(m) : Math.round(m / 0.9144));

/**
 * Studio's rows (oldest first) as logs, newest first. `ids` maps a typed
 * name (as Studio sent it) to the exercise Coach matched it to, if any.
 */
export function sessionsFrom(rows, { units = "imperial", ids = new Map() } = {}) {
  const byAppt = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r?.appointmentId || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.day || ""))) continue;
    if (!byAppt.has(r.appointmentId)) byAppt.set(r.appointmentId, { day: r.day, clientId: r.clientId, trainerId: r.trainerId, rows: [] });
    byAppt.get(r.appointmentId).rows.push(r);
  }
  const out = [];
  for (const [appointmentId, s] of byAppt) {
    /* One entry an exercise, in the order first written. */
    const groups = new Map();
    for (const r of s.rows) {
      const key = r.exerciseId || `name:${String(r.name || "").toLowerCase().trim()}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    const entries = [];
    for (const list of groups.values()) {
      const first = list[0];
      const m = measureOf(list);
      const exerciseId = first.exerciseId || ids.get(first.name) || null;
      const x = exerciseId ? exerciseById(exerciseId) : null;
      const unit = m.unit === "m" ? (units === "metric" ? "m" : "yd") : m.unit;
      const sets = [...list].sort((a, b) => (a.set || 0) - (b.set || 0)).map(r => ({
        reps: r.reps ?? null,
        weightKg: r.weightKg ?? null,
        seconds: r.seconds ?? null,
        distance: m.unit === "cal" ? r.calories ?? null : r.distanceM != null ? distanceIn(r.distanceM, units) : null,
      }));
      entries.push({
        peId: `snm:${first.id}`, exerciseId, name: first.name || x?.name || "An exercise", done: true,
        planned: { measure: m.measure, ...(unit ? { unit } : {}), sets: sets.length },
        sets, note: list.some(r => r.perSide) ? "Each side" : "", fromSessions: true,
      });
    }
    out.push({
      id: `studio:${appointmentId}`, appointmentId, clientId: s.clientId, programId: null, programName: "", dayId: null, dayName: "",
      doneOn: s.day, entries, details: {}, note: "", units, loggedBy: "", trainerId: s.trainerId,
      byClient: false, mine: false, fromSessions: true, createdAt: `${s.day}T00:00:00.000Z`,
    });
  }
  return out.sort((a, b) => (a.doneOn < b.doneOn ? 1 : a.doneOn > b.doneOn ? -1 : 0));
}

/** The names Studio sent that need matching: typed, with no id. */
export const typedNames = (rows) => [...new Set((Array.isArray(rows) ? rows : []).filter(r => !r?.exerciseId && r?.name).map(r => r.name))];

/**
 * Coach's logs and Studio's sessions together, newest first. For the
 * record-keeping uses (history, Last time, 1RMs), a Studio session the
 * trainer also logged in Coach (the same appointment) is left to Coach's.
 */
export function together(logs, sessions, { forHistory = false } = {}) {
  const logged = new Set(logs.map(l => l.appointmentId).filter(Boolean));
  const theirs = forHistory ? sessions.filter(s => !logged.has(s.appointmentId)) : sessions;
  return [...logs, ...theirs].sort((a, b) => (a.doneOn < b.doneOn ? 1 : a.doneOn > b.doneOn ? -1 : (b.createdAt || "").localeCompare(a.createdAt || "")));
}

/**
 * The best estimated 1RM a library lift has from Studio's sets of 10 reps or
 * fewer (Brzycki, as Coach's own logs work it out): exerciseId → { kg,
 * takenOn, fromSessions }. Used beside the client's Fitness tests, never kept.
 */
export function bestsFrom(sessions) {
  const out = new Map();
  for (const s of sessions) {
    for (const e of s.entries) {
      if (!e.exerciseId || !exerciseById(e.exerciseId)) continue;
      for (const set of e.sets) {
        if (!set.weightKg || !set.reps || set.reps > MAX_REPS) continue;
        const kg = brzycki(set.weightKg, set.reps);
        const was = out.get(e.exerciseId);
        if (!was || kg > was.kg) out.set(e.exerciseId, { kg, takenOn: s.doneOn, bodyWeightKg: null, fromSessions: true });
      }
    }
  }
  return out;
}
