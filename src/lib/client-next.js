/**
 * The second line of a client's row on the Clients list, and the list's
 * **Needs doing first** order: Studio's src/lib/client-next.js (idea AI-2;
 * Glenn, 24 Dec 2026: "Go with A"), brought to Coach in Phase 3 (Glenn, 25
 * Dec 2026: "Next session on each row, Needs doing first order"). Coach reads
 * no sessions left, money or time off, so those parts of Studio's are left
 * out; "Measurements due" is Coach's own, and counts in the order.
 *
 * Words: *Next Tue 7 AM*; else *Nothing booked · last trained Dec 2* (amber).
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const md = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

export function timeWords(m) {
  if (m === null || m === undefined || Number.isNaN(m)) return "";
  const h = Math.floor(m / 60), min = m % 60, ap = h < 12 ? "AM" : "PM", h12 = h % 12 || 12;
  return min ? `${h12}:${String(min).padStart(2, "0")} ${ap}` : `${h12} ${ap}`;
}

export function whenWords(date, today) {
  const n = daysBetween(today, date);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n > 1 && n < 7) return DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
  return md(date);
}

/** `{ text, amber }` for a client's row, or null where the schedule wasn't read (a Coach account, a client kept in Coach). */
export function nextLine(c, today) {
  if (!("next" in c) || String(c.id).startsWith("cli")) return null;
  if (c.next) {
    const t = timeWords(c.next.start);
    return { text: `Next ${whenWords(c.next.date, today)}${t ? ` ${t}` : ""}`, amber: false };
  }
  return { text: `Nothing booked${c.lastSessionOn ? ` · last trained ${md(c.lastSessionOn)}` : ""}`, amber: true };
}

/** Needs doing first: nothing booked, then measurements due, then the rest. */
export function needRank(c, due) {
  if ("next" in c && !String(c.id).startsWith("cli") && !c.next) return 0;
  if (due) return 1;
  return 2;
}

/**
 * Inactive, Studio's rule (its lib/people.js, ACTIVE_WEEKS and NEW_DAYS): not
 * trained in the last 10 weeks, and not taken on in the last 14 days. Only
 * where the schedule was read: a client kept in Coach has no sessions to tell
 * by, and stays Active.
 */
export function isInactive(c, today) {
  if (c.archived || !("next" in c) || String(c.id).startsWith("cli")) return false;
  if (c.lastSessionOn) return daysBetween(c.lastSessionOn, today) > 70;
  return !c.since || daysBetween(String(c.since).slice(0, 10), today) > 14;
}
