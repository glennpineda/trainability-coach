import { get } from "./db.js";
import * as library from "./library.js";
import * as measurements from "./measurements.js";
import { progressOf } from "../src/lib/progress.js";
import { liftingOf } from "../src/lib/lifting.js";
import { doneExerciseId } from "../src/lib/workout-log.js";
/* Read when called, not loaded: programs.js imports this file too. */
import * as programs from "./programs.js";

/*
 * A client's progress towards their goal (src/lib/progress.js), for the
 * client's Programs tab, the designer's line and their /me page (Glenn,
 * 26 Dec 2026: all three). The goal is the program's; on the client's page
 * and /me, that of their newest program still on the list.
 */

/** The goal of the client's newest program still on the list: this trainer's, or any (for /me). */
export async function goalOf(clientId, trainerId = null) {
  const r = trainerId
    ? await get(`SELECT goal FROM coach_programs WHERE client_id = ? AND trainer_id = ? AND archived = 0 ORDER BY updated_at DESC LIMIT 1`, [clientId, trainerId])
    : await get(`SELECT goal FROM coach_programs WHERE client_id = ? AND archived = 0 ORDER BY updated_at DESC LIMIT 1`, [clientId]);
  return r?.goal || "general";
}

/* The muscles each exercise in the logs mainly works: the library's, or the trainer's own exercise's. */
async function primaries(logs, trainerId) {
  const out = new Map();
  for (const log of logs) {
    for (const e of log.entries || []) {
      const id = doneExerciseId(e);
      if (!id || out.has(id)) continue;
      const x = library.exerciseById(id);
      if (x) { out.set(id, x.primary || []); continue; }
      const own = trainerId ? await library.privateBrief(trainerId, id, { removed: true }) : null;
      out.set(id, own?.primary || []);
    }
  }
  return out;
}

/**
 * `logs`: newest first (workout-logs `together`, Studio's sessions in it).
 * `trainerId`: whose own exercises are looked up (the client's trainer on /me).
 */
export async function progressFor({ clientId, trainerId, logs, goal, units }) {
  const muscles = await primaries(logs, trainerId);
  const sets = await measurements.measurementsOf(clientId, trainerId);
  const out = progressOf({ goal, logs, measurements: sets, primaryOf: (id) => muscles.get(id) || [], units, today: new Date().toISOString().slice(0, 10) });
  return out && { ...out, goalLabel: programs.GOALS[goal]?.label || "General fitness" };
}

/**
 * Your lifting (src/lib/lifting.js): the last six months' weight lifted, by month and muscle, the most improved lifts
 * and three facts. `logs` and `trainerId` as for progressFor. null with nothing lifted.
 */
export async function liftingFor({ logs, trainerId }) {
  const muscles = await primaries(logs, trainerId);
  return liftingOf({ logs, primaryOf: (id) => muscles.get(id) || [], implementOf: (id) => library.exerciseById(id)?.attributes?.implement || null,
    today: new Date().toISOString().slice(0, 10) });
}
