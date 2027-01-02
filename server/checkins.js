import { all, get, run } from "./db.js";
import { weekFor, weekToAsk, checkAnswers } from "../src/lib/checkin.js";
import { groupsOf } from "../src/lib/lifting.js";
import * as library from "./library.js";
import { doneExerciseId } from "../src/lib/workout-log.js";

/**
 * Weekly check-ins (src/lib/checkin.js; Ideas scout, 2 Jan 2027, idea 3). A plan a client (on, the day, stopped by
 * the client), kept by client id as nutrition is; one answer a client a week, keyed by the check-in day. No new kind
 * of id.
 */
const now = () => new Date().toISOString();
const parse = (s) => { try { return JSON.parse(s || "null"); } catch { return null; } };

export const planOf = async (clientId) => {
  const r = await get(`SELECT * FROM coach_checkin_plans WHERE client_id = ?`, [clientId]);
  return r ? { on: !!Number(r.on_), weekday: Number(r.weekday), stoppedAt: r.stopped_at || null, trainerId: r.trainer_id } : null;
};

export function checkPlan(body = {}) {
  const weekday = Number(body.weekday);
  if (typeof body.on !== "boolean") return { error: "Say whether to ask them." };
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Choose the day to ask." };
  return { plan: { on: body.on, weekday } };
}

/** Turned on or off by the trainer; turning it on again asks again even if the client had stopped it. */
export async function setPlan(clientId, trainerId, { on, weekday }) {
  const had = await get(`SELECT client_id FROM coach_checkin_plans WHERE client_id = ?`, [clientId]);
  if (had) await run(`UPDATE coach_checkin_plans SET trainer_id = ?, on_ = ?, weekday = ?, stopped_at = ${on ? "NULL" : "stopped_at"}, updated_at = ? WHERE client_id = ?`, [trainerId, on ? 1 : 0, weekday, now(), clientId]);
  else await run(`INSERT INTO coach_checkin_plans (client_id, trainer_id, on_, weekday, stopped_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?)`, [clientId, trainerId, on ? 1 : 0, weekday, now()]);
  return planOf(clientId);
}

/** Stopped by the client on their page. */
export const stop = (clientId) => run(`UPDATE coach_checkin_plans SET stopped_at = ?, updated_at = ? WHERE client_id = ?`, [now(), now(), clientId]);

/* Their current program's days with exercises: the current one, else the newest not archived. */
async function currentDays(clientId, trainerId) {
  const p = await get(`SELECT id, days_per_week FROM coach_programs WHERE client_id = ? AND trainer_id = ? AND archived = 0 ORDER BY current DESC, updated_at DESC LIMIT 1`, [clientId, trainerId]);
  if (!p) return { days: [], perWeek: null };
  return { perWeek: p.days_per_week ? Number(p.days_per_week) : null, days: await all(`SELECT d.id, d.name FROM coach_program_days d WHERE d.program_id = ? AND EXISTS (SELECT 1 FROM coach_program_exercises e WHERE e.day_id = d.id) ORDER BY d.pos, d.id`, [p.id]) };
}

/* The muscle groups a session worked: its exercises done, as the library names their main muscles. */
const musclesOf = (log) => groupsOf((log.entries || []).filter(e => e.done !== false).flatMap(e => library.exerciseById(doneExerciseId(e))?.primary || []));

/** The week to ask about for a client on `today`: `{ weekOf, from, to, ...weekToAsk }`. */
export async function weekOfClient(clientId, trainerId, logs, today, weekday) {
  const w = weekFor(today, weekday);
  return { ...w, ...weekToAsk({ logs, ...await currentDays(clientId, trainerId), from: w.from, to: w.to, groupsOf: musclesOf }) };
}

export const answerOf = async (clientId, weekOf) => {
  const r = await get(`SELECT * FROM coach_checkins WHERE client_id = ? AND week_of = ?`, [clientId, weekOf]);
  return r ? { weekOf: r.week_of, skipped: !!Number(r.skipped), answers: parse(r.answers), sentAt: r.sent_at } : null;
};
export const recentOf = async (clientId, n = 4) => (await all(`SELECT * FROM coach_checkins WHERE client_id = ? ORDER BY week_of DESC LIMIT ?`, [clientId, n]))
  .map(r => ({ weekOf: r.week_of, skipped: !!Number(r.skipped), answers: parse(r.answers), week: parse(r.week), sentAt: r.sent_at }));

/** Sent or skipped, once a week: `{ ok }` or `{ error, status }`. The week as it was asked is kept with the answers. */
export async function send(clientId, trainerId, week, body) {
  if (await answerOf(clientId, week.weekOf)) return { error: "You've already sent this week's check-in.", status: 409 };
  let answers = null;
  if (!body.skip) {
    const checked = checkAnswers(body, week);
    if (checked.error) return { error: checked.error, status: 400 };
    answers = checked.answers;
  }
  await run(`INSERT INTO coach_checkins (client_id, week_of, trainer_id, answers, week, skipped, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [clientId, week.weekOf, trainerId, answers ? JSON.stringify(answers) : null, JSON.stringify(week), body.skip ? 1 : 0, now()]);
  return { ok: true, skipped: !!body.skip };
}

/** Of these clients, the plans on and not stopped: Map id → plan. */
export async function plansOn(ids) {
  if (!ids.length) return new Map();
  const rows = await all(`SELECT * FROM coach_checkin_plans WHERE on_ = 1 AND stopped_at IS NULL AND client_id IN (${ids.map(() => "?").join(", ")})`, ids);
  return new Map(rows.map(r => [r.client_id, { weekday: Number(r.weekday) }]));
}
