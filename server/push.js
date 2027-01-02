import crypto from "node:crypto";
import webpush from "web-push";
import { all, get, run } from "./db.js";
import { messagesOff } from "./email.js";
import { newId } from "./ids.js";
import { heard } from "./health.js";

/**
 * Notifications on a phone or computer: web push (Glenn, 18 Oct 2026:
 * "Enable in-app push notifications here, put in the profile settings
 * somewhere for now"). Studio's (its server/push.js), cut to what Coach has
 * to tell: the same subscribe, look up, turn off and "Send a test", the same
 * check that the address is a push service's, the same handling of a device
 * that has gone, and the same switches.
 *
 * **What goes.** Chosen per device (`kinds`), as in Studio:
 *
 * - `client_message` — a client answered or wrote to the trainer in Messages
 *   (from Studio's client page, through the client link).
 *
 * - `client_pain` — a client logged their own session on /me (workout
 *   logging, phase 3) with pain of 4 or more, or pain on the same exercise
 *   two sessions running (Glenn, 3 Dec 2026: "Push notification + program").
 *
 * A Coach account's clients don't write in Messages (they read on
 * Trainability's client page), so only `client_pain` is theirs.
 *
 * **Off unless the keys are set.** VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY
 * (`npx web-push generate-vapid-keys`), with VAPID_SUBJECT, a mailto: or
 * https: address the push services can reach the sender at. Coach's own, not
 * Studio's: each app is its own site to a browser. Without them nothing is
 * sent and the account menu offers nothing. MESSAGES_OFF stops every push.
 *
 * **Only a push service is ever called.** The endpoint comes from the browser,
 * so it is checked against the push services' own hosts before it is stored —
 * otherwise "subscribe" would be a way to make this server post to any
 * address. PUSH_FAKE_ORIGIN adds one more, for tests: a fake push service on
 * this machine. Never set it on a host.
 */

/* Chrome and Edge's Android, Firefox, Safari (Apple), and Edge on Windows. */
const PUSH_HOSTS = [
  /(^|\.)fcm\.googleapis\.com$/i,
  /(^|\.)android\.googleapis\.com$/i,
  /(^|\.)push\.services\.mozilla\.com$/i,
  /(^|\.)push\.apple\.com$/i,
  /(^|\.)notify\.windows\.com$/i,
];

/* What each reads as where it is turned on. */
export const PUSH_KIND_WORDS = {
  client_message: { label: "Messages from clients", detail: "When a client writes to you in Messages: who, and the start of what they wrote." },
  client_pain: { label: "Pain in a client's own log", detail: "When a client logs pain of 4 or more out of 10 themselves, or pain on the same exercise twice running." },
  /* A client's own, on /me (review phase 6; Glenn, 26 Dec 2026: "Notifications"; Studio's member `chat`). */
  trainer_message: { label: "Messages from your trainer", detail: "When your trainer writes to you: who, and the start of what they wrote." },
  new_program: { label: "A new program", detail: "When your trainer gives you a new program." },
  /* A new client's first questions answered (first-questions.js; Ideas scout, 2 Jan 2027, idea 4). */
  client_answers: { label: "A client's first answers", detail: "When a client answers the questions you sent before they start, and whether they answered yes to a health question." },
  /* A permanent change asked for in a client's own log (Glenn, 31 Dec 2026). */
  client_change: { label: "Program changes clients ask for", detail: "When a client ticks a change in their own log as permanent, for you to approve, change or dismiss." },
  /* A suggested exercise decided (Glenn, 30 Dec 2026). */
  library_answer: { label: "Your library suggestions", detail: "When an exercise you suggested is added to the library, linked to one it has, or not added." },
  /* The business's own alerts, for the Primary Master (alerts.js; Glenn, 31 Dec 2026: "we need to add business alerts to coach"). */
  alerts: { label: "Business alerts", detail: "When something needs the business or a master: a trainer's credential has run out, a program is sent for the Program Store, a trainer asks to list." },
  /* A master's decision on a trainer's listing (store-review.js). */
  store_review: { label: "Your store listings", detail: "When a master lists your program on the Program Store, asks for changes, or lets you list." },
  /* A client got a program from the Program Store (store-sales.js, step 5). */
  store_bought: { label: "Programs your clients get from the store", detail: "When a client gets a program from the Program Store: it's in their programs as the current one, for you to look over." },
};

/** What a device may carry: a trainer's, whose clients all can write since phase 6, or a client's on /me (`isClient`). */
export const kindsFor = (user) => (user?.isClient ? ["trainer_message", "new_program"]
  : ["client_message", "client_pain", "client_change", "client_answers", "library_answer", "store_review", "store_bought", ...(user?.role === "master" ? ["alerts"] : [])]);
export const kindChoices = (user) => kindsFor(user).map(kind => ({ kind, ...PUSH_KIND_WORDS[kind] }));

export const pushConfigured = () =>
  !!(String(process.env.VAPID_PUBLIC_KEY || "").trim() && String(process.env.VAPID_PRIVATE_KEY || "").trim());
export const publicKey = () => (pushConfigured() ? String(process.env.VAPID_PUBLIC_KEY).trim() : null);

/* The sender's contact, which the push services read: the app's own address
   when nothing else is set, as long as it is https (they refuse anything else). */
function subject() {
  const set = String(process.env.VAPID_SUBJECT || "").trim();
  if (set) return set;
  const origin = String(process.env.APP_ORIGIN || "").trim();
  return /^https:\/\//i.test(origin) ? origin : "mailto:noreply@example.com";
}

const hashOf = (endpoint) => crypto.createHash("sha256").update(String(endpoint)).digest("hex");
const now = () => new Date().toISOString();
const failure = (status, code, message) => Object.assign(new Error(message), { status, code });

export function endpointAllowed(endpoint) {
  let url;
  try { url = new URL(String(endpoint || "")); } catch { return false; }
  const fake = String(process.env.PUSH_FAKE_ORIGIN || "").trim().replace(/\/$/, "");
  if (fake && url.origin === fake) return true;
  return url.protocol === "https:" && PUSH_HOSTS.some(re => re.test(url.hostname));
}

const kindsOf = (row) => String(row?.kinds || "").split(",").filter(Boolean);

/* What a device was turned off for. A device keeps the kinds unticked, not the ones ticked, so a kind added since it
   was turned on is on for it straight away (Glenn, 31 Dec 2026: "Yes", to new kinds such as Program changes clients
   ask for starting on). A row saved before that (kinds_off NULL) kept only its ticks: its offs are the kinds there
   were then (KINDS_BEFORE, both sides) that it hadn't ticked. */
const KINDS_BEFORE = ["client_message", "client_pain", "library_answer", "trainer_message", "new_program"];
const offOf = (row) => row?.kinds_off == null
  ? KINDS_BEFORE.filter(k => !kindsOf(row).includes(k))
  : String(row.kinds_off).split(",").filter(Boolean);
const carries = (row, kind) => !offOf(row).includes(kind);

/* What a person may ask for, from what they sent; everything theirs when nothing was said. */
function cleanKinds(user, kinds) {
  const allowed = kindsFor(user);
  if (kinds == null) return allowed;
  if (!Array.isArray(kinds)) throw failure(400, "push_kinds", "Say what this device should be told about.");
  if (kinds.some(k => !allowed.includes(k))) throw failure(400, "push_kinds", "That isn't something this device can be told about.");
  return allowed.filter(k => kinds.includes(k));
}

/**
 * Turn this device on for a trainer, or change what it carries. The browser's
 * `PushSubscription` as JSON: `{ endpoint, keys: { p256dh, auth } }`.
 */
export async function subscribe(user, { subscription, kinds, userAgent = null } = {}) {
  if (!pushConfigured()) throw failure(409, "push_off", "Notifications aren't set up on this server.");
  const endpoint = String(subscription?.endpoint || "");
  const p256dh = String(subscription?.keys?.p256dh || "");
  const auth = String(subscription?.keys?.auth || "");
  if (!endpoint || !p256dh || !auth || endpoint.length > 1024 || p256dh.length > 255 || auth.length > 255) {
    throw failure(400, "push_subscription", "That isn't a notification subscription this app can use.");
  }
  if (!endpointAllowed(endpoint)) throw failure(400, "push_endpoint", "That notification address isn't a push service's.");
  const chosen = cleanKinds(user, kinds);
  const off = kindsFor(user).filter(k => !chosen.includes(k)).join(",");
  const hash = hashOf(endpoint);
  const agent = userAgent ? String(userAgent).slice(0, 255) : null;
  const existing = await get(`SELECT endpoint_hash FROM coach_push_subscriptions WHERE endpoint_hash = ? AND user_id = ?`, [hash, user.id]);
  if (existing) {
    /* The browser may have renewed its keys; the newest are the ones that work. */
    await run(`UPDATE coach_push_subscriptions SET endpoint = ?, p256dh = ?, auth = ?, kinds = ?, kinds_off = ?, user_agent = ?, failures = 0, last_error = NULL
      WHERE endpoint_hash = ? AND user_id = ?`, [endpoint, p256dh, auth, chosen.join(","), off, agent, hash, user.id]);
  } else {
    await run(`INSERT INTO coach_push_subscriptions (endpoint_hash, user_id, endpoint, p256dh, auth, kinds, kinds_off, user_agent, created_at, failures)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`, [hash, user.id, endpoint, p256dh, auth, chosen.join(","), off, agent, now()]);
  }
  return { on: true, kinds: chosen };
}

/**
 * Turn this device off for a trainer. `others` is how many other people this
 * same browser still carries notifications for, so the page lets go of the
 * browser's own subscription only when nobody is left on it.
 */
export async function unsubscribe(user, endpoint) {
  const hash = hashOf(endpoint);
  await run(`DELETE FROM coach_push_subscriptions WHERE endpoint_hash = ? AND user_id = ?`, [hash, user.id]);
  const left = await get(`SELECT COUNT(*) AS n FROM coach_push_subscriptions WHERE endpoint_hash = ?`, [hash]);
  return { on: false, others: Number(left?.n || 0) };
}

/** Whether this device is on for a trainer, and with what. */
export async function lookup(user, endpoint) {
  const row = endpoint
    ? await get(`SELECT kinds, kinds_off FROM coach_push_subscriptions WHERE endpoint_hash = ? AND user_id = ?`, [hashOf(endpoint), user.id])
    : null;
  return row ? { on: true, kinds: kindsFor(user).filter(k => carries(row, k)) } : { on: false, kinds: [] };
}

/* Studio's deliver: encrypted and signed by web-push, then posted here so the
   timeout is ours. 404 and 410 are the push service saying this browser has
   gone, and the row goes with it; anything else is counted. */
async function deliver(row, payload) {
  let details;
  try {
    details = webpush.generateRequestDetails(
      { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
      JSON.stringify(payload),
      {
        vapidDetails: { subject: subject(), publicKey: process.env.VAPID_PUBLIC_KEY.trim(), privateKey: process.env.VAPID_PRIVATE_KEY.trim() },
        TTL: 24 * 60 * 60,
        urgency: payload.urgent ? "high" : "normal",
        ...(payload.tag ? { topic: String(payload.tag).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined } : {}),
      });
  } catch (err) {
    await noteFailure(row, `could not be prepared: ${err.message}`);
    return { sent: false, reason: err.message };
  }
  try {
    const res = await fetch(details.endpoint, { method: details.method, headers: details.headers, body: details.body, signal: AbortSignal.timeout(10_000) });
    if (res.ok) {
      heard("push", true);
      await run(`UPDATE coach_push_subscriptions SET last_ok_at = ?, failures = 0, last_error = NULL WHERE endpoint_hash = ? AND user_id = ?`, [now(), row.endpoint_hash, row.user_id]);
      return { sent: true };
    }
    if (res.status === 404 || res.status === 410) {
      await run(`DELETE FROM coach_push_subscriptions WHERE endpoint_hash = ? AND user_id = ?`, [row.endpoint_hash, row.user_id]);
      return { sent: false, gone: true, reason: `the push service says this device has gone (${res.status})` };
    }
    await noteFailure(row, `push service answered ${res.status}`);
    if (res.status >= 500 || res.status === 401 || res.status === 403) heard("push", false, `push service answered ${res.status}`);
    return { sent: false, reason: `push service answered ${res.status}` };
  } catch (err) {
    await noteFailure(row, err.message);
    return { sent: false, reason: err.message };
  }
}

async function noteFailure(row, reason) {
  await run(`UPDATE coach_push_subscriptions SET failures = failures + 1, last_error = ? WHERE endpoint_hash = ? AND user_id = ?`,
    [String(reason).slice(0, 255), row.endpoint_hash, row.user_id]);
}

/**
 * Every device of one trainer that carries `kind`. `payload` is what the
 * service worker shows: `{ title, body, url, tag }`, `url` being where a tap
 * opens. Never throws.
 */
export async function pushTo(userId, kind, payload) {
  try {
    if (!pushConfigured()) return { sent: 0, reason: "push not set up" };
    const rows = (await all(`SELECT * FROM coach_push_subscriptions WHERE user_id = ?`, [userId])).filter(r => carries(r, kind));
    if (!rows.length) return { sent: 0, reason: "no device" };
    if (messagesOff()) return { sent: 0, off: true, reason: "messages are off" };
    let sent = 0;
    const reasons = [];
    for (const row of rows) {
      const r = await deliver(row, payload);
      if (r.sent) sent++; else reasons.push(r.reason);
    }
    if (sent) await logPush(userId, kind, payload);
    return { sent, devices: rows.length, ...(sent ? {} : { reason: reasons[0] || "not sent" }) };
  } catch (err) {
    console.warn("Push failed:", err.message);
    return { sent: 0, reason: err.message };
  }
}

/*
 * The notifications an account was sent lately, for Notifications in the account menu (Studio's push-log.js; Glenn,
 * 25 Dec 2026, reviewing Getting around: "Notifications list"). One row a push that reached at least one of their
 * devices, not the test; 30 days, the last 20 shown; seen once the list is opened anywhere, so a push read on the phone
 * still counts on the computer until then.
 */
export const KEEP_DAYS = 30;
export const SHOWN = 20;
const since = (now = new Date()) => new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString();

/** Write one down. Never throws: the push has already gone. */
export async function logPush(userId, kind, payload) {
  try {
    await run(`INSERT INTO coach_push_log (id, user_id, kind, title, body, url, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [newId("notification"), userId, String(kind || "").slice(0, 64) || null, String(payload?.title || "").slice(0, 255),
        String(payload?.body || "").slice(0, 1000), payload?.url ? String(payload.url).slice(0, 512) : null, new Date().toISOString()]);
    await run(`DELETE FROM coach_push_log WHERE user_id = ? AND sent_at < ?`, [userId, since()]);
  } catch (err) {
    console.warn("Push not written down:", err.message);
  }
}

/** `{ items: [{ id, kind, title, body, url, at, seen }], unseen }`, newest first. */
export async function recentPushes(userId, { now = new Date() } = {}) {
  const rows = await all(
    `SELECT id, kind, title, body, url, sent_at, seen_at FROM coach_push_log WHERE user_id = ? AND sent_at >= ? ORDER BY sent_at DESC LIMIT ${SHOWN}`,
    [userId, since(now)]);
  const n = await get(`SELECT COUNT(*) AS n FROM coach_push_log WHERE user_id = ? AND sent_at >= ? AND seen_at IS NULL`, [userId, since(now)]);
  return {
    items: rows.map(r => ({ id: r.id, kind: r.kind || null, title: r.title, body: r.body, url: r.url, at: r.sent_at, seen: !!r.seen_at })),
    unseen: Number(n?.n || 0),
  };
}

/** The list opened: every one of theirs is seen. */
export async function markPushesSeen(userId) {
  await run(`UPDATE coach_push_log SET seen_at = ? WHERE user_id = ? AND seen_at IS NULL`, [new Date().toISOString(), userId]);
  return { unseen: 0 };
}

/** "Send a test": one notification to this device only, so it can be seen to arrive. */
export async function pushTest(user, endpoint) {
  if (!pushConfigured()) throw failure(409, "push_off", "Notifications aren't set up on this server.");
  const row = endpoint ? await get(`SELECT * FROM coach_push_subscriptions WHERE endpoint_hash = ? AND user_id = ?`, [hashOf(endpoint), user.id]) : null;
  if (!row) throw failure(404, "push_not_on", "Notifications aren't on for this device.");
  if (messagesOff()) return { sent: false, off: true, reason: "messages are off" };
  return deliver(row, { title: "Notifications are on", body: "This is how news from Coach will look on this device.", url: "/", tag: "test" });
}
