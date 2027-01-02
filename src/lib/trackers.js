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
 *
 * A Garmin (ideas scout idea 5) sends its summaries to Coach as the watch syncs (server/garmin.js keeps them); its
 * morning is Body Battery, the highest it reached that day (when they wake, as a rule), with Garmin's own levels, last
 * night's sleep and HRV, and resting heart rate; its heart rate is a reading every 15 seconds, all day.
 */

export const KINDS = ["oura", "garmin", "whoop", "fitbit"];
/**
 * The ones Coach offers for now (Glenn, 29 Dec 2026: "Until we are ready to release Coach I want to start with only
 * one device that we support", then "just show Oura.. not Whoop"). WHOOP and Fitbit stay built and tested, but aren't
 * offered anywhere, even with their keys set, until they are added back here. Garmin too (built 2 Jan 2027, with Garmin's
 * approval; Glenn: "offer it after release (only Oura until then)"), offered from 2 Jan 2027 (Glenn: "offer garmin now").
 */
export const OFFERED = ["oura", "garmin"];
/* How the screens name each one. */
export const TRACKERS = {
  oura: { name: "Oura", device: "Oura ring", by: "the ring", score: "Readiness", unit: "", needs: "You need an Oura ring and an Oura membership. Oura asks you to sign in and agree." },
  garmin: { name: "Garmin", device: "Garmin watch", by: "the watch", score: "Body Battery", unit: "", needs: "You need a Garmin watch, set up in the Garmin Connect app. Garmin asks you to sign in and agree. What your watch records reaches Coach when it syncs, from the day you connect." },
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

/* ---------- Garmin ---------- */

/* Garmin's own Body Battery levels. */
export const BATTERY_WORDS = [[76, "High"], [51, "Medium"], [26, "Low"], [0, "Very low"]];
export const batteryLabel = (v) => (v == null ? "" : BATTERY_WORDS.find(([at]) => v >= at)[1]);
const positive = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.round(Number(n)) : null);

/**
 * The few fields Coach keeps of each summary Garmin pushes (garmin.js), by Garmin's names: `dailies`, `sleeps`, `hrv`,
 * `stressDetails` and `activities`. `{ type, key, day, data }`, or null for one without what it needs.
 */
export function garminKeep(summaryType, x) {
  if (!x || typeof x !== "object") return null;
  const day = String(x.calendarDate || "").slice(0, 10);
  const start = Number(x.startTimeInSeconds) || null, off = Number(x.startTimeOffsetInSeconds) || 0;
  if (summaryType === "dailies" && day) {
    const hr = x.timeOffsetHeartRateSamples && typeof x.timeOffsetHeartRateSamples === "object" ? x.timeOffsetHeartRateSamples : null;
    return { type: "daily", key: day, day, data: { start, off, restingHr: positive(x.restingHeartRateInBeatsPerMinute),
      stress: Number(x.averageStressLevel) >= 0 ? Math.round(Number(x.averageStressLevel)) : null, hr } };
  }
  if (summaryType === "sleeps" && day) {
    const stages = ["deepSleepDurationInSeconds", "lightSleepDurationInSeconds", "remSleepInSeconds"].map(k => Number(x[k]) || 0);
    const asleep = stages.some(Boolean) ? stages.reduce((a, b) => a + b, 0) : positive(x.durationInSeconds);
    return { type: "sleep", key: day, day, data: { start, off, asleep: asleep || null, awake: positive(x.awakeDurationInSeconds),
      score: positive(x.overallSleepScore?.value) } };
  }
  if (summaryType === "hrv" && day) return { type: "hrv", key: day, day, data: { hrv: positive(x.lastNightAvg) } };
  if (summaryType === "stressDetails" && day) {
    const v = x.timeOffsetBodyBatteryValues || x.bodyBatteryValues;
    const vals = v && typeof v === "object" ? Object.values(v).map(Number).filter(n => Number.isFinite(n) && n >= 0) : [];
    return vals.length ? { type: "battery", key: day, day, data: { high: Math.round(Math.max(...vals)), low: Math.round(Math.min(...vals)) } } : null;
  }
  if (summaryType === "activities" && start && Number(x.durationInSeconds) > 0) {
    const id = String(x.summaryId || x.activityId || start).slice(0, 80);
    return { type: "activity", key: id, day: new Date((start + off) * 1000).toISOString().slice(0, 10), data: { start, off,
      seconds: Math.round(Number(x.durationInSeconds)), name: String(x.activityName || "").slice(0, 120), type: String(x.activityType || "").slice(0, 60),
      avgHr: positive(x.averageHeartRateInBeatsPerMinute), maxHr: positive(x.maxHeartRateInBeatsPerMinute),
      kcal: positive(x.activeKilocalories), meters: positive(x.distanceInMeters) } };
  }
  return null;
}

/** Each morning, newest first, as Oura's readiness days: the score is Body Battery's high. Rows as garmin.js keeps them. */
export function garminDays(rows = []) {
  const days = new Map();
  const at = (day) => { if (!days.has(day)) days.set(day, { day, score: null, label: "", low: [], sleepSeconds: null, sleepScore: null, hrv: null, restingHr: null, stress: null }); return days.get(day); };
  for (const r of rows) {
    const d = at(r.day), x = r.data || {};
    if (r.type === "battery") { d.score = x.high; d.label = batteryLabel(x.high); }
    if (r.type === "sleep") { d.sleepSeconds = x.asleep; d.sleepScore = x.score; }
    if (r.type === "hrv") d.hrv = x.hrv;
    if (r.type === "daily") { d.restingHr = x.restingHr; d.stress = x.stress; }
  }
  return [...days.values()].filter(d => d.score != null || d.sleepSeconds || d.hrv != null || d.restingHr != null)
    .sort((a, b) => b.day.localeCompare(a.day));
}

const GARMIN_TYPES = { STRENGTH_TRAINING: "Strength training", INDOOR_CARDIO: "Cardio", HIIT: "HIIT", RUNNING: "Running", TREADMILL_RUNNING: "Running",
  WALKING: "Walking", CYCLING: "Cycling", INDOOR_CYCLING: "Cycling", LAP_SWIMMING: "Swimming", OPEN_WATER_SWIMMING: "Swimming", YOGA: "Yoga", PILATES: "Pilates" };

/** Their Garmin activities, newest first, as Oura's workouts. */
export function garminWorkouts(rows = []) {
  return rows.filter(r => r.type === "activity" && r.data?.start).map(r => {
    const x = r.data, start = new Date(x.start * 1000).toISOString(), end = new Date((x.start + x.seconds) * 1000).toISOString();
    return {
      id: r.key, day: r.day, start, end, activity: GARMIN_TYPES[x.type] || sportWords(String(x.type || "Workout").toLowerCase()), label: x.name || "",
      intensity: "", calories: x.kcal, distanceM: x.meters, source: "garmin", minutes: Math.round(x.seconds / 60), avgHr: x.avgHr, peakHr: x.maxHr,
    };
  }).sort((a, b) => b.start.localeCompare(a.start));
}

/** The daily summaries' readings (every 15 seconds) between two moments, as Oura's samples: `{ timestamp, bpm }`. */
export function garminSamples(rows = [], fromMs = -Infinity, toMs = Infinity) {
  const out = [];
  for (const r of rows) {
    if (r.type !== "daily" || !r.data?.hr || !r.data.start) continue;
    for (const [offset, bpm] of Object.entries(r.data.hr)) {
      const ms = (r.data.start + Number(offset)) * 1000;
      if (ms >= fromMs && ms <= toMs && Number(bpm) > 0) out.push({ timestamp: new Date(ms).toISOString(), bpm: Number(bpm) });
    }
  }
  return out.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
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
  const brief = (w) => ({ id: w.id, activity: w.activity, minutes: w.minutes, intensity: w.intensity, calories: w.calories,
    ...(w.tracker ? { tracker: w.tracker } : {}), ...(w.also?.length ? { also: w.also } : {}) });
  return {
    sessions: sessions.map(s => (taken.has(s.key) ? { ...s, workout: brief(taken.get(s.key)) } : s)),
    workouts: workouts.map(w => { const s = [...taken].find(([, x]) => x === w); return s ? { ...w, sessionKey: s[0] } : w; }),
  };
}

/*
 * Several trackers at once (Glenn, 2 Jan 2027: "What if the user decides to connect multiple devices (example oura and
 * garmin) … One wins over the other? an average?", then "Build two trackers at once"). Never an average: each maker's
 * score is its own sum, and even HRV is taken at different times of the night. Each kind of reading comes from one:
 * **Mornings from** (readiness, sleep, resting heart rate) and **Workouts from** (their own workouts, a session's heart
 * rate), chosen on /me; where the chosen one has nothing for a day or a session, another fills in, and says so.
 */

/** A watch or band before a ring for workouts: a ring's heart rate while lifting is its weakest reading. */
const WORKOUT_ORDER = ["garmin", "whoop", "fitbit", "oura"];

/**
 * Which each reading comes from: `connected` is their kinds, first connected first; `use` what they chose
 * (`{ mornings, workouts }`, either null). Mornings: their choice, else the first connected (usually the ring worn at
 * night). Workouts: their choice, else a watch.
 */
export function picksOf(connected, use = {}) {
  if (!connected.length) return { mornings: null, workouts: null };
  const mornings = connected.includes(use?.mornings) ? use.mornings : connected[0];
  const workouts = connected.includes(use?.workouts) ? use.workouts : WORKOUT_ORDER.find(k => connected.includes(k)) || connected[0];
  return { mornings, workouts };
}

/** The chosen one first, then the others as they were connected: the order to ask in, to fill in. */
export const askOrder = (connected, pick) => [pick, ...connected.filter(k => k !== pick)].filter(Boolean);

/**
 * Mornings from several, newest first: `lists` is `[[kind, days]]` in askOrder. A day comes from the first that has
 * it, marked `tracker`; `null` lists (not connected, or the key refused) are passed over. Null when every one is.
 */
export function mergeDays(lists) {
  const live = lists.filter(([, days]) => days !== null && days !== undefined);
  if (!live.length) return null;
  const out = new Map();
  for (const [kind, days] of live) for (const d of days) if (!out.has(d.day)) out.set(d.day, { ...d, tracker: kind });
  return [...out.values()].sort((a, b) => b.day.localeCompare(a.day));
}

/**
 * Where a morning's source changes, for a trend (the days newest first): `{ [day]: kind }` on the first day from a new
 * one, so a jump there isn't read as progress ("Garmin from Jan 3"). Nothing when they all came from one.
 */
export function sourceChanges(days) {
  const out = {};
  for (let i = days.length - 2; i >= 0; i--) if (days[i].tracker && days[i + 1].tracker && days[i].tracker !== days[i + 1].tracker) out[days[i].day] = days[i].tracker;
  return out;
}

/* Two records of one workout: they overlap by at least half of the shorter, or start within ten minutes of each other. */
function sameWorkout(a, b) {
  if (!a.start || !a.end || !b.start || !b.end) return false;
  const as = Date.parse(a.start), ae = Date.parse(a.end), bs = Date.parse(b.start), be = Date.parse(b.end);
  const overlap = Math.min(ae, be) - Math.max(as, bs);
  return overlap >= 0.5 * Math.min(ae - as, be - bs) || Math.abs(as - bs) <= 10 * 60000;
}

/**
 * Their own workouts from several, newest first: `lists` is `[[kind, workouts]]` in askOrder. The chosen one's all
 * come; another's come unless it recorded the same workout, which shows once with `also: ["oura"]`, never twice. Each
 * is marked `tracker`, and its id made unique across them.
 */
export function mergeWorkouts(lists) {
  const out = [];
  lists.forEach(([kind, list], n) => {
    for (const w of list || []) {
      const twin = out.find(x => x.tracker !== kind && sameWorkout(x, w));
      if (twin) { if (!twin.also.includes(kind)) twin.also.push(kind); continue; }
      /* The chosen one's ids as the service gave them; another's made unique. */
      out.push({ ...w, id: n === 0 ? w.id : `${kind}-${w.id}`, tracker: kind, also: [] });
    }
  });
  return out.sort((a, b) => String(b.start || b.day).localeCompare(String(a.start || a.day)));
}

/** "Oura and Garmin", "Oura, WHOOP and Garmin". */
export function namesOf(kinds) {
  const n = kinds.map(k => TRACKERS[k]?.name || k);
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
}

/**
 * A session's heart rate so far, while it is on (Studio's In session bar, dialog and video; Glenn, 2 Jan 2027: "Can we
 * make this non device specific"): every reading from its start until now, `{ latest: { bpm, at }, avg, peak,
 * points: [[iso, bpm]] }` with the points one a minute or wider, at most 120. `at` is when the reading was taken, so
 * Studio can say "2 min ago". Null when none has come yet.
 */
export function duringOf(samples, startMs, nowMs) {
  const s = (samples || []).map(x => ({ t: Date.parse(x.timestamp), bpm: Number(x.bpm) }))
    .filter(x => Number.isFinite(x.t) && x.bpm > 0 && x.t >= startMs && x.t <= nowMs).sort((a, b) => a.t - b.t);
  if (!s.length) return null;
  const bpms = s.map(x => x.bpm);
  const step = Math.max(60000, Math.ceil((nowMs - startMs) / 120 / 60000) * 60000);
  const buckets = new Map();
  for (const x of s) {
    const b = startMs + Math.floor((x.t - startMs) / step) * step;
    const had = buckets.get(b) || [];
    had.push(x.bpm); buckets.set(b, had);
  }
  const last = s.at(-1);
  return {
    latest: { bpm: last.bpm, at: new Date(last.t).toISOString() },
    avg: Math.round(bpms.reduce((a, b) => a + b, 0) / bpms.length), peak: Math.max(...bpms),
    points: [...buckets].slice(-120).map(([t, v]) => [new Date(t).toISOString(), Math.round(v.reduce((a, b) => a + b, 0) / v.length)]),
  };
}
