import { all, run } from "../db.js";
import { getSetting, setSetting } from "../settings.js";

/**
 * A Studio 2 step that broke leaves nothing behind (Glenn, 2 Jan 2027: "Do we have a checks so that we doing upload
 * duplicates. Able to resume if it breaks.").
 *
 * Each step (your own programs, one client, the other trainers', your listings, your measurements) marks itself started
 * in `studio2_pending` before it makes anything, with the record it writes to, and clears the mark when it is done. A
 * step that fails takes back what it made; one cut off (the server restarted or was redeployed mid-way) is found by
 * its mark on the next try, which first takes back what the broken try made: programs with their logged sessions and
 * templates, and measurements, on that record since the mark, each carrying "Studio 2" in its notes. So trying again never makes
 * doubles, and steps already done stay done (their own markers refuse them a second time).
 */

const PENDING = "studio2_pending";
const busy = new Set();

async function marks() {
  try { return JSON.parse((await getSetting(PENDING)) || "{}") || {}; } catch { return {}; }
}

/* What a step started at `at` made on `recordId`: its programs, the templates made from them or from that record's
   programs since then, and its measurements. */
export async function takeBack({ at, recordId }) {
  const onRecord = await all(`SELECT id, created_at, notes FROM coach_programs WHERE client_id = ?`, [recordId]);
  const mine = new Set(onRecord.map(p => p.id));
  const made = onRecord.filter(p => p.created_at >= at && /Studio 2/.test(p.notes || "")).map(p => p.id);
  const templates = (await all(`SELECT id, from_program_id, notes FROM coach_programs WHERE template = 1 AND created_at >= ?`, [at]))
    .filter(t => mine.has(t.from_program_id) && /Studio 2/.test(t.notes || "")).map(t => t.id);
  for (const id of [...made, ...templates]) {
    /* Its logged sessions, and the estimated 1RMs they made. */
    for (const l of await all(`SELECT id FROM coach_workout_logs WHERE program_id = ?`, [id]))
      await run(`DELETE FROM coach_fitness_tests WHERE kind = 'onerm' AND data LIKE ?`, [`%"fromSession":"${l.id}"%`]);
    await run(`DELETE FROM coach_workout_logs WHERE program_id = ?`, [id]);
    for (const t of ["coach_program_exercises", "coach_program_days", "coach_program_history"]) await run(`DELETE FROM ${t} WHERE program_id = ?`, [id]);
    await run(`DELETE FROM coach_programs WHERE id = ?`, [id]);
  }
  const sets = (await all(`SELECT id, note, created_at FROM coach_measurements WHERE client_id = ?`, [recordId]))
    .filter(m => m.created_at >= at && /From Studio 2\./.test(m.note || ""));
  for (const m of sets) await run(`DELETE FROM coach_measurements WHERE id = ?`, [m.id]);
  return { programs: made.length, templates: templates.length, measurements: sets.length };
}

/**
 * Runs `fn` as the step `key` writing to `recordId`: a broken earlier try of it cleared first (unless `isDone` says it
 * finished), what it makes taken back if it fails, its mark cleared when it is done. One at a time per step.
 */
export async function step(key, recordId, fn, isDone = async () => false) {
  if (busy.has(key)) throw new Error("That is already being brought in. Wait for it to finish.");
  busy.add(key);
  try {
    const before = await marks();
    /* A mark left by a step that did finish (cut off just after) clears its work only if it isn't marked done. */
    if (before[key] && !(await isDone())) await takeBack(before[key]);
    const mark = { at: new Date().toISOString(), recordId };
    await setSetting(PENDING, JSON.stringify({ ...before, [key]: mark }));
    let out;
    try { out = await fn(); } catch (err) { await takeBack(mark); throw err; } finally {
      const now = await marks();
      delete now[key];
      await setSetting(PENDING, JSON.stringify(now));
    }
    return out;
  } finally { busy.delete(key); }
}

/* For a test: the marks left. */
export const pending = marks;
