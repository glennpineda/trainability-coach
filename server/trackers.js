import * as oura from "./oura.js";
import * as whoop from "./whoop.js";
import * as fitbit from "./fitbit.js";
import * as garmin from "./garmin.js";
import { get, run } from "./db.js";
import * as ouraWords from "../src/lib/oura.js";
import * as words from "../src/lib/trackers.js";

/**
 * A client's health tracker, whichever it is (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities
 * we added for Oura?", "Build both"): Oura (oura.js), WHOOP (whoop.js) or a Fitbit (fitbit.js), one at a time. The
 * routes (server/index.js), Billy and Studio ask here and get the same shapes whichever it is (src/lib/oura.js for
 * Oura's, src/lib/trackers.js for the others): mornings as Oura's readiness days, sessions with their heart rate, and
 * their own workouts. A Garmin (garmin.js, 2 Jan 2027) is read from what it pushed and Coach kept, not asked.
 *
 * Several at once since 2 Jan 2027 (Glenn: "Build two trackers at once"): a client's "set" (statusOf) says which are
 * connected and which each kind of reading comes from (src/lib/trackers.js picksOf); the reads below take the set and
 * ask the chosen one first, another filling in where it has nothing, each reading marked with where it came from.
 */
const MODS = { oura, garmin, whoop, fitbit };
export const mod = (kind) => MODS[kind];
/** Offered (src/lib/trackers.js, OFFERED; COACH_TRACKERS="oura,whoop,fitbit" overrides it, for the tests only) and its keys set. */
const OFFER = process.env.COACH_TRACKERS ? process.env.COACH_TRACKERS.split(",").map(k => k.trim()) : words.OFFERED;
export const offered = (kind) => OFFER.includes(kind) && !!MODS[kind]?.configured();
export const configuredKinds = () => words.KINDS.filter(offered);
export const anyConfigured = () => configuredKinds().length > 0;

/** What they chose, `{ mornings, workouts }` (either null: Coach's choice). */
export async function useOf(clientId) {
  const r = await get(`SELECT mornings, workouts FROM coach_tracker_use WHERE client_id = ?`, [clientId]).catch(() => null);
  return { mornings: r?.mornings || null, workouts: r?.workouts || null };
}
/** Their choice for one or both; a kind not named is left as it was. */
export async function setUse(clientId, { mornings, workouts }) {
  const had = await useOf(clientId);
  const next = { mornings: mornings === undefined ? had.mornings : mornings || null, workouts: workouts === undefined ? had.workouts : workouts || null };
  const stamp = new Date().toISOString();
  if (await get(`SELECT 1 AS y FROM coach_tracker_use WHERE client_id = ?`, [clientId])) {
    await run(`UPDATE coach_tracker_use SET mornings = ?, workouts = ?, updated_at = ? WHERE client_id = ?`, [next.mornings, next.workouts, stamp, clientId]);
  } else {
    await run(`INSERT INTO coach_tracker_use (client_id, mornings, workouts, updated_at) VALUES (?, ?, ?, ?)`, [clientId, next.mornings, next.workouts, stamp]);
  }
  return next;
}

/**
 * Their trackers, or null: `{ kind, connectedAt, via, trackers: [{ kind, connectedAt, via }], kinds, mornings,
 * workouts }`, first connected first. `kind` (and its connectedAt and via) is the one mornings come from, for the
 * callers that name one.
 */
export async function statusOf(clientId) {
  const list = [];
  for (const kind of words.KINDS) {
    if (!offered(kind)) continue;
    const s = await MODS[kind].statusOf(clientId);
    if (s) list.push({ kind, connectedAt: s.connectedAt, via: s.via });
  }
  if (!list.length) return null;
  list.sort((a, b) => String(a.connectedAt).localeCompare(String(b.connectedAt)));
  const kinds = list.map(t => t.kind);
  const picks = words.picksOf(kinds, await useOf(clientId));
  const main = list.find(t => t.kind === picks.mornings);
  return { ...main, trackers: list, kinds, ...picks };
}
/* A set from a set, or from one kind (the older callers and the tests). */
const setFrom = (set) => (typeof set === "string" ? { kind: set, kinds: [set], mornings: set, workouts: set, trackers: [{ kind: set }] } : set);
/** Why their last tracker was dropped, `{ kind, reason, at }`, or null. */
export function droppedOf(clientId) {
  for (const kind of words.KINDS) { const d = MODS[kind].droppedOf(clientId); if (d) return { kind, ...d }; }
  return null;
}
/** Which of these clients have a tracker: a Map of id → a kind they have. */
export async function connectedOf(ids) {
  const out = new Map();
  for (const kind of configuredKinds()) for (const id of await MODS[kind].connectedOf(ids.filter(i => !out.has(i)))) out.set(id, kind);
  return out;
}
/** One of them: the service forgets Coach's key. A choice that named it goes back to Coach's. */
export async function disconnect(clientId, kind) {
  await MODS[kind].disconnect(clientId);
  const use = await useOf(clientId);
  if (use.mornings === kind || use.workouts === kind) await setUse(clientId, { mornings: use.mornings === kind ? null : undefined, workouts: use.workouts === kind ? null : undefined });
}
export async function disconnectAll(clientId) {
  for (const k of words.KINDS) await MODS[k].disconnect(clientId);
  await run(`DELETE FROM coach_tracker_use WHERE client_id = ?`, [clientId]).catch(() => {});
}

const dayIn = (tz, ms = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const iso = (ms) => new Date(ms).toISOString();

/* Each one's mornings from a day (included) to a day (not included): Oura's readiness days. Null when not connected. */
async function mornings(kind, clientId, from, to) {
  if (kind === "oura") {
    const readiness = await oura.collection(clientId, "daily_readiness", { start_date: from, end_date: to });
    if (readiness === null) return null;
    const [dailySleep, sleep] = await Promise.all([oura.collection(clientId, "daily_sleep", { start_date: from, end_date: to }),
      oura.collection(clientId, "sleep", { start_date: from, end_date: to })]);
    return ouraWords.readinessDays({ readiness, dailySleep: dailySleep || [], sleep: sleep || [] });
  }
  if (kind === "garmin") {
    const rows = await garmin.rows(clientId, from, to, ["battery", "sleep", "hrv", "daily"]);
    return rows === null ? null : words.garminDays(rows.map(r => (r.type === "daily" ? { ...r, data: { ...r.data, hr: null } } : r)));
  }
  /* A day's morning comes from the night before it: from noon the day before. */
  const fromMs = Date.parse(`${from}T12:00:00Z`) - 864e5, toMs = Date.parse(`${to}T12:00:00Z`);
  if (kind === "whoop") {
    const recovery = await whoop.recovery(clientId, iso(fromMs), iso(Math.min(toMs, Date.now() + 864e5)));
    if (recovery === null) return null;
    const sleep = await whoop.sleep(clientId, iso(fromMs), iso(Math.min(toMs, Date.now() + 864e5)));
    return words.whoopDays({ recovery, sleep: sleep || [] }).filter(d => d.day >= from && d.day < to);
  }
  const resting = await fitbit.resting(clientId, from, to);
  if (resting === null) return null;
  const [hrv, sleep] = await Promise.all([fitbit.hrv(clientId, from, to), fitbit.sleep(clientId, from, to)]);
  return words.fitbitDays({ resting, hrv: hrv || [], sleep: sleep || [] });
}

/* Their own workouts from a day to a day. */
async function workoutsOf(kind, clientId, from, to) {
  if (kind === "oura") return ouraWords.workoutsOf(await oura.collection(clientId, "workout", { start_date: from, end_date: to }) || []);
  if (kind === "garmin") return words.garminWorkouts(await garmin.rows(clientId, from, to, ["activity"]) || []);
  if (kind === "whoop") return words.whoopWorkouts(await whoop.workouts(clientId, iso(Date.parse(`${from}T00:00:00Z`) - 864e5), iso(Math.min(Date.parse(`${to}T00:00:00Z`) + 864e5, Date.now() + 864e5))) || []);
  return words.fitbitWorkouts(await fitbit.exercise(clientId, from, to) || []);
}

/* Heart-rate samples, as Oura's `{ timestamp, bpm }`, for the trackers that send them. */
async function samplesOf(kind, clientId, fromMs, toMs) {
  if (kind === "oura") return await oura.collection(clientId, "heartrate", { start_datetime: iso(fromMs), end_datetime: iso(toMs) }) || [];
  if (kind === "garmin") {
    const day = (ms) => new Date(ms).toISOString().slice(0, 10);
    const rows = await garmin.rows(clientId, day(fromMs - 864e5), day(toMs + 2 * 864e5), ["daily"]);
    return words.garminSamples(rows || [], fromMs, toMs);
  }
  if (kind === "fitbit") return words.fitbitSamples(await fitbit.heartRate(clientId, iso(fromMs), iso(toMs)) || []);
  return [];
}
const maxHrOf = async (kind, clientId, dateOfBirth, day) => (kind === "whoop" ? await whoop.maxHr(clientId) : null) || ouraWords.maxHrOf(dateOfBirth, day);

/* A session's heart rate: from the samples in it, or WHOOP's workout over it. */
async function heartOf(kind, clientId, s, maxHr, workouts) {
  if (kind === "whoop") return words.whoopSessionHeart(workouts, s.startMs, s.endMs);
  return ouraWords.sessionHeart(await samplesOf(kind, clientId, s.startMs - 5 * 60000, s.endMs + 5 * 60000), s.startMs, s.endMs, maxHr);
}

/* Mornings from the set: the chosen one's, another's where it has none. Null when none is connected. */
async function morningsOf(set, clientId, from, to) {
  const order = words.askOrder(set.kinds, set.mornings);
  const lists = [];
  for (const kind of order) {
    const days = await mornings(kind, clientId, from, to);
    lists.push([kind, days]);
    /* The rest only asked when there is a gap to fill: a day in range the first has nothing for. */
    if (lists.length === 1 && days && covers(days, from, to)) break;
  }
  return words.mergeDays(lists);
}
const covers = (days, from, to) => {
  const have = new Set(days.map(d => d.day));
  for (let d = from; d < to; d = new Date(Date.parse(`${d}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)) if (!have.has(d)) return false;
  return true;
};

/* A session's heart rate from the set: the chosen one's, another's when it has none. `{ heart, from }`. */
async function heartFrom(set, clientId, s, maxHr, whoopList) {
  for (const kind of words.askOrder(set.kinds, set.workouts)) {
    const h = await heartOf(kind, clientId, s, maxHr, kind === "whoop" ? whoopList() : []);
    if (h) return { heart: h, from: kind };
  }
  return { heart: null, from: null };
}

/**
 * Mornings for two weeks, the sessions' heart rate and 30 days of their own workouts: `sessions` are `{ key, day,
 * startMs, endMs, label }`, newest first, of which the ten newest are asked about. Null when they aren't connected.
 * Each morning says which tracker it came from (`tracker`), each session whose heart rate it is (`heartFrom`) and each
 * workout its own (`tracker`, and `also` for another that recorded it too).
 */
export async function overview(set, clientId, { tz, dateOfBirth = "", sessions = [] }) {
  set = setFrom(set);
  const today = dayIn(tz), tomorrow = dayIn(tz, Date.now() + 864e5), from = dayIn(tz, Date.now() - 30 * 864e5), week = dayIn(tz, Date.now() - 13 * 864e5);
  const readiness = await morningsOf(set, clientId, week, tomorrow);
  if (readiness === null) return null;
  const order = words.askOrder(set.kinds, set.workouts);
  const lists = [];
  for (const kind of order) lists.push([kind, await workoutsOf(kind, clientId, from, tomorrow)]);
  const whoopOwn = lists.find(([k]) => k === "whoop")?.[1] || [];
  const workouts = words.mergeWorkouts(lists);
  const maxHr = await maxHrOf(set.kinds.includes("whoop") ? "whoop" : set.workouts, clientId, dateOfBirth, today);
  const heart = [];
  /* Garmin (Starter) sends nothing from before they connected: those sessions would only ever say nothing came. With
     another connected too, that one may have them. */
  const since = set.kinds.every(k => k === "garmin") ? Date.parse((await garmin.statusOf(clientId))?.connectedAt || 0) - 864e5 : -Infinity;
  for (const s of sessions.filter(x => x.endMs >= since).slice(0, 10)) {
    const { heart: h, from: by } = await heartFrom(set, clientId, s, maxHr, () => whoopOwn);
    heart.push({ key: s.key, day: s.day, start: iso(s.startMs), end: iso(s.endMs), label: s.label, ...(s.logged ? { logged: true } : {}), heart: h ? { ...h, points: undefined } : null, points: h?.points || [], ...(by ? { heartFrom: by } : {}) });
  }
  const matched = words.matchWorkouts(heart, workouts);
  return { today, readiness, sessions: matched.sessions, workouts: matched.workouts, maxHr };
}


/** This morning's, for the Clients list: Oura's readiness day, marked `tracker`, or null. */
export async function morningOf(set, clientId, tz) {
  set = setFrom(set);
  const today = dayIn(tz);
  const days = await morningsOf(set, clientId, dayIn(tz, Date.now() - 864e5), dayIn(tz, Date.now() + 864e5));
  return (days || []).find(d => d.day === today) || null;
}

/**
 * Around one session, for Studio (index.js /api/client-link/oura/session): `{ before, after }`, or null when not
 * connected. `after` is null until the session has ended; `waiting` while nothing has come yet (the ring or watch
 * sends when their phone syncs; WHOOP scores a workout a little after it). `before` and `nextMorning` are marked with
 * the tracker they came from, and `after.heartFrom` names the one whose heart rate it is.
 */
export async function around(set, clientId, { date, startMs, endMs, dateOfBirth = "" }) {
  set = setFrom(set);
  const nextDay = new Date(Date.parse(`${date}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  const dayAfter = new Date(Date.parse(`${date}T12:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
  const days = await morningsOf(set, clientId, date, dayAfter);
  if (days === null) return null;
  const before = days.find(d => d.day === date) || null;
  if (Date.now() < endMs) return { before, after: null };
  let heart = null, recovery = null, by = null;
  for (const kind of words.askOrder(set.kinds, set.workouts)) {
    const maxHr = await maxHrOf(kind, clientId, dateOfBirth, date);
    if (kind === "whoop") {
      const list = words.whoopWorkouts(await whoop.workouts(clientId, iso(startMs - 3 * 3600000), iso(endMs + 3 * 3600000)) || []);
      heart = words.whoopSessionHeart(list, startMs, endMs);
    } else {
      const samples = await samplesOf(kind, clientId, startMs - 5 * 60000, endMs + 20 * 60000);
      heart = ouraWords.sessionHeart(samples, startMs, endMs, maxHr);
      recovery = heart ? ouraWords.recoveryOf(samples, endMs, heart.peak) : null;
    }
    if (heart) { by = kind; break; }
  }
  const first = set.workouts;
  const waiting = !heart && (first !== "whoop" || Date.now() < endMs + 24 * 3600000);
  return {
    before,
    after: {
      ended: iso(endMs),
      heart: heart ? { samples: heart.samples, avg: heart.avg, peak: heart.peak, hardMinutes: heart.hardMinutes, ...(by === "whoop" ? { strain: heart.strain, zones: heart.zones } : {}) } : null,
      ...(by ? { heartFrom: by } : {}),
      recovery, nextMorning: days.find(d => d.day === nextDay) || null, waiting,
    },
  };
}

/* A morning as Studio's one answer has it: the device's own score under its own name (0 to 100), or null. */
const readyOf = (d) => (d && d.score != null ? { score: d.score, label: d.label || null, source: words.TRACKERS[d.tracker]?.score || null } : null);

/**
 * One answer for a session, whatever the device (Studio, Glenn, 2 Jan 2027: "Can we make this non device specific,
 * since we are about to connect with Garmin as well, and other devices to follow", then "Yes, all four"):
 * `{ device: { kind, name }, before, during?, after? }`, or null when none is connected. `during` only while the
 * session is on: what has reached Coach since its start, read afresh each minute (the time asked for is rounded to the
 * minute, so the reads in one minute share one). The device is the one whose heart rate it is, else the one chosen for
 * workouts. Fields a device doesn't give are null: never a zero or a guess.
 */
export async function sessionAnswer(set, clientId, { date, startMs, endMs, dateOfBirth = "", now = Date.now() }) {
  set = setFrom(set);
  const got = await around(set, clientId, { date, startMs, endMs, dateOfBirth });
  if (!got) return null;
  let during = null, duringFrom = null;
  if (now >= startMs && now < endMs) {
    const to = Math.floor(now / 60000) * 60000 + 60000;
    for (const kind of words.askOrder(set.kinds, set.workouts)) {
      if (kind === "whoop") continue;  // WHOOP gives other apps no readings, only a workout once scored
      during = words.duringOf(await samplesOf(kind, clientId, startMs, to), startMs, now);
      if (during) { duringFrom = kind; break; }
    }
  }
  const kind = got.after?.heartFrom || duringFrom || set.workouts || set.kind;
  const b = got.before;
  const a = got.after;
  return {
    device: { kind, name: words.TRACKERS[kind]?.device || kind },
    before: b ? { ready: readyOf(b), hrv: b.hrv ?? null, restingHr: b.restingHr ?? null, sleepSeconds: b.sleepSeconds ?? null, low: Array.isArray(b.low) ? b.low : null } : null,
    ...(during ? { during } : {}),
    ...(a ? {
      after: {
        heart: a.heart ? { avg: a.heart.avg ?? null, peak: a.heart.peak ?? null, hardMinutes: a.heart.hardMinutes ?? null } : null,
        recovery: a.recovery ? { drop: a.recovery.drop ?? null, minutes: a.recovery.minutes ?? null } : null,
        waiting: !!a.waiting, nextMorning: readyOf(a.nextMorning),
      },
    } : {}),
  };
}
