import { all } from "./db.js";
import { weeksOf, endOf } from "../src/lib/program-end.js";
import { nutritionOf } from "./nutrition.js";
import { asksOf } from "./workout-logs.js";

/*
 * What is waiting for a trainer in Coach, for Studio's Coach card (Glenn, 1 Jan 2027, Studio's server/coach-summary.js:
 * "lists: what is waiting for this trainer in Coach, in the order you'd want it read, urgent first"), and the same
 * lists for Coach's own Clients page, which a list's link opens filtered (?noprogram=1 and the rest).
 *
 * `clients` is the trainer's list as Coach shows it (their Studio clients and the ones kept in Coach), their own
 * record and the archived left out by the caller; null when Studio couldn't be asked, and then what needs the whole
 * list (Clients with no program) is left out, and the rest is read from what Coach keeps under this trainer.
 *
 * Each list: `{ key, label, count, names (up to 3), ids, note?, url }`; `ids` are for Coach's own filter and Studio's
 * route leaves them out. Lists at 0 are left out. Per client: `{ program, week, weeks, endsOn, habitsKept, habitsDue,
 * unread, noProgram }`, each only when it is so.
 *
 * Kept as Coach's own rules say them elsewhere: a program ends `weeks` (or the trainer's New program every) after it
 * was made (src/lib/program-end.js, At a glance's "Ends this week"); a habit slips as the Nutrition tab says it
 * (nutrition.js habitWeek: the last two due days missed, fewer than half kept this week). Check-ins to look at isn't
 * here: a client can't send photos or numbers to Coach except in a message, which Messages to answer already counts.
 */
const DAY = 864e5;
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const plus = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const weekdayOf = (iso) => WEEKDAY[new Date(`${iso}T12:00:00Z`).getUTCDay()];
const cut = (s) => String(s || "").trim().slice(0, 120);
export const nameOf = (c) => cut(`${c.firstName || ""} ${c.lastName || ""}`) || "A client";
const marks = (xs) => xs.map(() => "?").join(", ");

/** The summary for one trainer, to `today` (YYYY-MM-DD). `programEvery`: their New program every, in weeks, or null. */
export async function summaryFor({ trainerId, clients, today, programEvery = null }) {
  /* Who Coach knows: the list given, or, without one, everybody this trainer has a program or a conversation with. */
  let people = clients;
  if (!people) {
    const rows = await all(`SELECT client_id AS id, client_name AS name FROM coach_programs WHERE trainer_id = ? AND archived = 0
      UNION SELECT client_id AS id, client_name AS name FROM coach_conversations WHERE trainer_id = ?`, [trainerId, trainerId]);
    const self = new Set((await all(`SELECT id FROM coach_clients WHERE trainer_id = ? AND (self = 1 OR archived = 1)`, [trainerId])).map(r => r.id));
    const seen = new Map();
    for (const r of rows) if (!self.has(r.id) && !seen.has(r.id)) seen.set(r.id, { id: r.id, firstName: r.name || "", lastName: "" });
    people = [...seen.values()];
  }
  const ids = people.map(c => c.id);
  const byId = new Map(people.map(c => [c.id, c]));
  const per = new Map(ids.map(id => [id, {}]));
  if (!ids.length) return { lists: [], clients: per };

  /* Messages from them the trainer hasn't read. */
  const unread = await all(`SELECT c.client_id, COUNT(*) AS n FROM coach_messages m JOIN coach_conversations c ON c.id = m.conversation_id
    WHERE c.trainer_id = ? AND c.client_id IN (${marks(ids)}) AND m.author_kind = 'client' AND m.created_at > COALESCE(c.trainer_read_at, '')
    GROUP BY c.client_id`, [trainerId, ...ids]);
  for (const r of unread) if (Number(r.n) > 0) per.get(r.client_id).unread = Number(r.n);

  /* Each one's current program from this trainer: the one marked current, else the newest. */
  const progs = await all(`SELECT id, client_id, name, weeks, current, created_at FROM coach_programs
    WHERE trainer_id = ? AND archived = 0 AND client_id IN (${marks(ids)}) ORDER BY current DESC, created_at DESC, id`, [trainerId, ...ids]);
  const current = new Map();
  for (const p of progs) if (!current.has(p.client_id)) current.set(p.client_id, p);
  const ending = [], ended = [];
  for (const id of ids) {
    const p = current.get(id);
    const o = per.get(id);
    if (!p) { if (clients) o.noProgram = true; continue; }
    o.program = cut(p.name);
    const shaped = { weeks: p.weeks == null ? null : Number(p.weeks), createdAt: p.created_at };
    const weeks = weeksOf(shaped, programEvery);
    const end = endOf(shaped, programEvery);
    if (weeks) {
      o.weeks = weeks;
      const since = Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(p.created_at)) / DAY);
      o.week = Math.min(weeks, Math.max(1, Math.floor(since / 7) + 1));
    }
    if (end) {
      o.endsOn = end.toISOString().slice(0, 10);
      if (o.endsOn <= today) ended.push(id);
      else if (o.endsOn < plus(today, 7)) ending.push(id);
    }
  }
  ending.sort((a, b) => per.get(a).endsOn.localeCompare(per.get(b).endsOn));
  ended.sort((a, b) => per.get(a).endsOn.localeCompare(per.get(b).endsOn));

  /* Changes they asked for in their own log, waiting on the trainer (At a glance's Needs you now). */
  const asks = await asksOf([...current.values()].map(p => p.id));
  const asking = [...current.values()].filter(p => (asks.get(p.id) || []).length).map(p => p.client_id);

  /* Habits: kept of due this past week, and whether any is slipping. */
  const withHabits = (await all(`SELECT client_id FROM coach_nutrition WHERE client_id IN (${marks(ids)}) AND habits IS NOT NULL AND habits <> '[]'`, ids)).map(r => r.client_id);
  const slipping = [];
  for (const id of withHabits) {
    const n = await nutritionOf(id, today);
    if (!n.habits.length) continue;
    per.get(id).habitsKept = n.week.kept;
    per.get(id).habitsDue = n.week.due;
    if (n.habits.some(h => h.slipping)) slipping.push(id);
  }

  const byName = (xs) => [...xs].sort((a, b) => nameOf(byId.get(a)).localeCompare(nameOf(byId.get(b))));
  const list = (key, label, who, url, note) => (who.length ? [{ key, label, count: who.length, names: who.slice(0, 3).map(id => nameOf(byId.get(id))), ids: who, ...(note ? { note } : {}), url }] : []);
  const messagesWho = ids.filter(id => per.get(id).unread).sort((a, b) => per.get(b).unread - per.get(a).unread || nameOf(byId.get(a)).localeCompare(nameOf(byId.get(b))));
  const lists = [
    ...list("messages", "Messages to answer", messagesWho, "/messages"),
    ...list("asks", "Program changes asked for", byName(asking), "/clients?asks=1"),
    ...list("ended", "Programs that have ended", ended, "/clients?ended=1"),
    ...list("ending", "Programs ending this week", ending, "/clients?ending=1",
      ending.length ? `${ending.length > 1 ? "first ends" : "ends"} ${weekdayOf(per.get(ending[0]).endsOn)}` : ""),
    ...(clients ? list("noprogram", "Clients with no program", byName(ids.filter(id => per.get(id).noProgram)), "/clients?noprogram=1") : []),
    ...list("habits", "Habits slipping", byName(slipping), "/clients?habits=slipping"),
  ];
  return { lists, clients: per };
}

/** The keys Coach's Clients page can be filtered to, from a link's query (`?noprogram=1`, `?habits=slipping`). */
export const FILTERS = ["asks", "ended", "ending", "noprogram", "habits"];
