import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import { PIECES, pieceFor } from "./coach-iq.js";

/**
 * The equipment a trainer has: the first part of their personal memory
 * (coach-iq/README.md, "Equipment: asked little, learned as it goes").
 *
 * It is the trainer's own (Glenn: equipment belongs to the trainer), kept per
 * place inside it (ideas audit, 18): the studio, a client's home, the park.
 * Each place has a short checklist of kinds, yes or no, and particular pieces
 * asked about only when a program needs one ("a low row machine"), kept so
 * the question is never asked twice. A piece Coach knows by name (PIECES in
 * coach-iq.js) is matched whatever the trainer calls it, and keeps their
 * wording too. Every change is kept in a history (ideas audit, 20).
 */

/* The checklist, in the order it is asked. Keys are kept forever: an answer
   is stored against its key. Labels may change, and kinds may be added
   (ideas audit, 19). */
export const CATEGORIES = [
  { key: "dumbbells", label: "Dumbbells" },
  { key: "barbells", label: "Barbells and a rack" },
  { key: "kettlebells", label: "Kettlebells" },
  { key: "machines", label: "Weight machines" },
  { key: "cables", label: "Cables" },
  { key: "bench", label: "A flat bench" },
  { key: "benchadjustable", label: "An adjustable bench (incline and decline)" },
  { key: "stations", label: "Gym stations: a dip station, back extension or preacher bench" },
  { key: "pullup", label: "A pull-up bar" },
  { key: "bands", label: "Resistance bands" },
  { key: "suspension", label: "A suspension trainer (TRX)" },
  { key: "medball", label: "Medicine balls" },
  { key: "stabilityball", label: "A stability ball" },
  { key: "box", label: "A plyo box or step" },
  { key: "sled", label: "A sled or turf" },
  { key: "ropes", label: "Battle ropes" },
  { key: "loaded", label: "A weighted vest or sandbag" },
  { key: "smalltools", label: "Small tools: an ab wheel, sliders, a jump rope, a foam roller" },
  { key: "cardio", label: "Cardio machines" },
  { key: "mat", label: "Mats" },
  { key: "space", label: "Room to move: walking lunges, sprints" },
];
const KEYS = new Set(CATEGORIES.map(c => c.key));
export const isCategory = (key) => KEYS.has(key);

/* A yes to one kind is a yes to another: an adjustable bench lies flat. */
export const IMPLIES = { benchadjustable: ["bench"] };

/* The place every trainer starts with, to rename as they like. */
export const FIRST_PLACE = "Where I usually train";

const keyOf = (name) => String(name).trim().toLowerCase().replace(/\s+/g, " ");
const now = () => new Date().toISOString();

const shapeItem = (r) => ({
  id: r.id, name: r.name, category: r.category, piece: r.piece_key || null, has: Number(r.has) === 1,
  note: r.note || "", source: r.source, updatedAt: r.updated_at,
});

/* ---------------------------------------------------------------- places */

/* fromStudio: one of Studio's places, named by Studio, never renamed or put
   away here; yours: the trainer's own place in Studio (their default). */
const shapePlace = (r) => ({
  id: r.id, name: r.name,
  ...(r.studio_place_id ? { fromStudio: true, studioPlaceId: r.studio_place_id } : {}),
  ...(Number(r.from_studio) ? { yours: true } : {}),
});

/* The owner of the places set for everybody: one per place in Studio, whose
   answers the Primary Master gives, and every trainer's place linked to the
   same place in Studio shows them (Glenn, 18 Oct 2026: "Have the ability for
   primary master to set the equipment for places connected to studio, so
   trainers don't need to edit it"). Never a trainer's id. */
export const EVERYONE = "studio";
const PLACES = `SELECT * FROM coach_places WHERE trainer_id = ? AND archived = 0 ORDER BY from_studio DESC, CASE WHEN studio_place_id = '' THEN 1 ELSE 0 END, created_at, id`;

/** This trainer's places: their own place in Studio, Studio's others, then their own, oldest first; the first one is made if they have none. */
export async function placesOf(trainerId) {
  let rows = await all(PLACES, [trainerId]);
  if (!rows.length) {
    await insertWithNewId("place", (id) => run(
      `INSERT INTO coach_places (id, trainer_id, name, archived, created_at) VALUES (?, ?, ?, 0, ?)`, [id, trainerId, FIRST_PLACE, now()]));
    rows = await all(PLACES, [trainerId]);
  }
  return rows.map(shapePlace);
}

/** One of this trainer's own places, or null. Never another trainer's. */
export async function placeOf(trainerId, placeId) {
  const r = await get(`SELECT * FROM coach_places WHERE id = ? AND trainer_id = ? AND archived = 0`, [placeId, trainerId]);
  return r ? shapePlace(r) : null;
}

/**
 * Every place in Studio as one of the trainer's places here (Glenn, 18 Oct
 * 2026: "make sure all the places within that business … syncs with the
 * trainer here as well"), each with its own equipment answers and what the
 * Primary Master set there. Made the first time it is seen, named as Studio
 * names it and renamed when Studio's name changes, brought back if it was
 * put away, and put away (answers kept) when Studio no longer has it. The one
 * that is the trainer's place in Studio (`yoursId`, their default place) is
 * marked and comes first.
 */
export async function syncStudioPlaces(trainerId, studioPlaces, yoursId) {
  const live = studioPlaces.filter(p => !p.archivedAt);
  const rows = await all(`SELECT * FROM coach_places WHERE trainer_id = ? AND studio_place_id != '' ORDER BY from_studio DESC, created_at, id`, [trainerId]);
  const ids = new Set(live.map(p => p.id));
  for (const r of rows) {
    if (!ids.has(r.studio_place_id) && (!Number(r.archived) || Number(r.from_studio))) await run(`UPDATE coach_places SET archived = 1, from_studio = 0 WHERE id = ?`, [r.id]);
  }
  for (const sp of live) {
    const name = String(sp.name || "").trim().slice(0, 80) || "A place in Studio";
    const yours = sp.id === yoursId ? 1 : 0;
    const mine = rows.find(r => r.studio_place_id === sp.id);
    if (!mine) {
      await insertWithNewId("place", (id) => run(
        `INSERT INTO coach_places (id, trainer_id, name, archived, created_at, studio_place_id, from_studio) VALUES (?, ?, ?, 0, ?, ?, ?)`,
        [id, trainerId, name, now(), sp.id, yours]));
    } else if (mine.name !== name || Number(mine.archived) || Number(mine.from_studio) !== yours) {
      await run(`UPDATE coach_places SET name = ?, archived = 0, from_studio = ? WHERE id = ?`, [name, yours, mine.id]);
    }
  }
}

/** The trainer's place linked to this place in Studio, or null. */
export async function placeForStudio(trainerId, studioPlaceId) {
  const r = await get(`SELECT * FROM coach_places WHERE trainer_id = ? AND studio_place_id = ? AND archived = 0 ORDER BY from_studio DESC, created_at, id LIMIT 1`, [trainerId, studioPlaceId]);
  return r ? shapePlace(r) : null;
}

export async function addPlace(trainerId, name) {
  return insertWithNewId("place", (id) => run(
    `INSERT INTO coach_places (id, trainer_id, name, archived, created_at) VALUES (?, ?, ?, 0, ?)`, [id, trainerId, String(name).trim(), now()]));
}

export async function renamePlace(trainerId, placeId, name) {
  await run(`UPDATE coach_places SET name = ? WHERE id = ? AND trainer_id = ?`, [String(name).trim(), placeId, trainerId]);
}

/**
 * Two of the trainer's own places of the same name, after linking a Coach
 * account (Run 1, B-6): `merge` keeps one with the answers of both (the kept
 * place's where both answered) and puts the other away; `both` keeps both,
 * the Coach account's renamed "… (Coach)"; `theirs` keeps the Trainability
 * account's and puts the other away with its answers. Programs that used the
 * one put away use the one kept. Neither may be one of Studio's places.
 */
export async function settleSame(trainerId, coachPlaceId, keepId, choice) {
  const [a, b] = await Promise.all([placeOf(trainerId, coachPlaceId), placeOf(trainerId, keepId)]);
  if (!a || !b || a.id === b.id || a.studioPlaceId || b.studioPlaceId) return "not_found";
  if (choice === "both") {
    await renamePlace(trainerId, a.id, `${a.name.slice(0, 72)} (Coach)`);
    return null;
  }
  if (choice !== "merge" && choice !== "theirs") return "invalid";
  if (choice === "merge") {
    const kept = new Set((await all(`SELECT kind, name_key FROM coach_place_equipment WHERE place_id = ?`, [b.id])).map(r => `${r.kind}|${r.name_key}`));
    for (const r of await all(`SELECT id, kind, name_key FROM coach_place_equipment WHERE place_id = ?`, [a.id])) {
      if (!kept.has(`${r.kind}|${r.name_key}`)) await run(`UPDATE coach_place_equipment SET place_id = ? WHERE id = ?`, [b.id, r.id]);
    }
  }
  await run(`UPDATE coach_programs SET place_id = ? WHERE place_id = ? AND trainer_id = ?`, [b.id, a.id, trainerId]);
  await run(`UPDATE coach_places SET archived = 1 WHERE id = ? AND trainer_id = ?`, [a.id, trainerId]);
  return null;
}

/** How many answers a place has, for the question about two of the same name. */
export async function answersAt(placeId) {
  return Number((await get(`SELECT COUNT(*) AS n FROM coach_place_equipment WHERE place_id = ?`, [placeId])).n);
}

/** Put away, never deleted: its answers stay, as everything in memory does. The last place stays. */
export async function archivePlace(trainerId, placeId) {
  const places = await placesOf(trainerId);
  if (places.length <= 1) return "last";
  if (places.find(p => p.id === placeId)?.fromStudio) return "studio";
  await run(`UPDATE coach_places SET archived = 1 WHERE id = ? AND trainer_id = ?`, [placeId, trainerId]);
  return null;
}

export const checkPlaceName = (name) =>
  typeof name !== "string" || !name.trim() || name.trim().length > 80 ? "Give the place a short name." : null;

/** The programs still in use at one of this trainer's places, for the question before it is removed (review phase 7). */
export const programsAt = (trainerId, placeId) =>
  all(`SELECT id, name, client_name FROM coach_programs WHERE trainer_id = ? AND place_id = ? AND archived = 0 ORDER BY updated_at DESC`, [trainerId, placeId])
    .then(rows => rows.map(r => ({ id: r.id, name: r.name, clientName: r.client_name })));

/**
 * One of this trainer's places with its answers, a removed one too: a program
 * made there keeps its equipment checks after the place is taken off the list
 * (review phase 7: they were lost, the place no longer found). Never another
 * trainer's.
 */
export async function placeWithAnswers(trainerId, placeId) {
  const r = placeId ? await get(`SELECT * FROM coach_places WHERE id = ? AND trainer_id = ?`, [placeId, trainerId]) : null;
  if (!r) return null;
  const rows = await all(`SELECT * FROM coach_place_equipment WHERE trainer_id = ? AND place_id = ? ORDER BY kind, name`, [trainerId, r.id]);
  const set = r.studio_place_id ? (await setForEveryone()).get(r.studio_place_id)?.rows : undefined;
  return answersOf(shapePlace(r), rows, set);
}

/* ---------------------------------------------------------------- answers */

/* A place's checklist and pieces from its own answers and, for a place in
   Studio, the ones set for everybody, which win and are locked. */
function answersOf(place, own, set = []) {
  const mine = new Map(own.filter(r => r.kind === "category").map(r => [r.name_key, r]));
  const theirs = new Map(set.filter(r => r.kind === "category").map(r => [r.name_key, r]));
  const setItems = set.filter(r => r.kind === "item");
  const setKeys = new Set(setItems.map(r => r.name_key));
  return {
    ...place,
    categories: CATEGORIES.map(c => {
      const t = theirs.get(c.key), a = t || mine.get(c.key);
      return { key: c.key, label: c.label, has: a ? Number(a.has) === 1 : null, source: a?.source || null, ...(t ? { locked: true } : {}) };
    }),
    items: [...setItems.map(r => ({ ...shapeItem(r), locked: true })), ...own.filter(r => r.kind === "item" && !setKeys.has(r.name_key)).map(shapeItem)],
  };
}

/* The places set for everybody, by Studio's id for each. */
async function setForEveryone() {
  const places = await all(`SELECT * FROM coach_places WHERE trainer_id = ? AND studio_place_id != ''`, [EVERYONE]);
  const rows = places.length ? await all(`SELECT * FROM coach_place_equipment WHERE trainer_id = ? ORDER BY kind, name`, [EVERYONE]) : [];
  return new Map(places.map(p => [p.studio_place_id, { place: p, rows: rows.filter(r => r.place_id === p.id) }]));
}

/* With its other names, so the page knows "gravitron" as the piece it is. */
const PIECE_LIST = () => Object.entries(PIECES).map(([key, p]) => ({ key, label: p.label, kind: p.kind, aliases: p.aliases }));

/** Everything this trainer has told Coach: each place with its checklist and pieces, with what is set for everybody at a place in Studio. */
export async function equipmentOf(trainerId) {
  const places = await placesOf(trainerId);
  const rows = await all(`SELECT * FROM coach_place_equipment WHERE trainer_id = ? ORDER BY kind, name`, [trainerId]);
  const set = places.some(p => p.studioPlaceId) ? await setForEveryone() : new Map();
  return {
    places: places.map(p => answersOf(p, rows.filter(r => r.place_id === p.id), set.get(p.studioPlaceId)?.rows)),
    pieces: PIECE_LIST(),
  };
}

/**
 * Every place in Studio with what is set there for everybody, for the
 * Primary Master to set. Each is made the first time it is seen and follows
 * Studio's name; one taken out of Studio is put away, its answers kept.
 */
export async function everyonesPlaces(studioPlaces) {
  const live = studioPlaces.filter(p => !p.archivedAt);
  const set = await setForEveryone();
  for (const sp of live) {
    const name = String(sp.name || "").trim().slice(0, 80) || "A place in Studio";
    const had = set.get(sp.id)?.place;
    if (!had) {
      await insertWithNewId("place", (id) => run(
        `INSERT INTO coach_places (id, trainer_id, name, archived, created_at, studio_place_id, from_studio) VALUES (?, ?, ?, 0, ?, ?, 1)`,
        [id, EVERYONE, name, now(), sp.id]));
    } else if (had.name !== name || Number(had.archived)) {
      await run(`UPDATE coach_places SET name = ?, archived = 0 WHERE id = ?`, [name, had.id]);
    }
  }
  const ids = new Set(live.map(p => p.id));
  for (const { place } of set.values()) {
    if (!ids.has(place.studio_place_id) && !Number(place.archived)) await run(`UPDATE coach_places SET archived = 1 WHERE id = ?`, [place.id]);
  }
  const now_ = await setForEveryone();
  return live.map(sp => now_.get(sp.id)).filter(Boolean)
    .map(({ place, rows }) => answersOf({ id: place.id, name: place.name, studioPlaceId: place.studio_place_id }, rows));
}

/** One of the places set for everybody, or null. */
export async function everyonesPlace(placeId) {
  const r = await get(`SELECT * FROM coach_places WHERE id = ? AND trainer_id = ? AND archived = 0`, [placeId, EVERYONE]);
  return r ? shapePlace(r) : null;
}

/** What is set for everybody for this checklist kind or piece at one of a trainer's places, or null. */
export async function lockedAnswer(trainerId, placeId, kind, name) {
  const p = await get(`SELECT studio_place_id FROM coach_places WHERE id = ? AND trainer_id = ?`, [placeId, trainerId]);
  if (!p?.studio_place_id) return null;
  const set = await get(`SELECT id FROM coach_places WHERE trainer_id = ? AND studio_place_id = ?`, [EVERYONE, p.studio_place_id]);
  return set ? answerFor(set.id, kind, name) : null;
}

/* The answer as it stands, for comparing before a change. */
const current = (placeId, kind, name) =>
  get(`SELECT * FROM coach_place_equipment WHERE place_id = ? AND kind = ? AND name_key = ?`, [placeId, kind, keyOf(name)]);

/* One answer made, changed or taken back (`has` null), with its history kept. */
async function save(trainerId, placeId, kind, name, fields) {
  const had = await current(placeId, kind, name);
  const stamp = now();
  if (fields.has === null) {
    if (had) {
      await run(`DELETE FROM coach_place_equipment WHERE id = ?`, [had.id]);
      await run(`INSERT INTO coach_equipment_history (equipment_id, changed_at, has, source) VALUES (?, ?, ?, ?)`, [had.id, stamp, -1, fields.source]);
    }
    return null;
  }
  const row = [String(name).trim(), fields.category, fields.piece || "", fields.has ? 1 : 0, fields.note || "", fields.source, stamp];
  let id = had?.id;
  if (had) {
    await run(`UPDATE coach_place_equipment SET name = ?, category = ?, piece_key = ?, has = ?, note = ?, source = ?, updated_at = ? WHERE id = ?`, [...row, id]);
  } else {
    id = await insertWithNewId("equipment", (newId) => run(
      `INSERT INTO coach_place_equipment (id, trainer_id, place_id, kind, name_key, name, category, piece_key, has, note, source, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [newId, trainerId, placeId, kind, keyOf(name), ...row]));
  }
  await run(`INSERT INTO coach_equipment_history (equipment_id, changed_at, has, source) VALUES (?, ?, ?, ?)`, [id, stamp, fields.has ? 1 : 0, fields.source]);
  return id;
}

/** A checklist answer at a place: true, false, or null to take it back. */
export const setCategory = (trainerId, placeId, key, has, source = "trainer") =>
  save(trainerId, placeId, "category", key, { category: key, has, source });

/** A particular piece at a place. A piece Coach knows takes its kind from the list. */
export function setItem(trainerId, placeId, { name, category, has, note = "" }, source = "trainer") {
  const piece = pieceFor(name);
  return save(trainerId, placeId, "item", name, {
    category: piece ? PIECES[piece].kind : category, piece, has: !!has, note: String(note).slice(0, 200), source,
  });
}

/** What is there now for a checklist kind or a piece, to compare before a change. */
export async function answerFor(placeId, kind, name) {
  const r = await current(placeId, kind, name);
  return r ? { has: Number(r.has) === 1, source: r.source } : null;
}

/** A piece taken off a place's list. Only this trainer's own. */
export async function removeItem(trainerId, id, source = "trainer") {
  const had = await get(`SELECT id FROM coach_place_equipment WHERE trainer_id = ? AND kind = 'item' AND id = ?`, [trainerId, id]);
  if (!had) return;
  await run(`DELETE FROM coach_place_equipment WHERE id = ?`, [id]);
  await run(`INSERT INTO coach_equipment_history (equipment_id, changed_at, has, source) VALUES (?, ?, ?, ?)`, [id, now(), -1, source]);
}

/** What makes a piece worth keeping, or the reason it is not. */
export function checkItem({ name, category, has, note } = {}) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120) return "Give the equipment a name.";
  if (!pieceFor(name) && !isCategory(category)) return "Choose the kind of equipment it is.";
  if (typeof has !== "boolean") return "Say whether it's there.";
  if (note !== undefined && (typeof note !== "string" || note.length > 200)) return "Keep the note short.";
  return null;
}

/**
 * Answers kept before places existed (`coach_equipment`, build 1.0.1 to
 * 1.0.4) moved into each trainer's first place, once, keeping their ids. The
 * old table is left as it was.
 */
export async function adoptOldAnswers() {
  const old = await all(`SELECT * FROM coach_equipment`);
  const moved = new Set((await all(`SELECT id FROM coach_place_equipment`)).map(r => r.id));
  for (const r of old.filter(r => !moved.has(r.id))) {
    const [place] = await placesOf(r.trainer_id);
    await run(`INSERT INTO coach_place_equipment (id, trainer_id, place_id, kind, name_key, name, category, piece_key, has, note, source, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [r.id, r.trainer_id, place.id, r.kind, r.name_key, r.name, r.category, r.kind === "item" ? (pieceFor(r.name) || "") : "", r.has, r.where_note || "", r.source, r.updated_at]);
  }
}
