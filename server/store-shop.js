import { all, get } from "./db.js";
import { listingOf, CATEGORIES, LIMITS, shownFacts } from "./store-listing.js";
import { profileOf } from "./store-profile.js";
import { storeOpen } from "./store-open.js";
import * as programs from "./programs.js";

/*
 * The Program Store to browse, step 4 (Glenn, 31 Dec 2026: "Start step 4"; docs/PROGRAM-STORE.md): the programs on
 * sale as tiles, by category, searched, and each program's page. Only ever the copy a master approved (`live`, step
 * 3): its words, price, pictures and the program's facts as they were reviewed; the author's profile as it is now,
 * with only their in-date credentials. Studio's kiosk shop is the template: a row of categories over a grid of tiles,
 * a square picture, the name and the price each.
 *
 * Who sees it: a client or member on /me only while the store is open (Glenn: "program store is not visible anywhere
 * publicly"); anybody signed in to Coach at any time, so the Primary Master can look before opening it.
 */

const picture = (programId, tag, square = false) => `/api/store-picture/${programId}-${tag}${square ? ".s" : ""}.jpg`;

/* The templates on sale: approved, not off sale, not archived. One approved on build 1.0.332, before the facts were
   kept with the copy, takes them from the program as it is. */
const COLUMNS = `id, trainer_id, name, made_by_name, store_listing, template, archived`;
async function withFacts(p, l) {
  if (l.live.facts) return l;
  const row = await get(`SELECT * FROM coach_programs WHERE id = ?`, [p.id]);
  const full = row && await programs.full(row.trainer_id, row, { studio: [] });
  return full?.storeListing?.facts ? { ...l, live: { ...l.live, facts: full.storeListing.facts } } : null;
}
async function onSale() {
  const rows = await all(`SELECT ${COLUMNS} FROM coach_programs WHERE template = 1 AND archived = 0 AND store_listing IS NOT NULL`);
  const out = [];
  for (const p of rows) {
    const l = listingOf(p);
    if (!l.live?.words || l.off) continue;
    const ready = await withFacts(p, l);
    if (ready) out.push({ p, l: ready });
  }
  return out;
}

const authorOf = (p) => profileOf(p.trainer_id, p.made_by_name || "");

/** Every program on sale as a tile, newest listed first, with the categories that have any. */
export async function shelf() {
  const list = await onSale();
  const tiles = [];
  for (const { p, l } of list) {
    const w = l.live.words, f = l.live.facts;
    const a = await authorOf(p);
    tiles.push({
      id: p.id, title: w.title || p.name, line: w.line, priceCents: w.priceCents, category: w.category, tags: w.tags || [],
      squareUrl: w.cover ? picture(p.id, w.cover, true) : null, author: a.shownName, level: f.level, weeks: f.weeks, daysAWeek: f.daysAWeek,
      listedAt: l.live.at,
    });
  }
  tiles.sort((a, b) => String(b.listedAt).localeCompare(String(a.listedAt)));
  const have = new Set(tiles.map(t => t.category));
  return { programs: tiles, categories: CATEGORIES.filter(c => have.has(c.key)), open: await storeOpen() };
}

/** One program's page, in the shape the trainer's preview draws (StoreProgramPage), or null when not on sale. */
export async function page(id) {
  const p = await get(`SELECT ${COLUMNS} FROM coach_programs WHERE id = ? AND template = 1 AND archived = 0`, [String(id || "")]);
  if (!p) return null;
  const had = listingOf(p);
  if (!had.live?.words || had.off) return null;
  const l = await withFacts(p, had);
  if (!l) return null;
  const w = l.live.words;
  return {
    id: p.id, title: w.title || p.name, line: w.line, about: w.about, forWho: w.forWho, notFor: w.notFor, expect: w.expect, taste: w.taste || "",
    faq: w.faq || [], priceCents: w.priceCents, category: w.category, tags: w.tags || [],
    coverUrl: w.cover ? picture(p.id, w.cover) : null, pictures: (w.pictures || []).map(t => ({ tag: t, url: picture(p.id, t) })),
    /* The days and a taste, never the first day's exercises (Glenn, 1 Jan 2027: "we may not want to reveal too much"). */
    facts: shownFacts(l.live.facts), author: await authorOf(p), categories: CATEGORIES, limits: LIMITS, open: await storeOpen(),
  };
}
