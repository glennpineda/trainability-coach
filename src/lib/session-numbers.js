/**
 * A client's session numbers and new bests, as Studio sends them (GET /api/clients/:id/session-numbers; server/index.js
 * passes them through, cut to what is shown). Studio's trainers write one row a set on a Studio session, kept metric;
 * Studio also works out the **new bests** (its src/lib/session-numbers.js `newBests`: with a weight, heavier for at least
 * as many reps, or the same weight for more reps; without one, more reps, further, longer or more calories; the first
 * time is never a best). Coach shows Studio's bests as given and never works them out itself, so the two apps never
 * disagree.
 *
 * Pure, for the client's Tests tab (src/clients/SessionNumbers.jsx) and for what Billy reads (server/index.js), so he
 * reads exactly what the section shows. Weights and distances in the trainer's units (src/lib/units.js): imperial as
 * Studio shows them (lb to the half pound, yards under a mile, then miles), metric in kg to the half and metres, then km.
 * Times as 1:45. Studio's /me Progress (src/public/MyProgress.jsx) is the template for each exercise: the day's best,
 * the line of it, and how far it has come since the first time.
 */

export const BEST_DAYS = 30;
export const SHOWN = 4;

const LB = 0.45359237, YD = 0.9144, MI = 1609.344;
const trim = (n) => String(Math.round(n * 100) / 100);
const half = (n) => Math.round(n * 2) / 2;

/* A set row on its way to the page keeps the day, the exercise and the figures: nothing about who or which appointment. */
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
function cutSet(r) {
  if (!r || typeof r !== "object" || !isDay(r.day)) return null;
  return {
    day: r.day, exerciseId: typeof r.exerciseId === "string" && r.exerciseId ? r.exerciseId : null,
    name: String(r.name || "").slice(0, 120) || "An exercise", set: num(r.set),
    weightKg: num(r.weightKg), reps: num(r.reps), seconds: num(r.seconds), distanceM: num(r.distanceM), calories: num(r.calories),
    perSide: r.perSide === true,
  };
}
/** Studio's answer cut to what is shown: the sets, and the bests with their old best. */
export function cutAnswer(body) {
  const numbers = (Array.isArray(body?.numbers) ? body.numbers : []).map(cutSet).filter(Boolean);
  const bests = (Array.isArray(body?.bests) ? body.bests : []).map(b => {
    const set = cutSet(b?.set ? { ...b.set, day: b.set.day || b.day } : null);
    const was = cutSet(b?.was?.set ? { ...b.was.set, day: b.was.set.day || b.was.day } : null);
    if (!set || !was || !isDay(b?.day)) return null;
    return { exerciseId: typeof b.exerciseId === "string" && b.exerciseId ? b.exerciseId : null, name: String(b.name || set.name).slice(0, 120), day: b.day, set, was: { set: was, day: isDay(b.was.day) ? b.was.day : was.day } };
  }).filter(Boolean);
  return { numbers, bests };
}

/* One exercise, whether chosen from the library or typed (Studio's exerciseKey). */
const nameKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const keyOf = (r) => r.exerciseId || `name:${nameKey(r.name)}`;

/* ------------------------------------------------------------------ words */

/** A weight in the trainer's units: "145 lb", "65.5 kg". */
export function weightWords(kg, units = "imperial") {
  if (kg == null) return "";
  return units === "metric" ? `${trim(half(kg))} kg` : `${trim(half(kg / LB))} lb`;
}
/** A distance: yards under a mile, then miles; or metres under a kilometre, then km. */
export function distanceWords(m, units = "imperial") {
  if (m == null) return "";
  if (units === "metric") return m < 1000 ? `${Math.round(m)} m` : `${trim(m / 1000)} km`;
  return m < MI ? `${Math.round(m / YD)} yd` : `${trim(m / MI)} mi`;
}
/** "1:45", "45 s", "1:02:03". */
export function clockOf(seconds) {
  if (seconds == null) return "";
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
/** One set in words: "145 lb × 8", "1:45", "400 yd in 1:30", "120 cal", with "a side" where it is one. */
export function setWords(r, units = "imperial") {
  const parts = [];
  if (r.weightKg != null && r.reps != null) parts.push(`${weightWords(r.weightKg, units)} × ${r.reps}`);
  else if (r.weightKg != null) parts.push(weightWords(r.weightKg, units));
  else if (r.reps != null) parts.push(`${r.reps} reps`);
  if (r.distanceM != null && r.seconds != null) parts.push(`${distanceWords(r.distanceM, units)} in ${clockOf(r.seconds)}`);
  else if (r.distanceM != null) parts.push(distanceWords(r.distanceM, units));
  else if (r.seconds != null) parts.push(clockOf(r.seconds));
  if (r.calories != null) parts.push(`${r.calories} cal`);
  return `${parts.join(" · ")}${r.perSide ? " a side" : ""}`;
}
/** "Dec 10", with the year when it isn't this year's. */
export function dayWords(iso, today) {
  const withYear = today && iso.slice(0, 4) !== today.slice(0, 4);
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC", ...(withYear ? { year: "numeric" } : null) });
}

/* ------------------------------------------------------------- exercises */

/* The figure a day is followed by, and which is better (Studio's bestOf): the heaviest weight, else the most reps, the
   furthest, the longest, the most calories. */
const KINDS = [["weightKg", "weight"], ["reps", "reps"], ["distanceM", "distance"], ["seconds", "time"], ["calories", "calories"]];
function bestOf(sets) {
  for (const [key, kind] of KINDS) {
    const vals = sets.map(s => s[key]).filter(v => v != null);
    if (vals.length) return { kind, key, value: Math.max(...vals) };
  }
  return null;
}
/* The day's strongest set for its figure: the heaviest, the most reps at it; else the most of the figure. */
function topSet(sets, best) {
  if (!best) return sets[0];
  const of = sets.filter(s => s[best.key] === best.value);
  return of.sort((a, b) => (b.reps ?? 0) - (a.reps ?? 0) || (a.set ?? 0) - (b.set ?? 0))[0];
}
/** How far a figure has come, in its own words: "25 lb", "0:30", "3 reps". */
export function gainWords(kind, from, to, units = "imperial") {
  const d = Math.abs(to - from);
  if (kind === "weight") return units === "metric" ? `${trim(Math.abs(half(to) - half(from)))} kg` : `${trim(Math.abs(half(to / LB) - half(from / LB)))} lb`;
  if (kind === "time") return clockOf(d);
  if (kind === "distance") return distanceWords(d, units);
  if (kind === "calories") return `${d} cal`;
  return `${d} reps`;
}

/**
 * Each exercise, the one done most recently first: its days (each with its best figure and strongest set), the line of
 * that figure, the latest day, how far it has come since the first day with the same figure, and its newest best when
 * that is within BEST_DAYS of `today`.
 */
export function exercisesOf({ numbers = [], bests = [] } = {}, { units = "imperial", today } = {}) {
  const from = today ? new Date(Date.parse(`${today}T00:00:00Z`) - BEST_DAYS * 864e5).toISOString().slice(0, 10) : "0000-00-00";
  const map = new Map();
  for (const r of numbers) {
    const k = keyOf(r);
    if (!map.has(k)) map.set(k, { key: k, name: r.name, days: new Map() });
    const e = map.get(k);
    e.name = r.name;
    if (!e.days.has(r.day)) e.days.set(r.day, []);
    e.days.get(r.day).push(r);
  }
  const newest = new Map();
  for (const b of bests) if (b.day >= from && b.day <= (today || "9999")) newest.set(keyOf(b), b);   // oldest first, so the last wins
  const out = [];
  for (const e of map.values()) {
    const days = [...e.days.entries()].sort((p, q) => p[0].localeCompare(q[0])).map(([day, sets]) => {
      const best = bestOf(sets);
      return { day, sets: [...sets].sort((a, b) => (a.set ?? 0) - (b.set ?? 0)), best, top: topSet(sets, best) };
    });
    const latest = days[days.length - 1];
    const kind = latest.best?.kind;
    const line = days.filter(d => d.best?.kind === kind);
    const first = line[0];
    const change = line.length > 1 && latest.best ? latest.best.value - first.best.value : 0;
    const best = newest.get(e.key) || null;
    out.push({
      key: e.key, name: e.name, days, line, kind, latest,
      shown: best ? { set: best.set, day: best.day } : { set: latest.top, day: latest.day },
      since: change ? { up: change > 0, words: gainWords(kind, first.best.value, latest.best.value, units), day: first.day } : null,
      firstTime: line.length === 1 && days.length === 1,
      best: best ? { day: best.day, set: best.set, was: best.was } : null,
    });
  }
  return out.sort((p, q) => q.latest.day.localeCompare(p.latest.day) || p.name.localeCompare(q.name));
}

/** What Billy reads: each exercise as the section shows it, in words. */
export function forBilly(answer, { units = "imperial", today } = {}) {
  return exercisesOf(answer, { units, today }).map(e => ({
    exercise: e.name, latest: setWords(e.shown.set, units), on: e.shown.day,
    ...(e.since ? { since: `${e.since.up ? "up" : "down"} ${e.since.words} since ${e.since.day}` } : {}),
    ...(e.best ? { newBest: `${setWords(e.best.set, units)} on ${e.best.day}, was ${setWords(e.best.was.set, units)} on ${e.best.was.day}` } : {}),
  }));
}
