/**
 * A program's history (Glenn, 1 Jan 2027: "Let's keep all the history of the program, changes in planned time ...,
 * changes in exercises and any of the planned reps/sets/time. Just anything we can use to keep the history of this
 * workout and why it was changed"). Every route that changes a program runs its change inside `track`: the program is
 * read before and after, and each difference is kept as one row of coach_program_history (prh…), in words, with the
 * fields before and after, who made it, where it came from and why.
 *
 * source: "you" (the trainer, in the program's own dialogs), "client" (a client's ask, approved), "coach-iq" (Coach
 * IQ's review, applied), "summary" (the time check after a workout) or "template" (brought in from its template).
 * The order of days and exercises isn't compared here (a move shifts every one after it); a move is kept by the route
 * that makes it (`note`).
 */
import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import * as library from "./library.js";

const SOURCES = ["you", "client", "coach-iq", "summary", "template"];
const PROGRAM_FIELDS = { name: "Name", goal: "Goal", level: "Level", minutes: "Planned time", days_per_week: "Days a week", notes: "Notes" };
const DAY_FIELDS = { name: "Name", minutes: "Planned time", notes: "Notes" };
const DOSE_FIELDS = { sets: "sets", reps: "reps", load_text: "load", effort: "effort", tempo: "tempo", rest_seconds: "rest", note: "note", technique: "how the sets are done", drops: "drops", display_name: "name on the program" };

const has = (row, k) => row && Object.prototype.hasOwnProperty.call(row, k);
const val = (v) => (v === null || v === undefined ? "" : String(v));
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/* A field as people read it: minutes and rest with their unit, long notes only said to have changed. */
function shown(field, v) {
  const s = val(v);
  if (s === "") return "none";
  if (field === "minutes") return `${s} min`;
  if (field === "rest_seconds") { const n = Number(s); return n >= 60 && n % 60 === 0 ? `${n / 60} min` : n > 60 ? `${Math.floor(n / 60)} min ${n % 60} s` : `${n} s`; }
  return clip(s, 40);
}

async function nameOf(trainerId, row, names) {
  if (row.display_name) return row.display_name;
  if (names.has(row.exercise_id)) return names.get(row.exercise_id);
  const x = library.exerciseById(row.exercise_id);
  if (x) return x.name;
  const p = await library.privateBrief(trainerId, row.exercise_id, { removed: true }).catch(() => null);
  return p?.name || "An exercise";
}
async function ownNames(trainerId) {
  const rows = await all(`SELECT name, exercise_id FROM coach_own_names WHERE trainer_id = ? AND exercise_id != '' ORDER BY created_at`, [trainerId]);
  const out = new Map();
  for (const r of rows) if (!out.has(r.exercise_id)) out.set(r.exercise_id, r.name);
  return out;
}

/** The program as the history compares it. */
export async function snapshot(programId) {
  const program = await get(`SELECT * FROM coach_programs WHERE id = ?`, [programId]);
  if (!program) return null;
  const days = await all(`SELECT * FROM coach_program_days WHERE program_id = ? ORDER BY pos, id`, [programId]);
  const exercises = await all(`SELECT * FROM coach_program_exercises WHERE program_id = ? ORDER BY pos, id`, [programId]);
  const names = await ownNames(program.trainer_id);
  for (const e of exercises) e.name = await nameOf(program.trainer_id, e, names);
  return { program, days, exercises };
}

const dayName = (snap, id) => snap.days.find(d => d.id === id)?.name || "A day";
const partWords = (e) => (e.part === "warmup" ? " warm-up" : e.part === "cooldown" ? " cool-down" : "");
const doseWords = (e) => [val(e.sets) && val(e.reps) ? `${e.sets} × ${e.reps}` : val(e.sets) ? `${e.sets} sets` : val(e.reps), val(e.load_text)].filter(Boolean).join(", ");

/** The differences between two snapshots, in words. */
export function diff(a, b) {
  const out = [];
  if (!a || !b) return out;
  const changed = (x, y, fields) => Object.keys(fields).filter(k => (has(x, k) || has(y, k)) && val(x?.[k]) !== val(y?.[k]));
  const pack = (row, keys) => Object.fromEntries(keys.map(k => [k, row?.[k] ?? null]));
  const fieldWords = (x, y, keys, fields) => keys.map(k => (k === "notes" || k === "note" ? `${fields[k]} changed` : `${fields[k]} ${shown(k, x[k])} → ${shown(k, y[k])}`)).join("; ");

  const pk = changed(a.program, b.program, PROGRAM_FIELDS);
  if (pk.length) out.push({ kind: "program", what: fieldWords(a.program, b.program, pk, PROGRAM_FIELDS), before: pack(a.program, pk), after: pack(b.program, pk) });

  const aDays = new Map(a.days.map(d => [d.id, d])), bDays = new Map(b.days.map(d => [d.id, d]));
  for (const d of b.days) if (!aDays.has(d.id)) out.push({ kind: "day", dayId: d.id, what: `Added ${d.name}`, before: {}, after: { name: d.name } });
  for (const d of a.days) if (!bDays.has(d.id)) out.push({ kind: "day", dayId: d.id, what: `Took off ${d.name}`, before: { name: d.name }, after: {} });
  for (const d of b.days) {
    const was = aDays.get(d.id);
    if (!was) continue;
    const dk = changed(was, d, DAY_FIELDS);
    if (dk.length) out.push({ kind: "day", dayId: d.id, what: `${was.name}: ${fieldWords(was, d, dk, DAY_FIELDS).replace(/^Name /, "name ")}`, before: pack(was, dk), after: pack(d, dk) });
  }

  const aEx = new Map(a.exercises.map(e => [e.id, e])), bEx = new Map(b.exercises.map(e => [e.id, e]));
  for (const e of b.exercises) {
    if (aEx.has(e.id)) continue;
    const dose = doseWords(e);
    out.push({ kind: "exercise", dayId: e.day_id, peId: e.id, what: `${dayName(b, e.day_id)}${partWords(e)}: added ${e.name}${dose ? ` (${dose})` : ""}`, before: {}, after: { exerciseId: e.exercise_id, name: e.name, ...pack(e, ["sets", "reps", "load_text", "rest_seconds"]) } });
  }
  for (const e of a.exercises) {
    if (bEx.has(e.id)) continue;
    /* A whole day taken off says so once, not once an exercise. */
    if (!bDays.has(e.day_id)) continue;
    out.push({ kind: "exercise", dayId: e.day_id, peId: e.id, what: `${dayName(a, e.day_id)}${partWords(e)}: took off ${e.name}`, before: { exerciseId: e.exercise_id, name: e.name, ...pack(e, ["sets", "reps", "load_text", "rest_seconds"]) }, after: {} });
  }
  for (const e of b.exercises) {
    const was = aEx.get(e.id);
    if (!was) continue;
    const where = `${dayName(b, e.day_id)}${partWords(e)}`;
    const parts = [], before = {}, after = {};
    if (was.exercise_id !== e.exercise_id) { parts.push(`swapped ${was.name} for ${e.name}`); before.exerciseId = was.exercise_id; before.name = was.name; after.exerciseId = e.exercise_id; after.name = e.name; }
    if (was.day_id !== e.day_id) { parts.push(`moved from ${dayName(a, was.day_id)}`); before.day = dayName(a, was.day_id); after.day = dayName(b, e.day_id); }
    if (val(was.superset) !== val(e.superset)) { parts.push(Number(e.superset) ? "now done together with the one above" : "no longer done together with the one above"); before.superset = Number(was.superset) || 0; after.superset = Number(e.superset) || 0; }
    const dk = changed(was, e, DOSE_FIELDS).filter(k => !(k === "display_name" && was.exercise_id !== e.exercise_id));
    if (dk.length) { parts.push(fieldWords(was, e, dk, DOSE_FIELDS)); Object.assign(before, pack(was, dk)); Object.assign(after, pack(e, dk)); }
    if (parts.length) out.push({ kind: "exercise", dayId: e.day_id, peId: e.id, what: `${where}, ${was.exercise_id !== e.exercise_id ? "" : `${e.name}: `}${parts.join("; ")}`.replace(", swapped", ": swapped"), before, after });
  }
  return out;
}

const cleanWhy = (why) => clip(String(why || "").replace(/\s+/g, " ").trim(), 400);

/** Keeps changes, as diff gives them. */
export async function keep(programId, changes, { user = null, why = "", source = "you" } = {}) {
  const src = SOURCES.includes(source) ? source : "you";
  const at = new Date().toISOString();
  for (const c of changes) {
    await insertWithNewId("programHistory", (id) => run(
      `INSERT INTO coach_program_history (id, program_id, day_id, pe_id, kind, what, before_json, after_json, why, source, by_id, by_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, programId, c.dayId || "", c.peId || "", c.kind, clip(c.what, 400), clip(JSON.stringify(c.before || {}), 2000), clip(JSON.stringify(c.after || {}), 2000),
        cleanWhy(why), src, user?.id || "", clip(String(user?.name || ""), 200), at]));
  }
  return changes.length;
}

/** Runs a change and keeps what it changed. */
export async function track(programId, fn, opts = {}) {
  const before = await snapshot(programId);
  const out = await fn();
  const after = await snapshot(programId);
  await keep(programId, diff(before, after), opts);
  return out;
}

/** One line kept by a route (a move), without comparing. */
export const note = (programId, change, opts = {}) => keep(programId, [change], opts);

/** The program's history, newest first. */
export async function historyOf(programId, { limit = 300 } = {}) {
  const rows = await all(`SELECT * FROM coach_program_history WHERE program_id = ? ORDER BY created_at DESC, id DESC`, [programId]);
  const parse = (s) => { try { return JSON.parse(s || "{}"); } catch { return {}; } };
  return rows.slice(0, limit).map(r => ({
    id: r.id, kind: r.kind, dayId: r.day_id || null, peId: r.pe_id || null, what: r.what, before: parse(r.before_json), after: parse(r.after_json),
    why: r.why || "", source: r.source, by: r.by_name || "", at: r.created_at,
  }));
}

/** A program deleted for good takes its history with it. */
export const forget = (programId) => run(`DELETE FROM coach_program_history WHERE program_id = ?`, [programId]);
