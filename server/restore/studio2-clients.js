import { readFileSync } from "node:fs";
import * as store from "../iq-store.js";
import * as programs from "../programs.js";
import { all, run } from "../db.js";
import { getSetting, setSetting } from "../settings.js";
import { libraryChanges, DAY_KIND, day, doseOf } from "./studio2.js";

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
 */

const DONE = "studio2_client_programs";
const FILES = ["studio2-library.json", "studio2-library-2.json"];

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
  const names = FILES.map(f => JSON.parse(readFileSync(new URL(`./${f}`, import.meta.url), "utf8")).links);
  const link = (old) => {
    for (let i = FILES.length - 1; i >= 0; i--) if (names[i][old]) return links[i].link(old);
    return null;
  };
  return { changes, link, counts };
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
    for (const p of mine) for (const d of p[4]) for (const x of d[2]) if (!link(x[0])) unknown.add(x[0]);
    const e = (email || "").toLowerCase();
    let match = null, how = null;
    if (e && byEmail.get(e)?.length === 1) { match = byEmail.get(e)[0]; how = "email"; }
    else if (byName.get(key(`${first} ${last}`))?.length === 1) { match = byName.get(key(`${first} ${last}`))[0]; how = "name"; }
    return {
      oldId, name: `${first || ""} ${last || ""}`.trim() || "No name", email: e, programs: mine.length,
      clientId: match?.id || "", how, done: had.people[oldId] || null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return {
    people, unknown: [...unknown],
    clients: clients.map(c => ({ id: c.id, name: fullName(c), email: c.email || "", archived: !!c.archived })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * One person's programs onto `client`: `items` their programs from the file. Throws store.Refused if the library
 * would break (nothing saved then), or an Error with a message.
 */
export async function bringIn(user, oldId, client, items) {
  const had = await done();
  if (had.people[oldId]) throw new Error("Their old programs have already been brought in.");
  if (!store.isLive()) throw new Error("The library's database isn't ready, so nothing was brought in. Try again in a minute.");
  const { changes, link, counts } = library();
  const missing = [...new Set(items.flatMap(p => p[4].flatMap(d => d[2].map(x => x[0]))).filter(n => !link(n)))];
  if (missing.length) throw new Error(`Not in the library yet: ${missing.slice(0, 5).join(", ")}. Nothing was brought in.`);
  let history = null;
  if (changes.length) history = await store.change(changes, user, `From Studio 2, your client programs: ${counts.exercises} new exercises, new names on ${counts.named}`);
  const made = [];
  try {
    for (const program of items) await one(user, client, program, link, made);
  } catch (err) {
    /* The ones made for them so far are taken back, so trying again makes no doubles. */
    for (const id of made) for (const t of ["coach_program_exercises", "coach_program_days", "coach_program_history"]) await run(`DELETE FROM ${t} WHERE program_id = ?`, [id]);
    for (const id of made) await run(`DELETE FROM coach_programs WHERE id = ?`, [id]);
    throw err;
  }
  const now = await done();
  now.people[oldId] = { at: new Date().toISOString(), clientId: client.id, programs: made.length };
  now.programs = (now.programs || 0) + made.length;
  if (history) now.library = { at: new Date().toISOString(), counts, history };
  await setSetting(DONE, JSON.stringify(now));
  return { made: made.length, library: changes.length ? counts : null };
}

/* One program, with its days and exercises, its id put in `made` as soon as it is made; none when it has no exercise. */
async function one(user, client, [, name, madeOn, description, days], link, made) {
  const kept = days.filter(d => d[2].length);
  if (!kept.length) return;
  const goal = goalOf(name, description);
  const notes = [description, `From Studio 2, made ${day(madeOn)}.`].filter(Boolean).join("\n\n");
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
}
