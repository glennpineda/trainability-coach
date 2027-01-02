import * as oura from "./oura.js";
import * as whoop from "./whoop.js";
import * as fitbit from "./fitbit.js";
import * as garmin from "./garmin.js";
import * as ouraWords from "../src/lib/oura.js";
import * as words from "../src/lib/trackers.js";

/**
 * A client's health tracker, whichever it is (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities
 * we added for Oura?", "Build both"): Oura (oura.js), WHOOP (whoop.js) or a Fitbit (fitbit.js), one at a time. The
 * routes (server/index.js), Billy and Studio ask here and get the same shapes whichever it is (src/lib/oura.js for
 * Oura's, src/lib/trackers.js for the others): mornings as Oura's readiness days, sessions with their heart rate, and
 * their own workouts. A Garmin (garmin.js, 2 Jan 2027) is read from what it pushed and Coach kept, not asked.
 */
const MODS = { oura, garmin, whoop, fitbit };
export const mod = (kind) => MODS[kind];
/** Offered (src/lib/trackers.js, OFFERED; COACH_TRACKERS="oura,whoop,fitbit" overrides it, for the tests only) and its keys set. */
const OFFER = process.env.COACH_TRACKERS ? process.env.COACH_TRACKERS.split(",").map(k => k.trim()) : words.OFFERED;
export const offered = (kind) => OFFER.includes(kind) && !!MODS[kind]?.configured();
export const configuredKinds = () => words.KINDS.filter(offered);
export const anyConfigured = () => configuredKinds().length > 0;

/** `{ kind, connectedAt, via }` for the tracker they have connected, or null. */
export async function statusOf(clientId) {
  for (const kind of words.KINDS) {
    if (!offered(kind)) continue;
    const s = await MODS[kind].statusOf(clientId);
    if (s) return { kind, ...s };
  }
  return null;
}
/** Why their last tracker was dropped, `{ kind, reason, at }`, or null. */
export function droppedOf(clientId) {
  for (const kind of words.KINDS) { const d = MODS[kind].droppedOf(clientId); if (d) return { kind, ...d }; }
  return null;
}
/** Which of these clients have a tracker: a Map of id → kind. */
export async function connectedOf(ids) {
  const out = new Map();
  for (const kind of configuredKinds()) for (const id of await MODS[kind].connectedOf(ids.filter(i => !out.has(i)))) out.set(id, kind);
  return out;
}
/** One tracker at a time: connecting one stops reading any other. */
export async function keepOnly(clientId, kind) {
  for (const k of words.KINDS) if (k !== kind && await MODS[k].statusOf(clientId)) await MODS[k].disconnect(clientId);
}
export async function disconnectAll(clientId) {
  for (const k of words.KINDS) await MODS[k].disconnect(clientId);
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

/**
 * Mornings for two weeks, the sessions' heart rate and 30 days of their own workouts: `sessions` are `{ key, day,
 * startMs, endMs, label }`, newest first, of which the ten newest are asked about. Null when they aren't connected.
 */
export async function overview(kind, clientId, { tz, dateOfBirth = "", sessions = [] }) {
  const today = dayIn(tz), tomorrow = dayIn(tz, Date.now() + 864e5), from = dayIn(tz, Date.now() - 30 * 864e5), week = dayIn(tz, Date.now() - 13 * 864e5);
  const readiness = await mornings(kind, clientId, week, tomorrow);
  if (readiness === null) return null;
  const workouts = await workoutsOf(kind, clientId, from, tomorrow);
  const maxHr = await maxHrOf(kind, clientId, dateOfBirth, today);
  const heart = [];
  /* Garmin (Starter) sends nothing from before they connected: those sessions would only ever say nothing came. */
  const since = kind === "garmin" ? Date.parse((await garmin.statusOf(clientId))?.connectedAt || 0) - 864e5 : -Infinity;
  for (const s of sessions.filter(x => x.endMs >= since).slice(0, 10)) {
    const h = await heartOf(kind, clientId, s, maxHr, workouts);
    heart.push({ key: s.key, day: s.day, start: iso(s.startMs), end: iso(s.endMs), label: s.label, ...(s.logged ? { logged: true } : {}), heart: h ? { ...h, points: undefined } : null, points: h?.points || [] });
  }
  const matched = words.matchWorkouts(heart, workouts);
  return { today, readiness, sessions: matched.sessions, workouts: matched.workouts, maxHr };
}


/** This morning's, for the Clients list: Oura's readiness day, or null. */
export async function morningOf(kind, clientId, tz) {
  const today = dayIn(tz);
  const days = await mornings(kind, clientId, dayIn(tz, Date.now() - 864e5), dayIn(tz, Date.now() + 864e5));
  return (days || []).find(d => d.day === today) || null;
}

/**
 * Around one session, for Studio (index.js /api/client-link/oura/session): `{ before, after }`, or null when not
 * connected. `after` is null until the session has ended; `waiting` while nothing has come yet (the ring or watch
 * sends when their phone syncs; WHOOP scores a workout a little after it).
 */
export async function around(kind, clientId, { date, startMs, endMs, dateOfBirth = "" }) {
  const nextDay = new Date(Date.parse(`${date}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  const dayAfter = new Date(Date.parse(`${date}T12:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
  const days = await mornings(kind, clientId, date, dayAfter);
  if (days === null) return null;
  const before = days.find(d => d.day === date) || null;
  if (Date.now() < endMs) return { before, after: null };
  const maxHr = await maxHrOf(kind, clientId, dateOfBirth, date);
  let heart = null, recovery = null;
  if (kind === "whoop") {
    const list = words.whoopWorkouts(await whoop.workouts(clientId, iso(startMs - 3 * 3600000), iso(endMs + 3 * 3600000)) || []);
    heart = words.whoopSessionHeart(list, startMs, endMs);
  } else {
    const samples = await samplesOf(kind, clientId, startMs - 5 * 60000, endMs + 20 * 60000);
    heart = ouraWords.sessionHeart(samples, startMs, endMs, maxHr);
    recovery = heart ? ouraWords.recoveryOf(samples, endMs, heart.peak) : null;
  }
  const waiting = !heart && (kind !== "whoop" || Date.now() < endMs + 24 * 3600000);
  return {
    before,
    after: {
      ended: iso(endMs),
      heart: heart ? { samples: heart.samples, avg: heart.avg, peak: heart.peak, hardMinutes: heart.hardMinutes, ...(kind === "whoop" ? { strain: heart.strain, zones: heart.zones } : {}) } : null,
      recovery, nextMorning: days.find(d => d.day === nextDay) || null, waiting,
    },
  };
}
