import { all, get, run } from "./db.js";
import { newId } from "./ids.js";
import * as library from "./library.js";
import { KINDS, WORDS_MAX, LOOK_BACK_WEEKS, plusDays, standing, bestOf, perWeek, nudgeOf, targetText, valueText, dateText } from "../src/lib/goals.js";

/**
 * A client's goal with a date (Glenn, 1 Jan 2027; Studio's prompt "Coach: a goal with a date, in the client's words,
 * measured by the trainer"). The words are the client's, and either may change them; the measure, the target and the
 * look-back date are the trainer's. One live goal a client a trainer; setting the next keeps the last in its history,
 * Met or Not met, with its date. The start is taken at the save and kept, so "155 → 170 → 185" stays true; where they
 * are now is worked out on every read (src/lib/goals.js) and never kept.
 */

const stamp = () => new Date().toISOString();
const num = (v) => (v == null || v === "" ? null : Number(v));

function shape(r) {
  if (!r) return null;
  let start = null;
  try { start = r.start ? JSON.parse(r.start) : null; } catch { start = null; }
  return {
    id: r.id, clientId: r.client_id, trainerId: r.trainer_id, words: r.words || "", kind: r.kind,
    exerciseId: r.exercise_id || null, exerciseName: r.exercise_name || "",
    targetKg: num(r.target_kg), targetReps: num(r.target_reps), targetSeconds: num(r.target_seconds), targetM: num(r.target_m), targetSessions: num(r.target_sessions),
    start, lookBack: r.look_back, setOn: r.set_on, live: Number(r.live) === 1,
    met: r.met == null ? null : Number(r.met) === 1, answeredOn: r.answered_on || null,
    nudge: Number(r.nudge) !== 0, setBy: r.set_by_name || "", updatedAt: r.updated_at,
  };
}

export const liveOf = async (clientId, trainerId) =>
  shape(await get(`SELECT * FROM coach_goals WHERE client_id = ? AND trainer_id = ? AND live = 1 ORDER BY created_at DESC LIMIT 1`, [clientId, trainerId]));
export const historyOf = async (clientId, trainerId) =>
  (await all(`SELECT * FROM coach_goals WHERE client_id = ? AND trainer_id = ? AND live = 0 ORDER BY created_at DESC`, [clientId, trainerId])).map(shape);
/** Every live goal of a trainer's, by client id: for the summary and At a glance. */
export async function liveByClient(trainerId) {
  const out = new Map();
  for (const r of await all(`SELECT * FROM coach_goals WHERE trainer_id = ? AND live = 1 ORDER BY created_at`, [trainerId])) out.set(r.client_id, shape(r));
  return out;
}
/** The last answered goal of each client, by client id (for the summary's `met` once a goal is looked back on). */
export async function lastAnsweredByClient(trainerId) {
  const out = new Map();
  for (const r of await all(`SELECT * FROM coach_goals WHERE trainer_id = ? AND live = 0 AND met IS NOT NULL ORDER BY created_at`, [trainerId])) out.set(r.client_id, shape(r));
  return out;
}

const bad = (error, code = "bad_goal") => ({ error, code });
const words = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

/** The words alone, for the client (or the trainer): up to 200 characters. */
export function checkWords(v) {
  const w = words(v);
  if (w.length > WORDS_MAX) return bad(`Keep it to ${WORDS_MAX} characters.`, "too_long");
  return { words: w };
}

/**
 * What the trainer sent: `{ words, kind, exerciseId, targetKg, targetReps, targetSeconds, targetM, targetSessions,
 * lookBack, nudge }`, metric. An exercise is the library's or the trainer's own. The look-back date is after today.
 */
export async function check(body, { trainerId, today }) {
  const b = body || {};
  const w = checkWords(b.words);
  if (w.error) return w;
  const kind = String(b.kind || "");
  if (!KINDS.includes(kind)) return bad("Choose how to measure it.", "no_kind");
  if (kind === "words" && !w.words) return bad("Write the goal in their words, or choose a measure.", "no_words");
  const lookBack = String(b.lookBack || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lookBack) || lookBack <= today) return bad("Choose a look-back date after today.", "bad_date");
  if (lookBack > plusDays(today, 731)) return bad("Choose a look-back date within two years.", "bad_date");
  const out = { words: w.words, kind, exerciseId: null, exerciseName: "", targetKg: null, targetReps: null, targetSeconds: null, targetM: null, targetSessions: null, lookBack, nudge: b.nudge !== false };
  if (kind === "lift" || kind === "timed") {
    const id = String(b.exerciseId || "");
    const x = library.exerciseById(id) || (id ? await library.privateBrief(trainerId, id) : null);
    if (!x) return bad("Choose the exercise from the list.", "no_exercise");
    out.exerciseId = id;
    out.exerciseName = String(x.name || "").slice(0, 200);
  }
  const positive = (v, max) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= max ? n : null; };
  if (kind === "lift") {
    out.targetKg = positive(b.targetKg, 1000);
    out.targetReps = Math.round(positive(b.targetReps, 100) || 1);
    if (!out.targetKg) return bad("Write the target weight.", "no_target");
  }
  if (kind === "timed") {
    out.targetSeconds = b.targetSeconds == null || b.targetSeconds === "" ? null : Math.round(positive(b.targetSeconds, 86400) || 0) || null;
    out.targetM = b.targetM == null || b.targetM === "" ? null : positive(b.targetM, 1000000);
    if (out.targetSeconds == null && out.targetM == null) return bad("Write a target time, a distance, or both.", "no_target");
  }
  if (kind === "bodyweight") {
    out.targetKg = positive(b.targetKg, 500);
    if (!out.targetKg) return bad("Write the target weight.", "no_target");
  }
  if (kind === "sessions") {
    const n = positive(b.targetSessions, 14);
    if (!n) return bad("Write how many sessions a week.", "no_target");
    out.targetSessions = Math.round(n * 2) / 2;
  }
  return { goal: out };
}

/**
 * Save the trainer's goal: the live one changed in place when only the words, the date or the nudge changed; else
 * the next goal, the last kept in its history (Met when it was reached, else Not met, with today's date, unless
 * already answered). The start is taken now, from `data` (`{ logs, weights, today }`).
 */
export async function save(clientId, trainer, g, data) {
  const today = data.today;
  const live = await liveOf(clientId, trainer.id);
  const same = live && live.kind === g.kind && live.exerciseId === g.exerciseId && live.targetKg === g.targetKg && live.targetReps === g.targetReps
    && live.targetSeconds === g.targetSeconds && live.targetM === g.targetM && live.targetSessions === g.targetSessions;
  if (same) {
    await run(`UPDATE coach_goals SET words = ?, look_back = ?, nudge = ?, updated_at = ? WHERE id = ?`, [g.words, g.lookBack, g.nudge ? 1 : 0, stamp(), live.id]);
    return liveOf(clientId, trainer.id);
  }
  if (live) {
    const s = standing(live, data);
    await run(`UPDATE coach_goals SET live = 0, met = ?, answered_on = ?, updated_at = ? WHERE id = ?`, [s.reached ? 1 : 0, today, stamp(), live.id]);
  }
  const start = g.kind === "words" ? null : bestOf(g, data);
  const startKept = start ? { ...start, text: valueText(g, start, data.units) } : null;
  await run(`INSERT INTO coach_goals (id, client_id, trainer_id, words, kind, exercise_id, exercise_name, target_kg, target_reps, target_seconds,
    target_m, target_sessions, start, look_back, live, nudge, set_by, set_by_name, set_on, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?,?,?,?)`,
  [newId("goal"), clientId, trainer.id, g.words, g.kind, g.exerciseId, g.exerciseName, g.targetKg, g.targetReps, g.targetSeconds, g.targetM, g.targetSessions,
    startKept ? JSON.stringify(startKept) : null, g.lookBack, (live ? live.nudge : g.nudge) && g.nudge ? 1 : 0, trainer.id, trainer.name || "", today, stamp(), stamp()]);
  return liveOf(clientId, trainer.id);
}

/** The client changes only the words of their trainer's live goal. */
export async function setWords(clientId, trainerId, w) {
  const live = await liveOf(clientId, trainerId);
  if (!live) return null;
  await run(`UPDATE coach_goals SET words = ?, words_by = 'client', updated_at = ? WHERE id = ?`, [w, stamp(), live.id]);
  return liveOf(clientId, trainerId);
}

/** The look-back: Met it or Not yet. The goal goes into its history with today's date. */
export async function answer(clientId, trainerId, met, today) {
  const live = await liveOf(clientId, trainerId);
  if (!live) return null;
  await run(`UPDATE coach_goals SET live = 0, met = ?, answered_on = ?, updated_at = ? WHERE id = ?`, [met ? 1 : 0, today, stamp(), live.id]);
  return { ...live, live: false, met: !!met, answeredOn: today };
}

/** The nudge in the log, on or off for this client (on by default). */
export async function setNudge(clientId, trainerId, on) {
  const live = await liveOf(clientId, trainerId);
  if (!live) return null;
  await run(`UPDATE coach_goals SET nudge = ?, updated_at = ? WHERE id = ?`, [on ? 1 : 0, stamp(), live.id]);
  return liveOf(clientId, trainerId);
}

/**
 * A goal as the screens, Studio and Billy read it: the goal, where they are now, whether on track, and its words in
 * the reader's units. `data`: `{ logs, weights, today, units }`. The nudge (the lift to try today) only while on.
 */
export function view(g, data) {
  if (!g) return null;
  const { today, units } = data;
  const s = g.live ? standing(g, data) : { now: null, weeks: null, weeksIn: null, onTrack: null, reached: false, share: null };
  const nudge = g.live && g.nudge ? nudgeOf(g, { best: s.now, perWeek: perWeek(data.logs || [], today), today, units }) : null;
  return {
    ...g,
    now: s.now, weeks: s.weeks, weeksIn: s.weeksIn, onTrack: s.onTrack, reached: s.reached, share: s.share,
    due: g.live && g.lookBack <= today,
    text: { target: targetText(g, units), by: dateText(g.lookBack, today), start: g.start?.text || valueText(g, g.start, units), now: valueText(g, s.now, units) },
    ...(nudge ? { nudgeSet: nudge } : {}),
  };
}

export { LOOK_BACK_WEEKS };
