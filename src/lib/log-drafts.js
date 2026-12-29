/**
 * A session log kept on the phone as it is typed, so a reload or a closed app doesn't lose it (Ideas scout, 28 Dec
 * 2026, idea 2; Glenn, 29 Dec 2026, shown the mock-up: kept a day, the line by Save shown, then "Build it"). Studio
 * keeps a half-typed desk-chat message the same way, for the one signed in (desk/DeskChat.jsx); here in localStorage,
 * since a phone closing the app ends sessionStorage. One key a log: the program, its day, the log being changed or a
 * new one, and whether the client is logging their own (/me) or a trainer theirs. Forgotten after a day, on saving, on
 * Discard and on logging out, since it can hold pain and notes on a shared phone.
 */
const PREFIX = "cx-log:";
export const KEEP_MS = 24 * 60 * 60 * 1000;

export const draftKey = ({ programId, dayId, existingId = null, self = false }) =>
  `${PREFIX}${self ? "me" : "trainer"}:${programId}:${dayId}:${existingId || "new"}`;

const store = () => { try { return window.localStorage; } catch { return null; } };

/** `{ since, at, data }` when one is kept and less than a day old; an older one is forgotten here. */
export function readDraft(key, now = Date.now()) {
  const s = store();
  if (!s) return null;
  try {
    const kept = JSON.parse(s.getItem(key) || "null");
    if (!kept || typeof kept.at !== "number" || !kept.data) return null;
    if (now - kept.at > KEEP_MS) { s.removeItem(key); return null; }
    return kept;
  } catch { return null; }
}

/** Kept as typed; `since` is when this log was first kept, said when it is offered again. */
export function writeDraft(key, data, now = Date.now()) {
  const s = store();
  if (!s) return;
  try {
    const before = JSON.parse(s.getItem(key) || "null");
    s.setItem(key, JSON.stringify({ since: before?.since || now, at: now, data }));
  } catch { /* full or refused: kept in memory only, as before */ }
}

export function dropDraft(key) { try { store()?.removeItem(key); } catch { /* none kept */ } }

/** Every kept log on this phone (logging out), or only those over a day old (`oldOnly`). */
export function dropDrafts({ oldOnly = false, now = Date.now() } = {}) {
  const s = store();
  if (!s) return;
  try {
    const keys = [];
    for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(PREFIX)) keys.push(k); }
    for (const k of keys) {
      if (!oldOnly) { s.removeItem(k); continue; }
      try { const kept = JSON.parse(s.getItem(k) || "null"); if (!kept || now - kept.at > KEEP_MS) s.removeItem(k); } catch { s.removeItem(k); }
    }
  } catch { /* not kept */ }
}

/** "3 of 6 exercises written, and a note about pain": how much of a kept log differs from the one just opened. */
export function draftSummary(kept, fresh) {
  const byId = new Map(fresh.rows.map(r => [r.peId, JSON.stringify(r)]));
  const written = kept.rows.filter(r => byId.has(r.peId) && byId.get(r.peId) !== JSON.stringify(r)).length;
  const pain = kept.rows.some(r => r.pain && (r.pain.joints?.length || r.pain.level));
  const extra = [
    kept.note ? "a note on the session" : "",
    JSON.stringify(kept.details) !== JSON.stringify(fresh.details) ? "how it went" : "",
  ].filter(Boolean);
  const parts = [...(written ? [`${written} of ${fresh.rows.length} exercise${fresh.rows.length === 1 ? "" : "s"} written`] : []), ...extra];
  if (pain) parts.push("a note about pain");
  if (!parts.length) parts.push("the day or a time changed");
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}` : parts[0];
}

/** "at 9:42 AM", "yesterday at 6:10 PM", for when it was started. */
export function sinceWords(since, now = Date.now()) {
  const t = new Date(since), n = new Date(now);
  const time = t.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const sameDay = t.toDateString() === n.toDateString();
  return sameDay ? `at ${time}` : `yesterday at ${time}`;
}
