import { readFileSync } from "node:fs";
import { all, get, run } from "../db.js";
import * as store from "../iq-store.js";
import * as programs from "../programs.js";
import { nameKey } from "../coach-iq.js";
import { getSetting, setSetting } from "../settings.js";
import { isRealDay } from "../../src/lib/date.js";

/*
 * Glenn's own programs from Studio 2, the old app (Glenn, 2 Jan 2027: "I have some older workout programs that i had
 * from Studio version 2 … Can we go through them and maybe restore some of the old workout programs and put it on my
 * account?", then "All of them, can we connect the exercises properly with our new way of doing it here on Coach?" and
 * "Go online and research the names and maybe add the alternative names … so that we can expand our library").
 *
 * Read once from the old database's last copy (trainability-main-5.sql, 3 Oct 2026; Program_T, Workout_T,
 * WorkoutExercise_T and Exercise_T), his 29 programs made for him, in studio2-programs.json:
 *   [name, made on, description, [[day name, day notes, [[old exercise, name as written there, sets, reps, tempo,
 *   intensity, rest seconds, joined to the one before, note]]]]].
 * studio2-library.json says what the library gains (families, exercises, alternative names, easier steps, all
 * reviewed by Glenn on 2 Jan 2027) and which library exercise each of the 240 old names is (`links`).
 *
 * One go, by the Primary Master, onto their own record (Your own training): the library first, in one change with
 * its history (undone from Review Coach IQ like any other), then the programs, none made current. Done once:
 * `studio2_programs` in coach_settings.
 */

const read = (name) => JSON.parse(readFileSync(new URL(`./${name}`, import.meta.url), "utf8"));
const DONE = "studio2_programs";

/* What each program was for and at what level, by Glenn's descriptions and doses; Muscle size and intermediate otherwise. */
const GOAL = {
  "SMR Techniques": "mobility", "Thoracic Mobility + Core": "mobility", "The Powerhouse": "strength", "LevelTwo": "strength",
  "The Two-Three": "fat-loss", "Burner WoM NOV18": "fat-loss", "Reboot": "fat-loss", "Hhhh": "fat-loss", "[IP] 30-day Challenge": "fat-loss",
  "The Breakdown": "endurance", "[IP] Upper and Lower Body Evaluation": "general", "Bodyweight 101": "general", "TRX Training": "general",
  "The ARC": "general", "test 4": "general",
};
const LEVEL = {
  "The Minesweeper": "advanced", "F19": "advanced", "The Grim": "advanced", "Bodyweight 101": "beginner",
  "[IP] Upper and Lower Body Evaluation": "beginner", "SMR Techniques": "beginner", "Reboot": "beginner",
};
/* What each day trains, from its name (Day 1: Legs, Push Day, Chest and Triceps); a day its name doesn't say is
   left Not specified, as a trainer would leave it. */
export const DAY_KIND = (program, day, goal = GOAL[program]) => {
  if (goal === "mobility") return "mobility";
  const d = day.toLowerCase();
  if (/circuit|amrap|\bhit\b/.test(d)) return "circuit";
  if (/\bpush\b/.test(d)) return "push";
  if (/\bpull\b/.test(d)) return "pull";
  const lower = /leg|lower|quad|ham(s|string)?\b|glute/.test(d), upper = /chest|shoulder|back|arm|bicep|tricep|trap|upper/.test(d);
  if (lower && !upper) return "legs";
  if (upper && !lower) return "upper";
  if ((lower && upper) || /full body|full-body/.test(d)) return "full";
  return "any";
};
export const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Whether it has been done, and when. */
export async function status() {
  const had = await getSetting(DONE);
  let done = null;
  try { done = had ? JSON.parse(had) : null; } catch { done = null; }
  return { programs: read("studio2-programs.json").length, done };
}

/*
 * The library's changes, worked out against the library as it is now: a family or exercise already there by name is
 * used, not added again; a name already taken is left off; an easier step is added only between two that are there.
 * Returns the changes and how each id in the file maps to the library's.
 */
export function libraryChanges(now = store.current(), file = "studio2-library.json") {
  const add = read(file);
  const familyIds = new Map(Object.entries(now.movements).map(([id, f]) => [f.label.toLowerCase(), id]));
  const byId = new Map(now.exercises.map(x => [x.id, x]));
  const taken = new Map();
  for (const x of now.exercises) for (const n of [x.name, ...(x.aliases || []), ...(x.formerNames || [])]) taken.set(nameKey(n), x.id);
  const changes = [], remap = new Map();
  const families = {};
  for (const [id, f] of Object.entries(add.families)) {
    const there = familyIds.get(f.label.toLowerCase());
    if (there) remap.set(id, there);
    else { families[id] = f; changes.push({ kind: "family", id, after: f }); }
  }
  const rows = new Map();
  for (const x of add.exercises) {
    const there = taken.get(nameKey(x.name));
    if (there) { remap.set(x.id, there); continue; }
    const aliases = x.aliases.filter(n => !taken.has(nameKey(n)));
    const row = { ...x, aliases, movement: remap.get(x.movement) || x.movement };
    rows.set(x.id, row);
    for (const n of [row.name, ...aliases]) taken.set(nameKey(n), x.id);
  }
  /* Alternative names for exercises already there. */
  const edited = new Map();
  const editable = (id) => edited.get(id) || (byId.has(id) ? { ...byId.get(id), aliases: [...(byId.get(id).aliases || [])], harder: [...(byId.get(id).harder || [])] } : null);
  for (const { id, add: names } of add.aliases) {
    const x = editable(id);
    if (!x || x.status === "retired") continue;
    const fresh = names.filter(n => !taken.has(nameKey(n)));
    if (!fresh.length) continue;
    x.aliases.push(...fresh.map(n => n.toLowerCase()));
    for (const n of fresh) taken.set(nameKey(n), id);
    edited.set(id, x);
  }
  /* Easier steps: the way up to each new intermediate or advanced exercise. */
  for (const [hard, easier] of Object.entries(add.easierOf)) {
    if (!rows.has(hard)) continue;
    for (const e of easier) {
      const to = remap.get(e) || e;
      if (rows.has(to)) { const r = rows.get(to); r.harder = [...new Set([...(r.harder || []), hard])]; continue; }
      const x = editable(to);
      if (!x) continue;
      if (!x.harder.includes(hard)) x.harder.push(hard);
      edited.set(to, x);
    }
  }
  for (const [id, row] of rows) changes.push({ kind: "exercise", id, after: row });
  for (const [id, x] of edited) changes.push({ kind: "exercise", id, after: x });
  /* An old name however its spaces fall (Glenn, 2 Jan 2027: fifteen names in the third file kept a space at an end, and
     the file from his computer has every name trimmed, so the other trainers' programs weren't brought in). */
  const spaced = new Map(Object.entries(add.links).map(([k, v]) => [oldKey(k), v]));
  const link = (oldName) => {
    const id = add.links[oldName] || spaced.get(oldKey(oldName));
    return remap.get(id) || id;
  };
  return { changes, link, counts: { families: Object.keys(families).length, exercises: rows.size, named: edited.size } };
}

/* One exercise's dose as Coach writes it: tempo 2/0/2 as 2-0-2, the old intensity (10RM, Moderate) as effort, the
   old weight (variableLoad, in pounds: Glenn, 2 Jan 2027) as the load, "60 lb". */
/** An old exercise name as the lookups compare it: spaces at the ends gone and runs of them made one. */
export const oldKey = (name) => String(name || "").replace(/\s+/g, " ").trim();

export function doseOf([, writtenAs, sets, reps, tempo, intensity, rest, joined, note, load], shownName) {
  const slashed = /^\d+(\/\d+){2,3}$/.test(tempo) ? tempo.replace(/\//g, "-") : "";
  const effort = [intensity, !slashed && tempo ? `${tempo} tempo` : ""].filter(Boolean).join(", ");
  return programs.doseFrom({
    displayName: shownName, sets: sets || "", reps: reps || "", tempo: slashed, effort: effort.slice(0, 60),
    rest: rest ? `${rest} s` : "", note: (note || "").slice(0, 300), superset: !!joined,
    load: Number(load) > 0 ? `${Number(load)} lb` : "",
  });
}

/**
 * Bring them in: `user` the Primary Master, `selfId` their own record. Throws store.Refused if the library would break
 * (nothing is saved then), or an Error with a message.
 */
export async function bringIn(user, selfId, client) {
  if ((await status()).done) throw new Error("Your old programs have already been brought in.");
  if (!store.isLive()) throw new Error("The library's database isn't ready, so nothing was brought in. Try again in a minute.");
  const { changes, link, counts } = libraryChanges();
  const history = changes.length
    ? await store.change(changes, user, `From Studio 2: ${counts.exercises} new exercises, new names on ${counts.named}`)
    : null;
  const made = [];
  for (const [name, madeOn, description, days] of read("studio2-programs.json")) {
    const kept = days.filter(d => d[2].length);
    const notes = [description, `From Studio 2, made ${day(madeOn)}.`].filter(Boolean).join("\n\n");
    const id = await programs.create(user.id, client, "", {
      name, goal: GOAL[name] || "muscle", level: LEVEL[name] || "intermediate", notes, kind: GOAL[name] === "mobility" ? "mobility" : "own",
      days: kept.map(d => ({ name: d[0], kind: DAY_KIND(name, d[0]) })),
    });
    const program = { id };
    const dayRows = await all(`SELECT id FROM coach_program_days WHERE program_id = ? ORDER BY pos`, [id]);
    for (let i = 0; i < kept.length; i++) {
      const [, dayNotes, items] = kept[i];
      const dayId = dayRows[i].id;
      if (dayNotes) await programs.updateDay(dayId, id, { notes: dayNotes.slice(0, 1000) });
      for (const item of items) {
        const shown = item[1] || item[0];
        const dose = doseOf(item, shown);
        if (dose.error) throw new Error(`${name}, ${kept[i][0]}, ${shown}: ${dose.error}`);
        await programs.addExercise(program, dayId, link(item[0]), dose);
      }
    }
    made.push([id, madeOn]);
  }
  const done = { at: new Date().toISOString(), by: user.name || "", programs: made.length, library: counts, history };
  await setSetting(DONE, JSON.stringify(done));
  await madeWhen(made);
  return done;
}

/* Each program dated as made in the old app (Glenn, 2 Jan 2027: "There should be a created column on Program_T"), from
   its created date in the file, so Timeline and "N programs with you" show when it was really made. Done only once the
   step is marked done: a broken try's programs keep the time they were made, which is how the next try finds and clears
   them (pending.js). Noon, so the day holds in every time zone. */
export async function madeWhen(pairs) {
  for (const [id, madeOn] of pairs) if (id && isRealDay(String(madeOn || "")))
    await run(`UPDATE coach_programs SET created_at = ? WHERE id = ?`, [`${madeOn}T12:00:00.000Z`, id]);
}

/**
 * Programs brought in before they were dated as made (build 1.0.399; Glenn, 2 Jan 2027, his own 29 and some clients'
 * brought in on 1.0.398): dated now from the "made <date>." their description ends with. Once, at start, only
 * programs made up to the last Studio 2 step that finished, and never while a step is part way (pending.js finds a
 * broken try's programs by the time they were made). Returns how many were dated.
 */
export async function dateEarlier() {
  if (await getSetting("studio2_dated")) return 0;
  const pending = JSON.parse((await getSetting("studio2_pending")) || "{}");
  if (Object.keys(pending).length) return 0;
  const own = JSON.parse((await getSetting(DONE)) || "null");
  const theirs = JSON.parse((await getSetting("studio2_client_programs")) || "null");
  const ats = [own?.at, theirs?.others?.at, ...Object.values(theirs?.people || {}).map(p => p.at)].filter(Boolean).sort();
  if (!ats.length) return 0;
  const until = new Date(Date.parse(ats.at(-1)) + 60000).toISOString();
  let n = 0;
  for (const r of await all(`SELECT id, created_at, notes FROM coach_programs WHERE template = 0 AND created_at <= ? AND notes LIKE ?`, [until, "%Studio 2%, made %"])) {
    const m = /(?:From Studio 2|in Studio 2(?: for a client)?), made ([A-Z][a-z]{2} \d{1,2}, \d{4})\.\s*$/.exec(String(r.notes || ""));
    const t = m && Date.parse(`${m[1]} 12:00 UTC`);
    if (!t) continue;
    const iso = new Date(t).toISOString().slice(0, 10);
    if (!isRealDay(iso) || String(r.created_at).slice(0, 10) === iso) continue;
    await run(`UPDATE coach_programs SET created_at = ? WHERE id = ?`, [`${iso}T12:00:00.000Z`, r.id]);
    n++;
  }
  await setSetting("studio2_dated", JSON.stringify({ at: new Date().toISOString(), programs: n }));
  return n;
}

/* For a test: the record it went on, to check against. */
export const doneFor = async () => get(`SELECT value FROM coach_settings WHERE name = ?`, [DONE]);
export const forget = () => run(`DELETE FROM coach_settings WHERE name = ?`, [DONE]);
