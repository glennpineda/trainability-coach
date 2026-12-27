/*
 * When a program ends (Glenn, 27 Dec 2026, "Program length, as you recommended"): made on `createdAt`, it runs its own
 * `weeks`, or the trainer's New program every (`every`, Settings) when it has none. Null with neither: it doesn't end.
 * At a glance and the program's own page both say it from here.
 */
const DAY = 864e5;

export function weeksOf(p, every) {
  return p?.weeks || every || null;
}

export function endOf(p, every) {
  const w = weeksOf(p, every);
  if (!w || !p?.createdAt) return null;
  return new Date(Date.parse(p.createdAt) + w * 7 * DAY);
}

const day = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** "runs 6 weeks, to Feb 7" (or "ended Feb 7"); "your setting" when it is the trainer's. Null when it doesn't end. */
export function runsWords(p, every, now = Date.now()) {
  const w = weeksOf(p, every), end = endOf(p, every);
  if (!w || !end) return null;
  const length = `${w === 1 ? "1 week" : `${w} weeks`}${p.weeks ? "" : " (your setting)"}`;
  return end.getTime() <= now ? `ran ${length}, ended ${day(end)}` : `runs ${length}, to ${day(end)}`;
}

/**
 * For At a glance: whether the newest program needs replacing now or soon. `{ late: true, note }` once it has ended,
 * `{ note }` within the week before; null otherwise.
 */
export function endNote(p, every, now = Date.now()) {
  const end = endOf(p, every);
  if (!end) return null;
  const days = (now - end.getTime()) / DAY;
  if (days >= 0) {
    const w = Math.floor(days / 7);
    return { late: true, order: days, note: w < 1 ? "Ended this week" : w === 1 ? "Ended 1 week ago" : `Ended ${w} weeks ago` };
  }
  return days > -7 ? { order: days, note: "Ends this week" } : null;
}
