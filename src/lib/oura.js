/**
 * What Coach makes of a client's Oura data (server/oura.js reads it; Glenn, 28 Dec 2026: "All three"). Pure, for the
 * server, the screens and the tests alike.
 *
 * - **Readiness** each morning: Oura's score with Oura's own words for it (85 and up Optimal, 70 to 84 Good, 60 to
 *   69 Fair, under 60 Pay attention), what pulled it down (a contributor under 70), and the night before.
 * - **A session's heart rate**: the ring's samples from the session's start to its end (Oura keeps one every five
 *   minutes in the day, more often in a workout it records), as an average, a peak and the minutes spent hard (at
 *   80% of the age-predicted maximum, 220 less their age, and up).
 * - **Their own workouts**, as Oura records them.
 */

export const READINESS_WORDS = [[85, "Optimal"], [70, "Good"], [60, "Fair"], [0, "Pay attention"]];
export const labelOf = (score) => (score == null ? "" : READINESS_WORDS.find(([at]) => score >= at)[1]);

/* Oura's contributors, in its own words. */
const CONTRIBUTORS = {
  previous_night: "last night's sleep", sleep_balance: "sleep balance", hrv_balance: "HRV balance", resting_heart_rate: "resting heart rate",
  recovery_index: "recovery index", body_temperature: "body temperature", activity_balance: "activity balance",
  previous_day_activity: "yesterday's activity", sleep_regularity: "sleep regularity",
};
export const LOW_UNDER = 70;

/**
 * Each day's readiness, newest first: `{ day, score, label, low: [words], sleepSeconds, sleepScore, hrv, restingHr }`
 * from daily_readiness, daily_sleep and sleep (their main sleep of the night).
 */
export function readinessDays({ readiness = [], dailySleep = [], sleep = [] }) {
  const sleepScore = new Map(dailySleep.map(s => [s.day, s.score ?? null]));
  const main = new Map();
  for (const s of sleep) {
    if (s.type && s.type !== "long_sleep") continue;
    const had = main.get(s.day);
    if (!had || (s.total_sleep_duration || 0) > (had.total_sleep_duration || 0)) main.set(s.day, s);
  }
  return readiness.filter(r => r.day).map(r => {
    const night = main.get(r.day);
    const low = Object.entries(r.contributors || {}).filter(([k, v]) => CONTRIBUTORS[k] && v != null && v < LOW_UNDER)
      .sort((a, b) => a[1] - b[1]).map(([k]) => CONTRIBUTORS[k]);
    return {
      day: r.day, score: r.score ?? null, label: labelOf(r.score ?? null), low,
      sleepSeconds: night?.total_sleep_duration ?? null, sleepScore: sleepScore.get(r.day) ?? null,
      hrv: night?.average_hrv ?? null, restingHr: night?.lowest_heart_rate ?? null,
    };
  }).sort((a, b) => b.day.localeCompare(a.day));
}

/** "5h 40m" */
export function sleepWords(seconds) {
  if (seconds == null) return "";
  const m = Math.round(seconds / 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/** "Readiness 58 · Pay attention · HRV balance low · slept 5h 40m" */
export function readinessLine(r) {
  if (!r || r.score == null) return "";
  return [`Readiness ${r.score}`, r.label, r.low.length ? `${r.low.slice(0, 2).join(", ")} low` : "", r.sleepSeconds ? `slept ${sleepWords(r.sleepSeconds)}` : ""]
    .filter(Boolean).join(" · ").replace(/^(.)/, (c) => c.toUpperCase());
}

/** The age-predicted maximum (220 less their age), or null without a birthday. */
export function maxHrOf(dateOfBirth, on = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(dateOfBirth || ""))) return null;
  let age = Number(on.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  if (on.slice(5, 10) < dateOfBirth.slice(5, 10)) age--;
  return age > 5 && age < 110 ? 220 - age : null;
}

/**
 * A session's heart rate from the samples in it: `{ samples, avg, peak, hardMinutes }`, or null with none. Each
 * sample stands for the time to the next (five minutes when they are five minutes apart, at most).
 */
export function sessionHeart(samples, startMs, endMs, maxHr = null) {
  const inIt = samples.map(s => ({ t: Date.parse(s.timestamp), bpm: Number(s.bpm) }))
    .filter(s => Number.isFinite(s.t) && s.bpm > 0 && s.t >= startMs && s.t <= endMs).sort((a, b) => a.t - b.t);
  if (!inIt.length) return null;
  const avg = Math.round(inIt.reduce((n, s) => n + s.bpm, 0) / inIt.length);
  const peak = Math.max(...inIt.map(s => s.bpm));
  let hardMinutes = null;
  if (maxHr) {
    hardMinutes = 0;
    inIt.forEach((s, i) => {
      if (s.bpm < maxHr * 0.8) return;
      const to = i + 1 < inIt.length ? inIt[i + 1].t : Math.min(endMs, s.t + 5 * 60000);
      hardMinutes += Math.min(5, Math.max(0, (to - s.t) / 60000));
    });
    hardMinutes = Math.round(hardMinutes);
  }
  return { samples: inIt.length, avg, peak, hardMinutes, points: inIt.map(s => [s.t, s.bpm]) };
}

/**
 * How far their heart rate came down after a session: the lowest reading in the 15 minutes after it ended, and how far
 * under the session's peak that is. Null without a reading in that time (Oura keeps one about every five minutes).
 */
export function recoveryOf(samples, endMs, peak) {
  const after = samples.map(s => ({ t: Date.parse(s.timestamp), bpm: Number(s.bpm) }))
    .filter(s => Number.isFinite(s.t) && s.bpm > 0 && s.t > endMs && s.t <= endMs + 15 * 60000);
  if (!after.length || !peak) return null;
  const low = Math.min(...after.map(s => s.bpm));
  return { minutes: 15, bpm: low, drop: Math.max(0, peak - low) };
}

/** "Avg 128 · peak 164 · 18 min hard" */
export function heartLine(h) {
  if (!h) return "";
  return [`Avg ${h.avg}`, `peak ${h.peak}`, h.hardMinutes != null ? `${h.hardMinutes} min hard` : ""].filter(Boolean).join(" · ");
}

/* Local wall time in a time zone, as UTC milliseconds: the session's day and start (minutes after midnight). */
export function utcOf(day, minutes, timeZone = "America/Los_Angeles") {
  const guess = Date.parse(`${day}T00:00:00Z`) + minutes * 60000;
  const parts = (ms) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  };
  /* The zone's offset at the guess, then again at the answer, for a day the clocks change. */
  const first = guess - (parts(guess) - guess);
  return guess - (parts(first) - first);
}

const ACTIVITY = { strength_training: "Strength training", weight_training: "Strength training", hiit: "HIIT", cycling: "Cycling", running: "Running", walking: "Walking", swimming: "Swimming", yoga: "Yoga" };
/* Oura also sends camelCase ("strengthTraining", shown as "StrengthTraining" before 2 Jan 2027). */
const snake = (a) => String(a || "").replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();
export const activityWords = (a) => ACTIVITY[a] || ACTIVITY[snake(a)] || (snake(a) || "workout").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Their workouts, newest first, as Coach shows them. */
export function workoutsOf(list = []) {
  return list.map(w => ({
    id: w.id, day: w.day, start: w.start_datetime || null, end: w.end_datetime || null, activity: activityWords(w.activity), label: w.label && w.label !== "None" ? w.label : "",
    intensity: w.intensity || "", calories: w.calories != null ? Math.round(w.calories) : null, distanceM: w.distance || null, source: w.source || "",
    minutes: w.start_datetime && w.end_datetime ? Math.round((Date.parse(w.end_datetime) - Date.parse(w.start_datetime)) / 60000) : null,
  })).sort((a, b) => String(b.start || b.day).localeCompare(String(a.start || a.day)));
}

/* A workout's local start as minutes after midnight: the wall time Oura and Fitbit send with their offset, or this
   device's for a time in UTC (WHOOP's). */
export function localMinutes(iso) {
  if (!iso) return null;
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (m && !/(Z|[+-]\d{2}:?\d{2})$/i.test(iso)) return Number(m[1]) * 60 + Number(m[2]);   // no zone: as written
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.getHours() * 60 + d.getMinutes();
}
