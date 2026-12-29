/*
 * Gone quiet (Ideas scout, 28 Dec 2026, idea 4; Glenn, 29 Dec 2026, shown the mock-up: "Build it"). Studio's Stopped
 * training rule (server/stopped-training.js: DAYS 14, RED_DAYS 28), for a trainer's own clients: a client with a
 * current program and no session for two weeks, counted from the latest of their last session logged in Coach (by
 * anyone), their last session in Studio (any session, numbers written or not: Studio's `lastSessionOn`), the day their
 * newest program was made, and the day they joined the trainer's list, so a new program or a new client gets its two
 * weeks. Red from four. Pure, for At a glance and its test.
 */
export const QUIET_DAYS = 14, RED_DAYS = 28;
const dayOf = (v) => (v ? String(v).slice(0, 10) : null);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const md = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** `{ days, late, note, last }` when gone quiet, else null. `program` is their newest (createdAt), `today` YYYY-MM-DD. */
export function goneQuiet(c, program, today) {
  if (!c || !program || c.archived || c.self || c.muted?.includes("quiet")) return null;
  const trained = [dayOf(c.lastLoggedOn), dayOf(c.lastSessionOn)].filter(Boolean).sort().at(-1) || null;
  const since = [trained, dayOf(program.createdAt), dayOf(c.since)].filter(Boolean).sort().at(-1);
  if (!since) return null;
  const days = daysBetween(since, today);
  if (days < QUIET_DAYS) return null;
  const gap = trained ? daysBetween(trained, today) : days;
  const weeks = Math.floor(gap / 7);
  return { days: gap, late: gap >= RED_DAYS, last: trained,
    note: `${weeks} week${weeks === 1 ? "" : "s"} · ${trained ? `last ${md(trained)}` : "nothing logged yet"}` };
}
