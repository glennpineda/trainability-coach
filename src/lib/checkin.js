/**
 * A weekly check-in (Ideas scout, 2 Jan 2027, idea 3; Glenn: "Should be added for every client now", "Keep them in
 * weekly", "Let's just be smart about it and get the answer when we can and don't ask twice"). On the day their
 * trainer picks, a client's page asks about the seven days up to it:
 *
 * - **Your sessions this week**: each session logged, named as in its program (*Day 1: Legs, Mon*), "The days after,
 *   were you sore?" (No, A little, Very), and after A little or Very, **Where?**, from the muscles that session worked.
 *   A session whose next session came within three days, with How they came in's soreness answered, isn't asked: its
 *   soreness is that answer (*from how they came in on Thu*). A day of their current program not logged is a line,
 *   with Log it now.
 * - **Energy** and **Sleep**, three chips each, unless a session that week already answered them in How they came in.
 * - **The week overall**, and **Anything else?**, always, with an example drawn from their own week.
 *
 * No score and no advice. The answers never fill a session log. Shared by the page and the server. Pure.
 */
export const SORE = [["no", "No"], ["little", "A little"], ["very", "Very"]];
export const ENERGY = [["low", "Low"], ["ok", "OK"], ["good", "Good"]];
export const SLEEP = [["poor", "Poor"], ["ok", "OK"], ["good", "Good"]];
export const WEEK = [["hard", "Hard"], ["ok", "OK"], ["good", "Good"]];
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const NEXT_WITHIN = 3;
export const MAX_NOTE = 500;

const MS = 86400000;
const dayNum = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / MS;
const isoOf = (n) => new Date(n * MS).toISOString().slice(0, 10);
export const weekdayOf = (iso) => new Date(dayNum(iso) * MS).getUTCDay();
export const shortDay = (iso) => DAYS[weekdayOf(iso)].slice(0, 3);
export const addDays = (iso, n) => isoOf(dayNum(iso) + n);

/** The check-in due on or before `today` for a check-in day (0 Sunday): `{ weekOf, from, to }`, the seven days to it. */
export function weekFor(today, weekday) {
  const back = (weekdayOf(today) - weekday + 7) % 7;
  const weekOf = addDays(today, -back);
  return { weekOf, from: addDays(weekOf, -6), to: weekOf };
}

/* How they came in's soreness, 1 (none) to 5 (very sore), as the check-in's words. */
const soreWord = (n) => (n <= 1 ? "no" : n >= 4 ? "very" : "little");

/**
 * The week to ask about: `logs` the client's sessions (any order; `{ id, doneOn, dayId, dayName, programName, details,
 * entries }`), `days` their current program's days with exercises, in order (`{ id, name }`), `perWeek` its days a week, `groupsOf(log)` the muscle groups a
 * session worked. `{ sessions, planned, notLogged, askSleep, askEnergy }`.
 */
export function weekToAsk({ logs = [], days = [], perWeek = null, from, to, groupsOf = () => [] }) {
  const sorted = [...logs].sort((a, b) => (a.doneOn < b.doneOn ? -1 : a.doneOn > b.doneOn ? 1 : 0));
  const inWeek = sorted.filter(l => l.doneOn >= from && l.doneOn <= to);
  const sessions = inWeek.map(l => {
    const next = sorted.find(n => n !== l && dayNum(n.doneOn) > dayNum(l.doneOn) && dayNum(n.doneOn) - dayNum(l.doneOn) <= NEXT_WITHIN && n.details?.readiness?.soreness);
    return {
      logId: l.id, dayName: l.dayName || l.programName || "A session", doneOn: l.doneOn, where: groupsOf(l),
      ...(next ? { fromNext: { on: next.doneOn, sore: soreWord(next.details.readiness.soreness) } } : {}),
    };
  });
  /* The week's planned days: their days a week, taken in turn from the day after the last one logged before the week,
     as /me's day to log next is (MePage nextDayOf); the ones logged that week come off, and what's left is named. */
  const ids = days.map(d => d.id);
  /* No days a week kept (a program brought in from Studio 2): the most sessions on it in one of the four weeks before;
     none then, and no day is named as missed rather than guessed. */
  const seen = perWeek ? null : Math.max(0, ...[1, 2, 3, 4].map(k => sorted.filter(l => ids.includes(l.dayId) && l.doneOn >= addDays(from, -7 * k) && l.doneOn < addDays(from, -7 * (k - 1))).length));
  const planned = Math.min(perWeek || seen || 0, days.length);
  const before = [...sorted].reverse().find(l => l.doneOn < from && ids.includes(l.dayId));
  const start = before ? (ids.indexOf(before.dayId) + 1) % days.length : 0;
  const onProgram = inWeek.filter(l => ids.includes(l.dayId));
  const logged = new Set(onProgram.map(l => l.dayId));
  const expected = Array.from({ length: planned }, (_, i) => days[(start + i) % days.length]).filter(d => !logged.has(d.id));
  const answered = (k) => inWeek.some(l => l.details?.readiness?.[k]);
  return {
    sessions, planned, notLogged: expected.slice(0, Math.max(0, planned - onProgram.length)).map(d => ({ dayId: d.id, dayName: d.name })),
    askSleep: !answered("sleep"), askEnergy: !answered("energy"),
  };
}

/** The example under Anything else, from their own week. */
export function exampleFor(week, sore = {}) {
  const s = week.sessions.find(x => ["little", "very"].includes(sore[x.logId]?.sore) || ["little", "very"].includes(x.fromNext?.sore));
  if (s) {
    const how = sore[s.logId]?.sore || s.fromNext.sore;
    const where = sore[s.logId]?.where?.[0] || s.where[0];
    return `e.g. ${how === "very" ? "Very" : "A little"} sore${where ? ` in the ${where.toLowerCase()}` : ""} after ${s.dayName} on ${DAYS[weekdayOf(s.doneOn)]}`;
  }
  if (week.notLogged.length) return `e.g. I missed ${week.notLogged[0].dayName} because work was busy`;
  return "e.g. I felt stronger on the squats this week";
}

const pick = (list, v) => (v == null || v === "" ? null : list.some(([k]) => k === v) ? v : undefined);

/** What the client sent for `week`, checked: `{ answers }` or `{ error }`. */
export function checkAnswers(body = {}, week) {
  const sore = {};
  for (const s of week.sessions) {
    if (s.fromNext) continue;
    const a = body.sore?.[s.logId];
    if (a == null) continue;
    const how = pick(SORE, a.sore);
    if (how === undefined) return { error: "Choose No, A little or Very for how sore you were." };
    if (!how) continue;
    const where = Array.isArray(a.where) ? a.where.filter(w => s.where.includes(w)) : [];
    sore[s.logId] = { sore: how, ...(how !== "no" && where.length ? { where } : {}) };
  }
  const energy = week.askEnergy ? pick(ENERGY, body.energy) : null;
  const sleep = week.askSleep ? pick(SLEEP, body.sleep) : null;
  const overall = pick(WEEK, body.week);
  if ([energy, sleep, overall].includes(undefined)) return { error: "Choose one of the answers for each question." };
  const note = typeof body.note === "string" ? body.note.trim().slice(0, MAX_NOTE) : "";
  if (!overall) return { error: "Say how the week went overall." };
  return { answers: { sore, energy, sleep, week: overall, note } };
}

const WORD = { no: "not sore", little: "a little sore", very: "very sore" };
/** One session's line for the trainer: "Day 1: Legs, Mon: very sore (Quads, Glutes)", or from how they came in. */
export function soreLine(s, answers) {
  const a = answers?.sore?.[s.logId];
  const head = `${s.dayName}, ${shortDay(s.doneOn)}`;
  if (a) return `${head}: ${WORD[a.sore]}${a.where?.length ? ` (${a.where.join(", ")})` : ""}`;
  if (s.fromNext) return `${head}: ${WORD[s.fromNext.sore]}, from how they came in on ${shortDay(s.fromNext.on)}`;
  return `${head}: not answered`;
}
