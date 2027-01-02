/**
 * What Coach makes of a WHOOP or a Fitbit (Glenn, 29 Dec 2026: "Can we add Fitbit and Whoop to the functionalities we
 * added for Oura?", "Build both"), in the shapes Oura's already take (src/lib/oura.js), so the screens, Billy and
 * Studio read every tracker alike. Pure, for the server, the screens and the tests.
 *
 * - **The morning**: Oura's readiness; WHOOP's recovery (its own colours: green 67 and up, yellow 34 to 66, red 33 and
 *   under), with HRV and resting heart rate; a Fitbit has no score in Google's Health API, so its morning is last
 *   night's HRV, resting heart rate and sleep.
 * - **A session's heart rate**: a Fitbit sends a reading a second, read as Oura's samples are; WHOOP sends no readings,
 *   only a workout it recorded (strain, average, peak and minutes in each of its zones: hard is zones 4 and 5, 80% of
 *   their maximum and up, as Coach's hard is).
 * - **Their own workouts.**
 */

export const KINDS = ["oura", "whoop", "fitbit"];
/**
 * The ones Coach offers for now (Glenn, 29 Dec 2026: "Until we are ready to release Coach I want to start with only
 * one device that we support", then "just show Oura.. not Whoop"). WHOOP and Fitbit stay built and tested, but aren't
 * offered anywhere, even with their keys set, until they are added back here.
 */
export const OFFERED = ["oura"];
/* How the screens name each one. */
export const TRACKERS = {
  oura: { name: "Oura", device: "Oura ring", by: "the ring", score: "Readiness", unit: "", needs: "You need an Oura ring and an Oura membership. Oura asks you to sign in and agree." },
  whoop: { name: "WHOOP", device: "WHOOP", by: "WHOOP", score: "Recovery", unit: "%", needs: "You need a WHOOP and a WHOOP membership. WHOOP asks you to sign in and agree." },
  fitbit: { name: "Fitbit", device: "Fitbit", by: "the Fitbit", score: null, unit: "", needs: "You need a Fitbit or Pixel Watch, set up in the Fitbit app with your Google account. Google asks you to sign in and agree." },
};
export const trackerOf = (kind) => TRACKERS[kind] || TRACKERS.oura;

export const RECOVERY_WORDS = [[67, "Green"], [34, "Yellow"], [0, "Red"]];
export const recoveryLabel = (score) => (score == null ? "" : RECOVERY_WORDS.find(([at]) => score >= at)[1]);

/* "-05:00" → minutes; Google's "-18000s" → minutes. */
export function offsetMinutes(off) {
  if (off == null) return 0;
  const s = String(off);
  const secs = s.match(/^(-?\d+(?:\.\d+)?)s$/);
  if (secs) return Math.round(Number(secs[1]) / 60);
  const hm = s.match(/^([+-])?(\d{1,2}):?(\d{2})$/);
  if (hm) return (hm[1] === "-" ? -1 : 1) * (Number(hm[2]) * 60 + Number(hm[3]));
  return 0;
}
/* The local day of a moment given its offset. */
export const localDay = (iso, off) => new Date(Date.parse(iso) + offsetMinutes(off) * 60000).toISOString().slice(0, 10);
const round = (n) => (n == null || !Number.isFinite(Number(n)) ? null : Math.round(Number(n)));

/* ---------- WHOOP ---------- */

/** Each morning's recovery, newest first, as Oura's readiness days: `{ day, score, label, low, sleepSeconds, hrv, restingHr }`. */
export function whoopDays({ recovery = [], sleep = [] }) {
  const sleeps = new Map(sleep.map(s => [s.id, s]));
  const out = new Map();
  for (const r of recovery) {
    if (r.score_state !== "SCORED" || !r.score) continue;
    const s = sleeps.get(r.sleep_id);
    const day = s?.end ? localDay(s.end, s.timezone_offset) : String(r.created_at || "").slice(0, 10);
    if (!day || out.has(day)) continue;
    const st = s?.score?.stage_summary;
    const asleep = st ? (Number(st.total_light_sleep_time_milli || 0) + Number(st.total_slow_wave_sleep_time_milli || 0) + Number(st.total_rem_sleep_time_milli || 0)) / 1000 : null;
    const score = round(r.score.recovery_score);
    out.set(day, { day, score, label: recoveryLabel(score), low: [], sleepSeconds: asleep || null, sleepScore: round(s?.score?.sleep_performance_percentage),
      hrv: round(r.score.hrv_rmssd_milli), restingHr: round(r.score.resting_heart_rate) });
  }
  return [...out.values()].sort((a, b) => b.day.localeCompare(a.day));
}

const sportWords = (s) => String(s || "Workout").replace(/[-_]/g, " ").replace(/\b\w/g, c => c.toUpperCase()).replace(/^Hiit$/i, "HIIT");
const zonesOf = (z) => (z ? ["zone_zero_milli", "zone_one_milli", "zone_two_milli", "zone_three_milli", "zone_four_milli", "zone_five_milli"].map(k => Number(z[k] || 0)) : null);

/** Their WHOOP workouts, newest first, as Oura's: with strain, heart rate and zones besides. */
export function whoopWorkouts(list = []) {
  return list.filter(w => w.start && w.end).map(w => {
    const sc = w.score_state === "SCORED" ? w.score || {} : {};
    const zones = zonesOf(sc.zone_durations);
    return {
      id: w.id, day: localDay(w.start, w.timezone_offset), start: w.start, end: w.end, activity: sportWords(w.sport_name), label: "",
      intensity: sc.strain != null ? `strain ${Number(sc.strain).toFixed(1)}` : "", calories: sc.kilojoule != null ? Math.round(sc.kilojoule / 4.184) : null,
      distanceM: sc.distance_meter || null, source: "whoop", minutes: Math.round((Date.parse(w.end) - Date.parse(w.start)) / 60000),
      avgHr: round(sc.average_heart_rate), peakHr: round(sc.max_heart_rate), strain: sc.strain != null ? Number(Number(sc.strain).toFixed(1)) : null, zones,
    };
  }).sort((a, b) => b.start.localeCompare(a.start));
}

/** A session's heart rate from the WHOOP workout that covers most of it (or null): as Oura's, with strain and zones. */
export function whoopSessionHeart(workouts, startMs, endMs) {
  let best = null, most = 0;
  for (const w of workouts) {
    if (w.avgHr == null) continue;
    const overlap = Math.min(endMs, Date.parse(w.end)) - Math.max(startMs, Date.parse(w.start));
    if (overlap > most) { most = overlap; best = w; }
  }
  if (!best || most < Math.min(10 * 60000, (endMs - startMs) / 3)) return null;
  const hard = best.zones ? Math.round((best.zones[4] + best.zones[5]) / 60000) : null;
  return { samples: null, avg: best.avgHr, peak: best.peakHr, hardMinutes: hard, strain: best.strain, zones: best.zones, workoutId: best.id, points: [] };
}

/* ---------- Fitbit (Google's Health API) ---------- */

/* Google's civil date: "2026-11-24" or { year, month, day }. */
export function civilDay(d) {
  if (!d) return "";
  if (typeof d === "string") return d.slice(0, 10);
  if (d.year) return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
  return "";
}

/** Each morning, newest first: no score, last night's HRV, resting heart rate and sleep. */
export function fitbitDays({ resting = [], hrv = [], sleep = [] }) {
  const days = new Map();
  const at = (day) => { if (!days.has(day)) days.set(day, { day, score: null, label: "", low: [], sleepSeconds: null, sleepScore: null, hrv: null, restingHr: null }); return days.get(day); };
  for (const p of resting) { const x = p.dailyRestingHeartRate; const day = civilDay(x?.date); if (day) at(day).restingHr = round(x.beatsPerMinute); }
  for (const p of hrv) { const x = p.dailyHeartRateVariability; const day = civilDay(x?.date); if (day) at(day).hrv = round(x.averageHeartRateVariabilityMilliseconds); }
  for (const p of sleep) {
    const s = p.sleep;
    if (!s?.interval?.endTime || (s.metadata && s.metadata.mainSleep === false)) continue;
    const day = localDay(s.interval.endTime, s.interval.endUtcOffset);
    const mins = Number(s.summary?.minutesAsleep);
    if (day && Number.isFinite(mins) && mins > (at(day).sleepSeconds || 0) / 60) at(day).sleepSeconds = mins * 60;
  }
  return [...days.values()].sort((a, b) => b.day.localeCompare(a.day));
}

/** Google's heart-rate points as Oura's samples: `{ timestamp, bpm }`. */
export const fitbitSamples = (points = []) => points.map(p => ({ timestamp: p.heartRate?.sampleTime?.physicalTime, bpm: Number(p.heartRate?.beatsPerMinute) }))
  .filter(s => s.timestamp && s.bpm > 0);

const EXERCISE = { STRENGTH_TRAINING: "Strength training", WEIGHTLIFTING: "Strength training", WEIGHTS: "Strength training", FREE_WEIGHTS: "Strength training",
  WEIGHT_MACHINES: "Strength training", FUNCTIONAL_STRENGTH_TRAINING: "Strength training", POWERLIFTING: "Powerlifting", OLYMPIC_WEIGHTLIFTING: "Olympic lifting",
  HIIT: "HIIT", INTERVAL_TRAINING: "HIIT", RUNNING: "Running", WALKING: "Walking", BIKING: "Cycling", CYCLING: "Cycling", SWIMMING: "Swimming", YOGA: "Yoga" };

/** Their Fitbit workouts, newest first, as Oura's. */
export function fitbitWorkouts(points = []) {
  return points.map(p => ({ id: p.name || "", e: p.exercise })).filter(x => x.e?.interval?.startTime && x.e.interval.endTime).map(({ id, e }) => {
    const m = e.metricsSummary || {};
    return {
      id: id || e.interval.startTime, day: localDay(e.interval.startTime, e.interval.startUtcOffset), start: e.interval.startTime, end: e.interval.endTime,
      activity: EXERCISE[e.exerciseType] || sportWords(String(e.exerciseType || e.displayName || "Workout").toLowerCase()), label: "",
      intensity: "", calories: m.caloriesKcal != null ? Math.round(m.caloriesKcal) : null, distanceM: m.distanceMillimeters ? Number(m.distanceMillimeters) / 1000 : null,
      source: "fitbit", minutes: Math.round((Date.parse(e.interval.endTime) - Date.parse(e.interval.startTime)) / 60000), avgHr: round(m.averageHeartRateBeatsPerMinute),
    };
  }).sort((a, b) => b.start.localeCompare(a.start));
}

/** "HRV 41 ms · resting 58 · slept 7h 05m", a morning without a score. */
export function nightLine(r, sleepWords) {
  if (!r) return "";
  return [r.hrv != null ? `HRV ${r.hrv} ms` : "", r.restingHr != null ? `resting ${r.restingHr}` : "", r.sleepSeconds ? `slept ${sleepWords(r.sleepSeconds)}` : ""].filter(Boolean).join(" · ")
    .replace(/^(.)/, c => c.toUpperCase());
}

/*
 * A workout the tracker recorded, matched to the session it was (Glenn, 2 Jan 2027: "can we match a workout we set on
 * Oura with a session made here?"): the session it overlaps most, or, overlapping none, one starting within 20
 * minutes of it. Each session takes one workout at most. The session carries it (`workout`: what the tracker called
 * it, its minutes, intensity and calories), and the workout its `sessionKey`, so the page lists it only once.
 */
export function matchWorkouts(sessions, workouts) {
  const near = 20 * 60000;
  const taken = new Map();
  const ranked = [];
  for (const w of workouts) {
    if (!w.start || !w.end) continue;
    const ws = Date.parse(w.start), we = Date.parse(w.end);
    for (const s of sessions) {
      const ss = Date.parse(s.start), se = Date.parse(s.end);
      const overlap = Math.min(we, se) - Math.max(ws, ss);
      const gap = Math.abs(ws - ss);
      if (overlap > 0 || gap <= near) ranked.push({ w, s, score: overlap > 0 ? overlap : -gap });
    }
  }
  ranked.sort((a, b) => b.score - a.score);
  const used = new Set();
  for (const r of ranked) {
    if (used.has(r.w.id) || taken.has(r.s.key)) continue;
    used.add(r.w.id); taken.set(r.s.key, r.w);
  }
  const brief = (w) => ({ id: w.id, activity: w.activity, minutes: w.minutes, intensity: w.intensity, calories: w.calories });
  return {
    sessions: sessions.map(s => (taken.has(s.key) ? { ...s, workout: brief(taken.get(s.key)) } : s)),
    workouts: workouts.map(w => { const s = [...taken].find(([, x]) => x === w); return s ? { ...w, sessionKey: s[0] } : w; }),
  };
}
