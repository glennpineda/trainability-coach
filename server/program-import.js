import zlib from "node:zlib";
import * as billy from "./billy.js";
import * as library from "./library.js";
import { all, get } from "./db.js";

/**
 * A program brought in from a file (Ideas scout, 2 Jan 2027, idea 1; Glenn: "Part of the paid tier", then "Just build
 * all except for 5, just make a note that 1 and 2 is part of the paid tier and would be turned off if they are on a
 * free tier"). Studio has nothing like it (it has no programs); its steps are Coach's own Equipment from photos
 * (equipment-photos.js): Claude reads, Coach's lists decide, nothing is saved until the trainer says so.
 *
 * PAID TIER: this is part of the paid Personal Trainer Assistant, as all of Coach's AI is. The subscription isn't
 * built yet, so nothing turns it off today; when it is, a trainer on the free tier doesn't get **Bring in a program**
 * (the page's way and POST /api/programs/read-file).
 *
 * A PDF, up to six photos, or a spreadsheet (.xlsx or .csv, read here into plain rows). Claude (Billy's key and model)
 * answers only through one tool: the days, each exercise as the file wrote it, with its sets, reps, weight, rest and
 * note as written. Each name is then matched by Coach, not Claude: the trainer's own names first, then the library's
 * names and other names; a name found only in part is **Check this** with up to three choices, and one not found is
 * **Choose**. The file is read and dropped: never written to disk or the database, never logged.
 */
export const MAX_PHOTOS = 6;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_DAYS = 14;
export const MAX_PER_DAY = 30;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const B64 = /^[A-Za-z0-9+/=]+$/;
const bytesOf = (b64) => b64.length * 0.75;

/** What the page sent, checked: `{ input: { kind, photos | pdf | text } }` or `{ error }`. */
export function checkFile(body = {}) {
  const f = body.file || {};
  if (f.kind === "photos") {
    const photos = Array.isArray(f.photos) ? f.photos : [];
    if (!photos.length) return { error: "Choose a file or a photo of the program first." };
    if (photos.length > MAX_PHOTOS) return { error: `Up to ${MAX_PHOTOS} photos at a time.` };
    for (const p of photos) {
      if (!p || !PHOTO_TYPES.has(p.type) || typeof p.data !== "string" || !B64.test(p.data)) return { error: "That isn't a photo Coach can read. Use a JPEG, PNG or WebP." };
      if (bytesOf(p.data) > MAX_FILE_BYTES) return { error: "One of the photos is too big." };
    }
    return { input: { kind: "photos", photos: photos.map(p => ({ type: p.type, data: p.data })) } };
  }
  if (f.kind === "pdf" || f.kind === "xlsx" || f.kind === "csv") {
    if (typeof f.data !== "string" || !f.data || !B64.test(f.data)) return { error: "Choose a file or a photo of the program first." };
    if (bytesOf(f.data) > MAX_FILE_BYTES) return { error: "That file is too big: up to 8 MB." };
    if (f.kind === "pdf") return { input: { kind: "pdf", pdf: f.data } };
    const buf = Buffer.from(f.data, "base64");
    const text = f.kind === "csv" ? buf.toString("utf8") : xlsxText(buf);
    if (text == null) return { error: "That spreadsheet couldn't be opened. Save it as .xlsx or .csv and try again." };
    if (!text.trim()) return { error: "That spreadsheet is empty." };
    return { input: { kind: "sheet", text: text.slice(0, 60000) } };
  }
  return { error: "Choose a PDF, photos, or a spreadsheet (.xlsx or .csv)." };
}

/* ------------------------------------------------------------ .xlsx, read as rows */

/* The files inside a zip, by name, from its central directory (an .xlsx is a zip of XML). */
function unzip(buf) {
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) return null;
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const out = new Map();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) return null;
    const method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28), extraLen = buf.readUInt16LE(at + 30), commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString("utf8", at + 46, at + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    if (/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(name)) out.set(name, method === 8 ? zlib.inflateRawSync(raw) : raw);
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}
const unxml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const colOf = (ref) => { let n = 0; for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

/** Every sheet of an .xlsx as tab-separated rows, or null when it isn't one. Exported for the tests. */
export function xlsxText(buf) {
  let files;
  try { files = unzip(buf); } catch { return null; }
  if (!files) return null;
  const strings = [...String(files.get("xl/sharedStrings.xml") || "").matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map(m => unxml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join("")));
  const sheets = [...files.keys()].filter(k => k.startsWith("xl/worksheets/")).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  if (!sheets.length) return null;
  const out = [];
  sheets.forEach((k, i) => {
    if (sheets.length > 1) out.push(`# Sheet ${i + 1}`);
    for (const row of String(files.get(k)).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [];
      for (const c of row[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /r="([A-Z]+\d+)"/.exec(c[1])?.[1];
        const type = /t="(\w+)"/.exec(c[1])?.[1];
        const v = /<v>([\s\S]*?)<\/v>/.exec(c[2] || "")?.[1];
        const inline = /<t[^>]*>([\s\S]*?)<\/t>/.exec(c[2] || "")?.[1];
        const value = type === "s" ? strings[Number(v)] ?? "" : type === "inlineStr" ? unxml(inline || "") : unxml(v || "");
        cells[ref ? colOf(ref) : cells.length] = value;
      }
      if (cells.some(x => x)) out.push(Array.from(cells, x => x ?? "").join("\t"));
    }
  });
  return out.join("\n");
}

/* ------------------------------------------------------------ reading */

const TOOL = {
  name: "report_program",
  description: "Report the training program in the file: its days, and each exercise as the file writes it.",
  input_schema: {
    type: "object",
    properties: {
      name: { type: "string", description: "The program's name if the file gives one, else empty." },
      days: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "The day's name as written (Day 1, Monday, Upper A, Legs), or Day N." },
            exercises: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "The exercise exactly as written." },
                  sets: { type: "string" }, reps: { type: "string", description: "Reps, or a time or distance as written." },
                  load: { type: "string", description: "Weight or intensity as written (40 kg, RPE 8, bodyweight), else empty." },
                  rest: { type: "string" }, note: { type: "string", description: "Tempo, cues or anything else written with it." },
                },
                required: ["name"],
              },
            },
          },
          required: ["name", "exercises"],
        },
      },
    },
    required: ["days"],
  },
};
const PROMPT = [
  "This file is a personal trainer's workout program for a client, written in another app, a document or by hand.",
  "Report it through report_program: each training day in order, and each exercise in order as written.",
  "Rules:",
  "- Copy names, sets, reps, weights and rest exactly as written; don't translate, correct or fill in what isn't there.",
  "- One entry per exercise. A superset or circuit is its exercises in order.",
  "- Leave out warm-up chatter, headings, logos, client details and anything that isn't a day or an exercise.",
  "- If the file holds several weeks of the same days, report the first week only.",
  "- If there is no program in the file, report no days.",
].join("\n");

/** Claude's reading: `{ name, days: [{ name, exercises: [{ name, sets, reps, load, rest, note }] }] }`, tidied. */
export async function read(input, { client = billy.anthropic(), model = billy.model() } = {}) {
  const content = input.kind === "photos" ? input.photos.map(p => ({ type: "image", source: { type: "base64", media_type: p.type, data: p.data } }))
    : input.kind === "pdf" ? [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: input.pdf } }]
    : [{ type: "text", text: `The spreadsheet, one row a line, cells separated by tabs:\n\n${input.text}` }];
  const reply = await billy.withTool(client, {
    model, max_tokens: 8000, tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name },
    messages: [{ role: "user", content: [...content, { type: "text", text: PROMPT }] }],
  });
  return tidy(reply.content?.find(b => b.type === "tool_use" && b.name === TOOL.name)?.input || {});
}

const cut = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** Days and exercises with names, within the limits. Exported for the tests. */
export function tidy({ name = "", days = [] } = {}) {
  const out = (Array.isArray(days) ? days : []).map((d, i) => ({
    name: cut(d?.name, 80) || `Day ${i + 1}`,
    exercises: (Array.isArray(d?.exercises) ? d.exercises : []).filter(e => cut(e?.name, 120)).slice(0, MAX_PER_DAY)
      .map(e => ({ name: cut(e.name, 120), sets: cut(e.sets, 20), reps: cut(e.reps, 40), load: cut(e.load, 60), rest: cut(e.rest, 20), note: cut(e.note, 300) })),
  })).filter(d => d.exercises.length).slice(0, MAX_DAYS);
  return { name: cut(name, 120), days: out };
}

/* ------------------------------------------------------------ matching */

const key = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(w => w.replace(/s$/, "")).join(" ");

/**
 * Each exercise matched: `match` `{ id, name }` when sure (their own name for it, one of their own exercises by name,
 * or a library name or other name in full), else `options` (up to three found in part) for **Check this**, or none
 * for **Choose**.
 */
export async function matchAll(trainerId, days) {
  const names = await all(`SELECT name, exercise_id FROM coach_own_names WHERE trainer_id = ? AND exercise_id <> ''`, [trainerId]);
  const own = await all(`SELECT id, name FROM coach_private_exercises WHERE trainer_id = ? AND archived = 0`, [trainerId]);
  const theirs = new Map(names.map(n => [key(n.name), n.exercise_id]));
  const mine = new Map(own.map(p => [key(p.name), p]));
  const nameOfId = async (id) => library.exerciseById(id)?.name || (await get(`SELECT name FROM coach_private_exercises WHERE id = ?`, [id]))?.name || "";
  const out = [];
  for (const d of days) {
    const exercises = [];
    for (const e of d.exercises) {
      const k = key(e.name);
      let match = null, options = [];
      const named = theirs.get(k);
      if (named && (library.isExercise(named) || own.some(p => p.id === named))) match = { id: named, name: await nameOfId(named) };
      else if (mine.has(k)) match = { id: mine.get(k).id, name: mine.get(k).name };
      else {
        let found = library.searchLibrary(e.name, 3);
        /* Nothing with every word ("DB flat bench press"): a word left out at a time, for choices to check. */
        const words = e.name.split(/\s+/).filter(Boolean);
        for (let i = 0; !found.length && words.length > 1 && i < words.length; i++) found = library.searchLibrary(words.filter((_, j) => j !== i).join(" "), 3);
        const whole = found.find(x => library.namesOf(x).some(n => key(n) === k));
        if (whole) match = { id: whole.id, name: whole.name };
        else options = found.map(x => ({ id: x.id, name: x.name }));
      }
      exercises.push({ said: e, ...(match ? { match } : { options }) });
    }
    out.push({ name: d.name, exercises });
  }
  return out;
}
