import { get, run, all } from "./db.js";

/**
 * A client's nutrition (Glenn, 29 Dec 2026: "It would be good to add the nutrition component soon", then "I would
 * start with 1, 2 and 4. I don't want to reinvent the wheel with the food logging so that something we should
 * integrate", then of the mock-ups of targets and habits: "Build it"). Studio has none to copy, so this follows
 * Coach's measurements: every trainer of the client sees it and may change it, with who set it.
 *
 * Daily targets: calories, protein, carbs and fat, or only protein and water (`mode` "protein"), Coach IQ's
 * suggestion worked out from what the trainer confirms about the client (the principle "Nutrition", a draft until
 * reviewed). Habits: a few the trainer chooses, every day or on chosen weekdays, ticked by the client on /me for
 * their own day (their device's date, as the server can't know their clock). A habit is kept in the client's one
 * nutrition row with a key of its own (h1, h2 …), so it needs no record id of a new kind; its ticks are rows.
 */

const now = () => new Date().toISOString();
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const weekdayOf = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();   // 0 Sunday
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The habits offered when adding one (the trainer may also write their own). */
export const HABIT_IDEAS = [
  "Protein at every meal", "Vegetables at two meals", "Fruit once a day", "No sugary drinks",
  "Eat slowly, 20 minutes a meal", "Stop at 80% full", "Plan tomorrow's food", "A protein snack after training",
];

/* The row as it is kept, with its parts read. */
async function rowOf(clientId) {
  const r = await get(`SELECT * FROM coach_nutrition WHERE client_id = ?`, [clientId]);
  if (!r) return null;
  const parse = (s, d) => { try { return JSON.parse(s || "") ?? d; } catch { return d; } };
  return { ...r, basis: parse(r.basis, null), habits: parse(r.habits, []) };
}

async function save(clientId, trainer, change) {
  const had = await rowOf(clientId);
  const stamp = now();
  if (!had) {
    await run(`INSERT INTO coach_nutrition (client_id, trainer_id, trainer_name, mode, kcal, protein, carbs, fat, water_ml, note, basis, habits, set_on, created_at, updated_at)
      VALUES (?, ?, ?, 'full', NULL, NULL, NULL, NULL, NULL, '', NULL, '[]', NULL, ?, ?)`, [clientId, trainer.id, trainer.name || "", stamp, stamp]);
  }
  const cols = Object.keys(change);
  await run(`UPDATE coach_nutrition SET ${cols.map(c => `${c} = ?`).join(", ")}, updated_at = ? WHERE client_id = ?`,
    [...cols.map(c => (c === "basis" || c === "habits" ? JSON.stringify(change[c]) : change[c])), stamp, clientId]);
}

/* ---- Targets and Coach IQ's suggestion ---- */

const ageOn = (dob, today) => {
  if (!DAY.test(dob || "")) return null;
  let a = Number(today.slice(0, 4)) - Number(dob.slice(0, 4));
  if (today.slice(5) < dob.slice(5)) a--;
  return a > 0 && a < 120 ? a : null;
};

/* Activity, from training days a week (the multipliers used with Mifflin-St Jeor). */
const activityOf = (days) => (days <= 0 ? 1.2 : days <= 2 ? 1.375 : days <= 5 ? 1.55 : 1.725);
export const GOALS = { lose: "Lose fat", keep: "Keep their weight", build: "Build muscle" };

/**
 * Coach IQ's daily targets from `{ sex, age, heightCm, weightKg, days, goal }`, or `{ error }` naming what is missing.
 * Mifflin-St Jeor for the energy to stay the same, times the activity of their training days; 20% below to lose fat,
 * 10% above to build; protein per kg by goal (1.6 to keep, 1.8 to build, 2.0 to lose, within the ISSN's 1.4 to 2.0 and
 * above when cutting); fat a quarter of the calories; carbs the rest; water 2.0 L (women) or 2.5 L (men) a day (EFSA),
 * with 0.5 L more for training. Rounded as a person would write them.
 */
export function suggest({ sex, age, heightCm, weightKg, days, goal }) {
  if (sex !== "female" && sex !== "male") return { error: "Choose women's or men's numbers." };
  if (!(age >= 14 && age <= 100)) return { error: "Fill in their age, from 14 to 100." };
  if (!(heightCm >= 120 && heightCm <= 230)) return { error: "Fill in their height." };
  if (!(weightKg >= 30 && weightKg <= 300)) return { error: "Fill in their weight." };
  if (!GOALS[goal]) return { error: "Choose what they are aiming for." };
  const d = Math.max(0, Math.min(7, Math.round(Number(days) || 0)));
  const rest = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  const stay = rest * activityOf(d);
  const kcal = Math.round((stay * (goal === "lose" ? 0.8 : goal === "build" ? 1.1 : 1)) / 50) * 50;
  const perKg = goal === "lose" ? 2.0 : goal === "build" ? 1.8 : 1.6;
  const protein = Math.round((weightKg * perKg) / 5) * 5;
  const fat = Math.round((kcal * 0.25) / 9 / 5) * 5;
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4 / 5) * 5);
  const waterMl = (sex === "male" ? 2500 : 2000) + (d > 0 ? 500 : 0);
  return { kcal, protein, carbs, fat, waterMl, stay: Math.round(stay / 50) * 50, perKg, days: d };
}

/** What Coach IQ starts the targets box with: what the app knows of the client, for the trainer to confirm. */
export async function knownOf(client, { latestWeight, latestHeight, daysPerWeek, goal, today }) {
  const n = await rowOf(client.id);
  const b = n?.basis || {};
  const g = String(client.gender || "").toLowerCase();
  return {
    sex: b.sex || (/^(f|w)/.test(g) ? "female" : /^m/.test(g) ? "male" : ""),
    age: ageOn(client.dateOfBirth, today) ?? b.age ?? null,
    heightCm: latestHeight != null ? Math.round(latestHeight) : b.heightCm ?? null,
    weightKg: latestWeight ?? b.weightKg ?? null,
    days: daysPerWeek ?? b.days ?? 3,
    goal: b.goal || (goal === "fat-loss" ? "lose" : goal === "muscle" ? "build" : "keep"),
  };
}

const int = (v, lo, hi) => {
  if (v === "" || v == null) return null;
  const n = Math.round(Number(String(v).replace(",", ".")));
  return Number.isFinite(n) && n >= lo && n <= hi ? n : NaN;
};

/** The targets box, checked: `{ change }` or `{ error }`. Water arrives in ml. */
export function checkTargets(body = {}) {
  const mode = body.mode === "protein" ? "protein" : "full";
  const v = {
    kcal: mode === "full" ? int(body.kcal, 800, 6000) : null,
    protein: int(body.protein, 20, 400),
    carbs: mode === "full" ? int(body.carbs, 0, 900) : null,
    fat: mode === "full" ? int(body.fat, 10, 300) : null,
    water_ml: int(body.waterMl, 500, 8000),
  };
  const names = { kcal: "Calories, from 800 to 6,000", protein: "Protein, from 20 to 400 g", carbs: "Carbs, up to 900 g", fat: "Fat, from 10 to 300 g", water_ml: "Water, from 0.5 to 8 L" };
  for (const [k, n] of Object.entries(v)) if (Number.isNaN(n)) return { error: `${names[k]}: check the number.` };
  if (mode === "full" && (v.kcal == null || v.protein == null || v.carbs == null || v.fat == null)) return { error: "Fill in calories, protein, carbs and fat, or choose Protein and water." };
  if (mode === "protein" && v.protein == null) return { error: "Fill in their protein." };
  const b = body.basis && typeof body.basis === "object" ? body.basis : null;
  const basis = b ? {
    sex: b.sex === "female" || b.sex === "male" ? b.sex : "", age: int(b.age, 14, 100) || null, heightCm: int(b.heightCm, 120, 230) || null,
    weightKg: Number(b.weightKg) > 0 ? Math.round(Number(b.weightKg) * 10) / 10 : null, days: int(b.days, 0, 7) ?? null,
    goal: GOALS[b.goal] ? b.goal : "", fromCoachIQ: !!b.fromCoachIQ,
  } : null;
  return { change: { mode, ...v, note: typeof body.note === "string" ? body.note.trim().slice(0, 500) : "", ...(basis ? { basis } : {}) } };
}

export async function setTargets(clientId, trainer, change, today) {
  await save(clientId, trainer, { ...change, trainer_id: trainer.id, trainer_name: trainer.name || "", set_on: DAY.test(today || "") ? today : now().slice(0, 10) });
}

export async function clearTargets(clientId, trainer) {
  await save(clientId, trainer, { kcal: null, protein: null, carbs: null, fat: null, water_ml: null, note: "", set_on: null });
}

/* ---- Habits ---- */

const habitDue = (h, day) => (h.when === "days" ? (h.days || []).includes(weekdayOf(day)) : true);

/** A habit, checked: `{ name, when, days }` or `{ error }`. */
export function checkHabit(body = {}) {
  const name = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!name) return { error: "Choose a habit, or write your own." };
  const when = body.when === "days" ? "days" : "daily";
  const days = when === "days" ? [...new Set((Array.isArray(body.days) ? body.days : []).map(Number).filter(d => d >= 0 && d <= 6))].sort() : [];
  if (when === "days" && !days.length) return { error: "Choose at least one day." };
  return { name, when, days };
}

export async function addHabit(clientId, trainer, h, today) {
  const row = await rowOf(clientId);
  const list = row?.habits || [];
  if (list.filter(x => !x.archived).length >= 8) return { error: "Eight habits is the most at once. Take one off first." };
  if (list.some(x => !x.archived && x.name.toLowerCase() === h.name.toLowerCase())) return { error: `${h.name} is already one of their habits.` };
  const next = 1 + list.reduce((m, x) => Math.max(m, Number(String(x.key).slice(1)) || 0), 0);
  await save(clientId, trainer, { habits: [...list, { key: `h${next}`, ...h, from: DAY.test(today || "") ? today : now().slice(0, 10), by: trainer.name || "" }] });
  return { ok: true };
}

export async function changeHabit(clientId, trainer, key, h) {
  const row = await rowOf(clientId);
  const list = row?.habits || [];
  if (!list.some(x => x.key === key && !x.archived)) return { notFound: true };
  await save(clientId, trainer, { habits: list.map(x => (x.key === key ? { ...x, ...h } : x)) });
  return { ok: true };
}

/** Taken off: kept, with its ticks, so the past weeks still read right; no longer shown or ticked. */
export async function removeHabit(clientId, trainer, key) {
  const row = await rowOf(clientId);
  const list = row?.habits || [];
  if (!list.some(x => x.key === key && !x.archived)) return { notFound: true };
  await save(clientId, trainer, { habits: list.map(x => (x.key === key ? { ...x, archived: true } : x)) });
  return { ok: true };
}

/** The client ticks (or unticks) one of their habits for their own day: today or yesterday, as their device has it. */
export async function tick(clientId, key, day, on, serverToday = now().slice(0, 10)) {
  if (!DAY.test(day || "") || day > addDays(serverToday, 1) || day < addDays(serverToday, -2)) return { error: "That day can't be ticked any more." };
  const row = await rowOf(clientId);
  const h = (row?.habits || []).find(x => x.key === key && !x.archived);
  if (!h) return { notFound: true };
  if (on) {
    await run(`DELETE FROM coach_habit_ticks WHERE client_id = ? AND habit_key = ? AND day = ?`, [clientId, key, day]);
    await run(`INSERT INTO coach_habit_ticks (client_id, habit_key, day, ticked_at) VALUES (?, ?, ?, ?)`, [clientId, key, day, now()]);
  } else {
    await run(`DELETE FROM coach_habit_ticks WHERE client_id = ? AND habit_key = ? AND day = ?`, [clientId, key, day]);
  }
  return { ok: true };
}

/* ---- What the screens read ---- */

/**
 * A habit's week and streak to `today`: the last 7 days (oldest first) as `{ day, due, kept }`, how many of the due days
 * were kept, the streak of due days kept back from today (today not yet ticked doesn't break it), and since when it has
 * been slipping (the last two due days before today both missed, and fewer than half kept this week).
 */
function habitWeek(h, ticked, today) {
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const day = addDays(today, -i);
    const due = day >= (h.from || "") && habitDue(h, day);
    week.push({ day, due, kept: ticked.has(day) });
  }
  const due = week.filter(d => d.due);
  const kept = due.filter(d => d.kept).length;
  let streak = 0;
  for (let i = 0, day = today; i < 400; i++, day = addDays(day, -1)) {
    if (day < (h.from || "")) break;
    if (!habitDue(h, day)) continue;
    if (ticked.has(day)) streak++;
    else if (day !== today) break;
  }
  const before = due.filter(d => d.day < today);
  const lastTwo = before.slice(-2);
  const slipping = lastTwo.length === 2 && lastTwo.every(d => !d.kept) && kept * 2 < due.length
    ? (() => { let at = lastTwo[0].day; for (const d of [...before].reverse()) { if (d.kept) break; at = d.day; } return at; })() : null;
  return { week, due: due.length, kept, streak, slipping, slippingSince: slipping ? WEEKDAYS[weekdayOf(slipping)] : null };
}

/** Everything the Nutrition tab and the client's page show, to their `today`. */
export async function nutritionOf(clientId, today) {
  const t = DAY.test(today || "") ? today : now().slice(0, 10);
  const row = await rowOf(clientId);
  const habits = (row?.habits || []).filter(h => !h.archived);
  const ticks = habits.length ? await all(`SELECT habit_key, day FROM coach_habit_ticks WHERE client_id = ? AND day >= ?`, [clientId, addDays(t, -400)]) : [];
  const byKey = new Map(habits.map(h => [h.key, new Set()]));
  for (const k of ticks) byKey.get(k.habit_key)?.add(k.day);
  const shaped = habits.map(h => ({ key: h.key, name: h.name, when: h.when, days: h.days || [], from: h.from, dueToday: t >= (h.from || "") && habitDue(h, t), ...habitWeek(h, byKey.get(h.key), t) }));
  const has = row && (row.protein != null || row.kcal != null);
  return {
    today: t,
    targets: has ? { mode: row.mode, kcal: row.kcal, protein: row.protein, carbs: row.carbs, fat: row.fat, waterMl: row.water_ml, note: row.note || "",
      setOn: row.set_on, setBy: row.trainer_name, basis: row.basis } : null,
    habits: shaped,
    week: { due: shaped.reduce((s, h) => s + h.due, 0), kept: shaped.reduce((s, h) => s + h.kept, 0) },
    ideas: HABIT_IDEAS,
  };
}
