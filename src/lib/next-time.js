import { plannedOf, setsDone, setsToFill, topAmount, doneExerciseId, painText, changeText, CHANGED_TO } from "./workout-log.js";
import { topReps, weightText } from "./one-rm.js";
import { roundTo } from "./units.js";
import { brzycki, MAX_REPS } from "./fitness-tests.js";
import { keptAfter } from "./one-rm-now.js";

/**
 * Coach IQ's next time for one exercise, from what the client's logged
 * sessions say (workout logging, phase 2; Glenn, 3 Dec 2026: "The log should
 * help with modifying the next workout, use progressive overloading, and
 * think of any methods on how to improve the next workout, the safety and
 * whatever needed to reach their goals"; "Trainer accepts": a suggestion,
 * never a change by itself). Shared by the page and the server. Pure.
 *
 * Safety first, in this order: pain (hold; 4 or more out of 10, or pain two
 * sessions running, alerts the trainer), more than two weeks away (back
 * about 10% lighter), changed last time or the form broke down (hold). Then
 * progression by the day's goal (load.md, reps.md):
 *   - a loaded lift whose every set reached the top of its reps goes up: for
 *     strength and power to the share of their estimated 1RM the top of the
 *     reps allows, else about 2.5%; at least one gym step, never more than
 *     about 10% at once; reps back to the bottom of a range (reps first,
 *     then weight: double progression);
 *   - missed reps hold the weight, and three sessions running at it drop it
 *     about 5%; the same weight and reps three sessions running is a stall;
 *   - bodyweight reps and timed holds go up a little (2 reps, 5 s), then to
 *     the harder version the library has.
 *
 * Returns null, or { action, why, ... }: action "up", "down", "back" (a
 * weight, `weightKg`, and maybe `reps`), "reps" (new `reps` text), "harder"
 * (`exerciseId`, `exerciseName`), "hold" or "stall" (words only); `alert`
 * for pain the trainer should hear about.
 */

export const AWAY_DAYS = 14;
export const MISSES_TO_DROP = 3;
export const MAX_JUMP = 1.10;

const DAY = 86400000;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const LB = 2.20462262;

/** A weight in kg rounded to the gym step in the trainer's units, back in kg. */
export function toStep(kg, units = "imperial") {
  return units === "metric" ? roundTo("kg", kg) : roundTo("lb", kg * LB) / LB;
}
const oneStep = (units) => (units === "metric" ? 2.5 : 5 / LB);

/** The bottom of "8–12" (8), or the number itself. */
export function bottomReps(text) {
  const m = /^\s*(\d+)\s*(?:–|-|to)\s*(\d+)/.exec(String(text || ""));
  return m ? Number(m[1]) : topReps(text);
}

/** Reps written again, moved: "8–12" + 2 = "10–14", "12" + 2 = "14". */
function moveReps(text, by) {
  const m = /^\s*(\d+)\s*(–|-|to)\s*(\d+)(.*)$/.exec(String(text || ""));
  if (m) return `${Number(m[1]) + by}–${Number(m[3]) + by}${m[4]}`;
  const one = /^\s*(\d+)(.*)$/.exec(String(text || ""));
  return one ? `${Number(one[1]) + by}${one[2]}` : text;
}
/** A time written again, moved: "30–45 s" + 5 = "35–50 s", "1 min" + 5 = "65 s". */
function moveTime(text, by) {
  const t = String(text || "");
  if (/\b(min|mins|minutes?)\b/.test(t)) return `${(topAmount(t) || 60) + by} s`;
  return moveReps(t, by);
}

/** The share of a 1RM the top of the reps allows with about two to spare (programs.js percentFor). */
export function percentForReps(top) {
  if (!top) return null;
  const pct = Math.floor(((37 - (top + 2)) / 0.36) / 5) * 5;
  return pct >= 40 ? Math.min(pct, 90) : null;
}

/* The heaviest working weight of an entry, or its plan's when ticked as planned. A set at body weight (BW) has only
   what was added on a belt or vest in weightKg: not the weight lifted, so it isn't one (Glenn's body-weight button,
   31 Dec 2026). An entry done at body weight reads as weightless: reps go up, then the harder version. */
const loaded = (s) => !s.bodyweight;
const atBodyWeight = (entry) => setsDone(entry).some(s => s.bodyweight);
const weightOf = (entry) => Math.max(0, ...setsDone(entry).filter(loaded).map(s => s.weightKg || 0)) || (atBodyWeight(entry) ? 0 : entry.planned?.weightKg || 0);
const workingSets = (entry) => (entry.sets?.length ? entry.sets.filter(s => !s.warmup) : null);
/* How the sets felt (the log's How was set 1?): a working set too heavy; every answered working set able to do more
   (at least one answered, none too heavy or just right). */
const feltHeavy = (entry) => (workingSets(entry) || []).some(s => s.feel === "down");
const feltMore = (entry) => { const f = (workingSets(entry) || []).filter(s => s.feel); return f.length > 0 && f.every(s => s.feel === "up"); };

/* Whether a logged entry reached the top of its plan, missed, or neither. */
function howItWent(entry) {
  const p = entry.planned || {};
  const want = setsToFill(p).length;
  if ((p.measure || "reps") === "time") {
    const top = topAmount(p.reps);
    const sets = workingSets(entry);
    if (!sets) return "met";
    if (sets.length < want || sets.some(s => (s.seconds ?? 0) < (top || 0) * 0.8)) return "missed";
    return top && sets.every(s => (s.seconds ?? 0) >= top) ? "top" : "met";
  }
  const top = topReps(p.reps), bottom = bottomReps(p.reps);
  const done = setsDone(entry);
  if (!entry.sets?.length) return top === bottom && top ? "top" : "met";   // ticked as planned: a fixed number was reached, a range only met
  if (!top) return "met";
  if (done.length < want || done.some(s => (s.reps ?? 0) < (bottom || top))) return "missed";
  if (p.weightKg && done.some(s => loaded(s) && (s.weightKg ?? 0) < p.weightKg - 0.01)) return "missed";
  return done.every(s => (s.reps ?? 0) >= top) ? "top" : "met";
}

/**
 * history: this exercise's logged entries, newest first, { doneOn, entry, units }.
 * e: the program's exercise now (programs.full's shape: sets, reps, load, loadKg).
 */
export function nextTime({ e, goal = "general", history = [], oneRmKg = null, harder = null, today, units = "imperial" }) {
  const h = history.filter(x => x.entry?.done);
  if (!h.length) return null;
  const last = h[0];
  const entry = last.entry;
  const p = plannedOf(e);
  const measure = p.measure || "reps";
  if (measure === "distance") return null;
  const shown = (kg) => weightText(kg, units);

  /* Pain: never progressed; loud when it's bad or keeps coming. */
  if (entry.pain) {
    const again = !!h[1]?.entry.pain;
    const bad = (entry.pain.level || 0) >= 4;
    return {
      action: "hold",
      why: `${painText(entry)} last time${again ? ", and the time before" : ""}. Keep it as it is, or choose an easier version.`,
      ...(again || bad ? { alert: { joints: entry.pain.joints || [], level: entry.pain.level || null, doneOn: last.doneOn, twice: again } } : {}),
    };
  }

  /* The plan has moved on since that session (a suggestion taken, the
     trainer's own change, or a new 1RM under a percentage): the trainer has
     answered it already. */
  const was = entry.planned || {};
  if (String(e.reps || "") !== String(was.reps || "") || Math.abs((p.weightKg || 0) - (was.weightKg || 0)) > 0.01) return null;

  /* Back after a break: lighter by as much as strength goes in that time, the steps a 1RM now is taken down by
     (one-rm-now.js; Glenn, 2 Jan 2027). Over a year, no weight: too long ago to go by. */
  const away = today ? daysBetween(last.doneOn, today) : 0;
  const w = weightOf(entry);
  if (away > AWAY_DAYS) {
    const weeks = Math.floor(away / 7);
    if (w) {
      const share = keptAfter(away);
      if (!share) return { action: "hold", why: `Last done ${weeks} weeks ago, at ${shown(w)}: too long ago to go by. Start light and find the weight again.` };
      const kg = toStep(w * Math.min(share, 0.95), units);
      const off = Math.round((1 - Math.min(share, 0.95)) * 100);
      if (p.weightKg && p.weightKg <= kg + 0.01) return { action: "hold", why: `Last done ${weeks} weeks ago: the plan is already lighter than then.` };
      return { action: "back", weightKg: kg, why: `Last done ${weeks} weeks ago, at ${shown(w)}: start back about ${off}% lighter.` };
    }
    return { action: "hold", why: `Last done ${weeks} weeks ago: the same again before going on.` };
  }

  /* Changed, or the form went: the same again. */
  if (entry.change && !(CHANGED_TO.has(entry.change.kind) && doneExerciseId(entry) === e.exerciseId)) {
    return { action: "hold", why: `${changeText(entry)} last time: the same again before going on.` };
  }
  if ((workingSets(entry) || []).some(s => s.form)) return { action: "hold", why: "The form broke down last time: the same weight until every set is clean." };
  /* How each set felt (How was set 1?, in the log): one too heavy holds it; every one able to do more goes on as if
     every set had reached the top. */
  if (feltHeavy(entry)) return { action: "hold", why: w ? `A set was too heavy last time at ${shown(w)}: the same weight again.` : "A set was too heavy last time: the same again." };
  const byFeel = feltMore(entry) && howItWent(entry) === "met";
  const went = byFeel ? "top" : howItWent(entry);
  const top = measure === "time" ? topAmount(p.reps) : topReps(p.reps);

  /* Timed holds and bodyweight reps: a little more, then the harder version. */
  if (measure === "time" || !w) {
    if (went === "missed") return { action: "hold", why: "Not every set was all there last time: the same again." };
    if (went !== "top") return measure === "time" ? null : { action: "hold", why: `The same again; aim for ${top ? `${top} reps` : "one more rep"} a set.` };
    if (harder && (measure !== "time" || (top || 0) >= 60)) {
      return { action: "harder", exerciseId: harder.id, exerciseName: harder.name, why: `${byFeel ? "Every set could do more" : `Every set reached ${measure === "time" ? `${top} s` : `${top} reps`}`}: try the harder version, ${harder.name}.` };
    }
    if (measure === "time") return { action: "reps", reps: moveTime(e.reps, 5), why: `${byFeel ? "Every set could do more" : `Every set reached ${top} s`}: about 5 s more.` };
    return { action: "reps", reps: moveReps(e.reps, 2), why: `${byFeel ? "Every set could do more" : `Every set reached ${top} reps`}: 2 more a set.` };
  }

  /* A loaded lift. */
  const sameWeight = (x) => Math.abs(weightOf(x.entry) - w) < 0.01;

  if (went === "missed") {
    let n = 0;
    while (n < h.length && sameWeight(h[n]) && howItWent(h[n].entry) === "missed") n++;
    if (n >= MISSES_TO_DROP) {
      const kg = Math.min(toStep(w * 0.95, units), toStep(w - oneStep(units), units));
      return { action: "down", weightKg: kg, why: `Reps missed ${n} sessions running at ${shown(w)}: drop about 5% to ${shown(kg)} and build back up.` };
    }
    return { action: "hold", why: `Not every rep was there last time at ${shown(w)}: the same weight again.` };
  }

  if (went === "top") {
    let kg;
    let why;
    const isStrength = ["strength", "power"].includes(goal);
    const pct = percentForReps(top);
    const est = isStrength ? Math.max(oneRmKg || 0, ...h.slice(0, 3).flatMap(x => setsDone(x.entry)).filter(s => loaded(s) && s.weightKg && s.reps && s.reps <= MAX_REPS).map(s => brzycki(s.weightKg, s.reps))) : 0;
    if (isStrength && est && pct) {
      kg = est * pct / 100;
      why = `Every set reached ${top} at ${shown(w)}; their 1RM is about ${shown(est)}, so ${top} reps at about ${pct}% is`;
    } else {
      kg = w * 1.025;
      why = byFeel ? `Every set could do more at ${shown(w)}: go up to` : `Every set reached ${top} at ${shown(w)}: go up to`;
    }
    kg = Math.max(kg, w + oneStep(units));
    kg = Math.min(kg, Math.max(w * MAX_JUMP, w + oneStep(units)));
    kg = toStep(kg, units);
    if (kg <= w + 0.01) kg = toStep(w + oneStep(units), units);
    const bottom = bottomReps(e.reps);
    const range = bottom && top && bottom < top;
    return {
      action: "up", weightKg: kg, ...(range && !isStrength ? { reps: e.reps, backTo: bottom } : {}),
      why: `${why} ${shown(kg)}${range && !isStrength ? `, starting again at ${bottom} reps` : ""}.`,
    };
  }

  /* Met, not topped: a stall after three sessions the same, else more reps. */
  const recent = h.slice(0, 3);
  if (recent.length === 3 && recent.every(sameWeight)) {
    const reps = (x) => setsDone(x.entry).reduce((n, s) => n + (s.reps || 0), 0);
    if (reps(recent[0]) <= reps(recent[2])) {
      return { action: "stall", why: `The same at ${shown(w)} for three sessions: try another rep scheme, or Swap for a variation.` };
    }
  }
  return { action: "hold", why: `The same weight; aim for ${top ? `${top} reps` : "one more rep"} a set before going up.` };
}

/**
 * Where the first working set of an exercise starts when it is logged, from its earlier sessions (Glenn, 31 Dec
 * 2026: "incorporate those values from older sessions to determine the better reps/load/time for the exercises
 * (based on if we failed, went down in sets and/or reps/time etc) during the next time we log a session").
 * Coach IQ's next time (`next`, from nextTime) decides the way, and last time's first working set the numbers:
 *   - a weight Next time moves (up, down, back after a break) starts at it, reps at the bottom of the range or
 *     the plan's number;
 *   - otherwise the weight stays last time's; reps (or seconds) stay last time's first set's when a set or rep
 *     was missed, when it hurt or the form went, and go one rep (5 s) on, up to the top, when it was met;
 *   - every set at the top with no weight: 2 reps (5 s) more, unless Next time says the harder version.
 * Null leaves the plan's own numbers: no history, nothing written last time, or the plan changed since.
 * `{ reps, weightKg, seconds, bw, why }`, only what applies; `why` in a few words for under the sets.
 */
export function startSet({ e, next = null, history = [], units = "imperial" }) {
  const h = history.filter(x => x.entry?.done);
  if (!h.length) return null;
  const entry = h[0].entry;
  const first = (workingSets(entry) || []).find(s => s.reps != null || s.seconds != null);
  if (!first) return null;
  const p = plannedOf(e);
  const measure = p.measure || "reps";
  if (measure === "distance") return null;
  const was = entry.planned || {};
  if (String(e.reps || "") !== String(was.reps || "") || Math.abs((p.weightKg || 0) - (was.weightKg || 0)) > 0.01) return null;
  const shown = (kg) => weightText(kg, units);
  const went = entry.pain || (workingSets(entry) || []).some(s => s.form) || feltHeavy(entry) ? "hold"
    : feltMore(entry) && howItWent(entry) === "met" ? "top" : howItWent(entry);
  const top = measure === "time" ? topAmount(p.reps) : topReps(p.reps);
  const bottom = bottomReps(p.reps);
  const bw = !!first.bodyweight;
  if (measure === "time") {
    const s0 = first.seconds || 0;
    if (!s0) return null;
    if (went === "top" && next?.action !== "harder") return { seconds: s0 + 5, why: `Every set held ${top} s last time: 5 s more.` };
    if (went === "met" && top && s0 < top) return { seconds: Math.min(top, s0 + 5), why: `${s0} s last time: 5 s more, towards ${top} s.` };
    return { seconds: s0, why: went === "missed" ? "Not every set was all there last time: the same again." : `${s0} s last time: the same again.` };
  }
  const r0 = first.reps || 0;
  const w = weightOf(entry);
  if (["up", "down", "back"].includes(next?.action) && next.weightKg) {
    return { weightKg: next.weightKg, reps: next.backTo || bottom || top || r0 || null, bw, why: next.why };
  }
  if (!w || bw) {
    if (went === "top" && next?.action !== "harder") return { reps: r0 + 2, bw, why: `Every set reached ${top || r0} last time: 2 reps more.` };
    if (went === "met") return { reps: top ? Math.min(top, r0 + 1) : r0 + 1, bw, why: `${r0} reps last time: one more.` };
    return { reps: r0, bw, why: entry.pain ? "It hurt last time: the same again." : went === "missed" ? `Not every rep was there last time: ${r0} again.` : `${r0} reps last time: the same again.` };
  }
  if (went === "met" && top && r0 < top) return { weightKg: w, reps: Math.min(top, r0 + 1), why: `${r0} at ${shown(w)} last time: one more rep.` };
  if (went === "met" && top) return { weightKg: w, reps: top, why: `Not every set reached ${top} at ${shown(w)} last time: the same, for ${top} on each.` };
  return { weightKg: w, reps: went === "top" ? (bottom || r0) : r0, why: entry.pain ? `It hurt last time: ${shown(w)} again.` : went === "missed" ? `Not every rep was there at ${shown(w)}: the same again.` : `${r0} at ${shown(w)} last time: the same again.` };
}

/**
 * A lighter week, for the whole client (periodization.md): their last three
 * sessions in three weeks each felt harder than the one before (effort, the
 * last 7 or more), they came in tired or sore in two of them, and no lift
 * went up across them. `logs`: newest first, logsOf's shape. Null or { why }.
 */
export function lighterWeek(logs, today) {
  const recent = logs.filter(l => l.details?.effort && (!today || daysBetween(l.doneOn, today) <= 21)).slice(0, 3);
  if (recent.length < 3) return null;
  const [c, b, a] = recent;   // a oldest
  const efforts = [a, b, c].map(l => l.details.effort);
  if (!(efforts[0] <= efforts[1] && efforts[1] <= efforts[2] && efforts[2] >= 7 && efforts[2] > efforts[0])) return null;
  const tired = recent.filter(l => {
    const r = l.details.readiness || {};
    const low = [r.sleep, r.energy].filter(Boolean);
    return (low.length && low.reduce((x, y) => x + y, 0) / low.length <= 2.5) || (r.soreness || 0) >= 4;
  }).length;
  if (tired < 2) return null;
  const top = (l) => new Map(l.entries.filter(e => e.done).map(e => [doneExerciseId(e), weightOf(e)]));
  const first = top(a), lastTop = top(c);
  for (const [id, kg] of lastTop) if (first.has(id) && kg > first.get(id) + 0.01) return null;
  return { why: `The last three sessions felt harder each time (effort ${efforts.join(", ")}), they came in tired or sore, and no lift went up. A lighter week could help: about 40% fewer sets at the same weights.` };
}

/**
 * The same swap in each of the last two logs of a program's exercise: offer
 * to put it in the program. `entries`: that exercise's entries (by peId),
 * newest first. Null or { exerciseId, exerciseName, times }.
 */
export function steadySwap(entries) {
  const swaps = entries.filter(x => x.entry.done).slice(0, 3).map(x => x.entry.change).filter(c => c?.kind === "swapped" && c.exerciseId);
  if (swaps.length < 2 || swaps[0].exerciseId !== swaps[1].exerciseId) return null;
  const times = swaps.filter(c => c.exerciseId === swaps[0].exerciseId).length;
  return { exerciseId: swaps[0].exerciseId, exerciseName: swaps[0].exerciseName, times };
}
