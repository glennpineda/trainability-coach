/**
 * Sessions saved on the phone with no signal, sent by themselves when the connection is back (Ideas scout, 2 Jan 2027,
 * idea 6; Glenn, shown the mock-up: "Only the saving": Coach doesn't open with no signal, it only keeps what was
 * saved). Copied from Studio's check-in screen (server/kiosk-offline.js): what is made offline is kept on the device
 * with its own time, and sent when it is back online; the server takes each as it arrives.
 *
 * Each log carries its own mark (`mark`), kept by the server with the log (server/workout-logs.js `alreadySent`): a
 * send whose answer was lost is sent again, and the second is the same log, not a new one.
 *
 * One list on the phone, in localStorage (a closed app keeps it). Each item is for the account that saved it
 * (`owner`): only that account sees it or sends it. Logging out sends what it can first; anything still unsent stays
 * for that account, and after `KEEP_MS` without going it is dropped.
 */
const KEY = "cx-outbox";
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
export const CHANGE_EVENT = "cx-outbox";

const store = () => { try { return window.localStorage; } catch { return null; } };

export const newMark = () => {
  const a = new Uint8Array(12);
  try { crypto.getRandomValues(a); } catch { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
  return [...a].map(b => (b % 36).toString(36)).join("") + Date.now().toString(36);
};

/** Every item kept, the old ones dropped. */
export function readAll(now = Date.now()) {
  const s = store();
  if (!s) return [];
  try {
    const list = JSON.parse(s.getItem(KEY) || "[]");
    if (!Array.isArray(list)) return [];
    const kept = list.filter(x => x && x.mark && x.path && now - (x.at || 0) <= KEEP_MS);
    if (kept.length !== list.length) s.setItem(KEY, JSON.stringify(kept));
    return kept;
  } catch { return []; }
}
function writeAll(list) {
  try { store()?.setItem(KEY, JSON.stringify(list)); } catch { /* full or refused */ }
  try { window.dispatchEvent(new Event(CHANGE_EVENT)); } catch { /* none */ }
}

/** The items waiting for this account, oldest first. */
export const waitingFor = (owner) => (owner ? readAll().filter(x => x.owner === owner) : []);

/**
 * Keep a log to send later: `{ owner, self, path, method, body, dayName, who }`. `body.mark` is the log's mark. False
 * when the phone won't keep it (storage refused), so the log says so instead.
 */
export function keep(item, now = Date.now()) {
  if (!store()) return false;
  const list = readAll(now).filter(x => x.mark !== item.body?.mark);
  const next = [...list, { ...item, mark: item.body.mark, at: now, tries: 0, refused: "" }];
  try { store().setItem(KEY, JSON.stringify(next)); } catch { return false; }
  try { window.dispatchEvent(new Event(CHANGE_EVENT)); } catch { /* none */ }
  return true;
}
export function drop(mark) { writeAll(readAll().filter(x => x.mark !== mark)); }
function patch(mark, p) { writeAll(readAll().map(x => (x.mark === mark ? { ...x, ...p } : x))); }

/** A send that failed only for want of a connection (no answer at all), as opposed to one the server turned down. */
export const isNoSignal = (err) => !err?.status;

/**
 * Send what is waiting for `owner`, one at a time, oldest first. `request(method, path, body)` is the app's
 * apiRequest. Calls `onSent(item, out)` for each that went, and stops at the first with no signal. One the server
 * turns down (a 4xx, such as the program deleted meanwhile) is kept with why, for them to see and discard; a 401
 * stops it until they sign in again. Returns `{ sent, signedOut }`.
 */
let sending = false;
export async function sendWaiting(owner, request, { onSent } = {}) {
  if (sending || !owner) return { sent: 0, signedOut: false };
  sending = true;
  let sent = 0, signedOut = false;
  try {
    for (const item of waitingFor(owner)) {
      if (item.refused) continue;
      try {
        const out = await request(item.method || "POST", item.path, item.body);
        drop(item.mark);
        sent++;
        onSent?.(item, out);
      } catch (err) {
        if (isNoSignal(err) || err.status >= 500 || err.status === 429 || err.status === 408) { patch(item.mark, { tries: (item.tries || 0) + 1 }); break; }
        if (err.status === 401) { signedOut = true; break; }
        patch(item.mark, { refused: err.message || "Coach couldn't keep it." });
      }
    }
  } finally { sending = false; }
  return { sent, signedOut };
}

/* Who is signed in, for the log to say whose it is: the app's trainer (`app:usr…`) and the person on /me (`me:cli…`),
   set by the on-going card's mounts (Shell.jsx, MePage.jsx) through LiveWorkout's `owner`. */
const owners = {};
export const setOwner = (self, id) => { owners[self ? "me" : "app"] = id ? `${self ? "me" : "app"}:${id}` : null; };
export const ownerOf = (self) => owners[self ? "me" : "app"] || null;
