import { readFileSync } from "node:fs";
import * as store from "../iq-store.js";
import * as programs from "../programs.js";
import { all, get, run } from "../db.js";
import { listingOf, saveListing } from "../store-listing.js";
import * as measurements from "../measurements.js";
import * as workoutLogs from "../workout-logs.js";
import { plannedOf, MAX_SETS } from "../../src/lib/workout-log.js";
import { exerciseById } from "../library.js";
import { MEASURES, MEASURE_KEYS, fromShown } from "../../src/lib/measures.js";
import { isRealDay } from "../../src/lib/date.js";
import { getSetting, setSetting } from "../settings.js";
import { libraryChanges, DAY_KIND, day, doseOf, madeWhen, oldKey } from "./studio2.js";

/*
 * Glenn's client programs from Studio 2, the old app (Glenn, 2 Jan 2027: "What about the workout programs I've created
 * for my clients from Studio 2. Are we able to restore those too and connect them with the clients I'm imported
 * here?", "We probably just have to match them by name since we don't have the same user IDs" and "For all of them,
 * some of my clients are archived, but they are still here").
 *
 * The programs hold real clients' names, emails and training, so they are not in the repository: Glenn makes the file
 * on his own computer from the old database's last copies (scripts/studio2-client-export.py) and uploads it himself on
 * Installation. Nothing in it is kept but the programs made from it. It is read in two steps:
 *
 *   check   matches each old client to one of his (archived ones too): by email, then by full name when only one has
 *           it. Glenn confirms the pairs, and picks or skips anybody it couldn't place.
 *   person  brings in one person's programs onto the client chosen, none made current. One request a person, so no
 *           request runs long on the host; the page goes through them in turn.
 *
 * The library first, on the first person: what studio2-library.json adds (as for his own programs, if not yet done)
 * and then studio2-library-2.json (the 234 other old names, reviewed by Glenn on 2 Jan 2027), in one change, undone
 * from Review Coach IQ like any other. Worked out against the library each time, so a second time adds nothing.
 *
 * Who has been brought in is kept in `studio2_client_programs` (coach_settings), by old id, so a person is never
 * brought in twice and somebody skipped can be brought in later with the same file.
 *
 * Then (Glenn, 2 Jan 2027: "Bring over the other trainers programs as well and put it under mine. Just have a
 * description or something who it came from", and "We already build out some of these program store requirements
 * such as a description field, so that we can just transfer these over. Take a look at what's on the old
 * ProgramStore_T and go from there"):
 *   others    the 93 programs other trainers made in the old app, onto his own record, each saying who made it and
 *             whether it was for a client (never which); their old names linked by studio2-library-3.json.
 *   listings  the first Program Store's listings (ProgramStore_T): each listed program, his own, a client's or another
 *             trainer's, gets a template with its Store listing filled in: the title, About the program from the
 *             description, the category and the program's goal from the old type, its level, and the price. Not put on
 *             sale: he adds a cover (the old photos are paths the dump doesn't hold) and sends it for review as any.
 *             His own listed programs are found on his record, brought in by Your programs from Studio 2 first.
 *
 * And the body measurements (Glenn, 2 Jan 2027: "we also have old Measurements (Measurement_T) for my clients at
 * Studio_2. Maybe we should add an import for those too"): each set on the client with their programs, his own on his
 * own record. Taken in pounds and inches; kept in metric as Coach keeps them. Forearm was added to Coach for them.
 *
 * And the logged sessions (Glenn, 2 Jan 2027: "Let's just do 3 for now", the workout logs): each client program's logs
 * ride with it in the file, and are saved as Coach's own logs on the program and day they were done on, oldest first,
 * through workout-logs.add, so they count for Last time and the estimated 1RMs as any session does.
 */

const DONE = "studio2_client_programs";
const FILES = ["studio2-library.json", "studio2-library-2.json", "studio2-library-3.json"];

/* Its changes applied to a copy of the library, to work out the next file against. */
function applied(now, changes) {
  const next = { ...now, movements: { ...now.movements }, exercises: [...now.exercises] };
  for (const { kind, id, after } of changes) {
    if (kind === "family") { next.movements[id] = after; continue; }
    const i = next.exercises.findIndex(x => x.id === id);
    if (i >= 0) next.exercises[i] = after; else next.exercises.push(after);
  }
  return next;
}

/* Both files' changes, and the library exercise each old name is. */
export function library(now = store.current()) {
  const changes = [], links = [], counts = { families: 0, exercises: 0, named: 0 };
  let state = now;
  for (const file of FILES) {
    const r = libraryChanges(state, file);
    changes.push(...r.changes);
    links.push(r);
    for (const k of Object.keys(counts)) counts[k] += r.counts[k];
    state = applied(state, r.changes);
  }
  /* An exercise both change once: the second's, worked out with the first's edits in it. */
  const last = new Map(changes.map(c => [`${c.kind} ${c.id}`, c]));
  changes.splice(0, changes.length, ...last.values());
  /* Each file's old names, compared however their spaces fall (studio2.js oldKey). */
  const names = FILES.map(f => new Set(Object.keys(JSON.parse(readFileSync(new URL(`./${f}`, import.meta.url), "utf8")).links).map(oldKey)));
  const link = (old) => {
    for (let i = FILES.length - 1; i >= 0; i--) if (names[i].has(oldKey(old))) return links[i].link(old);
    return null;
  };
  return { changes, link, counts };
}

/* A program's logged sessions and the estimated 1RMs they made, gone (taking an import back). */
export async function dropLogs(programId) {
  for (const l of await all(`SELECT id FROM coach_workout_logs WHERE program_id = ?`, [programId]))
    await run(`DELETE FROM coach_fitness_tests WHERE kind = 'onerm' AND data LIKE ?`, [`%"fromSession":"${l.id}"%`]);
  await run(`DELETE FROM coach_workout_logs WHERE program_id = ?`, [programId]);
}

/* A measured row's numbers in the file's order, and the words put in its note. */
const MEASURED = ["weight", "bodyFat", "neck", "shoulders", "chest", "waist", "hips", "armL", "armR", "thighL", "thighR",
  "calfL", "calfR", "heartRate", "bpSys", "bpDia", "forearmL", "forearmR"];
const BY_KEY = Object.fromEntries(MEASURES.map(m => [m.key, m]));

/*
 * One old set as Coach keeps it, or null when it has no numbers: [day, ...18 numbers in lb and inches, notes]. A number
 * outside a person's range (a waist of 3 in) is left out and counted; blood pressure only as its two numbers, the top
 * the higher.
 */
export function measuredOf(row) {
  const takenOn = String(row[0] || "");
  if (!isRealDay(takenOn)) return null;
  const values = Object.fromEntries(MEASURE_KEYS.map(k => [k, null]));
  let any = false, dropped = 0;
  MEASURED.forEach((key, i) => {
    const n = Number(row[i + 1]);
    if (!(n > 0)) return;
    const m = BY_KEY[key], metric = fromShown(m, n, "imperial");
    if (metric < m.min || metric > m.max) { dropped++; return; }
    values[key] = metric; any = true;
  });
  if (values.bpSys == null || values.bpDia == null || values.bpSys <= values.bpDia) {
    if ((values.bpSys ?? values.bpDia) != null) dropped++;
    values.bpSys = values.bpDia = null;
    any = MEASURE_KEYS.some(k => values[k] != null);
  }
  if (!any) return null;
  const note = [String(row[19] || "").trim().replace(/\s+/g, " "), "From Studio 2."].filter(Boolean).join(" · ").slice(0, 1000);
  return { values, takenOn, note, dropped };
}

/* Their sets onto `clientId`; the ids made, and how many sets and numbers were left out. */
async function measureIn(user, clientId, rows, made) {
  let sets = 0, skipped = 0, dropped = 0;
  for (const row of rows || []) {
    const m = measuredOf(row);
    if (!m) { skipped++; continue; }
    made.push(await measurements.add(clientId, user, m));
    sets++; dropped += m.dropped;
  }
  return { sets, skipped, dropped };
}
/* ------------------------------------------------------------------ logged sessions */

const LB = 0.45359237;
const round2 = (n) => Math.round(n * 100) / 100;
/* One old set, [reps, weight lb, seconds, rpe], as Coach keeps a set; what can't be right is left empty. */
function setOf([reps, lb, seconds]) {
  const kg = Number(lb) > 0 ? round2(Number(lb) * LB) : null;
  return {
    reps: Number(reps) > 0 && Number(reps) <= 200 ? Math.round(Number(reps)) : null,
    weightKg: kg != null && kg <= 600 ? kg : null,
    ...(Number(seconds) > 0 && Number(seconds) <= 7200 ? { seconds: Math.round(Number(seconds)) } : {}),
  };
}
const rpeOf = (sets) => { const r = sets.map(s => Number(s[3])).filter(n => n > 0); return r.length ? `RPE ${r.join(", ")}` : ""; };
/* An exercise added on the day, in words for the log's note: "Plank (60 s, 60 s)". */
function addedText([name, sets, notes]) {
  const each = sets.map(([r, lb, sec]) => [Number(r) > 0 ? String(r) : "", Number(lb) > 0 ? `${lb} lb` : "", Number(sec) > 0 ? `${sec} s` : ""]
    .filter(Boolean).join(" × ")).filter(Boolean);
  return `${name || "An exercise"}${each.length ? ` (${each.join(", ")})` : ""}${notes ? `: ${notes}` : ""}`;
}
const HHMM = /^\d{2}:\d{2}$/;

/* A program's days as made, each with its exercises in order. */
async function daysOf(programId) {
  const days = await all(`SELECT id, name FROM coach_program_days WHERE program_id = ? ORDER BY pos, id`, [programId]);
  const ex = await all(`SELECT * FROM coach_program_exercises WHERE program_id = ? ORDER BY pos, id`, [programId]);
  return days.map(d => ({ ...d, exercises: ex.filter(e => e.day_id === d.id) }));
}

/**
 * The logged sessions of the programs just made for `client` ([{ id, program }]), oldest first. Returns how many were
 * saved and how many couldn't be placed (their day had no exercises).
 */
async function logsIn(user, client, made) {
  const queue = made.flatMap(({ id, program }) => (Array.isArray(program[6]) ? program[6] : []).map(log => ({ id, program, log })))
    .sort((a, b) => `${a.log[1]} ${a.log[2]}`.localeCompare(`${b.log[1]} ${b.log[2]}`));
  if (!queue.length) return { saved: 0, skipped: 0 };
  const bests = await workoutLogs.bestsOf(client.id);
  const days = new Map();
  let saved = 0, skipped = 0;
  for (const { id, program, log } of queue) {
    const [di, doneOn, start, end, by, entries, added] = log;
    const oldDays = program[4];
    if (!isRealDay(String(doneOn || "")) || !oldDays[di]?.[2]?.length) { skipped++; continue; }
    if (!days.has(id)) days.set(id, await daysOf(id));
    const day = days.get(id)[oldDays.slice(0, di).filter(d => d[2].length).length];
    if (!day) { skipped++; continue; }
    const entry = (pe) => ({ peId: pe.id, exerciseId: pe.exercise_id, name: pe.display_name || exerciseById(pe.exercise_id)?.name || "",
      planned: plannedOf({ sets: pe.sets, reps: pe.reps, load: pe.load_text }) });
    let rows = (entries || []).map(([ri, sets, notes]) => {
      const pe = day.exercises[ri];
      if (!pe || !Array.isArray(sets)) return null;
      const more = sets.length > MAX_SETS ? `${sets.length - MAX_SETS} more sets in Studio 2` : "";
      return { ...entry(pe), done: true, sets: sets.slice(0, MAX_SETS).map(setOf),
        note: [String(notes || "").trim(), rpeOf(sets), more].filter(Boolean).join(" · ").slice(0, 300) };
    }).filter(Boolean);
    const details = {};
    if (HHMM.test(start || "")) details.start = start;
    if (HHMM.test(end || "") && end > start) details.end = end;
    if (!rows.length) { rows = day.exercises.map(pe => ({ ...entry(pe), done: false, sets: null, note: "" })); details.marked = true; }
    if (!rows.length) { skipped++; continue; }
    const also = (added || []).filter(a => Array.isArray(a) && Array.isArray(a[1])).map(addedText);
    const note = [also.length ? `Also done: ${also.join("; ")}` : "", "From Studio 2."].filter(Boolean).join(" · ").slice(0, 1000);
    const byClient = by === 1;
    const trainer = { id: user.id, name: by === 0 ? user.name : byClient ? fullName(client) : String(by || "").slice(0, 120) };
    await workoutLogs.add(client.id, trainer, {
      programId: id, programName: (await get(`SELECT name FROM coach_programs WHERE id = ?`, [id]))?.name || program[1],
      dayId: day.id, dayName: day.name, doneOn, entries: rows, details, note, units: "imperial", appointmentId: "",
    }, { byClient, bests });
    saved++;
  }
  return { saved, skipped };
}

const takeBackMeasured = async (ids) => { for (const id of ids) await run(`DELETE FROM coach_measurements WHERE id = ?`, [id]); };

/* The first Program Store's types, as Coach's goal and store category; Other keeps the goal read from the name. */
const TYPES = {
  "Fat loss": ["fat-loss", "fat-loss"], "Muscle building": ["muscle", "muscle"], "Increase strength": ["strength", "strength"],
  "Sports specific": ["power", "sport"], "Stretching and flexibility": ["mobility", "mobility"],
};
const LEVELS = { Beginner: "beginner", Intermediate: "intermediate", Advanced: "advanced" };

/*
 * A listed program's goal and level from its old listing, and a template of it with the listing filled in. Returns
 * the template's id.
 */
async function listIt(user, programId, [type, level, price], description) {
  const [goal, category] = TYPES[type] || [];
  if (goal) await run(`UPDATE coach_programs SET goal = ? WHERE id = ?`, [goal, programId]);
  if (LEVELS[level]) await run(`UPDATE coach_programs SET level = ? WHERE id = ?`, [LEVELS[level], programId]);
  const program = await get(`SELECT * FROM coach_programs WHERE id = ?`, [programId]);
  const templateId = await programs.saveAsTemplate(user, program, program.name);
  const template = await get(`SELECT * FROM coach_programs WHERE id = ?`, [templateId]);
  const cents = Math.round(Number(price) * 100);
  await saveListing(template, {
    ...listingOf(template), title: program.name.slice(0, 60), about: String(description || "").slice(0, 2000),
    priceCents: cents >= 50 ? Math.min(cents, 100000) : 0, ...(category ? { category } : {}),
  });
  return templateId;
}

export async function done() {
  const had = await getSetting(DONE);
  try { return had ? JSON.parse(had) : { people: {}, programs: 0 }; } catch { return { people: {}, programs: 0 }; }
}

/* What each program was for and at what level, read from its name and notes; General and intermediate otherwise. */
export function goalOf(name, description = "") {
  const t = `${name} ${description}`.toLowerCase();
  if (/mobility|stretch|\bsmr\b|foam roll|flexib/.test(t)) return "mobility";
  if (/fat|burn|shred|lean|weight loss|tone|slim/.test(t)) return "fat-loss";
  if (/power|explosive|plyo/.test(t)) return "power";
  if (/strength|strong|\b\d?rm\b/.test(t)) return "strength";
  if (/endurance|cardio|conditioning|marathon|run\b/.test(t)) return "endurance";
  if (/muscle|mass|hypertroph|bulk|size/.test(t)) return "muscle";
  return "general";
}
export const levelOf = (name, description = "") => {
  const t = `${name} ${description}`.toLowerCase();
  return /beginner|\b101\b|intro|basic|level ?one|starter/.test(t) ? "beginner" : /advanced|elite|level ?three/.test(t) ? "advanced" : "intermediate";
};

const key = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
const fullName = (c) => `${c.firstName || ""} ${c.lastName || ""}`.trim();

/* The file as uploaded, or an error message. */
export function readFile(file) {
  if (!file || file.kind !== "studio2-client-programs" || file.version !== 1 || typeof file.clients !== "object" || !Array.isArray(file.programs))
    return { error: "That isn't the file from your old programs. Choose studio2-client-programs.json." };
  return { file };
}

/*
 * The old clients, each with the client of Glenn's it is: `clients` his list (archived ones included, his own record
 * left out). An email both have, when only one of his has it; otherwise a full name only one of his has.
 */
export async function check(file, clients) {
  const had = await done();
  const byEmail = new Map(), byName = new Map();
  for (const c of clients) {
    const e = (c.email || "").trim().toLowerCase();
    if (e) byEmail.set(e, [...(byEmail.get(e) || []), c]);
    const n = key(fullName(c));
    if (n) byName.set(n, [...(byName.get(n) || []), c]);
  }
  const { link } = library();
  const unknown = new Set();
  const people = Object.entries(file.clients).map(([oldId, [first, last, email]]) => {
    const mine = file.programs.filter(p => p[0] === oldId);
    const measured = (file.measurements?.[oldId] || []).length;
    const logs = mine.reduce((n, p) => n + (Array.isArray(p[6]) ? p[6].length : 0), 0);
    for (const p of mine) for (const d of p[4]) for (const x of d[2]) if (!link(x[0])) unknown.add(x[0]);
    const e = (email || "").toLowerCase();
    let match = null, how = null;
    if (e && byEmail.get(e)?.length === 1) { match = byEmail.get(e)[0]; how = "email"; }
    else if (byName.get(key(`${first} ${last}`))?.length === 1) { match = byName.get(key(`${first} ${last}`))[0]; how = "name"; }
    return {
      oldId, name: `${first || ""} ${last || ""}`.trim() || "No name", email: e, programs: mine.length, measured, logs,
      clientId: match?.id || "", how, done: had.people[oldId] || null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  for (const o of file.others || []) for (const d of o[5] || []) for (const x of d[2]) if (!link(x[0])) unknown.add(x[0]);
  const others = file.others || [];
  return {
    others: { programs: others.length, trainers: new Set(others.map(o => o[0])).size, listed: others.filter(o => o[6]).length, done: had.others || null },
    ownMeasured: { sets: (file.ownMeasurements || []).length, done: had.ownMeasured || null },
    listings: { own: (file.ownStore || []).length, clients: file.programs.filter(p => p[5]).length, done: had.ownStore || null },
    people, unknown: [...unknown],
    clients: clients.map(c => ({ id: c.id, name: fullName(c), email: c.email || "", archived: !!c.archived })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * One person's programs onto `client`: `items` their programs from the file. Throws store.Refused if the library
 * would break (nothing saved then), or an Error with a message.
 */
export async function bringIn(user, oldId, client, items, measured = []) {
  const had = await done();
  if (had.people[oldId]) throw new Error("Their old programs have already been brought in.");
  if (!store.isLive()) throw new Error("The library's database isn't ready, so nothing was brought in. Try again in a minute.");
  const { changes, link, counts } = library();
  const missing = [...new Set(items.flatMap(p => p[4].flatMap(d => d[2].map(x => x[0]))).filter(n => !link(n)))];
  if (missing.length) throw new Error(`Not in the library yet: ${missing.slice(0, 5).join(", ")}. Nothing was brought in.`);
  let history = null;
  if (changes.length) history = await store.change(changes, user, `From Studio 2, your client programs: ${counts.exercises} new exercises, new names on ${counts.named}`);
  const made = [], madeSets = [], withLogs = [];
  let sizes, sessions;
  try {
    for (const program of items) {
      const id = await one(user, client, program, link, made);
      if (id) withLogs.push({ id, program });
      if (id && program[5]) made.push(await listIt(user, id, program[5], program[3]));
    }
    sessions = await logsIn(user, client, withLogs);
    sizes = await measureIn(user, client.id, measured, madeSets);
  } catch (err) {
    /* The ones made for them so far are taken back, so trying again makes no doubles. */
    await takeBack(made); await takeBackMeasured(madeSets);
    throw err;
  }
  const now = await done();
  const count = items.filter(p => p[4].some(d => d[2].length)).length;
  now.people[oldId] = { at: new Date().toISOString(), clientId: client.id, programs: count, measured: sizes.sets, logs: sessions.saved };
  now.programs = (now.programs || 0) + count;
  now.logs = (now.logs || 0) + sessions.saved;
  now.measured = (now.measured || 0) + sizes.sets;
  if (history) now.library = { at: new Date().toISOString(), counts, history };
  await setSetting(DONE, JSON.stringify(now));
  await madeWhen(withLogs.map(({ id, program }) => [id, program[2]]));
  return { made: count, measured: sizes, logs: sessions, library: changes.length ? counts : null };
}

/* One program, with its days and exercises, its id put in `made` as soon as it is made; none when it has no exercise. */
async function one(user, client, [, name, madeOn, description, days], link, made, from = "From Studio 2") {
  const kept = days.filter(d => d[2].length);
  if (!kept.length) return null;
  const goal = goalOf(name, description);
  const notes = [description, `${from}, made ${day(madeOn)}.`].filter(Boolean).join("\n\n");
  const id = await programs.create(user.id, client, "", {
    name: name || "Program", goal, level: levelOf(name, description), notes: notes.slice(0, 2000), kind: goal === "mobility" ? "mobility" : "own",
    days: kept.map(d => ({ name: (d[0] || "Day").slice(0, 60), kind: DAY_KIND(name, d[0] || "", goal) })),
  });
  made.push(id);
  const dayRows = await all(`SELECT id FROM coach_program_days WHERE program_id = ? ORDER BY pos`, [id]);
  for (let i = 0; i < kept.length; i++) {
    const [dayName, dayNotes, rows] = kept[i];
    if (dayNotes) await programs.updateDay(dayRows[i].id, id, { notes: dayNotes.slice(0, 1000) });
    for (const item of rows) {
      const shown = (item[1] || item[0]).slice(0, 120);
      const dose = doseOf(item, shown);
      if (dose.error) throw new Error(`${name}, ${dayName}, ${shown}: ${dose.error}`);
      await programs.addExercise({ id }, dayRows[i].id, link(item[0]), dose);
    }
  }
  return id;
}

/* What the library needs first, and the old names it can't place, for a set of programs whose days are at `at`. */
async function ready(user, programsList, at) {
  if (!store.isLive()) throw new Error("The library's database isn't ready, so nothing was brought in. Try again in a minute.");
  const { changes, link, counts } = library();
  const missing = [...new Set(programsList.flatMap(p => (p[at] || []).flatMap(d => d[2].map(x => x[0]))).filter(n => !link(n)))];
  if (missing.length) throw new Error(`Not in the library yet: ${missing.slice(0, 5).join(", ")}. Nothing was brought in.`);
  const history = changes.length ? await store.change(changes, user, `From Studio 2: ${counts.exercises} new exercises, new names on ${counts.named}`) : null;
  return { link, counts: changes.length ? counts : null, history };
}
const takeBack = async (made) => {
  for (const id of made) await dropLogs(id);
  for (const id of made) for (const t of ["coach_program_exercises", "coach_program_days", "coach_program_history"]) await run(`DELETE FROM ${t} WHERE program_id = ?`, [id]);
  for (const id of made) await run(`DELETE FROM coach_programs WHERE id = ?`, [id]);
};

/**
 * The other trainers' programs onto `self`, their own record: [made by, for a client, name, made on, description, days,
 * listing] each. Once.
 */
export async function bringInOthers(user, self, items) {
  const had = await done();
  if (had.others) throw new Error("The other trainers' programs have already been brought in.");
  const { link, counts, history } = await ready(user, items, 5);
  const made = [], dated = [];
  let count = 0;
  try {
    for (const [by, forClient, ...program] of items) {
      const id = await one(user, self, ["", ...program.slice(0, 4)], link, made, `Made by ${by} in Studio 2${Number(forClient) ? " for a client" : ""}`);
      if (!id) continue;
      count++;
      dated.push([id, program[1]]);
      if (program[4]) made.push(await listIt(user, id, program[4], program[2]));
    }
  } catch (err) { await takeBack(made); throw err; }
  const now = await done();
  now.others = { at: new Date().toISOString(), programs: count };
  if (history) now.library = { at: new Date().toISOString(), counts, history };
  await setSetting(DONE, JSON.stringify(now));
  await madeWhen(dated);
  return { made: count, library: counts };
}

/** Their own old measurements onto `selfId`, their own record. Once. */
export async function bringInOwnMeasured(user, selfId, rows) {
  const had = await done();
  if (had.ownMeasured) throw new Error("Your own measurements have already been brought in.");
  const made = [];
  let sizes;
  try { sizes = await measureIn(user, selfId, rows, made); } catch (err) { await takeBackMeasured(made); throw err; }
  const now = await done();
  now.ownMeasured = { at: new Date().toISOString(), sets: sizes.sets };
  await setSetting(DONE, JSON.stringify(now));
  return sizes;
}

/**
 * Their own listed programs, as brought in on `selfId` by Your programs from Studio 2: [name, made on, listing] each,
 * found by name and the date in its notes. Once; those not found are counted.
 */
export async function bringInOwnListings(user, selfId, rows) {
  const had = await done();
  if (had.ownStore) throw new Error("Your old store listings have already been brought in.");
  const made = [];
  let missing = 0;
  try {
    for (const [name, madeOn, listing] of rows) {
      const found = await get(`SELECT id, notes FROM coach_programs WHERE client_id = ? AND template = 0 AND name = ? AND notes LIKE ? ORDER BY created_at LIMIT 1`,
        [selfId, name, `%From Studio 2, made ${day(madeOn)}.%`]);
      if (!found) { missing++; continue; }
      const about = found.notes.replace(/\s*From Studio 2, made [^.]*\.\s*$/, "");
      made.push(await listIt(user, found.id, listing, about));
    }
  } catch (err) { await takeBack(made); throw err; }
  if (!made.length && missing) throw new Error("Bring in your own programs from Studio 2 first, above.");
  const now = await done();
  now.ownStore = { at: new Date().toISOString(), listings: made.length, missing };
  await setSetting(DONE, JSON.stringify(now));
  return { listings: made.length, missing };
}
