import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import { checkLibrary } from "./iq-check.js";
import { readPrinciples } from "./principles-files.js";

/**
 * Coach IQ's library, kept in the app (Glenn, 17 Oct 2026: "Is there another
 * way so it's app controlled?" … "Yes, use LIH").
 *
 * Its families, versions and conditions are rows in `coach_iq_docs`, each the
 * same JSON as in coach-iq/exercises.json and conditions.json; so are its
 * principles (kind "principle", keyed by topic: principles-files.js has
 * their shape), since build 1.0.16 (Glenn, 17 Oct 2026: "Do all 3"). Those
 * files load it the first time the app starts with none of a kind, and stay
 * in the code as its starting copy and a backup (an export from the app can
 * be written back into them: `npm run iq -- --import <file>`).
 *
 * Every change goes through `change()`: the whole library as it would be is
 * checked with Coach IQ's rules (iq-check.js, the same ones `npm run
 * check-iq` runs) and refused, with the reasons, if it would break; saved
 * otherwise, with a history record (lih…) holding each touched row before and
 * after, so any change can be undone.
 *
 * The library is held in memory, read at start, and replaced on each change;
 * whoever needs it asks `current()` and may listen with `onChange`. Until the
 * database has answered (or if it never does), the files are the library, so
 * Billy and the screens work either way.
 */

const read = (name) => JSON.parse(readFileSync(new URL(`../coach-iq/${name}`, import.meta.url), "utf8"));

function fromFiles() {
  const { movements, exercises } = read("exercises.json");
  const { conditions } = read("conditions.json");
  return { movements, exercises, conditions, principles: readPrinciples() };
}

let state = fromFiles();
let fromDatabase = false;
const listeners = new Set();

/** The library as it stands: { movements, exercises, conditions, principles }. Never change it in place. */
export const current = () => state;
/** Whether the library is the database's (true) or still the files' (false). */
export const isLive = () => fromDatabase;
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function replace(next) {
  state = next;
  for (const fn of listeners) {
    try { fn(state); } catch (err) { console.error(`A listener on the library failed: ${err.message}`); }
  }
}

/* Rows into a library, in their order. */
function assemble(rows) {
  const sorted = [...rows].sort((a, b) => Number(a.pos) - Number(b.pos));
  const of = (kind) => sorted.filter(r => r.kind === kind).map(r => [r.id, JSON.parse(r.data)]);
  return {
    movements: Object.fromEntries(of("family")),
    exercises: of("exercise").map(([, x]) => x),
    conditions: of("condition").map(([, c]) => c),
    principles: of("principle").map(([, p]) => p),
  };
}

const now = () => new Date().toISOString();

/**
 * Read the library from the database, loading it from the files the first
 * time. Marks the Primary Master made before the library moved (reviews.js,
 * "App now, file later") are written into it then, so an approval is not lost
 * in the move.
 */
export async function load() {
  let rows = await all(`SELECT kind, id, pos, data FROM coach_iq_docs`);
  if (!rows.length) {
    const lib = fromFiles();
    const latest = new Map();
    for (const m of await all(`SELECT kind, target, mark, created_at FROM coach_iq_reviews ORDER BY created_at`)) latest.set(`${m.kind}:${m.target}`, m);
    const marked = (kind, doc, key) => {
      const m = latest.get(`${kind}:${key}`);
      if (m?.mark === "approve") return { ...doc, status: "reviewed", reviewed: String(m.created_at).slice(0, 10) };
      if (m?.mark === "flag" && doc.status === "reviewed") return { ...doc, status: "draft", reviewed: null };
      return doc;
    };
    let pos = 0;
    const stamp = now();
    for (const [id, f] of Object.entries(lib.movements)) await insertDoc("family", id, f, pos++, stamp);
    for (const x of lib.exercises) await insertDoc("exercise", x.id, marked("exercise", x, x.id), pos++, stamp);
    for (const c of lib.conditions) await insertDoc("condition", c.key, marked("condition", c, c.key), pos++, stamp);
    await insertWithNewId("libraryHistory", (id) => run(
      `INSERT INTO coach_iq_history (id, summary, changes, changed_by, changed_by_name, changed_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, `Loaded from the files: ${Object.keys(lib.movements).length} families, ${lib.exercises.length} versions, ${lib.conditions.length} conditions`, "[]", "", "Coach", stamp]));
    rows = await all(`SELECT kind, id, pos, data FROM coach_iq_docs`);
  }
  /* The principles joined the library after it first went live (build
     1.0.16): loaded from their files on their own the first time. */
  if (!rows.some(r => r.kind === "principle")) {
    const principles = readPrinciples();
    let pos = Number((await get(`SELECT MAX(pos) AS top FROM coach_iq_docs`))?.top) || 0;
    const stamp = now();
    for (const p of principles) await insertDoc("principle", p.key, p, ++pos, stamp);
    await insertWithNewId("libraryHistory", (id) => run(
      `INSERT INTO coach_iq_history (id, summary, changes, changed_by, changed_by_name, changed_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, `Loaded the principles from the files: ${principles.length} topics`, "[]", "", "Coach", stamp]));
    rows = await all(`SELECT kind, id, pos, data FROM coach_iq_docs`);
  }
  /* A topic added to the files after the principles went in (strength
     levels, Run 1, U-15): loaded on its own, as the file has it (a draft,
     for the Primary Master to review), never over one already in the app. */
  const had = new Set(rows.filter(r => r.kind === "principle").map(r => r.id));
  const added = readPrinciples().filter(p => !had.has(p.key));
  if (added.length) {
    let pos = Number((await get(`SELECT MAX(pos) AS top FROM coach_iq_docs`))?.top) || 0;
    const stamp = now();
    for (const p of added) await insertDoc("principle", p.key, p, ++pos, stamp);
    await insertWithNewId("libraryHistory", (id) => run(
      `INSERT INTO coach_iq_history (id, summary, changes, changed_by, changed_by_name, changed_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, `Added from the files: ${added.map(p => p.title).join(", ")}`, "[]", "", "Coach", stamp]));
    rows = await all(`SELECT kind, id, pos, data FROM coach_iq_docs`);
  }
  fromDatabase = true;
  replace(assemble(rows));
  await readFromFiles(ACSM_2026, BEFORE_ACSM);
  await readFromFiles(TRAINHEROIC_2026, BEFORE_TRAINHEROIC);
  await readFromFiles(LIGHT_WEEK, BEFORE_LIGHT_WEEK);
}

/* The ACSM position stand (2026) read into the principles from their files (Glenn, 29 Dec 2026: "Yes to all, edit the
   principles here"), once, as one change that can be undone. A topic still as the files had it before is replaced by
   the file's new text, a draft for the Primary Master to approve again; one edited in the app since is left alone and
   named in the change's summary, to be copied over by hand. The hashes are of the topics' old text. */
const ACSM_2026 = "Read the ACSM position stand (2026) into the principles";
const BEFORE_ACSM = {
  sets: "0d6beebd6ddd0fef", load: "b87c9acca3b437be", reps: "5ea824fe2dbcd0a5", "frequency-and-variety": "18f3651ee51cba02",
  designing: "3a001e6d4e366b98", rest: "6b7c5cdcd5ce1c64", tempo: "85f019fa05769f6a", periodization: "df26f853487406de",
};
/* The same for the TrainHeroic blog's points (Glenn, 31 Dec 2026: "write the eight points into principles files
   here"): six topics as drafts again, each point marked as not yet reviewed, one with an open point for Glenn; its new
   topic, Warming up before a session, comes in as a topic added to the files (above). */
const TRAINHEROIC_2026 = "Read the TrainHeroic blog's points into the principles";
const BEFORE_TRAINHEROIC = {
  terms: "c6733c0abe12c974", load: "0ce4c1fbb289e608", sets: "c3ef27eb5cdf6ff7", periodization: "7f7a8ac82df2bacc",
  designing: "cfef0d266fe1c5d3", "frequency-and-variety": "189a50f54c5a7cf5",
};
/* Its open point settled (Glenn, 31 Dec 2026: "Go with your recommendation on periodization"): a periodization still as
   build 1.0.327 read it in, with the point open, takes the settled text, a draft still. Before the blog's read, that
   read brings the settled text itself, and this one finds nothing to change. */
const LIGHT_WEEK = "Settle how light a light week is";
const BEFORE_LIGHT_WEEK = { periodization: "9bc3458b45e3f43d" };
const hashOf = (text) => createHash("sha256").update(String(text || "")).digest("hex").slice(0, 16);
async function readFromFiles(name, before) {
  if (await get(`SELECT id FROM coach_iq_history WHERE summary LIKE ?`, [`${name}%`])) return;
  const files = new Map(readPrinciples().map(p => [p.key, p]));
  const changes = [], kept = [];
  for (const key of Object.keys(before)) {
    const now = state.principles.find(p => p.key === key), file = files.get(key);
    if (!now || !file || now.body.trim() === file.body.trim()) continue;
    if (hashOf(now.body) !== before[key]) { kept.push(now.title); continue; }
    changes.push({ kind: "principle", id: key, after: { ...now, body: file.body, status: "draft", reviewed: null, sources: file.sources } });
  }
  if (!changes.length && !kept.length) return;
  const said = `${name}: ${changes.map(c => c.after.title).join(", ") || "none"}, as drafts to approve again.`
    + (kept.length ? ` Not changed, edited in the app since: ${kept.join(", ")}; copy from coach-iq/principles by hand.` : "");
  try { await change(changes, { id: "", name: "Coach" }, said); }
  catch (err) { console.error(`Coach IQ: ${name} wasn't saved: ${err.message}`); }
}

const insertDoc = (kind, id, data, pos, stamp) =>
  run(`INSERT INTO coach_iq_docs (kind, id, pos, data, updated_at) VALUES (?, ?, ?, ?, ?)`, [kind, id, pos, JSON.stringify(data), stamp]);

/* One row of the library as it stands, or null. */
function find(lib, kind, id) {
  if (kind === "family") return lib.movements[id] ?? null;
  if (kind === "exercise") return lib.exercises.find(x => x.id === id) ?? null;
  if (kind === "condition") return lib.conditions.find(c => c.key === id) ?? null;
  if (kind === "principle") return lib.principles.find(p => p.key === id) ?? null;
  return null;
}

/* The library with some rows replaced, added (at the end) or taken out (null). */
function withChanges(lib, changes) {
  const movements = { ...lib.movements };
  let exercises = [...lib.exercises];
  let conditions = [...lib.conditions];
  let principles = [...lib.principles];
  for (const { kind, id, after } of changes) {
    if (kind === "family") {
      if (after) movements[id] = after; else delete movements[id];
    } else if (kind === "exercise") {
      const at = exercises.findIndex(x => x.id === id);
      if (!after) exercises = exercises.filter(x => x.id !== id);
      else if (at === -1) exercises.push(after);
      else exercises[at] = after;
    } else if (kind === "condition") {
      const at = conditions.findIndex(c => c.key === id);
      if (!after) conditions = conditions.filter(c => c.key !== id);
      else if (at === -1) conditions.push(after);
      else conditions[at] = after;
    } else if (kind === "principle") {
      const at = principles.findIndex(p => p.key === id);
      if (!after) principles = principles.filter(p => p.key !== id);
      else if (at === -1) principles.push(after);
      else principles[at] = after;
    }
  }
  return { movements, exercises, conditions, principles };
}

/** A change the library's rules refuse, with the reasons in plain words. */
export class Refused extends Error {
  constructor(problems) { super(problems.join(" ")); this.problems = problems; }
}

/**
 * Change the library: `changes` is a list of { kind, id, after }, where after
 * is the whole new row (or null to take one out, which only undoing an
 * addition does). Checked first, all or nothing; returns the history id.
 */
export async function change(changes, who, summary, { undoes = "" } = {}) {
  if (!fromDatabase) throw new Refused(["The library's database isn't ready, so nothing can be changed just now."]);
  const before = state;
  const next = withChanges(before, changes);
  const { problems } = checkLibrary(next);
  if (problems.length) throw new Refused(problems);
  const stamp = now();
  let pos = Number((await get(`SELECT MAX(pos) AS top FROM coach_iq_docs`))?.top) || 0;
  const record = [];
  for (const { kind, id, after } of changes) {
    const was = find(before, kind, id);
    record.push({ kind, id, before: was, after });
    if (!after) await run(`DELETE FROM coach_iq_docs WHERE kind = ? AND id = ?`, [kind, id]);
    else if (was) await run(`UPDATE coach_iq_docs SET data = ?, updated_at = ? WHERE kind = ? AND id = ?`, [JSON.stringify(after), stamp, kind, id]);
    else await insertDoc(kind, id, after, ++pos, stamp);
  }
  const id = await insertWithNewId("libraryHistory", (newId) => run(
    `INSERT INTO coach_iq_history (id, summary, changes, changed_by, changed_by_name, changed_at, undoes) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [newId, String(summary).slice(0, 300), JSON.stringify(record), who.id, who.name || "", stamp, undoes]));
  replace(next);
  return id;
}

const shape = (r) => {
  const changes = JSON.parse(r.changes || "[]");
  return {
    id: r.id, summary: r.summary, by: r.changed_by_name, at: r.changed_at,
    touches: changes.map(c => ({ kind: c.kind, id: c.id, added: !c.before, removed: !c.after })),
    undoes: r.undoes || null, undoneBy: r.undone_by || null,
  };
};

/** The latest changes, newest first, or those touching one row. */
export async function history({ kind, id, limit = 50 } = {}) {
  const rows = id
    ? await all(`SELECT * FROM coach_iq_history WHERE changes LIKE ? ORDER BY changed_at DESC`, [`%"id":${JSON.stringify(id)}%`])
    : await all(`SELECT * FROM coach_iq_history ORDER BY changed_at DESC LIMIT ?`, [limit]);
  return rows.map(shape).filter(h => !id || h.touches.some(t => t.id === id && (!kind || t.kind === kind))).slice(0, limit);
}

/**
 * Undo one change: every row it touched goes back to what it was, as a new
 * change of its own. Refused if one of those rows has changed since, so a
 * later change is never quietly lost: undo that one first.
 */
export async function undo(historyId, who) {
  const r = await get(`SELECT * FROM coach_iq_history WHERE id = ?`, [historyId]);
  if (!r) return null;
  if (r.undone_by) throw new Refused(["That change has already been undone."]);
  const changes = JSON.parse(r.changes || "[]");
  if (!changes.length) throw new Refused(["Loading from the files can't be undone."]);
  for (const c of changes) {
    if (JSON.stringify(find(state, c.kind, c.id)) !== JSON.stringify(c.after)) {
      const was = c.after || c.before;
      throw new Refused([`${was?.name || was?.label || was?.title || c.id} has changed since. Undo the later change first.`]);
    }
  }
  const id = await change(changes.map(c => ({ kind: c.kind, id: c.id, after: c.before })), who, `Undid: ${r.summary}`, { undoes: r.id });
  await run(`UPDATE coach_iq_history SET undone_by = ? WHERE id = ?`, [id, r.id]);
  return id;
}

/** The library as a file, in the files' own shape, for Export. */
export function exportLibrary() {
  return { exported: now(), ...state };
}
