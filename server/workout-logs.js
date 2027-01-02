import { all, get, run } from "./db.js";
import { insertWithNewId, isId } from "./ids.js";
import { isRealDay } from "../src/lib/date.js";
import { MAX_SETS, plannedOf, setsDone, doneExerciseId, CHANGES, CHANGED_TO, REASONS, READINESS, EFFORT, FELT } from "../src/lib/workout-log.js";
import { sessionSeconds, partSeconds } from "../src/lib/session-time.js";
import { JOINTS } from "./coach-iq.js";
import { MAX_REPS, brzycki } from "../src/lib/fitness-tests.js";
import { exerciseById } from "./library.js";
import * as fitnessTests from "./fitness-tests.js";
import { together } from "./studio-numbers.js";

/**
 * A client's logged sessions (Run 1, I-14; Glenn, 19 Oct 2026): one day of a
 * program as it was done, ids `wkl` (Glenn's tag). Every trainer of the
 * client sees them, with who logged each ("Every trainer of the client"), as
 * measurements and tests are; only the one who logged a session may change
 * or delete it. A set that beats the client's 1RM for a library lift is
 * kept as a new estimated 1RM in their Fitness tests ("Estimated 1RMs from
 * sets"), and goes again if the session is changed or deleted.
 */

const now = () => new Date().toISOString();
/* The latest day a trainer may pick: tomorrow by UTC (measurements.js). */
const latestDay = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const parse = (s) => { try { return JSON.parse(s || "[]"); } catch { return []; } };
const parseObject = (s) => { try { const v = JSON.parse(s || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; } };

function shape(r, trainerId) {
  return {
    id: r.id, clientId: r.client_id, programId: r.program_id, programName: r.program_name, dayId: r.day_id, dayName: r.day_name,
    doneOn: r.done_on, entries: parse(r.entries), details: parseObject(r.details), note: r.note || "", units: r.units, loggedBy: r.trainer_name, appointmentId: r.appointment_id || null,
    /* Logged by the client on /me (phase 3): theirs to change, not the trainer's. */
    byClient: r.logged_by === "client", mine: r.trainer_id === trainerId && r.logged_by !== "client", createdAt: r.created_at,
  };
}

/** Logged sessions named as their program and day are now, once at start: those logged before a rename renamed
    sessions (2 Jan 2027). A program or day deleted since keeps the name it had. */
export async function syncNames() {
  await run(`UPDATE coach_workout_logs SET program_name = (SELECT p.name FROM coach_programs p WHERE p.id = coach_workout_logs.program_id)
    WHERE EXISTS (SELECT 1 FROM coach_programs p WHERE p.id = coach_workout_logs.program_id AND p.name <> coach_workout_logs.program_name)`);
  await run(`UPDATE coach_workout_logs SET day_name = (SELECT d.name FROM coach_program_days d WHERE d.id = coach_workout_logs.day_id)
    WHERE EXISTS (SELECT 1 FROM coach_program_days d WHERE d.id = coach_workout_logs.day_id AND d.name <> coach_workout_logs.day_name)`);
}

/** Newest first. */
export async function logsOf(clientId, trainerId) {
  return (await all(`SELECT * FROM coach_workout_logs WHERE client_id = ? ORDER BY done_on DESC, created_at DESC`, [clientId])).map(r => shape(r, trainerId));
}
export const logById = (id) => (isId("workoutLog", id) ? get(`SELECT * FROM coach_workout_logs WHERE id = ?`, [id]) : null);

/** Which of these Studio sessions have a log, by appointment id: Map id → log id. */
export async function loggedAppointments(ids) {
  if (!ids.length) return new Map();
  const rows = await all(`SELECT id, appointment_id FROM coach_workout_logs WHERE appointment_id IN (${ids.map(() => "?").join(", ")})`, ids);
  return new Map(rows.map(r => [r.appointment_id, r.id]));
}

/** Each exercise's latest logged entry for a client: exerciseId → { doneOn, entry, units }.
    An exercise swapped for another counts for the one that was done.
    `studio`: the client's sessions from Studio (studio-numbers.js), read with them. */
export async function lastByExercise(clientId, studio = []) {
  const out = new Map();
  for (const log of together(await logsOf(clientId, null), studio, { forHistory: true })) {
    if (log.details?.marked) continue;
    for (const e of log.entries) {
      const id = e.done ? doneExerciseId(e) : e.exerciseId;
      if (id && !out.has(id)) out.set(id, { doneOn: log.doneOn, entry: e, units: log.units, ...(log.byClient ? { byClient: true } : {}), ...(log.fromSessions ? { fromSessions: true } : {}) });
    }
  }
  return out;
}

/**
 * A client's logged entries for Coach IQ's next time (src/lib/next-time.js):
 * `byExercise` (the exercise the sets were done on → newest first, up to 6)
 * and `byPe` (a program's exercise → newest first, up to 3), each
 * { doneOn, entry, units }, with the logs themselves, newest first.
 */
export async function historyOf(clientId, studio = []) {
  const logs = together(await logsOf(clientId, null), studio, { forHistory: true });
  const byExercise = new Map(), byPe = new Map();
  const push = (map, key, item, most) => { const list = map.get(key) || []; if (list.length < most) list.push(item); map.set(key, list); };
  for (const log of logs) {
    if (log.details?.marked) continue;
    for (const e of log.entries) {
      const item = { doneOn: log.doneOn, entry: e, units: log.units };
      if (e.done && doneExerciseId(e)) push(byExercise, doneExerciseId(e), item, 6);
      if (e.peId) push(byPe, e.peId, item, 3);
    }
  }
  return { logs, byExercise, byPe };
}

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

const has = (list, k) => list.some(([key]) => key === k);
const wholeIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The session's details as sent, checked: `{ details }` or `{ error }`. */
export function checkDetails(d = {}, day = null) {
  const out = {};
  if (d && typeof d !== "object") return { error: "That didn't save. Try again." };
  const readiness = {};
  for (const [k, label] of READINESS) {
    const v = num(d?.readiness?.[k]);
    if (v === null) continue;
    if (!wholeIn(v, 1, 5)) return { error: `${label}: choose 1 to 5.` };
    readiness[k] = v;
  }
  if (Object.keys(readiness).length) out.readiness = readiness;
  const effort = num(d?.effort);
  if (effort !== null) {
    if (!EFFORT[effort] || !Number.isInteger(effort)) return { error: "How hard was the session: choose 1 to 10." };
    out.effort = effort;
  }
  if (d?.felt) {
    if (!has(FELT, d.felt)) return { error: "How it went: choose one of the three." };
    out.felt = d.felt;
  }
  /* Marked as done only (Glenn, 30 Dec 2026: "an option to just 'log' that we've done the workout without setting any
     values for the exercises. An indicator that we've done it only."): no sets, so nothing to read as Last time. */
  if (d?.marked === true) out.marked = true;
  for (const k of ["start", "end"]) {
    if (!d?.[k]) continue;
    if (!HHMM.test(String(d[k]))) return { error: "Write the times as hours and minutes." };
    out[k] = d[k];
  }
  /* How long the plan said, kept as it was on the day (the program may change). */
  if (day) {
    const planned = day.minutes || Math.round((sessionSeconds(day.exercises) + partSeconds(day.warmup) + partSeconds(day.cooldown)) / 60);
    if (planned) out.plannedMinutes = planned;
  }
  return { details: out };
}

/**
 * What the page sent, checked: `{ row }` or `{ error }`. `program` is the
 * full program the day is from (programs.full), whose exercises the entries
 * must be; their names and plans are taken from it, not from the page.
 * `names` gives the name of each exercise one was changed to, looked up by
 * the route (the library's, or the trainer's own): an id it doesn't know
 * isn't kept.
 */
export function check(body = {}, program, names = new Map(), { was = new Map() } = {}) {
  const doneOn = String(body.doneOn || "");
  if (!isRealDay(doneOn)) return { error: "Choose the day of the session." };
  if (doneOn > latestDay() || doneOn < "1990-01-01") return { error: "Choose a day that has been, not one still to come." };
  const day = program.days.find(d => d.id === body.dayId);
  if (!day) return { error: "Choose the day of the program." };
  const sent = new Map((Array.isArray(body.entries) ? body.entries : []).map(e => [e?.peId, e]));
  const entries = [];
  for (const e of day.exercises) {
    const s = sent.get(e.id);
    if (!s) continue;
    let sets = null;
    if (Array.isArray(s.sets) && s.sets.length) {
      if (s.sets.length > MAX_SETS) return { error: `${e.name}: at most ${MAX_SETS} sets.` };
      sets = [];
      for (const x of s.sets) {
        const reps = num(x?.reps), kg = num(x?.weightKg), seconds = num(x?.seconds), distance = num(x?.distance);
        if (reps !== null && !(Number.isInteger(reps) && reps >= 0 && reps <= 200)) return { error: `${e.name}: write each set's reps as a whole number.` };
        if (kg !== null && !(Number.isFinite(kg) && kg >= 0 && kg <= 600)) return { error: `${e.name}: a weight of that doesn't look right. Check it and try again.` };
        if (seconds !== null && !wholeIn(seconds, 0, 7200)) return { error: `${e.name}: write each set's time in whole seconds.` };
        if (distance !== null && !(Number.isFinite(distance) && distance >= 0 && distance <= 100000)) return { error: `${e.name}: a distance of that doesn't look right. Check it and try again.` };
        sets.push({
          reps, weightKg: kg === null ? null : Math.round(kg * 100) / 100,
          ...(seconds !== null ? { seconds } : {}), ...(distance !== null ? { distance: Math.round(distance * 100) / 100 } : {}),
          ...(x?.warmup ? { warmup: true } : {}), ...(x?.form ? { form: true } : {}),
          /* How it felt (the log's How was set 1?): too heavy, just right, could do more. */
          ...(["down", "right", "up"].includes(x?.feel) ? { feel: x.feel } : {}),
          /* Done at body weight; weightKg is then what was added to it, if anything (Glenn, 31 Dec 2026). */
          ...(x?.bodyweight ? { bodyweight: true } : {}),
          /* And their body weight then, from Measurements, for reference. */
          ...(x?.bodyweight && num(x?.bodyKg) >= 20 && num(x?.bodyKg) <= 400 ? { bodyKg: Math.round(num(x.bodyKg) * 10) / 10 } : {}),
        });
      }
      if (sets.every(x => x.warmup)) return { error: `${e.name}: a warm-up set needs a working set after it.` };
    }
    let change = null;
    if (s.change) {
      if (!has(CHANGES, s.change.kind)) return { error: `${e.name}: choose what was changed.` };
      if (s.change.reason && !has(REASONS, s.change.reason)) return { error: `${e.name}: choose why it was changed.` };
      const to = CHANGED_TO.has(s.change.kind) ? String(s.change.exerciseId || "") : "";
      /* A permanent change already put on the program (Glenn, 31 Dec 2026) stays as it was when the session is
         changed: the program's exercise is now the one it was changed to, and the log keeps what was planned then. */
      const before = was.get(e.id);
      const kept = before?.change?.permanent && before.change.answer && before.change.answer !== "open"
        && before.change.kind === s.change.kind && (before.change.exerciseId || "") === to;
      if (kept) {
        change = { ...before.change, reason: has(REASONS, s.change.reason) ? s.change.reason : before.change.reason };
      } else {
        if (to && to === e.exerciseId) return { error: `${e.name}: choose a different exercise from the one planned.` };
        change = {
          kind: s.change.kind, reason: s.change.reason || "",
          ...(to && names.get(to) ? { exerciseId: to, exerciseName: names.get(to) } : {}),
          /* Make this a permanent change (Glenn, 31 Dec 2026): put on the program when the trainer logs it, asked of
             the trainer when the client does (`answer`, set by the route). Swapped and the like need the exercise. */
          ...(s.change.permanent && (!CHANGED_TO.has(s.change.kind) || (to && names.get(to))) ? { permanent: true } : {}),
        };
      }
    }
    let pain = null;
    if (s.pain) {
      const joints = Array.isArray(s.pain.joints) ? [...new Set(s.pain.joints)] : [];
      if (joints.some(j => !JOINTS.includes(j))) return { error: `${e.name}: choose where it hurt from the list.` };
      const level = num(s.pain.level);
      if (level !== null && !wholeIn(level, 1, 10)) return { error: `${e.name}: choose how bad the pain was, 1 to 10.` };
      if (joints.length || level !== null) pain = { joints, level };
    }
    const keptAs = change?.answer && change.answer !== "open" ? was.get(e.id) : null;
    entries.push({
      peId: e.id, exerciseId: keptAs?.exerciseId || e.exerciseId, name: keptAs?.name || e.name,
      planned: keptAs?.planned || plannedOf(e),
      done: s.done !== false, sets, note: typeof s.note === "string" ? s.note.trim().slice(0, 300) : "",
      ...(change ? { change } : {}), ...(pain ? { pain } : {}),
    });
  }
  if (!entries.length) return { error: "This day has no exercises to log." };
  const checked = checkDetails(body.details || {}, day);
  if (checked.error) return { error: checked.error };
  /* Marked as done: each exercise kept by name only, nothing about how it went. */
  const kept = checked.details.marked ? entries.map(({ peId, exerciseId, name, planned }) => ({ peId, exerciseId, name, planned, done: false, sets: null, note: "" })) : entries;
  /* The phone's own mark for this log (src/lib/log-outbox.js): a log sent again after the connection dropped
     mid-save is the same log, never a second one (alreadySent). */
  const mark = typeof body.mark === "string" && /^[a-z0-9]{12,40}$/.test(body.mark) ? body.mark : "";
  return { row: {
    programId: program.id, programName: program.name, dayId: day.id, dayName: day.name, doneOn, entries: kept,
    details: mark ? { ...checked.details, mark } : checked.details,
    appointmentId: typeof body.appointmentId === "string" ? body.appointmentId.slice(0, 64) : "",
    note: typeof body.note === "string" ? body.note.trim().slice(0, 1000) : "", units: body.units === "metric" ? "metric" : "imperial",
  } };
}

/**
 * A log with this phone mark already kept for the client (Ideas scout, 2 Jan 2027, idea 6; Glenn: "Only the saving"):
 * a session saved on the phone with no signal is sent by itself when the connection is back, and a send whose answer
 * was lost on the way is sent again; the second is the same log, so it isn't kept twice. Its id, or null.
 */
export async function alreadySent(clientId, row) {
  const mark = row?.details?.mark;
  if (!mark) return null;
  const rows = await all(`SELECT id, details FROM coach_workout_logs WHERE client_id = ? AND program_id = ? AND done_on = ?`, [clientId, row.programId, row.doneOn]);
  return rows.find(r => parseObject(r.details).mark === mark)?.id || null;
}

/**
 * `trainer` is `{ id, name }`: the trainer it is logged for, and the name it
 * shows as logged by. A client logging on /me (phase 3) passes their
 * program's trainer and their own name, with `byClient`.
 */
export async function add(clientId, trainer, row, { byClient = false, bests = null } = {}) {
  const at = now();
  const id = await insertWithNewId("workoutLog", (newId) => run(
    `INSERT INTO coach_workout_logs (id, client_id, trainer_id, trainer_name, program_id, program_name, day_id, day_name, done_on, entries, details, note, units, appointment_id, logged_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId, clientId, trainer.id, String(trainer.name || "").slice(0, 120), row.programId, row.programName.slice(0, 120), row.dayId, row.dayName.slice(0, 120),
      row.doneOn, JSON.stringify(row.entries), JSON.stringify(row.details || {}), row.note, row.units, row.appointmentId || "", byClient ? "client" : "", at, at]));
  await newBests(id, clientId, trainer, row, bests);
  return id;
}

export async function update(id, trainer, row) {
  const r = await logById(id);
  if (!r) return "not_found";
  if (r.trainer_id !== trainer.id || r.logged_by === "client") return "not_yours";
  await run(`UPDATE coach_workout_logs SET done_on = ?, entries = ?, details = ?, note = ?, units = ?, updated_at = ? WHERE id = ?`,
    [row.doneOn, JSON.stringify(row.entries), JSON.stringify(row.details || {}), row.note, row.units, now(), id]);
  await dropBests(id);
  await newBests(id, r.client_id, trainer, row);
  return "done";
}

/* `self`: the trainer's own record (Your own training), where they are the client too: every session on it is theirs,
   logged here or on their own page (Glenn, 2 Jan 2027: "i should still be able to delete all of them"). */
export async function remove(id, trainerId, { self = false } = {}) {
  const r = await logById(id);
  if (!r) return "not_found";
  if (r.trainer_id !== trainerId || (r.logged_by === "client" && !self)) return "not_yours";
  await dropBests(id);
  await run(`DELETE FROM coach_workout_logs WHERE id = ?`, [id]);
  return "done";
}

/** A session the client logged on /me, deleted by them: "done", "not_found" or "not_yours". */
export async function removeByClient(id, clientId, { selfOf = null } = {}) {
  const r = await logById(id);
  if (!r || r.client_id !== clientId) return "not_found";
  if (r.logged_by !== "client" && !(selfOf && r.trainer_id === selfOf)) return "not_yours";
  await dropBests(id);
  await run(`DELETE FROM coach_workout_logs WHERE id = ?`, [id]);
  return "done";
}

/* The client's best 1RM for each library lift, from their tests. */
export async function bestsOf(clientId) {
  const out = new Map();
  for (const r of await all(`SELECT data, result FROM coach_fitness_tests WHERE client_id = ? AND kind = 'onerm'`, [clientId])) {
    let d; try { d = JSON.parse(r.data || "{}"); } catch { d = {}; }
    if (d.exerciseId) out.set(d.exerciseId, Math.max(out.get(d.exerciseId) || 0, Number(r.result) || 0));
  }
  return out;
}

/* Each library lift's best set of 10 reps or fewer, worked out as a 1RM
   (Brzycki, as Fitness tests does); kept when it beats every 1RM the client
   has for it, as an estimated 1RM saying it came from this session. */
/* `known`: the client's bests so far, kept by a caller adding many logs at once (the Studio 2 import), so each
   isn't read again. */
async function newBests(logId, clientId, trainer, row, known = null) {
  const bests = known || await bestsOf(clientId);
  for (const e of row.entries) {
    /* The lift the sets were done on: the one it was swapped for, if any. */
    const x = exerciseById(doneExerciseId(e));
    if (!x) continue;
    let top = null;
    for (const s of setsDone(e)) {
      /* A set at body weight is not a 1RM: its weight is only what was added. */
      if (s.bodyweight || !s.weightKg || !s.reps || s.reps > MAX_REPS) continue;
      const est = brzycki(s.weightKg, s.reps);
      if (!top || est > top.est) top = { est, set: s };
    }
    if (!top || top.est <= (bests.get(x.id) || 0) + 0.01) continue;
    await fitnessTests.add(clientId, trainer, {
      kind: "onerm", takenOn: row.doneOn, age: null, sex: "", rating: null, ratingAges: null,
      note: `From the session on ${row.doneOn}`,
      data: { exerciseId: x.id, exercise: x.name, method: "estimated", weightKg: top.set.weightKg, reps: top.set.reps, bodyWeightKg: null, units: row.units, fromSession: logId },
      result: top.est,
    });
    bests.set(x.id, top.est);
  }
}
async function dropBests(logId) {
  await run(`DELETE FROM coach_fitness_tests WHERE kind = 'onerm' AND data LIKE ?`, [`%"fromSession":"${logId}"%`]);
}

/*
 * A permanent change asked for in a client's own log (Glenn, 31 Dec 2026: "During logging, we need a way to permanently
 * change (swap) an exercise on the workout ... a tick box that says it's a permanent change, that sends it to the
 * trainer for approval (or any changes the trainer decides)"). Kept on the log's entry: `change.permanent` with
 * `change.answer` "open" until the trainer answers ("approved", "changed" or "dismissed"); one the trainer logs is
 * "applied" when saved. No table of its own: the asks are the open entries of the program's logs.
 */
export function markAsks(row, answer) {
  for (const e of row.entries) if (e.change?.permanent && !e.change.answer) e.change.answer = answer;
  return row;
}

/** The open asks of these programs: Map(programId → [{ logId, peId, doneOn, by, name, change }]), oldest first. */
export async function asksOf(programIds) {
  const out = new Map();
  if (!programIds.length) return out;
  const rows = await all(`SELECT id, program_id, done_on, trainer_name, entries, created_at FROM coach_workout_logs
    WHERE program_id IN (${programIds.map(() => "?").join(", ")}) AND entries LIKE '%"answer":"open"%' ORDER BY created_at`, programIds);
  for (const r of rows) {
    for (const e of parse(r.entries)) {
      if (!(e.change?.permanent && e.change.answer === "open")) continue;
      if (!out.has(r.program_id)) out.set(r.program_id, []);
      out.get(r.program_id).push({ logId: r.id, peId: e.peId, doneOn: r.done_on, by: r.trainer_name, name: e.name, change: e.change });
    }
  }
  return out;
}

/** The trainer's answer to one: "done", or "not_found" when it is no longer open on this program. */
export async function answerAsk(programId, logId, peId, answer) {
  const r = await logById(logId);
  if (!r || r.program_id !== programId) return "not_found";
  const entries = parse(r.entries);
  const e = entries.find(x => x.peId === peId);
  if (!(e?.change?.permanent && e.change.answer === "open")) return "not_found";
  e.change.answer = answer;
  await run(`UPDATE coach_workout_logs SET entries = ? WHERE id = ?`, [JSON.stringify(entries), logId]);
  return "done";
}
