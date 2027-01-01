import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { run } from "./db.js";
import { filePath } from "./durable-home.js";
import { isId } from "./ids.js";
import * as library from "./library.js";

/**
 * A template's Store listing (Glenn, 31 Dec 2026: "create a plan on what we need for these templates to get program
 * store ready … price, description, any program variables, but also visuals such as cover photo, author/designer etc",
 * then "Yes, start step 1"; docs/PROGRAM-STORE.md). Step 1: what the author writes and the pictures, the facts filled
 * in from the program, and what is still missing before it can be sent for review. Nothing is sold yet. Clients and
 * members are who buy ("Clowns and members primarily", "that was an autocorrect, I meant Clients"), so the words are
 * theirs.
 *
 * Kept as one JSON column, `coach_programs.store_listing`; the pictures as files (store/<program>-<tag>.jpg, the
 * cover's square store/<program>-<tag>.s.jpg), as progress photos are, never in the row. Studio's Store keeps one
 * 600-pixel square in the row (products.photo); a cover is larger, and a program has up to six pictures.
 */

export const LIMITS = { title: 60, line: 90, about: 2000, forWho: 600, notFor: 600, expect: 600, taste: 140, q: 120, a: 500, tag: 24 };
export const FAQ_MAX = 6;
export const TAGS_MAX = 5;
export const PICTURES_MAX = 5;
/* Studio's Store: 50¢ (Stripe's least) to $1,000. */
export const PRICE_MIN_CENTS = 50;
export const PRICE_MAX_CENTS = 100000;
const COVER_MAX_BYTES = 1.5 * 1024 * 1024;
const SQUARE_MAX_BYTES = 400 * 1024;
const PICTURE_MAX_BYTES = 1.5 * 1024 * 1024;

/* By goal to start with (the plan's question 9 is Glenn's). */
export const CATEGORIES = [
  { key: "strength", label: "Strength" }, { key: "muscle", label: "Muscle size" },
  { key: "fat-loss", label: "Fat loss and conditioning" }, { key: "mobility", label: "Mobility" },
  { key: "sport", label: "Sport" }, { key: "general", label: "General fitness" },
];
const BY_GOAL = { strength: "strength", power: "sport", muscle: "muscle", endurance: "fat-loss", "fat-loss": "fat-loss", general: "general", mobility: "mobility" };

const EMPTY = { title: "", line: "", about: "", forWho: "", notFor: "", expect: "", taste: "", faq: [], priceCents: null, category: "", tags: [], rights: false, cover: null, pictures: [] };
const TAG = /^[a-f0-9]{12}$/;

/** The listing as saved, every field there. */
export function listingOf(program) {
  let saved = {};
  try { saved = JSON.parse(program.store_listing || "{}") || {}; } catch { saved = {}; }
  const out = { ...EMPTY, ...saved };
  out.faq = Array.isArray(out.faq) ? out.faq : [];
  out.tags = Array.isArray(out.tags) ? out.tags : [];
  out.pictures = (Array.isArray(out.pictures) ? out.pictures : []).filter(t => TAG.test(t));
  if (out.cover && !TAG.test(out.cover)) out.cover = null;
  if (!out.category) out.category = BY_GOAL[program.goal] || "general";
  return out;
}

/** Whether anything has been written or added: the list's mark. */
export const started = (program) => !!program.store_listing;

const picture = (programId, tag, square = false) => `/api/store-picture/${programId}-${tag}${square ? ".s" : ""}.jpg`;

/** The listing for the screen: the saved fields, the pictures' addresses, the categories. */
export function forScreen(program) {
  const l = listingOf(program);
  return {
    ...l,
    coverUrl: l.cover ? picture(program.id, l.cover) : null, squareUrl: l.cover ? picture(program.id, l.cover, true) : null,
    pictures: l.pictures.map(t => ({ tag: t, url: picture(program.id, t) })),
    categories: CATEGORIES, limits: LIMITS, priceMin: PRICE_MIN_CENTS, priceMax: PRICE_MAX_CENTS,
  };
}

const text = (v) => String(v ?? "").replace(/\r\n?/g, "\n").trim();

/**
 * The fields the author sends, checked: `{ title, line, about, forWho, notFor, expect, faq, priceCents, category,
 * tags, rights }`, any of them. Answers `{ listing }` or `{ error }` in plain words.
 */
export function readListing(body, program) {
  const had = listingOf(program);
  const out = { ...had };
  const words = { title: "The store name", line: "The one line", about: "About the program", forWho: "Who it's for", notFor: "Not for", expect: "What to expect", taste: "A taste of it" };
  for (const [k, label] of Object.entries(words)) {
    if (body[k] === undefined) continue;
    const v = text(body[k]);
    if (v.length > LIMITS[k]) return { error: `${label} is up to ${LIMITS[k].toLocaleString("en-US")} characters.` };
    out[k] = k === "title" || k === "line" || k === "taste" ? v.replace(/\s+/g, " ") : v;
  }
  if (body.faq !== undefined) {
    if (!Array.isArray(body.faq)) return { error: "The questions and answers came in wrong. Try again." };
    const faq = body.faq.map(x => ({ q: text(x?.q).replace(/\s+/g, " "), a: text(x?.a) })).filter(x => x.q || x.a);
    if (faq.length > FAQ_MAX) return { error: `Up to ${FAQ_MAX} questions and answers.` };
    if (faq.some(x => !x.q || !x.a)) return { error: "Give each question its answer, or take it out." };
    if (faq.some(x => x.q.length > LIMITS.q || x.a.length > LIMITS.a)) return { error: `A question is up to ${LIMITS.q} characters, its answer up to ${LIMITS.a}.` };
    out.faq = faq;
  }
  if (body.priceCents !== undefined) {
    if (body.priceCents === null || body.priceCents === "") out.priceCents = null;
    else {
      const c = Number(body.priceCents);
      /* Free allowed (Glenn, 31 Dec 2026): 0, or from Studio's $0.50 to $1,000. */
      if (!Number.isInteger(c) || (c !== 0 && (c < PRICE_MIN_CENTS || c > PRICE_MAX_CENTS))) return { error: "A price is from $0.50 to $1,000, or 0 for free." };
      out.priceCents = c;
    }
  }
  if (body.category !== undefined) {
    if (!CATEGORIES.some(c => c.key === body.category)) return { error: "Choose a category." };
    out.category = body.category;
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) return { error: "The tags came in wrong. Try again." };
    const tags = [...new Set(body.tags.map(t => text(t).toLowerCase().replace(/\s+/g, " ")).filter(Boolean))];
    if (tags.length > TAGS_MAX) return { error: `Up to ${TAGS_MAX} tags.` };
    if (tags.some(t => t.length > LIMITS.tag)) return { error: `A tag is up to ${LIMITS.tag} characters.` };
    out.tags = tags;
  }
  if (body.rights !== undefined) out.rights = body.rights === true;
  return { listing: out };
}

const save = (program, listing) =>
  run(`UPDATE coach_programs SET store_listing = ?, updated_at = ? WHERE id = ?`, [JSON.stringify(listing), new Date().toISOString(), program.id]);
export const saveListing = save;

/* ------------------------------------------------------------ pictures */

const dir = () => filePath("store");
const fileOf = (programId, tag, square = false) => path.join(dir(), `${programId}-${tag}${square ? ".s" : ""}.jpg`);

/* A JPEG from the browser's canvas, as a data address: its bytes, or null. */
function jpegOf(dataUrl, max) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m) return { error: "A picture must be a photo (JPEG)." };
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { error: "A picture must be a photo (JPEG)." };
  if (bytes.length > max) return { error: `That picture is too large: up to ${Math.round(max / 1024)} KB once made smaller.` };
  return { bytes };
}

const removeFiles = (programId, tag) => Promise.all([fs.rm(fileOf(programId, tag), { force: true }), fs.rm(fileOf(programId, tag, true), { force: true })]);
/* The pictures of the copy on sale (step 3's `live`) stay while it is: a cover changed since is on the store until the
   change is approved. */
const onSale = (listing) => new Set([listing.live?.words?.cover, ...(listing.live?.words?.pictures || [])].filter(Boolean));
const remove = (programId, tag, listing) => (onSale(listing).has(tag) ? Promise.resolve() : removeFiles(programId, tag));
/** After an approval, the pictures the old copy on sale had that neither the new one nor the listing uses. */
export async function removeUnused(program, oldLive, listing) {
  const keep = new Set([listing.cover, ...listing.pictures, ...onSale(listing)].filter(Boolean));
  for (const tag of [oldLive?.words?.cover, ...(oldLive?.words?.pictures || [])].filter(Boolean)) if (!keep.has(tag)) await removeFiles(program.id, tag);
}

/** The cover, 16:9, and its square for the tiles, both cut in the browser: `{ cover, square }`. The old ones go. */
export async function setCover(program, { cover, square }) {
  const c = jpegOf(cover, COVER_MAX_BYTES); if (c.error) return c;
  const s = jpegOf(square, SQUARE_MAX_BYTES); if (s.error) return s;
  const listing = listingOf(program);
  const tag = crypto.randomBytes(6).toString("hex");
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(fileOf(program.id, tag), c.bytes);
  await fs.writeFile(fileOf(program.id, tag, true), s.bytes);
  if (listing.cover) await remove(program.id, listing.cover, listing);
  await save(program, { ...listing, cover: tag });
  return {};
}

export async function removeCover(program) {
  const listing = listingOf(program);
  if (listing.cover) await remove(program.id, listing.cover, listing);
  await save(program, { ...listing, cover: null });
}

/** One more picture, up to five. */
export async function addPicture(program, { picture: data }) {
  const listing = listingOf(program);
  if (listing.pictures.length >= PICTURES_MAX) return { error: `Up to ${PICTURES_MAX} more pictures. Take one out first.` };
  const p = jpegOf(data, PICTURE_MAX_BYTES); if (p.error) return p;
  const tag = crypto.randomBytes(6).toString("hex");
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(fileOf(program.id, tag), p.bytes);
  await save(program, { ...listing, pictures: [...listing.pictures, tag] });
  return {};
}

export async function removePicture(program, tag) {
  const listing = listingOf(program);
  if (!listing.pictures.includes(tag)) return { error: "That picture isn't there." };
  await remove(program.id, tag, listing);
  await save(program, { ...listing, pictures: listing.pictures.filter(t => t !== tag) });
  return {};
}

/** A picture's file from its name in the address (`prg…-<tag>.jpg` or `.s.jpg`), or null. */
export function pictureFile(name) {
  const m = /^([a-z0-9]+)-([a-f0-9]{12})(\.s)?\.jpg$/.exec(String(name || ""));
  if (!m || !isId("program", m[1])) return null;
  return fileOf(m[1], m[2], !!m[3]);
}

/* ------------------------------------------------------------ from the program */

/* "A flat bench" → "a flat bench" inside a list; "TRX" and the like left alone. */
const lower = (w) => (/^[A-Z](?![A-Z])/.test(w) ? w[0].toLowerCase() + w.slice(1) : w);
/** The equipment as one sentence: "Dumbbells, a flat bench and a pull-up bar". */
export const needSentence = (kit) => (!kit.length ? "Nothing but your own body weight"
  : kit.length === 1 ? kit[0] : `${[kit[0], ...kit.slice(1, -1).map(lower)].join(", ")} and ${lower(kit[kit.length - 1])}`);

/* "1–3 sets of 8–12", "3 sets", "8–12 reps", or nothing: a dose in words, for the taste line. */
const doseWords = (e) => {
  const sets = String(e.sets || "").trim(), reps = String(e.reps || "").trim();
  const many = !/^1$/.test(sets);
  return sets && reps ? `${sets} set${many ? "s" : ""} of ${reps}` : sets ? `${sets} set${many ? "s" : ""}` : reps ? (/\d$/.test(reps) ? `${reps} reps` : reps) : "";
};
/**
 * Coach's own taste of a program for its store page (Glenn, 1 Jan 2027: "some programs are short so we may not want to
 * reveal too much … a shorter look at the actual programs (maybe like “starts with a hardcore squats with 6 sets”"):
 * the first exercise of the first day, plainly, "Starts with back squat, 6 sets of 5." The author may write their own.
 */
export function tasteOf(first) {
  const e = first?.exercises?.[0];
  if (!e?.name) return "";
  const d = doseWords(e);
  return `Starts with ${lower(e.name)}${d ? `, ${d}` : ""}.`;
}

/* "3 × 5", "3 sets", or nothing. */
const dose = (e) => (e.sets && e.reps ? `${e.sets} × ${e.reps}` : e.sets ? `${e.sets} sets` : e.reps ? `${e.reps}` : "");

/**
 * What the store page says from the program itself (its full() shape), kept in step with it: goal, level, kind, weeks,
 * days a week, minutes, sessions in all, where, the equipment its exercises use, the focus, and the first day, free to
 * see.
 */
export function factsOf(p) {
  const kit = [];
  const add = (k) => { if (k && !kit.includes(k)) kit.push(k); };
  for (const d of p.days) {
    for (const e of [...d.warmup, ...d.exercises, ...d.cooldown]) {
      const x = library.exerciseById(e.exerciseId);
      if (!x) continue;
      const b = library.brief(x);
      b.needs.forEach(add);
      /* One of several: left out when one of them is needed anyway, else "dumbbells or kettlebells". */
      const either = b.needsOneOf || [];
      if (either.length && !either.some(k => kit.includes(k))) add(either.map((k, i) => (i ? lower(k) : k)).join(" or "));
      if (b.piece) add(b.piece);
    }
  }
  const daysAWeek = p.days.length || null;
  const first = p.days[0];
  return {
    goal: p.goalLabel, level: p.level, kind: p.kindLabel, weeks: p.weeks, daysAWeek, minutes: p.minutes,
    sessions: p.weeks && daysAWeek ? p.weeks * daysAWeek : null, place: p.placeName, equipment: kit, needs: needSentence(kit), focus: p.focusLabels,
    firstDay: first ? { name: first.name, exercises: first.exercises.map(e => ({ name: e.name, dose: dose(e), sets: e.sets || "", reps: e.reps || "" })) } : null,
    /* A look inside (Glenn, 1 Jan 2027): each day's name, kind, minutes and how many exercises, nothing of what they are. */
    days: p.days.map(d => ({ name: d.name, kind: d.kindLabel || "", minutes: d.minutes ?? p.minutes ?? null, exercises: d.exercises.length })),
    taste: tasteOf(first),
    otherSessions: p.weeks && daysAWeek ? p.weeks * daysAWeek - 1 : Math.max(0, daysAWeek - 1),
  };
}

/**
 * What is done and what isn't before it can be sent for review (step 3): each `{ key, label, done }`, and `soon` on
 * what comes in a later step.
 */
export function readiness(listing, p, author = null) {
  const stops = (p.check || []).filter(x => x.level === "stop").length;
  return [
    { key: "cover", label: "A cover", done: !!listing.cover },
    { key: "line", label: "One line", done: !!listing.line },
    { key: "about", label: "About the program", done: !!listing.about },
    { key: "forWho", label: "Who it's for", done: !!listing.forWho },
    { key: "price", label: "A price", done: listing.priceCents != null },
    { key: "rights", label: "The right to use the pictures", done: !!listing.rights || (!listing.cover && !listing.pictures.length) },
    { key: "check", label: stops ? `Coach IQ's check: ${stops} to stop at` : "Coach IQ's check: nothing to stop at", done: !stops },
    { key: "profile", label: "Your store profile", done: !!author?.bio },
  ];
}

/**
 * What a store page may show of the facts: the days and the taste, never the first day's exercises. Facts kept at an
 * approval before 1.0.352 have no days: their first day alone, as a row, and a taste from it.
 */
export function shownFacts(f) {
  if (!f) return f;
  const { firstDay, ...rest } = f;
  const days = f.days || (firstDay ? [{ name: firstDay.name, kind: "", minutes: f.minutes ?? null, exercises: firstDay.exercises.length }] : []);
  const moreDays = f.days ? 0 : Math.max(0, (f.daysAWeek || 1) - days.length);
  return { ...rest, days, moreDays, taste: f.taste ?? tasteOf(firstDay) };
}
