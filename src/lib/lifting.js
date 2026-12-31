import { setsDone, doneExerciseId, doneExerciseName } from "./workout-log.js";
import { liftTrends } from "./progress.js";

/*
 * Your lifting (Glenn, 30 Dec 2026, of another app's year-in-review screens: "can you research this and see how we can
 * incorporate these data into our app?", then "Can we have that as part of their glance (client or trainer's own
 * account) and wait with the Your year", then "Build it"): what a client lifted over the last six months, from their
 * logged sessions. Worked out here, from the logs, on every answer; nothing is kept.
 *
 * - Weight lifted: each set done, its weight times its reps (warm-ups out, as setsDone leaves them). A set with no
 *   weight (a plank, a push-up, a crunch) lifts nothing here, though it counts as logged.
 * - By month: the last six calendar months, this one last; compared with the six before.
 * - By muscle: each set's weight shared evenly by the muscle groups the exercise mainly works (the library's, or the
 *   trainer's own exercise's); the four biggest, then Other.
 * - Most improved: each lift's estimated 1RM (Brzycki's, as Progress and Fitness tests) from its first day in the six
 *   months to its best since, lifts with two days or more, the three that rose most.
 * - Heaviest: the heaviest weight in any set. Most logged: the exercise with the most sets done. Equipment: what the
 *   exercises logged most often were done with (the library's implement; bodyweight left out).
 *
 * Kept in kg; the card shows `units`.
 */

export const MONTHS = 6;
const NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* The library's muscles, in the groups a person knows. */
const GROUP_OF = {
  quads: "Quads", hamstrings: "Hamstrings", glutes: "Glutes", calves: "Calves", tibialis: "Calves",
  adductors: "Hips", abductors: "Hips", "hip flexors": "Hips",
  chest: "Chest", lats: "Back", "upper back": "Back", traps: "Back", "lower back": "Back",
  "front delts": "Shoulders", "side delts": "Shoulders", "rear delts": "Shoulders", "rotator cuff": "Shoulders",
  biceps: "Arms", triceps: "Arms", forearms: "Arms", core: "Core", obliques: "Core", "pelvic floor": "Core",
};
export const groupsOf = (muscles) => [...new Set((muscles || []).map(m => GROUP_OF[String(m).toLowerCase()]).filter(Boolean))];

/* The library's implement, as the card says it. */
const KIT = {
  Dumbbell: "Dumbbells", Kettlebell: "Kettlebells", Barbell: "Barbell", "Trap Bar": "Trap bar", Landmine: "Landmine",
  "Smith Machine": "Smith machine", Machine: "Machines", Cable: "Cables", Band: "Bands", "Suspension Trainer": "TRX",
  "Medicine Ball": "Medicine ball", "Stability Ball": "Stability ball", Sled: "Sled", "Plyo Box": "Box",
};
export const kitOf = (implement) => KIT[implement] || null;

/** "2026-12" for a day. */
const monthOf = (day) => String(day).slice(0, 7);
/** The month `n` before "2026-12". */
function monthsBack(key, n) {
  const [y, m] = key.split("-").map(Number);
  const i = y * 12 + (m - 1) - n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

/**
 * `logs`: the client's sessions (any order; Studio's in them where read). `primaryOf(exerciseId)`: its muscles.
 * `implementOf(exerciseId)`: the library's implement, or null. `today`: "YYYY-MM-DD".
 * null with nothing lifted in the six months.
 */
export function liftingOf({ logs = [], primaryOf = () => [], implementOf = () => null, today }) {
  const now = monthOf(today);
  const keys = Array.from({ length: MONTHS }, (_, i) => monthsBack(now, MONTHS - 1 - i));
  const first = keys[0], before = monthsBack(now, MONTHS * 2 - 1);
  const byMonth = new Map(keys.map(k => [k, 0]));
  let earlier = 0;
  const groups = new Map(), setsOf = new Map(), kit = new Map();
  let heaviest = null;
  const inWindow = [];
  for (const log of logs) {
    const month = monthOf(log.doneOn || "");
    if (month > now) continue;
    if (month < first) {
      if (month >= before) for (const e of log.entries || []) for (const s of setsDone(e)) if (!s.bodyweight) earlier += (Number(s.weightKg) || 0) * (Number(s.reps) || 0);
      continue;
    }
    inWindow.push(log);
    for (const e of log.entries || []) {
      const sets = setsDone(e);
      if (!sets.length) continue;
      const id = doneExerciseId(e), name = doneExerciseName(e) || "";
      const key = id || `name:${name.toLowerCase()}`;
      const seen = setsOf.get(key) || { name, sets: 0 };
      seen.sets += sets.length;
      setsOf.set(key, seen);
      const k = id ? kitOf(implementOf(id)) : null;
      if (k) kit.set(k, (kit.get(k) || 0) + 1);
      let kg = 0;
      for (const s of sets) {
        /* At body weight, weightKg is only what was added: not lifted weight (as the Workout done summary). */
        const w = s.bodyweight ? 0 : Number(s.weightKg) || 0, reps = Number(s.reps) || 0;
        kg += w * reps;
        if (w > 0 && reps > 0 && (!heaviest || w > heaviest.kg)) heaviest = { kg: w, name };
      }
      if (!kg) continue;
      byMonth.set(month, byMonth.get(month) + kg);
      const gs = id ? groupsOf(primaryOf(id)) : [];
      if (!gs.length) groups.set("Other", (groups.get("Other") || 0) + kg);
      else for (const g of gs) groups.set(g, (groups.get(g) || 0) + kg / gs.length);
    }
  }
  const total = [...byMonth.values()].reduce((a, b) => a + b, 0);
  if (!total) return null;
  const months = keys.map(k => ({ key: k, label: NAMES[Number(k.slice(5)) - 1].slice(0, 3), name: NAMES[Number(k.slice(5)) - 1], kg: Math.round(byMonth.get(k)) }));
  const best = months.reduce((a, b) => (b.kg > a.kg ? b : a));
  /* The four biggest groups, then the rest as Other. */
  const ranked = [...groups].filter(([g]) => g !== "Other").sort((a, b) => b[1] - a[1]);
  const shown = ranked.slice(0, 4);
  const other = (groups.get("Other") || 0) + ranked.slice(4).reduce((a, [, v]) => a + v, 0);
  const muscles = [...shown, ...(other > 0 ? [["Other", other]] : [])]
    .map(([label, kg]) => ({ label, kg: Math.round(kg), pct: Math.floor((kg / total) * 100), rest: ((kg / total) * 100) % 1 }));
  /* Whole percents that add up to 100: the points left over go to the biggest remainders. */
  let left = 100 - muscles.reduce((a, m) => a + m.pct, 0);
  for (const m of [...muscles].sort((a, b) => b.rest - a.rest)) { if (left <= 0) break; m.pct += 1; left -= 1; }
  for (const m of muscles) delete m.rest;
  const improved = liftTrends(inWindow)
    .map(l => {
      const from = l.points[0].value, to = Math.max(...l.points.slice(1).map(p => p.value));
      return { name: l.name, fromKg: from, toKg: to, pct: Math.round(((to - from) / from) * 100) };
    })
    .filter(l => l.pct >= 1)
    .sort((a, b) => b.pct - a.pct || b.toKg - a.toKg)
    .slice(0, 3);
  const most = [...setsOf.values()].sort((a, b) => b.sets - a.sets || (a.name < b.name ? -1 : 1))[0] || null;
  const topKit = [...kit].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] || null;
  const last = months[months.length - 1], previous = months[months.length - 2];
  return {
    months, totalKg: Math.round(total),
    /* Only with something lifted in the six months before, to compare with. */
    ...(earlier > 0 ? { changePct: Math.round(((total - earlier) / earlier) * 100) } : {}),
    best: { key: best.key, name: best.name, kg: best.kg },
    /* This month, for At a glance: its best yet once it beats every month before it in the six. */
    thisMonth: { name: last.name, kg: last.kg, bestYet: last.kg > 0 && months.slice(0, -1).every(m => last.kg > m.kg) && months.slice(0, -1).some(m => m.kg > 0),
      ...(previous.kg > 0 ? { changePct: Math.round(((last.kg - previous.kg) / previous.kg) * 100) } : {}) },
    muscles, improved,
    ...(heaviest ? { heaviest: { kg: heaviest.kg, name: heaviest.name } } : {}),
    ...(most ? { mostLogged: { name: most.name, sets: most.sets } } : {}),
    ...(topKit ? { equipment: { label: topKit[0], times: topKit[1] } } : {}),
  };
}
