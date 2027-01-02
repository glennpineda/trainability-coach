import crypto from "node:crypto";
import fs from "node:fs/promises";
import { constants as FS } from "node:fs";
import path from "node:path";
import { get, dialect } from "./db.js";
import { getSetting, setSetting } from "./settings.js";

/**
 * Everything Coach depends on, in one answer: Studio's server/health.js (its "is everything working — hosting,
 * database and email to all outside services", 28 Sep 2026 there), for Coach (Glenn, 27 Dec 2026: "Something that
 * checked everything like Studio does?", then "All of it").
 *
 * Each area says `ok` and, where it applies, `used: false` for a service this copy of Coach doesn't use (Billy with
 * no key, texts with no provider): not used is not broken, and is left out of the verdict. The full answer is for the
 * Primary Master (Installation › System health); `/api/health/all` sends only the yes and no, since anybody can ask.
 *
 * **Recorded, never probed** (Studio's rule): whether email works is read from the last send Coach made, not by
 * sending one; Stripe, Billy, notifications and Studio the same, from the last time Coach used them. A public address
 * that called outside services on every request would cost money and could be used to make it do so. The database
 * and the files folder are the only things asked directly: they are ours, and asking is free.
 */

/* Room the files folder needs to be sure of: photos and books with margin. */
export const DISK_LOW_BYTES = 500 * 1024 * 1024;
/* A watcher on another server that hasn't asked in this long has stopped, or was never set up (Studio's number). */
export const WATCHER_LIMIT_MS = 3 * 3600 * 1000;
const WATCHED = "health:watched-at";
const WATCHER_KEY_HASH = "health:watcher-key-hash";
const heardKey = (what) => `heard:${what}`;

async function readJson(key) {
  try { return JSON.parse((await getSetting(key)) || "{}") || {}; } catch { return {}; }
}

/*
 * A thing worked or didn't, kept as the latest word. A success is written at most once a minute for each thing, so a
 * busy hour of emails isn't a database write each; a failure always is, with its reason. Never throws, and never
 * waited for by the send it describes.
 */
const okNoted = new Map();
export async function noteHeard(what, ok, reason = null, now = new Date()) {
  try {
    if (ok) {
      if (now.getTime() - (okNoted.get(what) || 0) < 60000) return;
      okNoted.set(what, now.getTime());
    } else okNoted.delete(what);
    const note = await readJson(heardKey(what));
    const at = now.toISOString();
    if (ok) note.okAt = at; else { note.failedAt = at; note.reason = String(reason || "").slice(0, 160) || null; }
    await setSetting(heardKey(what), JSON.stringify(note));
  } catch { /* a note is never a reason for the thing itself to fail */ }
}
/** For the sends: noted without waiting, so a slow database never slows an email. */
export const heard = (what, ok, reason) => { noteHeard(what, ok, reason).catch(() => {}); };

async function lastWord(what) {
  const n = await readJson(heardKey(what));
  const failingNow = !!n.failedAt && (!n.okAt || n.failedAt > n.okAt);
  return { lastOkAt: n.okAt || null, lastFailedAt: n.failedAt || null, reason: failingNow ? n.reason || null : null, failingNow };
}

/* ------------------------------------------------------------------ the watcher

   Studio's (Run 33, P-8): without a key, any call to /api/health/all counts as the watcher; once the Primary Master
   makes one, only a call carrying ?key= counts. Kept as its SHA-256 only, shown once. */
const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest();
let watchedNoted = 0;
export async function noteWatched(now = Date.now()) {
  if (now - watchedNoted < 60000) return;
  watchedNoted = now;
  try { await setSetting(WATCHED, new Date(now).toISOString()); } catch { /* never the reason a health check fails */ }
}
export async function watcherCall(given) {
  const stored = await getSetting(WATCHER_KEY_HASH).catch(() => null);
  if (!stored) return true;
  if (typeof given !== "string" || !given) return false;
  const want = Buffer.from(stored, "hex");
  return want.length === 32 && crypto.timingSafeEqual(sha256(given), want);
}
export async function makeWatcherKey() {
  const key = crypto.randomBytes(32).toString("base64url");
  await setSetting(WATCHER_KEY_HASH, sha256(key).toString("hex"));
  watchedNoted = 0;
  return key;
}
export async function removeWatcherKey() {
  await setSetting(WATCHER_KEY_HASH, "");
  watchedNoted = 0;
}
async function watcherState(now = Date.now()) {
  const at = await getSetting(WATCHED).catch(() => null);
  const keyed = !!await getSetting(WATCHER_KEY_HASH).catch(() => null);
  return { lastAt: at || null, fresh: !!at && now - Date.parse(at) <= WATCHER_LIMIT_MS, keyed };
}

/* ------------------------------------------------------------------ the answer */

/**
 * `uses` says what this copy is set up with, from index.js (so this file reads no secrets): { email, emailOff, texts,
 * payouts, billy, push, studio, filesDir, filesUnusable, garmin: { keys, pushToken } }. Garmin (garmin.js): red when its keys
 * are set without a push token (what the watches send would be refused), and when it was last heard from.
 */
export async function systemHealth({ now = new Date(), version = null, codename = null, uses = {} } = {}) {
  const areas = {};

  /* Hosting: the process, and room where the files are kept. */
  const mem = process.memoryUsage();
  let diskFree = null;
  try { const st = await fs.statfs(uses.filesDir || process.cwd()).catch(() => fs.statfs(process.cwd())); diskFree = Number(st.bavail) * Number(st.bsize); }
  catch { /* said as unknown */ }
  areas.hosting = {
    ok: diskFree == null || diskFree > DISK_LOW_BYTES,
    uptimeSeconds: Math.round(process.uptime()), node: process.version,
    memoryMb: Math.round(mem.rss / 1048576), diskFreeMb: diskFree == null ? null : Math.round(diskFree / 1048576),
  };

  /* Database: asked, and timed. Nothing else can be read without it. */
  const started = Date.now();
  try {
    await get(`SELECT 1 AS one`);
    areas.database = { ok: true, dialect: dialect(), ms: Date.now() - started };
  } catch (err) {
    areas.database = { ok: false, dialect: dialect(), error: String(err.message || err).slice(0, 160) };
    return { ok: false, checkedAt: now.toISOString(), version, codename, areas };
  }

  /* The files folder (durable-home.js): photos, books, attachments. Made when the first file is saved, so it is the
     folder, or the nearest folder above it that is there, that has to take a write. A folder named on Installation
     that can't be written to (`unusable`) is red too. */
  areas.files = { ok: true, folder: uses.filesDir || null, made: false };
  try {
    let at = path.resolve(uses.filesDir || process.cwd());
    for (;;) {
      try { await fs.access(at); break; } catch { const up = path.dirname(at); if (up === at) break; at = up; }
    }
    areas.files.made = at === path.resolve(uses.filesDir || process.cwd());
    await fs.access(at, FS.W_OK);
  } catch (err) { areas.files = { ...areas.files, ok: false, error: String(err.code || err.message || err).slice(0, 160) }; }
  if (uses.filesUnusable) areas.files = { ...areas.files, ok: false, unusable: uses.filesUnusable };

  /* Email: needed by everybody (a forgotten password, a client's sign-in code), so not set up is red, as Studio's. */
  const email = await lastWord("email");
  areas.email = { ok: !!uses.email && !uses.emailOff && !email.failingNow, configured: !!uses.email, off: !!uses.emailOff, ...email };
  const texts = await lastWord("texts");
  areas.texts = { ok: !texts.failingNow, used: !!uses.texts, off: !!uses.emailOff, ...texts };
  const stripe = await lastWord("stripe");
  areas.payouts = { ok: !stripe.failingNow, used: !!uses.payouts, ...stripe };
  const billy = await lastWord("billy");
  areas.billy = { ok: !billy.failingNow, used: !!uses.billy, ...billy };
  const push = await lastWord("push");
  areas.notifications = { ok: !push.failingNow, used: !!uses.push, ...push };
  const garmin = await lastWord("garmin");
  const g = uses.garmin || {};
  areas.garmin = { ok: !g.keys || !!g.pushToken, used: !!(g.keys || g.pushToken), keys: !!g.keys, pushToken: !!g.pushToken, ...garmin };
  const studio = await lastWord("studio");
  areas.studio = { ok: !studio.failingNow, used: !!uses.studio, origin: uses.studio || null, ...studio };

  /* Somebody watching from outside: amber when nobody has asked for a while, never red. */
  const watcher = await watcherState(now.getTime());
  areas.watcher = { ok: true, warn: !watcher.fresh, ...watcher };

  const ok = Object.values(areas).every(a => a.used === false || a.ok);
  return { ok, checkedAt: now.toISOString(), version, codename, areas };
}

/** The yes and no only, for anybody (Studio's publicHealth). */
export function publicHealth(h) {
  const out = { ok: h.ok, checkedAt: h.checkedAt, version: h.version, codename: h.codename };
  for (const [name, a] of Object.entries(h.areas)) out[name] = a.used === false ? "not used" : a.ok;
  return out;
}
