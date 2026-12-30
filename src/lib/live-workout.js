/**
 * The workout going on now, on this phone (Glenn, 30 Dec 2026: "Then if the user clicks to something else on the app,
 * lets have a card sticky on the bottom of the screen that can take them back to the workout logging. Show the timer
 * on this card and something that indicates that's it's on-going"). One at a time. Kept in localStorage, beside the
 * log's own draft (lib/log-drafts.js), so the card and its clock come back after the app is closed and opened again;
 * forgotten when the workout is ended or cancelled, after a day, and on logging out.
 *
 *   key        the log's draft key (one program, day and who is logging)
 *   programId, dayId, dayName, clientName, self
 *   since      when it started, ms (the clock counts from here; moved when Started is changed)
 *   done, total  exercises with every planned set in, of all, for the card's line
 *   open       whether the log is on screen (the card hides while it is)
 *   restEnd, restLength  a rest running, so it carries on, and chimes, from any page
 */
const KEY = "cx-live-workout";
const EVENT = "cx-live-workout";
const DAY_MS = 24 * 60 * 60 * 1000;
const store = () => { try { return window.localStorage; } catch { return null; } };

let memo = null;
export function readLive(now = Date.now()) {
  const s = store();
  try {
    const kept = s ? JSON.parse(s.getItem(KEY) || "null") : memo;
    if (!kept || typeof kept.since !== "number") return null;
    if (now - kept.since > DAY_MS) { clearLive(); return null; }
    return kept;
  } catch { return null; }
}
function write(v) {
  memo = v;
  try { const s = store(); if (s) { if (v) s.setItem(KEY, JSON.stringify(v)); else s.removeItem(KEY); } } catch { /* memory only */ }
  try { window.dispatchEvent(new CustomEvent(EVENT)); } catch { /* no window */ }
}
export const startLive = (v) => write({ ...v, open: true });
export function patchLive(patch, key = null) {
  const now = readLive();
  if (!now || (key && now.key !== key)) return;
  write({ ...now, ...patch });
}
export const clearLive = (key = null) => { const now = readLive(); if (!key || now?.key === key) write(null); };

/** Called back whenever the on-going workout changes, here or in another tab. */
export function onLive(fn) {
  const other = (e) => { if (e.key === KEY) fn(); };
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", other);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener("storage", other); };
}

/** Asking the page to open the on-going workout's log (the card, or "Resume workout"). */
export const OPEN_EVENT = "cx-live-workout-open";
export const askToOpen = () => { try { window.dispatchEvent(new CustomEvent(OPEN_EVENT)); } catch { /* none */ } };

/* A workout of your own, started on your own page (/me) and resumed from the app: the app opens /me with this set,
   and /me's card opens the log as it arrives (Glenn, 30 Dec 2026: "when I click on this button nothing happens"). */
const RESUME = "cx-live-workout-resume";
export const resumeOnArrival = () => { try { store()?.setItem(RESUME, String(Date.now())); } catch { /* none */ } };
export function takeResume() {
  try {
    const s = store(); const at = Number(s?.getItem(RESUME) || 0);
    s?.removeItem(RESUME);
    return at > 0 && Date.now() - at < 60 * 1000;
  } catch { return false; }
}

/** "31:07", or "1:02:15" past the hour. */
export function elapsedText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
}
/** "7:28 PM", from a time in ms. */
export const clockText = (ms) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
/** "18:42", for an <input type="time">, from ms. */
export const hhmmOf = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/** The ms of "18:42" on "2026-12-30", local time; null when either is missing. */
export function msOf(day, hhmm) {
  if (!day || !/^\d{1,2}:\d{2}$/.test(hhmm || "")) return null;
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(`${day}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}
