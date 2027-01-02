import { roundTo } from "./units.js";
import { topReps, weightText } from "./one-rm.js";

/**
 * A logged session (Run 1, I-14; Glenn, 19 Oct 2026: "Tick, open for sets"):
 * one day of a program as it was done. Each exercise starts as one line,
 * done as planned; the trainer can untick it, or open it and write each set
 * as it went. Shared by the page and the server. Pure.
 *
 * An entry: { peId, exerciseId, name, planned: { sets, reps, load, weightKg,
 * measure, unit }, done, sets: null (as planned) or [{ reps, weightKg,
 * seconds, distance, warmup, form }], note, change, pain }.
 *
 * The fuller log (phase 1; Glenn, 3 Dec 2026: "We need to log sets,
 * reps/time but also any modifications made, rating and whatever you can
 * think a person should log while they are working out"), all of it
 * optional, so a session as planned is still one tap an exercise:
 *   - a set is reps, a time or a distance, whichever the exercise is written
 *     in (`measureOf`), with its weight; a warm-up set (warm-up-sets.md) is
 *     marked and never counted; so is a set where the form broke down;
 *   - `change`: what was done instead, `{ kind, exerciseId, exerciseName,
 *     reason }` (CHANGES, REASONS);
 *   - `pain`: `{ joints, level }`, where (the joints Limitations knows) and
 *     how bad, 1 to 10;
 *   - the session's `details`: how they came in (READINESS, 1 to 5 each),
 *     how hard the whole session was (Glenn: "For the whole session", 1 to
 *     10, EFFORT), how it went (FELT), and when it started and ended.
 */

/** How a set is counted, from how its reps are written: "reps", "time"
    (a minute or seconds) or "distance" (with its unit: m, km, yd, mi, cal). */
export function measureOf(reps) {
  const r = String(reps || "").trim().toLowerCase();
  if (/\b(min|mins|minutes?)\b/.test(r) || /\d\s*(s|sec|secs|seconds?)\b/.test(r)) return { measure: "time", unit: "" };
  const d = /\d\s*(cal|kcal|km|m|metres?|meters?|yd|yards?|mi|miles?)\b/.exec(r);
  if (d) {
    const u = d[1];
    return { measure: "distance", unit: /cal/.test(u) ? "cal" : u === "km" ? "km" : /^m(etre|eter|$)/.test(u) ? "m" : /^y/.test(u) ? "yd" : "mi" };
  }
  return { measure: "reps", unit: "" };
}

/** The most a time or distance asks for: "30–45 s" 45 s, "1 min" 60 s, "500 m" 500. */
export function topAmount(reps) {
  const r = String(reps || "").toLowerCase();
  const nums = (r.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  const top = Math.max(...nums);
  return /\b(min|mins|minutes?)\b/.test(r) ? Math.round(top * 60) : top;
}

/** What was done instead of the exercise as written. */
export const CHANGES = [
  ["swapped", "Swapped for another"],
  ["easier", "Made easier"],
  ["harder", "Made harder"],
  ["range", "Less range"],
  ["tempo", "Different tempo"],
  ["equipment", "Different equipment"],
];
/** The kinds offered when logging. Different equipment is no longer one (Glenn, 2 Jan 2027: "using a different
    equipment changes the exercise though? Maybe remove that and just have it under the swap instead"): other equipment
    is another exercise, so it is a swap, with Equipment busy or Not at this place as why. It stays in CHANGES so the
    logs that have it still read, and can be saved again. */
export const CHANGE_CHOICES = CHANGES.filter(([k]) => k !== "equipment");
/**
 * How was the set? (Glenn, 2 Jan 2027: "When adding another set, after the first set, lets have a dialog pop up with a
 * quick 'how was last set?' ... three one tap buttons ... This will help the trainer, and coach iq recommended the next
 * set weight/rep etc"). Kept on the set as `feel`; the trainer sees its mark, and Coach IQ's next time reads it.
 */
export const FEELS = [["down", "Too heavy", "↓"], ["right", "Just right", "✓"], ["up", "Could do more", "↑"]];
export const feelMark = (f) => (FEELS.find(([k]) => k === f) || [])[2] || "";
export const feelWord = (f) => (FEELS.find(([k]) => k === f) || [])[1] || "";

/**
 * Where the next set starts after the answer (Coach IQ's rule, on the phone, at once): Just right, the same (Glenn:
 * "If it's just right, maybe we can have an option to fill next set with the same values without going to the numeric
 * pad"); Too heavy or Could do more, one weight step less or more (5 lb, 2.5 kg), or with no weight 2 reps (5 s)
 * less or more. `set` is the log's box shape (strings). `{ patch, field, why }`: what to change on the copy of it,
 * the box the pad opens on (null for none), and why, for the pad.
 */
export function feelNext({ set, feel, measure = "reps", units = "imperial", setNo = 1 }) {
  if (feel !== "up" && feel !== "down") return { patch: {}, field: null, why: "" };
  const dir = feel === "up" ? 1 : -1;
  const said = `Set ${setNo} ${feel === "up" ? "could do more" : "was too heavy"}`;
  const more = dir > 0 ? "more" : "less";
  const w = parseFloat(String(set.weight ?? "").replace(",", "."));
  if (Number.isFinite(w) && w > 0) {
    const step = units === "metric" ? 2.5 : 5;
    const unit = units === "metric" ? "kg" : "lb";
    const to = Math.max(0, Math.round((w + dir * step) * 100) / 100);
    return { patch: { weight: to ? String(to) : "" }, field: "weight", why: `${said}: ${step} ${unit} ${more}.` };
  }
  if (measure === "time") {
    const sec = parseInt(set.seconds, 10);
    if (sec > 0) return { patch: { seconds: String(Math.max(5, sec + dir * 5)) }, field: "amount", why: `${said}: 5 s ${more}.` };
  } else if (measure !== "distance") {
    const reps = parseInt(set.reps, 10);
    if (reps > 0) return { patch: { reps: String(Math.max(1, reps + dir * 2)) }, field: "amount", why: `${said}: 2 reps ${more}.` };
  }
  return { patch: {}, field: "amount", why: `${said}.` };
}

/** The kinds that name the exercise that was done. */
export const CHANGED_TO = new Set(["swapped", "easier", "harder"]);
export const REASONS = [
  ["pain", "Pain"],
  ["too-hard", "Too hard"],
  ["too-easy", "Too easy"],
  ["busy", "Equipment busy"],
  ["not-here", "Not at this place"],
  ["time", "Short on time"],
];
/** Where it hurt: the joints Limitations knows (server/coach-iq.js JOINTS, checked equal by the tests). */
export const PAIN_JOINTS = ["neck", "shoulders", "elbows", "wrists", "upper-back", "lower-back", "hips", "knees", "ankles", "feet"];
export const jointWords = (j) => j.replace("-", " ");

/** How they came in, 1 to 5, with the words at each end. */
export const READINESS = [
  ["sleep", "Sleep", "Poor", "Great"],
  ["energy", "Energy", "Low", "High"],
  ["soreness", "Soreness", "None", "Very sore"],
  ["stress", "Stress", "Low", "High"],
];
/** How hard the whole session was, 1 to 10: Foster's session RPE, the CR-10 scale's words. */
export const EFFORT = { 1: "Very easy", 2: "Easy", 3: "Moderate", 4: "Somewhat hard", 5: "Hard", 6: "Hard", 7: "Very hard", 8: "Very hard", 9: "Very, very hard", 10: "As hard as it gets" };
export const FELT = [["easy", "Too easy"], ["right", "About right"], ["hard", "Too hard"]];

/** Minutes from "HH:MM" to "HH:MM", past midnight too; null without both. */
export function minutesBetween(start, end) {
  const t = (x) => { const m = /^(\d{2}):(\d{2})$/.exec(String(x || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const a = t(start), b = t(end);
  if (a == null || b == null || a === b) return null;
  return (b - a + 1440) % 1440;
}

/** The exercise the sets were done on: the one it was changed to, else the planned one. */
export const doneExerciseId = (entry) => (entry.change && CHANGED_TO.has(entry.change.kind) && entry.change.exerciseId) || entry.exerciseId;
export const doneExerciseName = (entry) => (entry.change && CHANGED_TO.has(entry.change.kind) && entry.change.exerciseName) || entry.name;

export const MAX_SETS = 12;
const LB_PER_KG = 2.20462262;

/** A weight a load is written as, in kg: "135 lb", "60 kg", or one worked
    out from a 1RM (loadKg); null for anything else ("BW", "light"). */
export function weightKgOf(load, loadKg = null) {
  if (loadKg) return loadKg;
  const m = /^\s*(\d+(?:\.\d+)?)\s*(lbs?|kg)\s*$/i.exec(String(load || ""));
  if (!m) return null;
  return /kg/i.test(m[2]) ? Number(m[1]) : Number(m[1]) / LB_PER_KG;
}

/** What the program asked for, from one of its exercises (programs.full's shape). */
export function plannedOf(e) {
  return { sets: e.sets || "", reps: e.reps || "", load: e.load || "", weightKg: weightKgOf(e.load, e.loadKg), ...measureOf(e.reps) };
}

/** The sets to fill in when an exercise is opened: as many as planned (the
    first number of "3–4"), each at the top of its reps and the planned weight. */
export function setsToFill(planned) {
  const n = Math.min(MAX_SETS, Math.max(1, Number(/\d+/.exec(String(planned.sets || ""))?.[0]) || 1));
  const m = planned.measure || measureOf(planned.reps).measure;
  const reps = m === "reps" ? topReps(planned.reps) : null;
  const amount = m === "reps" ? null : topAmount(planned.reps);
  return Array.from({ length: n }, () => ({
    reps: reps ?? null, weightKg: planned.weightKg ?? null,
    ...(m === "time" ? { seconds: amount } : m === "distance" ? { distance: amount } : {}),
  }));
}

/** How many working sets were planned: the first number of "3–4", at least 1. */
export const plannedSetCount = (planned) => Math.min(MAX_SETS, Math.max(1, Number(/\d+/.exec(String(planned?.sets || ""))?.[0]) || 1));

/**
 * An exercise's tick as it is logged (Glenn, 30 Dec 2026: "It should become a green tick if the planned sets are done,
 * orange if at least one but not all is done, and red tick if it was replaced by a different exercise"):
 * "swapped" when it was done as another exercise (swapped, or made easier or harder), "done" with every planned set
 * in, "part" with some, "none" with none. `working` is the number of working sets written in.
 */
export function tickOf({ planned, working = 0, change = null }) {
  if (change?.kind && CHANGED_TO.has(change.kind)) return "swapped";
  if (working >= plannedSetCount(planned)) return "done";
  return working > 0 ? "part" : "none";
}

/** A logged session's line in a list: "3 of 4 done", or "marked as done" when nothing was written. */
export const doneLine = (log) => (log.details?.marked ? "marked as done" : `${log.entries.filter(e => e.done).length} of ${log.entries.length} done`);

/** A weight as typed, in the trainer's units, back to kg; null when empty. */
export const kgFrom = (typed, units) => {
  const v = Number(String(typed ?? "").replace(",", "."));
  if (String(typed ?? "").trim() === "" || !Number.isFinite(v) || v < 0) return null;
  return units === "metric" ? v : v / LB_PER_KG;
};
/** A weight in kg as a box shows it, in the trainer's units, to a gym's step. */
export const shownWeight = (kg, units) => (kg == null ? "" : String(units === "metric" ? roundTo("kg", kg) : roundTo("lb", kg * LB_PER_KG)));

/** A time in words: "45 s", "2 min", "1 min 30 s". */
export const secondsText = (s) => (s == null ? "?" : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`);

/** An entry in words: "3 × 8 at 135 lb", "8, 8, 6 at 135 lb", "3 × 45 s",
    "As planned: 3 × 8–12 at 135 lb", "Not done"; warm-up sets and sets
    where the form broke down said after. */
export function entryText(entry, units = "imperial") {
  if (!entry.done) return "Not done";
  const all = entry.sets;
  const sets = all?.filter(s => !s.warmup);
  const extra = [];
  const warm = (all || []).length - (sets || []).length;
  if (warm) extra.push(warm === 1 ? "a warm-up set" : `${warm} warm-up sets`);
  const broke = (sets || []).filter(s => s.form).length;
  if (broke) extra.push(`form broke down on ${broke === 1 ? "one set" : `${broke} sets`}`);
  const main = setsText(entry, sets, units);
  return extra.length ? `${main} (${extra.join("; ")})` : main;
}

function setsText(entry, sets, units) {
  if (!sets?.length) {
    const p = entry.planned || {};
    const what = [p.sets && p.reps ? `${p.sets} × ${p.reps}` : p.sets ? `${p.sets} sets` : p.reps ? `${p.reps} reps` : "",
      p.weightKg ? `at ${weightText(p.weightKg, units)}` : p.load ? `at ${p.load}` : ""].filter(Boolean).join(" ");
    return what ? `As planned: ${what}` : "Done";
  }
  const m = entry.planned?.measure || "reps";
  const key = m === "time" ? "seconds" : m === "distance" ? "distance" : "reps";
  const one = (s) => (m === "time" ? secondsText(s.seconds) : m === "distance" ? `${s.distance ?? "?"} ${entry.planned?.unit || ""}`.trim() : String(s.reps ?? "?"));
  const same = (k) => sets.every(s => (s[k] ?? null) === (sets[0][k] ?? null));
  /* "at 115 lb", or at body weight: "at body weight", "at body weight + 25 lb". */
  /* With their body weight then, when it was kept: "at body weight (180 lb) + 25 lb". */
  const at = (s) => (s.bodyweight ? ` at body weight${s.bodyKg ? ` (${weightText(s.bodyKg, units)})` : ""}${s.weightKg ? ` + ${weightText(s.weightKg, units)}` : ""}` : s.weightKg ? ` at ${weightText(s.weightKg, units)}` : "");
  const load = same("weightKg") && same("bodyweight") && same("bodyKg");
  if (same(key) && load) return `${sets.length} × ${one(sets[0])}${at(sets[0])}`;
  if (load) return `${sets.map(one).join(", ")}${at(sets[0])}`;
  return sets.map(s => `${one(s)}${at(s)}`).join(", ");
}

/** What was changed, in words: "Swapped for Goblet squat: equipment busy", "Less range: pain". */
export function changeText(entry) {
  const c = entry.change;
  if (!c) return "";
  const kind = (CHANGES.find(([k]) => k === c.kind) || [, "Changed"])[1];
  const to = CHANGED_TO.has(c.kind) && c.exerciseName ? (c.kind === "swapped" ? `Swapped for ${c.exerciseName}` : `${kind}: ${c.exerciseName}`) : kind;
  const why = (REASONS.find(([k]) => k === c.reason) || [])[1];
  return why ? `${to} (${why.toLowerCase()})` : to;
}

/** Pain in words: "Pain in the knees and hips, 4 out of 10". */
export function painText(entry) {
  const p = entry.pain;
  if (!p) return "";
  const where = p.joints?.length ? ` in the ${p.joints.map(jointWords).join(p.joints.length === 2 ? " and " : ", ")}` : "";
  return `Pain${where}${p.level ? `, ${p.level} out of 10` : ""}`;
}

/** The session's details in words, for the list and Billy: each part or nothing. */
export function detailsWords(d = {}) {
  const out = {};
  const r = READINESS.filter(([k]) => d.readiness?.[k]).map(([k, label, lo, hi]) => `${label} ${d.readiness[k]} of 5 (1 ${lo.toLowerCase()}, 5 ${hi.toLowerCase()})`);
  if (r.length) out.cameIn = r.join(", ");
  if (d.effort) out.effort = `${d.effort} out of 10, ${EFFORT[d.effort].toLowerCase()}`;
  if (d.felt) out.felt = (FELT.find(([k]) => k === d.felt) || [])[1];
  const took = minutesBetween(d.start, d.end);
  if (took) out.took = `${took} min${d.plannedMinutes ? `, planned about ${d.plannedMinutes}` : ""}`;
  return out;
}

/** The sets an entry stands for, as numbers: its own, or the plan's when it
    was ticked as planned and the plan is plain enough to count (one number
    of reps and a weight). For estimating a 1RM and the next load. */
export function setsDone(entry) {
  if (!entry.done) return [];
  if (entry.sets?.length) return entry.sets.filter(s => s.reps != null && !s.warmup);
  const p = entry.planned || {};
  if (!/^\s*\d+\s*$/.test(String(p.reps || "")) || !p.weightKg) return [];
  return setsToFill(p);
}

/**
 * Coach IQ's next load (the load principle's straight-line progression, "a
 * little heavier each session"): when every planned set was done, at the
 * planned weight, to the top of its reps, about 2.5% more, at least one gym
 * step (5 lb or 2.5 kg). Else null.
 */
export function nextLoadKg(entry, units = "imperial") {
  const p = entry.planned || {};
  const planned = setsToFill(p);
  const done = setsDone(entry);
  const top = topReps(p.reps);
  if (!p.weightKg || !top || done.length < planned.length) return null;
  /* Not after it was changed, done in pain or with the form breaking down: hold it. */
  if (entry.change || entry.pain || (entry.sets || []).some(s => s.form && !s.warmup)) return null;
  if (done.some(s => s.bodyweight)) return null;   // done at body weight: no load to raise
  if (!done.every(s => (s.reps ?? 0) >= top && (s.weightKg ?? 0) >= p.weightKg - 0.01)) return null;
  const step = units === "metric" ? 2.5 : 5 / LB_PER_KG;
  return Math.max(p.weightKg * 1.025, p.weightKg + step);
}
