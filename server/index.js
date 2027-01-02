import express from "express";
import * as storeSales from "./store-sales.js";
import * as studio2 from "./restore/studio2.js";
import * as studio2Clients from "./restore/studio2-clients.js";
import * as restoreStep from "./restore/pending.js";
import { timeCheck, setsToCut } from "../src/lib/time-fit.js";
import { minutesBetween as minutesApart } from "../src/lib/workout-log.js";
import * as programHistory from "./program-history.js";
import crypto from "node:crypto";
import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as billy from "./billy.js";
import * as db from "./db.js";
import * as equipment from "./equipment.js";
import * as limitations from "./limitations.js";
import * as library from "./library.js";
import * as reviews from "./reviews.js";
import * as store from "./iq-store.js";
import * as edit from "./iq-edit.js";
import * as principles from "./principles.js";
import * as books from "./books.js";
import * as trainerSettings from "./trainer-settings.js";
import * as programs from "./programs.js";
import * as storeListing from "./store-listing.js";
import * as storeProfile from "./store-profile.js";
import * as storeCredentials from "./store-credentials.js";
import * as storeReview from "./store-review.js";
import * as storeShop from "./store-shop.js";
import { storeOpen, setStoreOpen } from "./store-open.js";
import * as taste from "./taste.js";
import * as payouts from "./payouts.js";
import * as w8ben from "./w8ben.js";
import * as accounts from "./accounts.js";
import * as studioLink from "./studio-link.js";
import * as handover from "./studio-handover.js";
import * as passkeys from "./passkeys.js";
import * as coachClients from "./coach-clients.js";
import * as trainerSummary from "./trainer-summary.js";
import * as goals from "./goals.js";
import * as goalsLib from "../src/lib/goals.js";
import * as today from "./today.js";
import * as messages from "./messages.js";
import * as billyQuestions from "./billy-questions.js";
import * as push from "./push.js";
import * as measurements from "./measurements.js";
import * as nutrition from "./nutrition.js";
import * as firstQuestions from "./first-questions.js";
import * as checkins from "./checkins.js";
import * as programImport from "./program-import.js";
import * as messageDraft from "./message-draft.js";
import { soreLine } from "../src/lib/checkin.js";
import * as fitnessTests from "./fitness-tests.js";
import * as workoutLogs from "./workout-logs.js";
import * as progressOf from "./progress.js";
import * as portal from "./client-portal.js";
import { entryText, changeText, painText, detailsWords, doneExerciseId, doneExerciseName } from "../src/lib/workout-log.js";
import * as numbers from "../src/lib/numbers.js";
import * as progressPhotos from "./progress-photos.js";
import { previousOf, rowsOf, heightBy } from "../src/lib/measures.js";

/* "female" or "male" from Studio's gender, or null (the Navy body-fat estimate needs it). */
const sexOf = (client) => ({ female: "female", male: "male" })[String(client?.gender || "").toLowerCase()] || null;
import { seriesOf, titleOf, describe as describeTest, changeOf as changeOfTest } from "../src/lib/fitness-tests.js";
import { oneRmText } from "../src/lib/one-rm.js";
import { newId, isId } from "./ids.js";
import * as studioNumbers from "./studio-numbers.js";
import * as sessionNumbers from "../src/lib/session-numbers.js";
import { chooseStorage, refreshStorage, storageState, filesDir } from "./durable-home.js";
import * as health from "./health.js";
import * as equipmentPhotos from "./equipment-photos.js";
import * as oura from "./oura.js";
import * as trackers from "./trackers.js";
import * as garmin from "./garmin.js";
import { TRACKERS } from "../src/lib/trackers.js";
import * as ouraWords from "../src/lib/oura.js";
import * as liftChecks from "./lift-checks.js";
import * as invitations from "./invitations.js";
import { EMAIL_CONFIGURED, messagesOff } from "./email.js";
import { SMS_CONFIGURED } from "./sms.js";
import { FLAGS, JOINTS, LEVELS } from "./coach-iq.js";
import { jsonGzip } from "./json-gzip.js";

/**
 * Coach's server: the built page, and a relay to Studio for signing in and
 * for the signed-in trainer's clients.
 *
 * Coach keeps no accounts and no clients. Every Trainability account lives in
 * Studio's database, so the five sign-in routes below are passed through to
 * Studio's API as they are, and the same email and password work in both
 * apps. The client list is read from Studio too (/api/clients below).
 *
 * Relayed rather than called from the browser, so Coach can run as its own
 * app on its own domain without Studio having to allow it cross-origin. The
 * session cookie Studio sets comes back through here and is stored by the
 * browser against Coach's own domain: a Coach sign-in is a real Studio
 * session, just held separately from the one in Studio's tab.
 */

/* server/.env, for local runs — the same place Studio keeps its own. Built
   into Node, read by this file's location rather than the working directory,
   and it never overrides a variable the host has already set, so Airo's
   settings win. */
try { process.loadEnvFile(path.join(path.dirname(fileURLToPath(import.meta.url)), ".env")); } catch { /* no server/.env: the host's environment only */ }

const PORT = Number(process.env.PORT || 4800);
/* Studio's public address, e.g. https://trainabilitystudio.com. In development
   Studio's API runs on 4242 (`npm run server` in TrainabilityWeb3). */
const STUDIO_ORIGIN = (process.env.STUDIO_ORIGIN || "http://localhost:4242").replace(/\/+$/, "");
const SESSION_COOKIE = "ts_session";

/* Which version this is, from the same package.json the page is built from,
   so the page and its host cannot disagree. Never a reason not to start. */
const PKG = (() => { try { return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")); } catch { return {}; } })();

const app = express();
app.disable("x-powered-by");
/* One proxy in front on the host, so req.ip is the visitor rather than it. */
app.set("trust proxy", Number(process.env.TRUST_PROXY || 0) || false);
/* Stripe's webhooks (payouts.js), read raw: the signature is over the exact
   bytes sent, so they come before any JSON parsing. Snapshot events
   (account.updated) at one address, v2 thin events (v2.core.account…) at the
   other, each set up in Stripe's dashboard; either way the account is read
   again from Stripe. Never signed in: the signature is the proof. */
const stripeHook = (read) => async (req, res) => {
  let accountId;
  try { accountId = read(req.body, req.get("stripe-signature")); } catch (err) {
    if (err.code === "payouts_off") return res.status(503).json({ error: err.message, code: err.code });
    return res.status(400).json({ error: "That isn't a webhook from Stripe.", code: "bad_signature" });
  }
  try {
    if (accountId?.type) await storeSales.fromStripe(accountId.type, accountId.object);
    else if (accountId) await payouts.accountChanged(accountId);
  } catch (err) {
    console.error(`A Stripe webhook for ${accountId} couldn't be followed: ${err.message}`);
    return res.status(500).json({ error: "Try again", code: "failed" });
  }
  res.json({ received: true });
};
app.post("/api/stripe/webhook", express.raw({ type: "*/*", limit: "1mb" }), stripeHook(payouts.readSnapshot));
app.post("/api/stripe/events", express.raw({ type: "*/*", limit: "1mb" }), stripeHook(payouts.readThin));
/* Billy's questions carry a photo or a PDF, base64 inside the JSON, so his
   route takes up to 32 MB (Claude's own limit for one request); everything
   else stays small. The first parser to read a body marks it read, so the
   small one leaves his alone. */
app.use("/api/assistant", express.json({ limit: "32mb" }));
/* A video's still, taken in the browser, comes with the end of its upload. */
app.use("/api/attachments", express.json({ limit: "1mb" }));
/* A set of progress photos: four pictures, shrunk in the browser to 3 MB at most each, and their small copies. */
app.use(/^\/api\/clients\/[^/]+\/progress-photos$/, express.json({ limit: "20mb" }));
/* A Store listing's cover and its square, or one more picture, made smaller in the browser first (store-listing.js). */
app.use(/^\/api\/programs\/[^/]+\/store\/(cover|pictures)$/, express.json({ limit: "4mb" }));
app.use("/api/store-profile/photo", express.json({ limit: "1mb" }));
/* A lift check's stills: twelve JPEGs at most, each under half a megabyte (server/lift-checks.js). */
app.use(/^\/api\/clients\/[^/]+\/lift-checks$/, express.json({ limit: "10mb" }));
/* Photos of a place, to read its equipment from (equipment-photos.js): up to 6, made smaller by the page first. */
app.use(/^\/api\/equipment\/from-photos$/, express.json({ limit: "20mb" }));
/* Glenn's client programs from Studio 2, the whole file to check (about 0.9 MB), one person's to bring in, the other
   trainers' programs and his own old store listings. */
app.use(/^\/api\/restore\/studio2-clients(\/person|\/others|\/own-listings|\/own-measurements)?$/, express.json({ limit: "4mb" }));
/* What a Garmin pushes (garmin.js): a day of heart rate for several people at once. Answered before it is read. */
app.post(/^\/api\/garmin\/push\/[^/]+$/, (req, res, next) => {
  if (!garmin.pushAllowed(req.path.split("/").pop())) { req.resume(); return res.status(404).json({ error: "Not found", code: "not_found" }); }
  next();
}, express.json({ limit: "25mb" }), (req, res) => {
  res.status(200).end();
  health.heard("garmin", true);
  garmin.receive(req.body).then(n => { if (n) console.log(`Garmin: kept ${n} summaries`); })
    .catch(err => console.error(`Garmin push failed: ${err.message}`));
});
app.use("/api", express.json({ limit: "20kb" }));
/* Big answers gzipped, as Studio's are (json-gzip.js; Run 1, O-7): the
   library's export, Review's principles and a conversation with pictures
   run to tens or hundreds of kilobytes. */
app.use("/api", jsonGzip());

/* The quick check (Studio's /api/health): the database asked, not assumed (Studio, 28 Sep 2026: the process answering
   while its database doesn't is the outage this line used to call ok), so a dead database is a 503. */
app.get("/api/health", async (_req, res) => {
  const base = { app: "coach", version: PKG.version || "unknown", ...(PKG.codename ? { codename: PKG.codename } : {}), node: process.versions.node, studio: STUDIO_ORIGIN, database: db.dialect() };
  try { await db.get(`SELECT 1 AS one`); } catch {
    return res.status(503).json({ ok: false, ...base, databaseReachable: false });
  }
  res.json({ ok: true, ...base, ...(messagesOff() ? { messages: "off" } : {}), ...(payouts.payoutsConfigured() ? {} : { payouts: "off" }) });
});

/*
 * Everything Coach depends on (server/health.js; Glenn, 27 Dec 2026: "Something that checked everything like Studio
 * does?"), Studio's /api/health/all: yes or no for each, for a monitor on another server, so no sign-in and nothing
 * but the verdicts. 503 when anything is wrong, so a monitor reading only the status code still works. Kept for half
 * a minute, so a stranger calling it in a loop costs one look a half-minute.
 */
const healthUses = () => ({
  email: EMAIL_CONFIGURED(), emailOff: messagesOff(), texts: SMS_CONFIGURED(), payouts: payouts.payoutsConfigured(),
  billy: billy.configured(), push: push.pushConfigured(), studio: STUDIO_ORIGIN || null, garmin: garmin.setUp(), filesDir: filesDir(), filesUnusable: storageState().unusable,
});
const systemHealthNow = () => health.systemHealth({ version: PKG.version || null, codename: PKG.codename || null, uses: healthUses() });
let healthAllMemo = null;
app.get("/api/health/all", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (await health.watcherCall(req.query.key)) await health.noteWatched();
    if (!healthAllMemo || Date.now() - healthAllMemo.at > 30000) healthAllMemo = { at: Date.now(), body: health.publicHealth(await systemHealthNow()) };
    res.status(healthAllMemo.body.ok ? 200 : 503).json(healthAllMemo.body);
  } catch {
    res.status(503).json({ ok: false, version: PKG.version || null });
  }
});

/*
 * One request to Studio's API for the signed-in trainer, with the key Studio
 * gave their Coach account when they linked it (studio-link.js; 25 Dec 2026),
 * and the visitor's address. Studio answers only the routes it lets Coach use
 * (its coach-link.js ALLOWED), by its own rules for that person. Not linked,
 * or a key Studio no longer takes (unlinked from Studio's Profile, which ends
 * it there), answers "not_linked" here, and the key is forgotten, so the page
 * asks them to link again.
 */
const notLinked = () => new Response(JSON.stringify({ error: "Link your Trainability account to see this.", code: "not_linked" }),
  { status: 409, headers: { "Content-Type": "application/json" } });
async function studio(req, route, { method = "GET", body } = {}) {
  /* A change at Studio: this request's remembered client list is out of
     date (clientsFromStudio, below). */
  if (method !== "GET") req._clients = null;
  const account = await coachAccount(req);
  if (method !== "GET" && account) studioClientsShared.delete(account.id);
  const key = account ? studioLink.open(account.studio_key) : "";
  if (!key) return notLinked();
  const began = Date.now();
  const r = await fetch(`${STUDIO_ORIGIN}/api${route}`, {
    method,
    headers: {
      ...(method === "GET" ? {} : { "Content-Type": "application/json" }),
      Authorization: `Bearer ${key}`,
      "User-Agent": req.headers["user-agent"] || "Trainability Coach",
      "X-Forwarded-For": req.ip,
    },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  }).catch((err) => { health.heard("studio", false, err.name === "TimeoutError" ? "Studio didn't answer in 15 seconds" : err.message); throw err; });
  /* A slow answer in the log, by route only, to find what keeps a screen waiting (28 Dec 2026, At a glance). */
  const took = Date.now() - began;
  if (took > 1500) console.log(`Studio took ${(took / 1000).toFixed(1)} s for ${method} ${route.split("?")[0]}`);
  /* Whether Studio answers, for System health: its own failure is its latest word, anything else that it does. */
  health.heard("studio", r.status < 500, r.status >= 500 ? `Studio answered ${r.status}` : null);
  if (r.status === 401) {
    r.body?.cancel();
    await studioLink.forgetKey(account.id);
    console.warn(`Studio refused the key of ${account.id}: forgotten, to be linked again.`);
    return notLinked();
  }
  return r;
}

const unreachable = (res, what, err) => {
  console.error(`Studio relay failed for ${what}: ${err.message}`);
  res.status(502).json({ error: "Couldn't reach Trainability. Try again in a minute.", code: "studio_unreachable" });
};

/**
 * The signed-in trainer's own clients, read from Studio each time it is asked.
 *
 * Coach keeps no copy, so there is nothing to fall out of step: a client added
 * or archived in Studio shows here on the next load. Studio's /api/clients
 * already limits the list to what this account may see; a master or admin is
 * also sent the clients of everybody they manage, so the list is cut here to
 * the people on this account's own list. And only what Coach shows goes to the
 * browser: no card, notes, address or message settings.
 */
/* Studio's answer when it was not a yes, kept to be passed on as it is. */
class StudioRefused extends Error {
  constructor(status, body) { super(`Studio answered ${status}`); this.status = status; this.body = body; }
}

/* A cookie of the browser's, by name. */
function cookieOf(req, name) {
  const hit = String(req.headers.cookie || "").split(";").map(s => s.trim()).find(s => s.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : "";
}

/* The Coach account signed in on this request (accounts.js), or null. Read
   once a request, however many routes and calls to Studio ask. */
function coachAccount(req) {
  const token = cookieOf(req, accounts.COOKIE);
  if (!token) return Promise.resolve(null);
  req._account ||= accounts.accountOfSession(token).catch(err => { req._account = null; throw err; });
  return req._account;
}

/* Who is signed in: their Coach account (its session cookie, checked here).
   Since 25 Dec 2026 nobody is signed in through Studio. */
/* Asked once per request, however many routes and checks ask it (Run 1, O-3). */
function signedIn(req) {
  req._who ||= whoIsSignedIn(req).catch(err => { req._who = null; throw err; });
  return req._who;
}
async function whoIsSignedIn(req) {
  const own = await coachAccount(req);
  if (!own) throw new StudioRefused(401, JSON.stringify({ error: "Not signed in", code: "unauthenticated" }));
  const user = accounts.asUser(own);
  if (user?.mustChangePassword) throw PASSWORD_CHANGE_REQUIRED();
  return user;
}

/* Signed in with a temporary password: choose your own before anything else
   (Studio's gate, its server/index.js, "PASSWORD_CHANGE_OPEN"; Run 1, B-1).
   The Set a new password screen is only what the browser draws, so without
   this every route answered as normal to whoever held the emailed password.
   Every route that asks who is signed in goes through signedIn, above, and is
   refused there; the three the screen itself needs (/auth/me, /auth/password,
   /auth/logout) never ask it. A Coach account's own Accessibility, wide screen
   and link routes are refused where they read the account; a Trainability
   trainer's go on to Studio, which refuses them itself. */
const PASSWORD_CHANGE_REQUIRED = () => new StudioRefused(403, JSON.stringify({
  error: "Choose a new password before doing anything else.",
  code: "password_change_required",
}));
const mustChoose = (res, account) => {
  if (!Number(account?.must_change_password)) return false;
  const err = PASSWORD_CHANGE_REQUIRED();
  res.status(err.status).type("application/json").send(err.body);
  return true;
};

/**
 * The signed-in trainer's own clients, read from Studio each time it is asked.
 *
 * Coach keeps no copy, so there is nothing to fall out of step: a client added
 * or archived in Studio shows here on the next load. Studio's /api/clients
 * already limits the list to what this account may see; a master or admin is
 * also sent the clients of everybody they manage, so the list is cut here to
 * the people on this account's own list. And only what Coach shows goes on:
 * no card, notes, address or message settings, to the browser or to Billy.
 */
async function myClients(req, user) {
  return withOwnEvery(await withLastMeasured(await clientsFromStudio(req, user)), user);
}
/* Each client's own Measurements every where the trainer set one (trainer-settings.js; 27 Dec 2026): `measureEvery`
   on the client, which the Clients list and At a glance use ahead of the trainer's own. */
async function withOwnEvery(clients, user) {
  if (!clients.length) return clients;
  const own = await trainerSettings.clientMeasureEvery(user.id);
  /* And the reminders muted for them (28 Dec 2026): `muted`, the kinds, on the client. */
  const muted = await trainerSettings.clientMuted(user.id);
  return own.size || muted.size ? clients.map(c => ({ ...c, ...(own.has(c.id) ? { measureEvery: own.get(c.id) } : {}), ...(muted.has(c.id) ? { muted: muted.get(c.id) } : {}) })) : clients;
}

/* Each client's last day measured (server/measurements.js), for the Clients
   list to say when measurements are due (Glenn, 19 Oct 2026). One question
   for the whole list. */
async function withLastMeasured(clients) {
  if (!clients.length) return clients;
  const last = new Map((await db.all(`SELECT client_id, MAX(taken_on) AS last FROM coach_measurements WHERE client_id IN (${clients.map(() => "?").join(",")}) GROUP BY client_id`,
    clients.map(c => c.id))).map(r => [r.client_id, r.last]));
  /* And their last fitness test, for Tests due (Retest every; 28 Dec 2026). */
  const tested = new Map((await db.all(`SELECT client_id, MAX(taken_on) AS last FROM coach_fitness_tests WHERE client_id IN (${clients.map(() => "?").join(",")}) GROUP BY client_id`,
    clients.map(c => c.id))).map(r => [r.client_id, r.last]));
  /* And their last session logged in Coach, by anyone, for Gone quiet on At a glance (Ideas scout idea 4). */
  const logged = new Map((await db.all(`SELECT client_id, MAX(done_on) AS last FROM coach_workout_logs WHERE client_id IN (${clients.map(() => "?").join(",")}) GROUP BY client_id`,
    clients.map(c => c.id))).map(r => [r.client_id, r.last]));
  return clients.map(c => ({ ...c, lastMeasuredOn: last.get(c.id) || null, lastTestedOn: tested.get(c.id) || null, lastLoggedOn: logged.get(c.id) || null }));
}

/* Asked of Studio once per request (Run 1, O-3): adding a client asked six
   times, an ownership check and the route behind it twice. Any change sent to
   Studio in the same request forgets it (studio(), above), so a list read
   after adding or archiving is Studio's new one. */
function clientsFromStudio(req, user) {
  req._clients ||= readClients(req, user).catch(err => { req._clients = null; throw err; });
  return req._clients;
}
async function readClients(req, user) {
  /* A Coach account's clients are kept in Coach (coach-clients.js), in the
     same shape. */
  if (user?.coachAccount) return coachClients.clientsOf(user.id);
  const clients = await studioListShared(req, user);
  /* The key refused just now (unlinked at Studio): what Coach keeps, as for
     an account not linked; the next page asks them to link again. */
  if (!clients) return coachClients.clientsOf(user.id);
  /* Everybody Studio shows this account, by id, for Today to name somebody
     booked with them who isn't on their own list (Run 1, B-18). */
  req._names = new Map(clients.filter(c => c.id).map(c => [c.id, { firstName: c.firstName || "", lastName: c.lastName || "" }]));
  /* A linked Coach account's clients not yet moved into Studio (stage
     three) are still theirs, kept here: listed with the rest. */
  const kept = await coachClients.clientsOf(user.id);
  return [...studioShape(clients, user), ...kept].sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
}

/*
 * Studio's client list for an account, shared for 30 seconds by every request and asked once when several ask at the
 * same moment (Glenn, 28 Dec 2026, a recording of At a glance taking about five seconds: "This takes a while to load,
 * can we optimize this"): opening Coach asked Studio for the whole list four times at once (the Clients list,
 * the programs, their own record, the unread messages count). Any change Coach sends Studio forgets it (studio(), above); a change made in Studio
 * itself shows within 30 seconds. null: the key was refused (409).
 */
const STUDIO_CLIENTS_MS = 30 * 1000;
const studioClientsShared = new Map();
async function studioListShared(req, user) {
  const account = await coachAccount(req);
  const id = account?.id || user.id;
  const had = studioClientsShared.get(id);
  if (had && had.at > Date.now() - STUDIO_CLIENTS_MS) return had.clients;
  const asking = (async () => {
    const r = await studio(req, "/clients");
    if (r.status === 409) return null;
    if (!r.ok) throw new StudioRefused(r.status, await r.text());
    return (await r.json()).clients || [];
  })();
  studioClientsShared.set(id, { at: Date.now(), clients: asking });
  try {
    const clients = await asking;
    if (clients === null) studioClientsShared.delete(id);
    return clients;
  } catch (err) { studioClientsShared.delete(id); throw err; }
}

/* Studio's clients, cut to this account's own list and to what Coach shows. */
function studioShape(clients, user) {
  return clients
    .filter(c => !c.bookingOnly && !c.deskOnly && (c.trainerIds || []).includes(user.id))
    .map(c => ({
      id: c.id,
      firstName: c.firstName || "",
      lastName: c.lastName || "",
      email: c.email || "",
      phone: c.phone || "",
      pronouns: c.pronouns || "",
      gender: c.gender || "",
      dateOfBirth: c.dateOfBirth || "",
      /* Studio's own field (its people.js clientRow), changed through its PATCH. */
      emergencyContact: c.emergencyContact || "",
      /* The day they joined this trainer's list, not the day the record
         was made: somebody handed on from a colleague is new here. */
      since: c.linkedAt?.[user.id] || c.createdAt || "",
      lastSessionOn: c.lastSessionOn || null,
      latestSessionOn: c.latestSessionOn || null,
      /* Studio's link to their photo (/api/photos/client/<id>?v=…), which
         Coach answers by asking Studio (the photo route below). */
      photoUrl: c.photoUrl || null,
      archived: (c.archivedBy || []).includes(user.id),
      /* Their gym in Studio: their home gym, else a membership still going
         (Studio's homePlaceId and placeIds), for where a program is done. */
      studioPlaceId: c.homePlaceId || (c.placeIds || []).find(p => !(c.archivedPlaceIds || []).includes(p)) || null,
      /* Other trainers they are still training with. */
      sharedWith: (c.trainerIds || []).filter(t => t !== user.id && !(c.archivedBy || []).includes(t)).length,
    }));
}

app.get("/api/clients", async (req, res) => {
  try {
    const user = await signedIn(req);
    const clients = await myClients(req, user);
    /* Each one's next session, for the row's second line and the Needs doing
       first order (today.js nextOf): read with the list, and left out, not
       failed, when the schedule can't be read. Only with a schedule. */
    let next = null;
    if (!user.coachAccount) {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || "")) ? String(req.query.date) : new Date().toISOString().slice(0, 10);
      try {
        const r = await studio(req, "/appointments");
        if (r.ok) next = today.nextOf({ today: date, trainerId: user.id, appointments: (await r.json()).appointments || [] });
      } catch (err) { console.warn("The schedule couldn't be read for the Clients list:", err.message); }
    }
    res.set("Cache-Control", "private, no-store");
    /* toMove: how many are a linked Coach account's, still kept here, for
       the Clients page to offer moving them into Studio. */
    /* A yes on the first questions' health questions, not yet noted (first-questions.js), for At a glance. */
    const yes = await firstQuestions.yesToNote(clients.map(c => c.id));
    const shown = clients.map(c => ({ ...c, ...(next ? { next: next[c.id] || null } : {}), ...(yes.has(c.id) ? { healthYes: yes.get(c.id) } : {}) }));
    res.json({ clients: shown, schedule: !!next,
      ...(user.coachAccount ? {} : { toMove: (await coachClients.rowsOf(user.id)).length }) });
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    unreachable(res, "GET /clients", err);
  }
});

/* A client added in Studio, the way Studio's Add client does it (see POST
   /api/clients): { done, clientId }, or { status, refused } with Studio's
   words. Studio's own refusals are thrown as StudioRefused. */
async function studioAdd(req, user, f) {
  const ask = async (route, body) => {
    const r = await studio(req, route, { method: "POST", body });
    if (!r.ok) throw new StudioRefused(r.status, await r.text());
    return r.json();
  };
  /* Linking somebody already there by the email alone: Add client's "Link to
     your client list", once the lookup above found them. */
  if (f.linkOnly) {
    const { match } = await ask("/clients/match", { email: f.email });
    if (!match?.id || String(match.email || "").toLowerCase() !== f.email.toLowerCase()) {
      return { status: 404, refused: { error: "Nobody with that email was found. Add them instead.", code: "not_found" } };
    }
    const mine = (match.trainerIds || []).includes(user.id);
    if (mine && !(match.archivedBy || []).includes(user.id)) return { done: "already", clientId: match.id };
    await ask(`/clients/${encodeURIComponent(match.id)}/link`, { trainerId: user.id, email: f.email });
    return { done: mine ? "back" : "linked", clientId: match.id };
  }
  /* Studio's four, asked first in its words, so a half-filled form isn't
     matched on what little it has. */
  const missing = [["firstName", "First name"], ["lastName", "Last name"], ["email", "Email"], ["phone", "Phone"]].filter(([k]) => !f[k]).map(([, l]) => l);
  if (missing.length) {
    const list = missing.length < 2 ? missing[0] : `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}`;
    return { status: 400, refused: { error: `${list} ${missing.length === 1 ? "is" : "are"} required`, code: "missing_fields", fields: missing } };
  }
  let done, clientId;
  const { match } = await ask("/clients/match", { email: f.email, phone: f.phone });
  /* Linked on its own only when the email is the same: a phone alone is
     often a family's or twins', and linking the wrong person would show
     this trainer somebody else's record. */
  const sameEmail = !!match?.email && match.email.toLowerCase() === f.email.toLowerCase();
  if (match?.id && !sameEmail) {
    return { status: 409, refused: { code: "phone_taken", name: `${match.firstName || ""} ${match.lastName || ""}`.trim(),
      error: `${`${match.firstName || ""} ${match.lastName || ""}`.trim() || "Another client"} already has that phone number. If this is them, use the email they gave us; if it's someone else, use a different phone number.` } };
  }
  if (match?.id) {
    const mine = (match.trainerIds || []).includes(user.id);
    const archivedHere = (match.archivedBy || []).includes(user.id);
    if (mine && !archivedHere) {
      done = "already";
    } else {
      await ask(`/clients/${encodeURIComponent(match.id)}/link`, { trainerId: user.id, email: f.email, phone: f.phone });
      done = mine ? "back" : "linked";
    }
    clientId = match.id;
  } else {
    const before = new Set((await myClients(req, user)).map(c => c.id));
    await ask("/clients", f);
    clientId = (await myClients(req, user)).find(c => !before.has(c.id))?.id || null;
    done = "added";
  }
  return { done, clientId };
}

/*
 * A new client, added from Coach and kept in Studio (Glenn, 18 Oct 2026:
 * "The Coach trainer should be able to add new clients from Coach … I'm ok
 * saving the clients on Studio's db"). Coach keeps no copy: Studio's own
 * routes, with the trainer's own session, the way Studio's Add client does
 * it. First /clients/match by email and phone; somebody Studio already has is
 * put on this trainer's list (/clients/:id/link, which also brings back one
 * they had archived) rather than made twice (Glenn: "Link automatically"),
 * when it is the same email; a phone alone is put to the trainer,
 * and anybody else is made (/clients) on this trainer's list. Studio's checks
 * (the four things a client must have, a complete email, a phone it can
 * text) and its refusals come back as they are. The answer is the trainer's
 * list again, with which client it was and what happened.
 */
/* A personal account (someone who trains themselves; Glenn, 2 Jan 2027) has no clients, templates, payouts or
   Trainability link: those are a trainer's, and it is told so. */
const PERSONAL_NO = { error: "That's for trainer accounts. Yours is a personal account.", code: "personal_account" };
const personalNo = (res, user) => (user?.kind === "personal" ? (res.status(403).json(PERSONAL_NO), true) : false);

app.post("/api/clients", async (req, res) => {
  try {
    const user = await signedIn(req);
    if (personalNo(res, user)) return;
    const b = req.body || {};
    /* A Coach account's client is kept in Coach (coach-clients.js). */
    if (user.coachAccount) {
      const out = await coachClients.addClient(user.id, clientFields(b));
      req._clients = null;
      if (out.error) return res.status(out.code === "phone_taken" ? 409 : 400).json(out);
      res.set("Cache-Control", "private, no-store");
      return res.json({ ...out, clients: await myClients(req, user) });
    }
    const f = {
      firstName: String(b.firstName || "").trim().slice(0, 90), lastName: String(b.lastName || "").trim().slice(0, 90),
      email: String(b.email || "").trim().slice(0, 190), phone: String(b.phone || "").trim().slice(0, 40),
      ...(b.dateOfBirth ? { dateOfBirth: String(b.dateOfBirth).slice(0, 10) } : {}),
      ...(b.gender ? { gender: String(b.gender).trim().slice(0, 40) } : {}),
      ...(b.pronouns ? { pronouns: String(b.pronouns).trim().toLowerCase().slice(0, 30) } : {}),
      ...(b.emergencyContact ? { emergencyContact: String(b.emergencyContact).trim().slice(0, 190) } : {}),
      ...(b.linkOnly ? { linkOnly: true } : {}),
    };
    const out = await studioAdd(req, user, f);
    if (out.refused) return res.status(out.status).json(out.refused);
    const { done, clientId } = out;
    res.set("Cache-Control", "private, no-store");
    res.json({ done, clientId, clients: await myClients(req, user) });
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    unreachable(res, "POST /clients", err);
  }
});

/* A client's details changed, or the client archived or put back, from
   Coach: Studio's own PATCH /clients/:id and POST /clients/:id/archive with
   the trainer's session, so Studio's rules hold (Glenn, 18 Oct 2026: "for the
   Coach user, this is seemless and they don't need to know where it's
   stored"). Only a client on this trainer's own list; the answer is the list
   again. */
const clientFields = (b = {}) => {
  const f = {};
  for (const [k, max] of [["firstName", 90], ["lastName", 90], ["email", 190], ["phone", 40], ["gender", 40], ["pronouns", 30], ["emergencyContact", 190]]) {
    if (b[k] !== undefined) f[k] = String(b[k] ?? "").trim().slice(0, max);
  }
  if (f.pronouns) f.pronouns = f.pronouns.toLowerCase();
  if (b.dateOfBirth !== undefined) f.dateOfBirth = b.dateOfBirth ? String(b.dateOfBirth).slice(0, 10) : null;
  return f;
};
async function onClient(req, res, what, send, own) {
  try {
    const user = await signedIn(req);
    if (!(await myClients(req, user)).some(c => c.id === req.params.id)) return res.status(404).json({ error: "Not found", code: "not_found" });
    /* A client kept in Coach (a Coach account's, or a linked one's not yet
       moved) is changed in Coach (coach-clients.js). */
    if (user.coachAccount || await coachClients.isKept(user.id, req.params.id)) {
      const wrong = await own(user);
      req._clients = null;
      if (wrong) return res.status(wrong.code === "duplicate_client" ? 409 : 400).json(wrong);
    } else {
      const r = await send(user);
      if (!r.ok) throw new StudioRefused(r.status, await r.text());
    }
    res.set("Cache-Control", "private, no-store");
    res.json({ clientId: req.params.id, clients: await myClients(req, user) });
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    unreachable(res, what, err);
  }
}
app.patch("/api/clients/:id", (req, res) => onClient(req, res, "PATCH /clients",
  () => studio(req, `/clients/${encodeURIComponent(req.params.id)}`, { method: "PATCH", body: clientFields(req.body) }),
  (user) => coachClients.editClient(user.id, req.params.id, clientFields(req.body))));
app.post("/api/clients/:id/archive", (req, res) => onClient(req, res, "POST /clients/archive",
  (user) => studio(req, `/clients/${encodeURIComponent(req.params.id)}/archive`, { method: "POST", body: { trainerId: user.id, archived: req.body?.archived !== false } }),
  (user) => coachClients.archiveClient(user.id, req.params.id, req.body?.archived !== false).then(() => null)));

/*
 * A linked Coach account's clients, still kept here, moved into Studio (stage
 * three), only when the trainer says so: the business can see Studio's
 * clients (Glenn, 18 Oct 2026: "someone that creates an account on Coach
 * doesn't necessarily have to be part of the business on Studio"). Each goes
 * through Studio's own add steps (studioAdd: somebody Studio has by the same
 * email is put on the list, not made twice), one archived here is archived
 * there too, and their programs and limitations follow them to Studio's id.
 * One Studio won't take (the same phone as another client, or refused) stays
 * here and is named, with why.
 */
app.post("/api/clients/move", async (req, res) => {
  try {
    const user = await signedIn(req);
    if (user.coachAccount) return res.status(400).json({ error: "Link your Trainability account first.", code: "not_linked" });
    let moved = 0;
    const kept = [];
    for (const r of await coachClients.rowsOf(user.id)) {
      const name = `${r.first_name} ${r.last_name}`.trim();
      const f = { firstName: r.first_name, lastName: r.last_name, email: r.email, phone: r.phone,
        ...(r.date_of_birth ? { dateOfBirth: r.date_of_birth } : {}), ...(r.gender ? { gender: r.gender } : {}), ...(r.pronouns ? { pronouns: r.pronouns } : {}),
        ...(r.emergency_contact ? { emergencyContact: r.emergency_contact } : {}) };
      try {
        const out = await studioAdd(req, user, f);
        if (out.refused) { kept.push({ name, why: out.refused.error }); continue; }
        if (!out.clientId) { kept.push({ name, why: "Trainability didn't say which client it was." }); continue; }
        if (Number(r.archived)) {
          await studio(req, `/clients/${encodeURIComponent(out.clientId)}/archive`, { method: "POST", body: { trainerId: user.id, archived: true } });
        }
        await coachClients.moved(user.id, r.id, out.clientId, name);
        req._clients = null;
        moved++;
      } catch (err) {
        if (!(err instanceof StudioRefused)) throw err;
        let why = "Trainability didn't take them.";
        try { why = JSON.parse(err.body).error || why; } catch { /* not JSON */ }
        kept.push({ name, why });
      }
    }
    res.set("Cache-Control", "private, no-store");
    res.json({ moved, kept, clients: await myClients(req, user), toMove: (await coachClients.rowsOf(user.id)).length });
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    unreachable(res, "POST /clients/move", err);
  }
});

/* The trainer's equipment, the first part of their personal memory
   (server/equipment.js). Each person's own: the trainer is whoever Studio
   says is signed in, never an id the browser sends. */
const asSignedIn = (what, fn) => async (req, res) => {
  try {
    await fn(req, res, await signedIn(req));
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    if (err?.code === "studio_unreachable" || err?.name === "TypeError" || err?.name === "TimeoutError") return unreachable(res, what, err);
    console.error(`${what} failed: ${err.message}`);
    res.status(500).json({ error: "That didn't save. Try again in a minute.", code: "failed" });
  }
};

/*
 * Is this email somebody already here? Asked before Add client's form opens,
 * as Studio's (its EmailFirst and /api/people/lookup; Glenn, 28 Sep 2026:
 * "ask the user to enter the email first to check if the person already
 * exists"). `client`: who has it, as this trainer may know them: on their own
 * list (`mine`, archived or not), or, for a linked account, one of
 * Trainability's clients (Studio's /clients/match, by the email alone, which
 * tells only the name). Null: nobody, and the form opens with it filled in.
 */
app.post("/api/clients/lookup", asSignedIn("POST /clients/lookup", async (req, res, user) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "That email address is not complete.", code: "invalid" });
  res.set("Cache-Control", "private, no-store");
  const own = (await myClients(req, user)).find(c => String(c.email || "").toLowerCase() === email);
  if (own) return res.json({ client: { id: own.id, firstName: own.firstName, lastName: own.lastName, mine: true, archived: !!own.archived } });
  if (user.coachAccount) return res.json({ client: null });
  const r = await studio(req, "/clients/match", { method: "POST", body: { email } });
  if (!r.ok) throw new StudioRefused(r.status, await r.text());
  const { match } = await r.json();
  const same = match?.id && String(match.email || "").toLowerCase() === email;
  res.json({ client: same ? { id: match.id, firstName: match.firstName || "", lastName: match.lastName || "", mine: false, archived: false } : null });
}));

/* ------------------------------------------------------------- payouts

   A trainer's Coach payouts (payouts.js, w8ben.js; Glenn, 9 Nov 2026): the
   status on their profile, setting up or resuming on Stripe's hosted form,
   the Express dashboard, and a contractor's W-8BEN. A trainer's own, always:
   it carries their identity, so nobody starts it for somebody else (Studio's
   rule for its payouts). A Coach account's country is the one it signed up
   with; a Trainability trainer says theirs when they start. */
const payoutRoute = (what, fn) => asSignedIn(what, async (req, res, user) => {
  if (personalNo(res, user)) return;
  try { await fn(req, res, user); } catch (err) {
    if (err.status && err.code) return res.status(err.status).json({ error: err.message, code: err.code });
    if (err?.type?.startsWith?.("Stripe")) {
      console.error(`${what}: Stripe answered ${err.statusCode} ${err.code || err.type}: ${err.message}`);
      return res.status(502).json({ error: err.statusCode === 400 && err.message ? `Stripe said: ${err.message}` : "Couldn't reach Stripe. Try again in a minute.", code: "stripe" });
    }
    throw err;
  }
});
const payoutAnswer = async (user) => ({
  ...await payouts.summaryOf(user.id),
  country: user.country || (await payouts.recordOf(user.id))?.country || "",
  taxFormReady: w8ben.taxKeyConfigured(),
});
app.get("/api/payouts", payoutRoute("GET /payouts", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  /* Read again from Stripe, as Studio's status is: the hosted form's return
     comes back whether or not it was finished, so the app asks. A Stripe that
     can't be reached leaves the last status standing. `quick` (the account
     menu's line) answers from what is kept, without asking Stripe. */
  if (!req.query.quick && payouts.payoutsConfigured() && await payouts.recordOf(user.id)) {
    try { await payouts.sync(user.id); } catch (err) { console.warn(`Payouts for ${user.id} weren't refreshed: ${err.message}`); }
  }
  res.json(await payoutAnswer(user));
}));
app.post("/api/payouts/start", payoutRoute("POST /payouts/start", async (req, res, user) => {
  const country = String(user.country || req.body?.country || "").toUpperCase();
  const out = await payouts.start({ trainerId: user.id, name: user.name || user.email, email: user.email, country, origin: coachOrigin(req) });
  res.json(out);
}));
app.post("/api/payouts/dashboard", payoutRoute("POST /payouts/dashboard", async (req, res, user) => {
  res.json(await payouts.dashboardLink(user.id));
}));
app.get("/api/payouts/w8ben", payoutRoute("GET /payouts/w8ben", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  res.json({ ...await w8ben.statusOf(user.id), certification: w8ben.CERTIFICATION, perjury: w8ben.PERJURY, capacity: w8ben.CAPACITY, ready: w8ben.taxKeyConfigured() });
}));
app.post("/api/payouts/w8ben", payoutRoute("POST /payouts/w8ben", async (req, res, user) => {
  const r = await payouts.recordOf(user.id);
  if (!r || r.kind !== "recipient") return res.status(409).json({ error: "A W-8BEN is for a contractor paid by Trainability. Set up payouts first.", code: "not_contractor" });
  const { form, error } = w8ben.checkForm(req.body || {});
  if (error) return res.status(400).json({ error, code: "invalid" });
  await w8ben.sign(user.id, form, { ip: req.ip, userAgent: req.get("user-agent") || "" });
  await payouts.restate(user.id);
  res.json(await payoutAnswer(user));
}));

/* The signed-in trainer's own settings (trainer-settings.js): their units,
   and how often their clients' measurements are due. */
app.get("/api/my-settings", asSignedIn("GET /my-settings", async (_req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await trainerSettings.settingsOf(user.id));
}));

app.put("/api/my-settings", asSignedIn("PUT /my-settings", async (req, res, user) => {
  if (req.body?.units !== undefined && !await trainerSettings.setUnits(user.id, req.body.units)) {
    return res.status(400).json({ error: "Choose imperial or metric.", code: "invalid" });
  }
  if (req.body?.measureEvery !== undefined && !await trainerSettings.setMeasureEvery(user.id, req.body.measureEvery)) {
    return res.status(400).json({ error: "Choose how many weeks, from 1 to 12, or Off.", code: "invalid" });
  }
  if (req.body?.programEvery !== undefined && !await trainerSettings.setProgramEvery(user.id, req.body.programEvery)) {
    return res.status(400).json({ error: "Choose how many weeks, from 1 to 12, or Off.", code: "invalid" });
  }
  if (req.body?.retestEvery !== undefined && !await trainerSettings.setRetestEvery(user.id, req.body.retestEvery)) {
    return res.status(400).json({ error: "Choose how many weeks, from 1 to 26, or Off.", code: "invalid" });
  }
  if (req.body?.onlyCurrent !== undefined && !await trainerSettings.setOnlyCurrent(user.id, req.body.onlyCurrent)) {
    return res.status(400).json({ error: "Choose on or off.", code: "invalid" });
  }
  res.json(await trainerSettings.settingsOf(user.id));
}));

/*
 * Studio's places, as places of the trainer's here (Glenn, 18 Oct 2026: "if
 * the trainer is connected to a place in Studio, let's get that information
 * from Studio as well", then "make sure all the places within that business
 * … syncs with the trainer here as well"). /locations, which any signed-in
 * account may read, lists them; `defaultPlaceId` on /auth/me is the
 * trainer's own. Asked at most every ten minutes per trainer (`force` asks
 * now); if Studio can't be reached the places stay as they were.
 */
const studioPlaceAsked = new Map();
async function syncStudioPlace(req, user, { force = false } = {}) {
  if (user?.coachAccount) return;
  if (!force && Date.now() - (studioPlaceAsked.get(user.id) || 0) < 10 * 60 * 1000) return;
  try {
    const r = await studio(req, "/locations");
    if (!r.ok) return;
    const { places = [] } = await r.json();
    await equipment.syncStudioPlaces(user.id, places, user.defaultPlaceId || null);
    studioPlaceAsked.set(user.id, Date.now());
  } catch (err) {
    console.warn("Studio's places couldn't be read:", err.message);
  }
}

const isPrimaryMaster = (user) => !!(user?.isPrimary && user?.role === "master");

/* A trainer's equipment and, for the Primary Master, every place in Studio
   with what is set there for everybody (`everyone`; null if Studio's places
   couldn't be read). */
/* Studio's places, read at most once a minute for each Primary Master: every Yes or No they tap answered with the
   list waited on Studio first, up to its timeout (review phase 7). */
const studioPlacesSeen = new Map();   // user id → { at, places }
async function studioPlacesFor(req, user) {
  const had = studioPlacesSeen.get(user.id);
  if (had && Date.now() - had.at < 60_000) return had.places;
  const r = await studio(req, "/locations");
  if (!r.ok) return null;
  const { places = [] } = await r.json();
  studioPlacesSeen.set(user.id, { at: Date.now(), places });
  return places;
}
async function equipmentFor(req, user) {
  const out = await equipment.equipmentOf(user.id);
  if (!isPrimaryMaster(user)) return out;
  try {
    const places = await studioPlacesFor(req, user);
    if (!places) return { ...out, everyone: null };
    return { ...out, everyone: await equipment.everyonesPlaces(places) };
  } catch (err) {
    console.warn("Studio's places couldn't be read:", err.message);
    return { ...out, everyone: null };
  }
}

/*
 * Today on Home (server/today.js): the trainer's own sessions today and over
 * the next 7 days, read from Studio's schedule each time, as Studio's Today
 * tab reads them. `date` is the browser's own today, so the day turns at the
 * trainer's midnight. A Coach account has no schedule: `schedule: false`.
 */
app.get("/api/today", asSignedIn("GET /today", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  if (user.coachAccount) return res.json({ schedule: false });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || "")) ? String(req.query.date) : new Date().toISOString().slice(0, 10);
  const ask = async (route) => {
    const r = await studio(req, route);
    if (!r.ok) throw new StudioRefused(r.status, await r.text());
    return r.json();
  };
  const [{ appointments = [] }, locations, clients, mine] = await Promise.all([
    ask("/appointments"), ask("/locations").catch(() => ({})), myClients(req, user), programs.list(user.id)]);
  const ids = [...new Set(appointments.filter(a => a.trainerId === user.id && a.clientId).map(a => a.clientId))];
  const limits = new Map();
  if (ids.length) {
    const rows = await db.all(`SELECT client_id, COUNT(*) AS n FROM coach_limitations WHERE client_id IN (${ids.map(() => "?").join(", ")}) GROUP BY client_id`, ids);
    for (const r of rows) limits.set(r.client_id, Number(r.n));
  }
  /* Which have been logged (Glenn, 19 Oct 2026: "Log from Today"). */
  const logged = await workoutLogs.loggedAppointments(appointments.filter(a => a.trainerId === user.id).map(a => String(a.id)));
  res.json({ schedule: true, ...today.todayOf({ today: date, trainerId: user.id, appointments, locations, clients, names: req._names || new Map(), programs: mine, limits, logged }) });
}));

/* ------------------------------------------------------------ notifications

   Studio's five calls (its /api/push), for the signed-in trainer's own
   devices (server/push.js). GET says whether there is anything to turn on:
   no key, or nothing this account can be told about, and the account menu
   shows nothing. */
const pushRoute = (what, fn) => asSignedIn(what, async (req, res, user) => {
  try { await fn(req, res, user); } catch (err) {
    if (err.status && err.code?.startsWith("push_")) return res.status(err.status).json({ error: err.message, code: err.code });
    throw err;
  }
});
app.get("/api/push", pushRoute("GET /push", async (_req, res, user) => {
  const kinds = push.kindChoices(user);
  res.set("Cache-Control", "private, no-store");
  res.json({ publicKey: kinds.length ? push.publicKey() : null, kinds });
}));
app.post("/api/push/lookup", pushRoute("POST /push/lookup", async (req, res, user) => res.json(await push.lookup(user, req.body?.endpoint))));
app.put("/api/push", pushRoute("PUT /push", async (req, res, user) =>
  res.json(await push.subscribe(user, { subscription: req.body?.subscription, kinds: req.body?.kinds, userAgent: req.get("user-agent") }))));
app.post("/api/push/off", pushRoute("POST /push/off", async (req, res, user) => res.json(await push.unsubscribe(user, req.body?.endpoint))));
app.post("/api/push/test", pushRoute("POST /push/test", async (req, res, user) => res.json(await push.pushTest(user, req.body?.endpoint))));
/* The notifications this account was sent lately, and opening the list (Studio's /api/notifications/recent and seen). */
app.get("/api/notifications/recent", asSignedIn("GET /notifications/recent", async (_req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await push.recentPushes(user.id));
}));
app.post("/api/notifications/seen", asSignedIn("POST /notifications/seen", async (_req, res, user) => res.json(await push.markPushesSeen(user.id))));

/* ------------------------------------------------------------ messages */

/*
 * Messages (server/messages.js; Glenn, 18 Oct 2026). The trainer's side is
 * here, with their own session. A client kept in Trainability reads them on
 * Studio's client page, which asks through the client link below; a client
 * kept in Coach, on Coach's own /me (review phase 6; Glenn, 26 Dec 2026:
 * "Messages with trainer"), the /me routes further down.
 */
const STUDIO_PUBLIC = (process.env.STUDIO_PUBLIC_URL || STUDIO_ORIGIN).replace(/\/+$/, "");
const studioClientsOf = async (req, user) => {
  if (user.coachAccount) return [];
  const kept = new Set((await coachClients.rowsOf(user.id)).map(r => r.id));
  return (await myClients(req, user)).filter(c => !kept.has(c.id) && !c.self);
};
/* Everybody a trainer can write to: Trainability's clients, then those kept in Coach (`kept`), not archived. */
const messageClientsOf = async (req, user) => [
  ...await studioClientsOf(req, user),
  ...(await coachClients.clientsOf(user.id)).filter(c => !c.archived && !c.self).map(c => ({ ...c, kept: true })),
];
/* Where the client reads it: Coach's /me for one kept here, Studio's for Trainability's. */
const inboxOf = (req, client) => (client.kept ? `${coachOrigin(req)}/me#messages` : `${STUDIO_PUBLIC}/me#messages`);
const sendFailure = (res, err) => res.status(err.status).json({ error: err.message, code: err.code });

app.get("/api/messages", asSignedIn("GET /messages", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  const clients = await messageClientsOf(req, user);
  const photos = new Map(clients.map(c => [c.id, c.photoUrl || null]));
  /* The newest 50, or all with ?older=1 (Studio's Show older). */
  const list = await messages.trainerConversations(user.id, new Set(photos.keys()), { older: req.query.older === "1" });
  const conversations = list.map(c => ({ ...c, photoUrl: photos.get(c.clientId) || null }));
  res.json({ available: true, conversations, unread: list.unread, more: list.more });
}));

/* One client's conversation, read now; `messages: []` before the first. */
app.get("/api/messages/:client", asSignedIn("GET /messages/client", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  const client = (await messageClientsOf(req, user)).find(c => c.id === req.params.client);
  if (!client) return res.status(404).json({ error: "Not found", code: "not_found" });
  /* ?after=<message id>: only what came since (Studio's Run 31, O-3). */
  const thread = await messages.trainerThread(user.id, client.id, { after: req.query.after ? String(req.query.after) : null });
  const untold = messages.untoldOf(client, thread ? await messages.conversationById(thread.id) : null);
  res.json({ client: { id: client.id, firstName: client.firstName, lastName: client.lastName, photoUrl: client.photoUrl || null }, untold,
    ...(thread || { id: null, clientReadAt: null, messages: [], since: false, seen: null }) });
}));

/* Billy drafts a message for the box (message-draft.js; Ideas scout, 2 Jan 2027, idea 2). Part of the paid Personal
   Trainer Assistant: off for the free tier once there is one. Nothing is sent: the trainer edits and sends it. */
app.post("/api/messages/:client/draft", asSignedIn("POST /messages/draft", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  const client = (await messageClientsOf(req, user)).find(c => c.id === req.params.client);
  if (!client) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!billy.configured()) return res.status(503).json({ error: "Billy isn't set up on this copy of Coach.", code: "draft_off" });
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.today || "")) ? req.body.today : new Date().toISOString().slice(0, 10);
  const { facts, from } = await messageDraft.factsFor({ client, trainerId: user.id, trainerName: user.name, today });
  try {
    const text = await messageDraft.draft({ facts, why: req.body?.why === "quiet" ? "quiet" : "" });
    if (!text) throw new Error("empty");
    res.set("Cache-Control", "no-store");
    res.json({ text, from });
  } catch (err) {
    console.warn("Message draft failed:", err.status || "", err.message);
    res.status(502).json({ error: "Billy couldn't write it just now. Try again in a minute.", code: "draft_failed" });
  }
}));

app.post("/api/messages/:client", asSignedIn("POST /messages/client", async (req, res, user) => {
  const client = (await messageClientsOf(req, user)).find(c => c.id === req.params.client);
  if (!client) return res.status(404).json({ error: "Not found", code: "not_found" });
  const attachmentIds = Array.isArray(req.body?.attachments) ? req.body.attachments : [];
  const bad = messages.checkMessage({ text: req.body?.text, attachments: attachmentIds });
  if (bad) return res.status(400).json({ error: bad, code: "invalid" });
  try {
    await sendToClient(req, user, client, { text: req.body.text, attachmentIds });
    const thread = await messages.trainerThread(user.id, client.id);
    res.json({ ...thread, untold: messages.untoldOf(client, await messages.conversationById(thread.id)) });
  } catch (err) {
    if (err.status) return sendFailure(res, err);
    throw err;
  }
}));

/* A trainer's message to a client, and them told (by email at most every so often, and on their phone if kept here). */
async function sendToClient(req, user, client, { text, attachmentIds = [] }) {
  {
    const sent = await messages.sendFromTrainer(user, client, { text, attachmentIds });
    if (sent.notify) {
      /* Not waited for: the trainer's message is sent whether or not the email goes. */
      messages.notifyClient(sent.conversationId, {
        email: client.email, clientFirst: client.firstName, trainerName: user.name,
        inboxUrl: inboxOf(req, client), kept: !!client.kept, origin: process.env.APP_ORIGIN || `${req.protocol}://${req.get("host")}`,
      }).catch(err => console.error(`Message notice failed: ${err.message}`));
    }
    /* A client kept in Coach told on their phone too, if they turned it on on /me (review phase 6). */
    if (client.kept) {
      const words = String(text || "").trim().replace(/\s+/g, " ") || "Sent you something.";
      push.pushTo(client.id, "trainer_message", { title: user.name || "Your trainer", body: words.length > 140 ? `${words.slice(0, 139)}…` : words,
        url: "/me?open=messages", tag: `msg-${client.id}` }).catch(() => {});
    }
    return sent;
  }
}

/*
 * A new client's first questions (first-questions.js; Ideas scout, 2 Jan 2027, idea 4): sent by their trainer with a
 * message, answered on /me, a yes on the health questions noted (Studio's HealthAnswers).
 */
const FIRST_QUESTIONS_NOTE = "Before we start, I've sent you a few questions: your goal, your week, where you train and your health. They're at the top of your page and take a couple of minutes.";
app.get("/api/clients/:client/first-questions", asSignedIn("GET /clients/first-questions", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json({ questions: await firstQuestions.questionsOf(req.params.client) });
}));
app.post("/api/clients/:client/first-questions", asSignedIn("POST /clients/first-questions", async (req, res, user) => {
  const client = (await messageClientsOf(req, user)).find(c => c.id === req.params.client);
  if (!client) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (await coachClients.isSelf(client.id)) return res.status(400).json({ error: "These are for your clients.", code: "self" });
  const questions = await firstQuestions.ask(client.id, trainerOf(user));
  /* Told in their messages, as any message from their trainer: the questions themselves wait on their page. */
  try { await sendToClient(req, user, client, { text: FIRST_QUESTIONS_NOTE }); } catch (err) { console.warn("First questions message:", err.message); }
  res.json({ questions });
}));
app.delete("/api/clients/:client/first-questions", asSignedIn("DELETE /clients/first-questions", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const done = await firstQuestions.takeBack(req.params.client);
  if (done === "answered") return res.status(409).json({ error: "They've already answered, so the answers stay.", code: "answered" });
  res.json({ questions: null });
}));
/* A client's weekly check-in (checkins.js): the plan on their Details, with their last few check-ins. */
const checkinAnswer = async (clientId) => {
  const plan = await checkins.planOf(clientId);
  const recent = (await checkins.recentOf(clientId)).map(r => ({ ...r, lines: r.week ? r.week.sessions.map(s => soreLine(s, r.answers)) : [] }));
  return { plan: plan ? { on: plan.on, weekday: plan.weekday, stoppedAt: plan.stoppedAt } : null, recent };
};
app.get("/api/clients/:client/checkin", asSignedIn("GET /clients/checkin", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await checkinAnswer(req.params.client));
}));
app.put("/api/clients/:client/checkin", asSignedIn("PUT /clients/checkin", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (await coachClients.isSelf(req.params.client)) return res.status(400).json({ error: "Check-ins are for your clients.", code: "self" });
  const checked = checkins.checkPlan(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  await checkins.setPlan(req.params.client, user.id, checked.plan);
  res.json(await checkinAnswer(req.params.client));
}));
/* This week's check-ins, for At a glance: each client asked, their answers or Not yet, and the sessions planned and logged. */
app.get("/api/checkins/week", asSignedIn("GET /checkins/week", async (req, res, user) => {
  const clients = (await myClients(req, user)).filter(c => !c.archived && !c.self);
  const plans = await checkins.plansOn(clients.map(c => c.id));
  const out = [];
  for (const c of clients) {
    const plan = plans.get(c.id);
    if (!plan) continue;
    const week = await checkins.weekOfClient(c.id, user.id, await workoutLogs.logsOf(c.id, null), dayOf(req), plan.weekday);
    const got = await checkins.answerOf(c.id, week.weekOf);
    out.push({ clientId: c.id, firstName: c.firstName, lastName: c.lastName, weekOf: week.weekOf, weekday: plan.weekday,
      status: got ? (got.skipped ? "skipped" : "sent") : "waiting", answers: got?.answers || null,
      lines: week.sessions.map(s => soreLine(s, got?.answers)), planned: week.planned, plannedLogged: week.planned - week.notLogged.length, sessions: week.sessions.length,
      notLogged: week.notLogged.map(d => d.dayName) });
  }
  res.set("Cache-Control", "private, no-store");
  res.json({ checkins: out });
}));

app.post("/api/clients/:client/first-questions/noted", asSignedIn("POST /clients/first-questions/noted", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (await firstQuestions.note(req.params.client, user) === "not_found") return res.status(404).json({ error: "Not found", code: "not_found" });
  res.json({ questions: await firstQuestions.questionsOf(req.params.client) });
}));

/* A picture or a video, sent in pieces as Studio's ad videos are, then kept
   waiting in the composer until the message goes. */
app.post("/api/attachments/begin", asSignedIn("POST /attachments/begin", async (req, res, user) => {
  try { res.json(await messages.beginUpload({ kind: req.body?.kind, bytes: req.body?.bytes, owner: user.id })); } catch (err) { if (err.status) return sendFailure(res, err); throw err; }
}));
app.post("/api/attachments/:upload/chunk", express.raw({ type: "application/octet-stream", limit: "8mb" }), asSignedIn("POST /attachments/chunk", async (req, res, user) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: "That piece arrived empty", code: "empty_chunk" });
  try { res.json(await messages.appendUpload(req.params.upload, req.body, user.id)); } catch (err) { if (err.status) return sendFailure(res, err); throw err; }
}));
app.post("/api/attachments/:upload/finish", asSignedIn("POST /attachments/finish", async (req, res, user) => {
  try { res.json(await messages.finishUpload(req.params.upload, user.id, req.body || {})); } catch (err) { if (err.status) return sendFailure(res, err); throw err; }
}));
/* A program of theirs for this client, kept as a copy to attach. */
app.post("/api/attachments/program", asSignedIn("POST /attachments/program", async (req, res, user) => {
  const program = await programs.programOf(user.id, String(req.body?.programId || ""));
  if (!program) return res.status(404).json({ error: "That program isn't one of yours.", code: "not_found" });
  const full = await programs.full(user.id, program, { withCheck: false });
  res.json(await messages.programAttachment(user.id, full, await trainerSettings.unitsOf(user.id)));
}));

/* A set of a client's measurements, kept as a copy to attach, with the one
   from the day before it was taken for the changes. */
app.post("/api/attachments/measurements", asSignedIn("POST /attachments/measurements", async (req, res, user) => {
  const row = await measurements.measurementById(String(req.body?.measurementId || ""));
  if (!row) return res.status(404).json({ error: "Those measurements are no longer there.", code: "not_found" });
  const client = (await myClients(req, user)).find(c => c.id === row.client_id);
  if (!client) return res.status(404).json({ error: "Those measurements are no longer there.", code: "not_found" });
  const list = await measurements.measurementsOf(row.client_id, user.id);
  const at = list.findIndex(m => m.id === row.id);
  const previous = previousOf(list, list[at]);
  /* With the height carried and the client's sex, for BMI and the Navy
     estimate on the copy too (Glenn, 19 Oct 2026: "Everywhere"). */
  const heights = heightBy(list);
  res.json(await messages.measurementsAttachment(user.id, {
    clientId: client.id, set: list[at], previous, clientName: `${client.firstName} ${client.lastName}`.trim(),
    units: await trainerSettings.unitsOf(user.id),
    extra: { heightCm: heights.get(list[at].id) ?? null, previousHeightCm: previous ? heights.get(previous.id) ?? null : null, sex: sexOf(client) },
  }));
}));

/* A fitness test result kept as a copy to attach, with the one of the same
   test (and exercise, jump or hold) from an earlier day for the change. */
app.post("/api/attachments/test", asSignedIn("POST /attachments/test", async (req, res, user) => {
  const row = await fitnessTests.testById(String(req.body?.testId || ""));
  const client = row && (await myClients(req, user)).find(c => c.id === row.client_id);
  if (!row || !client) return res.status(404).json({ error: "That test result is no longer there.", code: "not_found" });
  const all = await fitnessTests.testsOf(row.client_id, user.id);
  const test = all.find(t => t.id === row.id);
  const list = all.filter(t => seriesOf(t) === seriesOf(test));
  res.json(await messages.testAttachment(user.id, {
    clientId: client.id, test, previous: list.find(t => t.takenOn < test.takenOn) || null, clientName: `${client.firstName} ${client.lastName}`.trim(),
    units: await trainerSettings.unitsOf(user.id),
  }));
}));

/* A set of progress photos, or two to compare, kept as a copy to attach.
   Two are put in date order, the earlier first. */
app.post("/api/attachments/photos", asSignedIn("POST /attachments/photos", async (req, res, user) => {
  const ids = [req.body?.setId, req.body?.compareId].filter(Boolean).map(String).slice(0, 2);
  const rows = [];
  for (const id of ids) {
    const r = await progressPhotos.setById(id);
    if (!r) return res.status(404).json({ error: "Those photos are no longer there.", code: "not_found" });
    rows.push(r);
  }
  if (!rows.length || (rows[1] && rows[1].client_id !== rows[0].client_id) || (rows[1] && rows[1].id === rows[0].id)) return res.status(400).json({ error: "Choose the photos to send.", code: "invalid" });
  const client = (await myClients(req, user)).find(c => c.id === rows[0].client_id);
  if (!client || !await progressPhotos.consentOf(client.id, user.id)) return res.status(404).json({ error: "Those photos are no longer there.", code: "not_found" });
  rows.sort((a, b) => (a.taken_on < b.taken_on ? -1 : a.taken_on > b.taken_on ? 1 : 0));
  const sets = rows.map(row => ({ row, files: Object.fromEntries(String(row.angles).split(",").filter(Boolean).map(a => [a, progressPhotos.pathOf(row.id, a)])) }));
  res.json(await messages.photosAttachment(user.id, { clientId: client.id, sets, clientName: `${client.firstName} ${client.lastName}`.trim() }));
}));

/* A progress report (Run 1, I-13): the client's measurements, fitness tests
   and progress photos in one, each from their first to their latest. */
app.post("/api/attachments/report", asSignedIn("POST /attachments/report", async (req, res, user) => {
  const client = (await myClients(req, user)).find(c => c.id === String(req.body?.clientId || ""));
  if (!client) return res.status(404).json({ error: "Not found", code: "not_found" });
  const name = `${client.firstName} ${client.lastName}`.trim();
  const sets = await measurements.measurementsOf(client.id, user.id);   // newest first
  const latest = sets[0], first = sets[sets.length - 1];
  let height = null;
  for (const s of [...sets].reverse()) if (s.values.height != null) height = s.values.height;
  const tests = await fitnessTests.testsOf(client.id, user.id);   // newest first
  const series = [];
  for (const t of tests) {
    if (series.some(x => seriesOf(x.latest) === seriesOf(t))) continue;
    const all = tests.filter(x => seriesOf(x) === seriesOf(t));
    const old = all[all.length - 1];
    series.push({ latest: t, first: old.id === t.id ? null : { takenOn: old.takenOn, result: old.result, rating: old.rating } });
  }
  const photoRows = await progressPhotos.consentOf(client.id, user.id) ? (await progressPhotos.setsOf(client.id, user.id)) : [];
  const pick = photoRows.length > 1 ? [photoRows[photoRows.length - 1], photoRows[0]] : photoRows.slice(0, 1);   // the first, then the latest
  if (!latest && !series.length && !pick.length) {
    return res.status(400).json({ error: `There's nothing to report for ${client.firstName || name} yet: no measurements, fitness tests or progress photos.`, code: "empty" });
  }
  const photoSets = [];
  for (const p of pick) {
    const row = await progressPhotos.setById(p.id);
    photoSets.push({ row, files: Object.fromEntries(String(row.angles).split(",").filter(Boolean).map(a => [a, progressPhotos.pathOf(row.id, a)])) });
  }
  const sex = sexOf(client);
  const strip = (t) => ({ kind: t.kind, takenOn: t.takenOn, takenBy: t.takenBy, age: t.age, sex: t.sex, data: t.data, result: t.result, rating: t.rating, ratingAges: t.ratingAges });
  res.json(await messages.reportAttachment(user.id, {
    clientId: client.id, clientName: name, sets: photoSets,
    report: {
      units: await trainerSettings.unitsOf(user.id), sex, heightCm: height,
      measurements: latest ? { latest: { takenOn: latest.takenOn, values: latest.values }, first: first.id === latest.id ? null : { takenOn: first.takenOn, values: first.values } } : null,
      tests: series.map(s => ({ ...strip(s.latest), first: s.first })),
    },
  }));
}));

/* One taken off the composer before sending (Run 1, O-6). */
app.delete("/api/attachments/:id", asSignedIn("DELETE /attachments", async (req, res, user) => {
  if (!await messages.removeUnsent(user.id, req.params.id)) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.json({ ok: true });
}));

/* An attachment for the trainer: its details (a program's copy in full), or its file. */
app.get("/api/attachments/:id", asSignedIn("GET /attachments", async (req, res, user) => {
  const a = await messages.attachmentFor(req.params.id, { trainerId: user.id });
  if (!a) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Cache-Control", "private, no-store");
  res.json(await messages.attachmentShape(a));
}));
const sendAttachmentFile = (res, a) => {
  if (a.kind !== "picture" && a.kind !== "video") return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Content-Type", a.mime);
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Content-Disposition", "inline");
  /* sendFile answers the range requests a <video> makes as it plays. */
  res.sendFile(messages.attachmentPath(a.id), { headers: { "Cache-Control": "private, max-age=3600" } }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: "Not found", code: "not_found" });
  });
};
/* A JPEG from the files folder, kept private in the browser's cache. */
const sendPhoto = (res, file) => {
  res.set("Content-Type", "image/jpeg");
  res.set("X-Content-Type-Options", "nosniff");
  res.sendFile(file, { headers: { "Cache-Control": "private, max-age=3600" } }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: "Not found", code: "not_found" });
  });
};
/* One of the progress photos on an attachment, for the trainer. */
app.get("/api/attachments/:id/photo/:n/:angle", asSignedIn("GET /attachments/photo", async (req, res, user) => {
  const a = await messages.attachmentFor(req.params.id, { trainerId: user.id });
  if (!a || (a.kind !== "photos" && a.kind !== "report") || !/^[01]$/.test(req.params.n) || !["front", "left", "right", "back"].includes(req.params.angle)) return res.status(404).json({ error: "Not found", code: "not_found" });
  /* Hidden once the client no longer agrees (Run 1, A-14). */
  if (a.message_id && await messages.photosHidden(a.client_id)) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendPhoto(res, messages.attachmentPhotoPath(a.id, req.params.n, req.params.angle));
}));
app.get("/api/attachments/:id/file", asSignedIn("GET /attachments/file", async (req, res, user) => {
  const a = await messages.attachmentFor(req.params.id, { trainerId: user.id });
  if (!a) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendAttachmentFile(res, a);
}));
/* A video's still, kept as a file (Run 1, O-14). */
const sendStill = (res, a) => {
  const type = a?.kind === "video" && /^file:(image\/(jpeg|png|webp))$/.exec(a.still || "");
  if (!type) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Content-Type", type[1]);
  res.set("X-Content-Type-Options", "nosniff");
  res.sendFile(messages.stillPath(a.id), { headers: { "Cache-Control": "private, max-age=3600" } }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: "Not found", code: "not_found" });
  });
};
app.get("/api/attachments/:id/still", asSignedIn("GET /attachments/still", async (req, res, user) => {
  sendStill(res, await messages.attachmentFor(req.params.id, { trainerId: user.id }));
}));

/*
 * The client link: Studio's client page asking for a client's messages,
 * server to server. Studio has checked who the client is (their own sign-in
 * on its client page) and says so in `clientId`; the secret both apps hold
 * (`COACH_LINK_SECRET`) is what lets it. Without the secret set, it is off.
 * Pictures and videos come back as signed links good for an hour, so the
 * client's browser loads them from Coach without a Coach session.
 */
const LINK_SECRET = () => process.env.COACH_LINK_SECRET || "";
/* Whether the call carries the secret; answers it when not. */
function linkAllowed(req, res) {
  const secret = LINK_SECRET();
  if (!secret) { res.status(503).json({ error: "The client link is not set up.", code: "not_configured" }); return false; }
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(given), b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) { res.status(401).json({ error: "Not allowed", code: "not_allowed" }); return false; }
  return true;
}
function linked(req, res) {
  if (!linkAllowed(req, res)) return null;
  const clientId = String(req.query.clientId || req.body?.clientId || "");
  if (!clientId) { res.status(400).json({ error: "Which client?", code: "invalid" }); return null; }
  res.set("Cache-Control", "private, no-store");
  return clientId;
}
/*
 * A member who is also on Studio's team (Studio's server/coach-handover.js selfOf; 1 Jan 2027): Studio names their team
 * account with `selfOf`, and Coach adds what is on that account's own page (coach-clients.js ensureSelf, filed under
 * the team account's id, never under a Studio client id). Read only here, on the client-link routes, after the
 * secret is checked, and from a signed ticket (studioTicket): never from a browser. No self record, nothing added; none
 * is made here.
 */
async function selfRecordOf(req) {
  const selfOf = String(req.query.selfOf || req.body?.selfOf || "");
  if (!selfOf || selfOf.length > 64) return null;
  return (await db.get(`SELECT id FROM coach_clients WHERE trainer_id = ? AND self = 1 AND archived = 0`, [selfOf]))?.id || null;
}
/* Both lists of sessions, newest first, as logsOf keeps one. */
const bothLogs = async (clientId, selfId) => {
  const mine = await workoutLogs.logsOf(clientId, null);
  if (!selfId) return mine;
  return [...mine, ...await workoutLogs.logsOf(selfId, null)].sort((a, b) => String(b.doneOn || "").localeCompare(String(a.doneOn || "")));
};
const coachOrigin = (req) => process.env.APP_ORIGIN || `${req.protocol}://${req.get("host")}`;
const forClient = (req, thread) => ({
  ...thread,
  messages: thread.messages.map(m => ({ ...m, attachments: m.attachments.map(a => (a.kind === "picture" || a.kind === "video")
    ? { ...a, url: messages.signedFileUrl(coachOrigin(req), a.id, LINK_SECRET()),
      ...(a.still?.startsWith("/api/") ? { still: messages.signedFileUrl(coachOrigin(req), a.id, LINK_SECRET(), undefined, { still: true }) } : {}) }
    /* Progress photos: each picture by its own signed link. */
    : a.kind === "report" && a.report?.photos ? { ...a, report: { ...a.report, photos: { ...a.report.photos, sets: a.report.photos.sets.map((x, n) => ({ ...x,
      photos: Object.fromEntries((x.angles || []).map(g => [g, progressPhotos.signedUrl(`${coachOrigin(req)}/api/attachment-photo`, `${a.id}.${n}.${g}`)])) })) } } }
    : a.kind === "photos" && a.photos ? { ...a, photos: { ...a.photos, sets: a.photos.sets.map((x, n) => ({ ...x,
      photos: Object.fromEntries((x.angles || []).map(g => [g, progressPhotos.signedUrl(`${coachOrigin(req)}/api/attachment-photo`, `${a.id}.${n}.${g}`)])) })) } }
    : a) })),
});
const linkRoute = (what, fn) => async (req, res) => {
  try { await fn(req, res); } catch (err) {
    console.error(`${what} failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
};

/*
 * The exercise library for Studio's numbers (src/lib/numbers.js; Glenn,
 * 3 Dec 2026: "a prompt for Studio so it can retrieve the exercise library
 * (with ids) and what values we can enter so that we can show the proper
 * form for "numbers""), server to server with the client link's secret.
 * Every version with its id and the kinds of number it takes, and what each
 * kind asks for. `version` changes whenever the library does; sent back as
 * If-None-Match, an unchanged library answers 304.
 */
app.get("/api/library-link/exercises", linkRoute("library-link exercises", async (req, res) => {
  if (!linkAllowed(req, res)) return;
  const exercises = library.forNumbers();
  const version = crypto.createHash("sha256").update(JSON.stringify([exercises, numbers.KINDS, numbers.FIELDS])).digest("hex").slice(0, 16);
  res.set("Cache-Control", "private, no-cache");
  res.set("ETag", `"${version}"`);
  if (String(req.headers["if-none-match"] || "").replace(/"/g, "") === version) return res.status(304).end();
  res.json({ version, fields: numbers.FIELDS, kinds: numbers.KINDS, how: numbers.HOW.map(([key, label]) => ({ key, label })), exercises });
}));

app.get("/api/client-link/conversations", linkRoute("client-link conversations", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  res.json({ conversations: await messages.clientConversations(clientId) });
}));
app.get("/api/client-link/conversations/:id", linkRoute("client-link thread", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const c = await messages.conversationById(req.params.id);
  if (!c || c.client_id !== clientId) return res.status(404).json({ error: "Not found", code: "not_found" });
  const thread = await messages.clientThread(c);
  /* A program in full, for the client page to lay out like the printed one. */
  for (const m of thread.messages) {
    m.attachments = await Promise.all(m.attachments.map(async a => (a.kind === "program"
      ? messages.attachmentShape(await messages.attachmentFor(a.id, { clientId })) : a)));
  }
  res.json(forClient(req, thread));
}));
app.post("/api/client-link/conversations/:id/messages", linkRoute("client-link reply", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const c = await messages.conversationById(req.params.id);
  if (!c || c.client_id !== clientId) return res.status(404).json({ error: "Not found", code: "not_found" });
  const bad = messages.checkMessage({ text: req.body?.text });
  if (bad) return res.status(400).json({ error: bad === "Write a message or attach something." ? "Write a message." : bad, code: "invalid" });
  await messages.sendFromClient(c, { clientName: req.body?.clientName, text: req.body.text });
  /* Their trainer's devices told, if they asked (push.js, client_message):
     who, and the start of it. A tap opens the conversation. Not waited for. */
  const words = String(req.body.text).trim().replace(/\s+/g, " ");
  push.pushTo(c.trainer_id, "client_message", {
    title: String(req.body?.clientName || c.client_name || "A client"),
    body: words.length > 140 ? `${words.slice(0, 139)}…` : words,
    url: `/?open=messages&client=${encodeURIComponent(c.client_id)}`, tag: `msg-${c.id}`,
  }).catch(() => {});
  res.json(forClient(req, await messages.clientThread(c)));
}));
/* A progress photo on a sent message, for the client's browser, by its signed link. */
app.get("/api/attachment-photo/:what", linkRoute("signed attachment photo", async (req, res) => {
  const m = /^(att\d{3}[a-z]{3}\d{3})\.([01])\.(front|left|right|back)$/.exec(req.params.what);
  const sent = m && progressPhotos.signedOk(req.params.what, req.query.exp, req.query.sig) ? await messages.sentAttachment(m[1]) : null;
  if (!sent || await messages.photosHidden(sent.client_id)) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendPhoto(res, messages.attachmentPhotoPath(m[1], m[2], m[3]));
}));
/* A file for the client's browser, by a signed link from the client link. */
app.get("/api/files/:id", linkRoute("signed file", async (req, res) => {
  if (!messages.checkSignature(req.params.id, req.query.exp, req.query.sig, LINK_SECRET())) return res.status(404).json({ error: "Not found", code: "not_found" });
  const a = await messages.sentAttachment(req.params.id);
  if (!a) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendAttachmentFile(res, a);
}));
app.get("/api/files/:id/still", linkRoute("signed still", async (req, res) => {
  if (!messages.checkSignature(req.params.id, req.query.exp, req.query.sig, LINK_SECRET())) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendStill(res, await messages.sentAttachment(req.params.id));
}));

app.get("/api/equipment", asSignedIn("GET /equipment", async (req, res, user) => {
  await syncStudioPlace(req, user);
  res.set("Cache-Control", "private, no-store");
  res.json(await equipmentFor(req, user));
}));

/* The numbers Studio's trainers wrote down on this client's Studio sessions
   (server/studio-numbers.js; Studio build 3.1.6909), read with the trainer's
   own Studio sign-in, once a request: read-only, marked "from sessions",
   never copied into Coach's records. Only Studio's clients have them, so a
   Coach account or a client kept in Coach has none. null when Studio
   couldn't be asked. */
const NUMBERS_DAYS = 730;
/* Studio's answer itself, once a request: { numbers, bests } (bests since Studio's Run 38, I-7; none from a Studio
   before it), or null when Studio couldn't be asked. */
function studioNumbersRaw(req, user, clientId) {
  if (!req || user.coachAccount || isId("client", clientId)) return Promise.resolve({ numbers: [], bests: [] });
  req._numbersRaw ||= new Map();
  if (!req._numbersRaw.has(clientId)) {
    req._numbersRaw.set(clientId, (async () => {
      const since = new Date(Date.now() - NUMBERS_DAYS * 864e5).toISOString().slice(0, 10);
      try {
        const r = await studio(req, `/clients/${encodeURIComponent(clientId)}/session-numbers?since=${since}`);
        /* Not one of theirs there, or a Studio without numbers yet: none. */
        if (r.status === 403 || r.status === 404) { r.body?.cancel(); return { numbers: [], bests: [] }; }
        if (r.status === 409) return null;   // not linked (studio() above)
        if (!r.ok) throw new Error(`Studio answered ${r.status}`);
        const body = await r.json();
        return { numbers: Array.isArray(body?.numbers) ? body.numbers : [], bests: Array.isArray(body?.bests) ? body.bests : [] };
      } catch (err) {
        console.error(`Studio session numbers not read: ${err.message}`);
        return null;
      }
    })());
  }
  return req._numbersRaw.get(clientId);
}
function studioSessions(req, user, clientId) {
  /* A template has no client (Program Templates). */
  if (!req || !clientId || user.coachAccount || isId("client", clientId)) return Promise.resolve([]);
  req._numbers ||= new Map();
  if (!req._numbers.has(clientId)) {
    req._numbers.set(clientId, (async () => {
      try {
        const raw = await studioNumbersRaw(req, user, clientId);
        if (!raw) return null;
        const rows = raw.numbers;
        const ids = new Map();
        for (const name of studioNumbers.typedNames(rows)) ids.set(name, await library.matchName(user.id, name));
        return studioNumbers.sessionsFrom(rows, { units: await trainerSettings.unitsOf(user.id), ids });
      } catch (err) {
        console.error(`Studio session numbers not read: ${err.message}`);
        return null;
      }
    })());
  }
  return req._numbers.get(clientId);
}

/* A client's limitations (server/limitations.js): only for a client on the
   signed-in trainer's own list, which is the same as being one of their
   trainers; anyone else is told there is no such client. */
const ownClient = async (req, res, user, clientId) => {
  const mine = (await myClients(req, user)).some(c => c.id === clientId);
  if (!mine) res.status(404).json({ error: "Not found", code: "not_found" });
  return mine;
};

/*
 * A client's Timeline: everything that happened with them, newest first, one
 * list (Studio's Timeline tab; Glenn, 29 Oct 2026 there, and 25 Dec 2026 for
 * Coach: "Timeline tab"). Their sessions with this trainer that have been
 * (from Studio's schedule, as Today reads it, for a linked account), and from
 * Coach: programs started, sessions logged, measurements, progress photos,
 * fitness tests and limitations written, and the day they joined the list.
 * `{ when, kind, ... }`; the page words them. Programs are this trainer's own.
 */
app.get("/api/clients/:client/timeline", asSignedIn("GET /clients/timeline", async (req, res, user) => {
  const id = req.params.client;
  if (!await ownClient(req, res, user, id)) return;
  const client = (await myClients(req, user)).find(c => c.id === id);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || "")) ? String(req.query.date) : new Date().toISOString().slice(0, 10);
  const items = [];
  let schedule = false;
  if (!user.coachAccount && !String(id).startsWith("cli")) {
    try {
      const r = await studio(req, "/appointments");
      if (r.ok) {
        schedule = true;
        for (const a of (await r.json()).appointments || []) {
          if (a.clientId !== id || a.trainerId !== user.id || !a.date || a.date > date) continue;
          items.push({ when: a.date, start: a.start ?? null, kind: "session", status: a.status === "cancelled" ? "cancelled" : a.status === "completed" ? "trained" : a.date < date ? "booked" : "today", assessment: !!a.isAssessment });
        }
      }
    } catch (err) { console.warn("The schedule couldn't be read for a Timeline:", err.message); }
  }
  const [progs, logs, meas, photos, tests, lims, checks] = await Promise.all([
    db.all(`SELECT p.id, p.name, p.created_at, p.archived, p.goal, (SELECT COUNT(*) FROM coach_program_days d WHERE d.program_id = p.id) AS days
      FROM coach_programs p WHERE p.client_id = ? AND p.trainer_id = ?`, [id, user.id]),
    db.all(`SELECT id, program_name, day_name, done_on, trainer_name, logged_by FROM coach_workout_logs WHERE client_id = ?`, [id]),
    db.all(`SELECT * FROM coach_measurements WHERE client_id = ?`, [id]),
    db.all(`SELECT id, taken_on, angles, trainer_name FROM coach_progress_photos WHERE client_id = ?`, [id]),
    db.all(`SELECT id, taken_on, kind, trainer_name, sex, data, result, rating, rating_ages FROM coach_fitness_tests WHERE client_id = ?`, [id]),
    db.all(`SELECT id, text, created_at, written_by_name FROM coach_limitations WHERE client_id = ?`, [id]),
    /* Billy's lift checks: this trainer's own (lift-checks.js). */
    db.all(`SELECT id, exercise_name, answer, created_at FROM coach_lift_checks WHERE client_id = ? AND trainer_id = ?`, [id, user.id]),
  ]);
  /* Every line says what it was about (Glenn, 1 Jan 2027: "Can we always have an explanation on what each row is about?
     Like the 1 RM rows doesn't give me any info on what exercise or even what the 1 rm is"): a program's aim and days,
     how many measurements, a test's whole result. */
  for (const p of progs) items.push({ when: String(p.created_at).slice(0, 10), kind: "program", id: p.id, name: p.name, putAway: Number(p.archived) === 1,
    goalLabel: programs.GOALS[p.goal]?.label || "", days: Number(p.days) || 0 });
  for (const l of logs) items.push({ when: l.done_on, kind: "log", programName: l.program_name, dayName: l.day_name, by: l.logged_by === "client" ? "client" : l.trainer_name });
  const SIZES = ["body_fat", "neck", "chest", "waist", "hips", "arm_l", "arm_r", "thigh_l", "thigh_r", "calf_l", "calf_r", "forearm_l", "forearm_r"];
  for (const m of meas) items.push({ when: m.taken_on, kind: "measurements", weightKg: m.weight ?? null, others: SIZES.filter(k => m[k] != null).length, by: m.trainer_name });
  for (const p of photos) items.push({ when: p.taken_on, kind: "photos", count: String(p.angles || "").split(",").filter(Boolean).length, by: p.trainer_name });
  for (const t of tests) {
    let data = {};
    try { data = JSON.parse(t.data || "{}"); } catch { /* none */ }
    items.push({ when: t.taken_on, kind: "test", test: t.kind, by: t.trainer_name,
      result: { kind: t.kind, takenOn: t.taken_on, sex: t.sex || "", data, result: t.result == null ? null : Number(t.result), rating: t.rating || null, ratingAges: t.rating_ages || null } });
  }
  for (const l of lims) items.push({ when: String(l.created_at).slice(0, 10), kind: "limitation", text: l.text, by: l.written_by_name });
  for (const c of checks) {
    let fixes = 0;
    try { fixes = (JSON.parse(c.answer || "{}").fixes || []).length; } catch { /* none */ }
    items.push({ when: String(c.created_at).slice(0, 10), kind: "liftCheck", id: c.id, name: c.exercise_name, fixes });
  }
  if (client?.since) items.push({ when: String(client.since).slice(0, 10), kind: "joined" });
  const order = { joined: 0, limitation: 1, program: 2, session: 3, log: 4, measurements: 5, photos: 6, test: 7, liftCheck: 8 };
  items.sort((a, b) => b.when.localeCompare(a.when) || (order[b.kind] - order[a.kind]) || ((b.start ?? 0) - (a.start ?? 0)));
  res.set("Cache-Control", "private, no-store");
  res.json({ items: items.filter(i => i.when), schedule, units: await trainerSettings.unitsOf(user.id) });
}));

app.get("/api/coach-iq/conditions", asSignedIn("GET /coach-iq/conditions", async (_req, res) => {
  res.json({ conditions: limitations.conditionsList(), facts: FLAGS, joints: JOINTS });
}));

/* Where a client trains, from Studio: their gym there (from the client list,
   read from Studio each time, so a change there shows at once), as the trainer's place linked to it
   (with the equipment the Primary Master set for it), for a new program's
   form. null when Studio has none. */
app.get("/api/clients/:client/place", asSignedIn("GET /clients/place", async (req, res, user) => {
  const client = (await myClients(req, user)).find(c => c.id === req.params.client);
  if (!client) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Cache-Control", "private, no-store");
  if (!client.studioPlaceId) return res.json({ place: null });
  /* Studio's places as last read (every 10 minutes), and read again only
     when their gym isn't among them yet: it was read on every look (Run 1, O-12). */
  await syncStudioPlace(req, user);
  let place = await equipment.placeForStudio(user.id, client.studioPlaceId);
  if (!place) {
    await syncStudioPlace(req, user, { force: true });
    place = await equipment.placeForStudio(user.id, client.studioPlaceId);
  }
  res.json({ place });
}));

/* What the trainer's programs for a client say about their level, for a new
   program's form (programs.historyOf). */
app.get("/api/clients/:client/level", asSignedIn("GET /clients/level", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  const { level, why, programs: count, trend } = await programs.historyOf(user.id, req.params.client);
  /* And what their lifts say, by the gender Studio has for them (Run 1, U-15). */
  const client = (await myClients(req, user)).find(c => c.id === req.params.client);
  const sex = sexOf(client);
  res.json({ level, why: why || null, programs: count, trend, fromTests: await programs.levelFromTests(req.params.client, sex) });
}));

app.get("/api/clients/:client/limitations", asSignedIn("GET /clients/limitations", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json({ limitations: await limitations.limitationsOf(req.params.client, user.id) });
}));

app.post("/api/clients/:client/limitations", asSignedIn("POST /clients/limitations", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const wrong = limitations.checkLimitation(req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await limitations.addLimitation(req.params.client, user, req.body);
  res.json({ limitations: await limitations.limitationsOf(req.params.client, user.id) });
}));

app.delete("/api/limitations/:id", asSignedIn("DELETE /limitations", async (req, res, user) => {
  const row = await limitations.clientOf(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, row.client_id)) return;
  const done = await limitations.deleteLimitation(req.params.id, user.id);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who wrote it can delete it.", code: "not_yours" });
  res.json({ limitations: await limitations.limitationsOf(row.client_id, user.id) });
}));

/* A client's measurements (server/measurements.js): as limitations, only
   for a client on the trainer's own list; seen by all their trainers,
   changed and deleted only by the one who took them. With the trainer's
   units, for the page to show and type them in. */
const measurementsAnswer = async (clientId, user) => ({
  measurements: await measurements.measurementsOf(clientId, user.id), units: await trainerSettings.unitsOf(user.id),
  /* Theirs (null: the trainer's own), and the trainer's own, for Measurements every on the client. */
  measureEvery: await trainerSettings.clientMeasureEveryOf(user.id, clientId), trainerEvery: await trainerSettings.measureEveryOf(user.id),
});
/* One client's own Measurements every: 1 to 12 weeks, 0 for off, or null for the trainer's own. */
app.put("/api/clients/:client/measure-every", asSignedIn("PUT /clients/measure-every", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const weeks = req.body?.weeks === undefined ? undefined : req.body.weeks;
  if (weeks === undefined || !await trainerSettings.setClientMeasureEvery(user.id, req.params.client, weeks)) {
    return res.status(400).json({ error: "Choose how many weeks, from 1 to 12, Off, or your own setting.", code: "invalid" });
  }
  req._clients = null;
  res.json(await measurementsAnswer(req.params.client, user));
}));
/* A client's reminders muted or back on (28 Dec 2026): `{ kind: "program"|"measure"|"retest"|"quiet", muted: true|false }`. */
app.put("/api/clients/:client/reminders", asSignedIn("PUT /clients/reminders", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (!await trainerSettings.setClientMuted(user.id, req.params.client, req.body?.kind, req.body?.muted)) {
    return res.status(400).json({ error: "Choose New program, Measurements or Fitness tests, and on or off.", code: "invalid" });
  }
  req._clients = null;
  res.json({ muted: await trainerSettings.clientMutedOf(user.id, req.params.client) });
}));
app.get("/api/clients/:client/measurements", asSignedIn("GET /clients/measurements", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await measurementsAnswer(req.params.client, user));
}));
app.post("/api/clients/:client/measurements", asSignedIn("POST /clients/measurements", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const checked = measurements.check(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  await measurements.add(req.params.client, user, checked);
  res.json(await measurementsAnswer(req.params.client, user));
}));
const ownMeasurement = async (req, res, user) => {
  const row = await measurements.measurementById(req.params.id);
  if (!row) { res.status(404).json({ error: "Not found", code: "not_found" }); return null; }
  return await ownClient(req, res, user, row.client_id) ? row : null;
};
app.put("/api/measurements/:id", asSignedIn("PUT /measurements", async (req, res, user) => {
  const row = await ownMeasurement(req, res, user);
  if (!row) return;
  const checked = measurements.check(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  const done = await measurements.update(row.id, user.id, checked);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who took them can change them.", code: "not_yours" });
  res.json(await measurementsAnswer(row.client_id, user));
}));
app.delete("/api/measurements/:id", asSignedIn("DELETE /measurements", async (req, res, user) => {
  const row = await ownMeasurement(req, res, user);
  if (!row) return;
  const done = await measurements.remove(row.id, user.id);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who took them can delete them.", code: "not_yours" });
  res.json(await measurementsAnswer(row.client_id, user));
}));

/*
 * A client's nutrition (server/nutrition.js; Glenn, 29 Dec 2026: "Build it", of the mock-ups of daily targets and
 * habits): read and changed by any of their trainers, to the trainer's own `today` (their device's date). With what
 * Coach IQ knows of the client for its suggestion (their sex and age from their details, their latest weight, the days
 * a week and goal of their latest program), and their latest weight, for "Her weight has changed since".
 */
const dayOf = (req) => (/^\d{4}-\d{2}-\d{2}$/.test(String(req.query?.today || req.body?.today || "")) ? String(req.query?.today || req.body?.today) : new Date().toISOString().slice(0, 10));
const nutritionAnswer = async (req, user, clientId) => {
  const client = (await myClients(req, user)).find(c => c.id === clientId) || { id: clientId };
  const latest = await measurements.latestWeight(clientId);
  const prog = await db.get(`SELECT days_per_week, goal FROM coach_programs WHERE client_id = ? AND archived = 0 ORDER BY updated_at DESC LIMIT 1`, [clientId]);
  return { ...await nutrition.nutritionOf(clientId, dayOf(req)), latestWeightKg: latest, units: await trainerSettings.unitsOf(user.id),
    known: await nutrition.knownOf(client, { latestWeight: latest, latestHeight: await measurements.latestHeight(clientId), daysPerWeek: prog?.days_per_week ?? null, goal: prog?.goal, today: dayOf(req) }), goals: nutrition.GOALS };
};
const trainerOf = (user) => ({ id: user.id, name: user.name || user.email || "" });
app.get("/api/clients/:client/nutrition", asSignedIn("GET /clients/nutrition", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await nutritionAnswer(req, user, req.params.client));
}));
app.post("/api/clients/:client/nutrition/suggest", asSignedIn("POST /clients/nutrition/suggest", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const b = req.body || {};
  const out = nutrition.suggest({ sex: b.sex, age: Number(b.age), heightCm: Number(b.heightCm), weightKg: Number(b.weightKg), days: Number(b.days), goal: b.goal });
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  res.json(out);
}));
app.put("/api/clients/:client/nutrition/targets", asSignedIn("PUT /clients/nutrition/targets", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const checked = nutrition.checkTargets(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  await nutrition.setTargets(req.params.client, trainerOf(user), checked.change, dayOf(req));
  res.json(await nutritionAnswer(req, user, req.params.client));
}));
app.delete("/api/clients/:client/nutrition/targets", asSignedIn("DELETE /clients/nutrition/targets", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  await nutrition.clearTargets(req.params.client, trainerOf(user));
  res.json(await nutritionAnswer(req, user, req.params.client));
}));
app.post("/api/clients/:client/habits", asSignedIn("POST /clients/habits", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const h = nutrition.checkHabit(req.body);
  if (h.error) return res.status(400).json({ error: h.error, code: "invalid" });
  const out = await nutrition.addHabit(req.params.client, trainerOf(user), h, dayOf(req));
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  res.json(await nutritionAnswer(req, user, req.params.client));
}));
app.put("/api/clients/:client/habits/:key", asSignedIn("PUT /clients/habits", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const h = nutrition.checkHabit(req.body);
  if (h.error) return res.status(400).json({ error: h.error, code: "invalid" });
  const out = await nutrition.changeHabit(req.params.client, trainerOf(user), req.params.key, h);
  if (out.notFound) return notFound(res);
  res.json(await nutritionAnswer(req, user, req.params.client));
}));
app.delete("/api/clients/:client/habits/:key", asSignedIn("DELETE /clients/habits", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const out = await nutrition.removeHabit(req.params.client, trainerOf(user), req.params.key);
  if (out.notFound) return notFound(res);
  res.json(await nutritionAnswer(req, user, req.params.client));
}));

/* A client's logged sessions (server/workout-logs.js; Run 1, I-14): only for
   a client on the trainer's list, seen by all their trainers, changed and
   deleted only by the one who logged them. A session is logged from one of
   the trainer's own programs for the client, whose day it must be. */
const sessionsAnswer = async (clientId, user, req) => {
  const fromStudio = await studioSessions(req, user, clientId);
  const sessions = studioNumbers.together(await workoutLogs.logsOf(clientId, user.id), fromStudio || []);
  const units = await trainerSettings.unitsOf(user.id);
  /* Progress towards their goal (workout logging, phase 2's rest; server/progress.js). */
  const progress = await progressOf.progressFor({ clientId, trainerId: user.id, logs: sessions, goal: await progressOf.goalOf(clientId, user.id), units });
  /* Your lifting: the last six months (src/lib/lifting.js; Glenn, 30 Dec 2026). */
  const lifting = await progressOf.liftingFor({ logs: sessions, trainerId: user.id });
  return {
    sessions, units, ...(progress ? { progress } : {}), ...(lifting ? { lifting } : {}),
    ...(fromStudio === null ? { numbersMissing: true } : {}),
  };
};
/*
 * A client's goal with a date (server/goals.js; Studio's prompt of 1 Jan 2027). Its numbers: the client's sessions
 * logged in Coach and, for a Studio client, the session numbers Studio's trainers write (as the sessions above), and
 * their body weights. For the trainer by their own Studio sign-in; for /me and the summary Studio reads, by the
 * trainer's linked key (numbersByKey).
 */
const goalData = async (clientId, trainerId, logs, today) => ({
  logs, today, units: await trainerSettings.unitsOf(trainerId),
  weights: (await db.all(`SELECT weight FROM coach_measurements WHERE client_id = ? AND weight IS NOT NULL ORDER BY taken_on DESC, created_at DESC LIMIT 2`, [clientId])).map(r => Number(r.weight)),
});
const trainerGoalData = async (req, user, clientId) =>
  goalData(clientId, user.id, studioNumbers.together(await workoutLogs.logsOf(clientId, user.id), (await studioSessions(req, user, clientId)) || []), dayOf(req));
/* Studio's session numbers for a client, with the trainer's linked key (no one signed in: /me, the summary). Kept a
   minute; none when the trainer isn't linked, the client is Coach's own, or Studio doesn't answer in 5 seconds. */
const numbersKept = new Map();
async function numbersByKey(trainerId, clientId) {
  if (isId("client", clientId)) return [];
  const k = `${trainerId}|${clientId}`, kept = numbersKept.get(k);
  if (kept && kept.at > Date.now() - 60000) return kept.list;
  const account = await db.get(`SELECT studio_key FROM coach_accounts WHERE studio_user_id = ? AND studio_key <> '' LIMIT 1`, [trainerId]);
  const key = account ? studioLink.open(account.studio_key) : "";
  if (!key) return [];
  let list = [];
  try {
    const since = new Date(Date.now() - NUMBERS_DAYS * 864e5).toISOString().slice(0, 10);
    const r = await fetch(`${STUDIO_ORIGIN}/api/clients/${encodeURIComponent(clientId)}/session-numbers?since=${since}`,
      { headers: { Authorization: `Bearer ${key}`, "User-Agent": "Trainability Coach" }, redirect: "manual", signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const rows = (await r.json())?.numbers;
      const ids = new Map();
      for (const name of studioNumbers.typedNames(rows || [])) ids.set(name, await library.matchName(trainerId, name));
      list = studioNumbers.sessionsFrom(rows || [], { units: await trainerSettings.unitsOf(trainerId), ids });
    } else r.body?.cancel();
  } catch (err) { console.error(`Studio session numbers not read for a goal: ${err.message}`); }
  numbersKept.set(k, { at: Date.now(), list });
  return list;
}
const keyGoalData = async (clientId, trainerId, today) =>
  goalData(clientId, trainerId, studioNumbers.together(await workoutLogs.logsOf(clientId, trainerId), await numbersByKey(trainerId, clientId)), today);
const goalAnswer = async (req, user, clientId) => {
  const data = await trainerGoalData(req, user, clientId);
  return { goal: goals.view(await goals.liveOf(clientId, user.id), data), history: (await goals.historyOf(clientId, user.id)).map(g => goals.view(g, data)),
    units: data.units, today: data.today, lookBackWeeks: goals.LOOK_BACK_WEEKS };
};
app.get("/api/clients/:client/goal", asSignedIn("GET /clients/goal", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await goalAnswer(req, user, req.params.client));
}));
/* Their best today for a measure not saved yet, for the editor's "Today: best 155 lb × 1, from logged sessions". */
app.post("/api/clients/:client/goal/preview", asSignedIn("POST /clients/goal/preview", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const b = req.body || {};
  const g = { kind: String(b.kind || ""), exerciseId: b.exerciseId ? String(b.exerciseId) : null, targetReps: Number(b.targetReps) || 1,
    targetM: b.targetM ? Number(b.targetM) : null, targetSeconds: b.targetSeconds ? Number(b.targetSeconds) : null, targetKg: b.targetKg ? Number(b.targetKg) : null };
  if (!["lift", "timed", "bodyweight", "sessions"].includes(g.kind)) return res.json({ best: null, text: "" });
  const data = await trainerGoalData(req, user, req.params.client);
  const best = goalsLib.bestOf(g, data);
  res.json({ best, text: best ? goalsLib.valueText(g, best, data.units) : "" });
}));
app.put("/api/clients/:client/goal", asSignedIn("PUT /clients/goal", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const data = await trainerGoalData(req, user, req.params.client);
  const checked = await goals.check(req.body, { trainerId: user.id, today: data.today });
  if (checked.error) return res.status(400).json(checked);
  await goals.save(req.params.client, trainerOf(user), checked.goal, data);
  res.json(await goalAnswer(req, user, req.params.client));
}));
/* The look-back: Met it or Not yet, into its history. */
app.post("/api/clients/:client/goal/answer", asSignedIn("POST /clients/goal/answer", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (!await goals.answer(req.params.client, user.id, req.body?.met === true, dayOf(req))) return res.status(404).json({ error: "There's no goal to look back on.", code: "no_goal" });
  res.json(await goalAnswer(req, user, req.params.client));
}));
app.put("/api/clients/:client/goal/nudge", asSignedIn("PUT /clients/goal/nudge", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (!await goals.setNudge(req.params.client, user.id, req.body?.on !== false)) return res.status(404).json({ error: "There's no goal yet.", code: "no_goal" });
  res.json(await goalAnswer(req, user, req.params.client));
}));

app.get("/api/clients/:client/sessions", asSignedIn("GET /clients/sessions", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await sessionsAnswer(req.params.client, user, req));
}));
/* The names of the exercises a session's entries were changed to: the
   library's, or the trainer's own; an id neither knows is left out. */
const changedNames = async (user, body) => {
  const out = new Map();
  for (const e of Array.isArray(body?.entries) ? body.entries : []) {
    const id = typeof e?.change?.exerciseId === "string" ? e.change.exerciseId.slice(0, 64) : "";
    if (!id || out.has(id)) continue;
    const name = library.exerciseById(id)?.name || (await library.privateBrief(user.id, id, { removed: true }))?.name;
    if (name) out.set(id, name);
  }
  return out;
};
const loggedProgram = async (user, programId, clientId) => {
  const program = await programs.programOf(user.id, String(programId || ""));
  return program && program.client_id === clientId ? programs.full(user.id, program, { withCheck: false }) : null;
};
app.post("/api/clients/:client/sessions", asSignedIn("POST /clients/sessions", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const full = await loggedProgram(user, req.body?.programId, req.params.client);
  if (!full) return res.status(404).json({ error: "That program is no longer there.", code: "not_found" });
  const checked = workoutLogs.check(req.body, full, await changedNames(user, req.body));
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  if (await workoutLogs.alreadySent(req.params.client, checked.row)) return res.json(await sessionsAnswer(req.params.client, user, req));
  await putOnProgram(user, full, checked.row);
  await workoutLogs.add(req.params.client, user, checked.row);
  res.json(await sessionsAnswer(req.params.client, user, req));
}));
/* A permanent change ticked in the trainer's own log goes on the program as the log is saved (Glenn, 31 Dec 2026,
   choosing "On the program": the trainer's own is put on straight away, a client's waits for the trainer). */
async function putOnProgram(user, program, row) {
  for (const e of row.entries) {
    if (!e.change?.permanent || e.change.answer) continue;
    const done = await programHistory.track(program.id, () => programs.applyChange(user.id, program, e.peId, e.change, changeText(e)),
      { user, source: "you", why: `Changed while logging a session: ${changeText(e)}` });
    if (done === "done") e.change.answer = "applied"; else delete e.change.permanent;
  }
}
/* A client's ask, told to the trainer: one push a log (as pain). */
async function tellAsks(c, row) {
  if (await coachClients.isSelf(c.id)) return;
  const asked = row.entries.filter(e => e.change?.permanent && e.change.answer === "open");
  if (!asked.length) return;
  const name = `${c.first_name} ${c.last_name}`.trim();
  await push.pushTo(c.trainer_id, "client_change", {
    title: `${name} asks to change their program`,
    body: `${asked.map(e => `${e.name}: ${changeText(e)}`).join("; ")}. Approve it, change it or dismiss it on the program.`,
    url: "/", tag: `ask-${c.id}-${row.doneOn}`,
  });
}
const ownSession = async (req, res, user) => {
  const row = await workoutLogs.logById(req.params.id);
  if (!row) { res.status(404).json({ error: "Not found", code: "not_found" }); return null; }
  return await ownClient(req, res, user, row.client_id) ? row : null;
};
app.put("/api/sessions/:id", asSignedIn("PUT /sessions", async (req, res, user) => {
  const row = await ownSession(req, res, user);
  if (!row) return;
  if (row.logged_by === "client") return res.status(403).json({ error: `${row.trainer_name} logged this one, so only they can change it.`, code: "not_yours" });
  if (row.trainer_id !== user.id) return res.status(403).json({ error: "Only the trainer who logged a session can change it.", code: "not_yours" });
  const full = await loggedProgram(user, row.program_id, row.client_id);
  if (!full) return res.status(404).json({ error: "That program is no longer there.", code: "not_found" });
  let wasEntries = [];
  try { wasEntries = JSON.parse(row.entries || "[]"); } catch { wasEntries = []; }
  const checked = workoutLogs.check({ ...req.body, dayId: row.day_id }, full, await changedNames(user, req.body), { was: new Map(wasEntries.map(e => [e.peId, e])) });
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  await putOnProgram(user, full, checked.row);
  await workoutLogs.update(row.id, user, checked.row);
  res.json(await sessionsAnswer(row.client_id, user, req));
}));
app.delete("/api/sessions/:id", asSignedIn("DELETE /sessions", async (req, res, user) => {
  const row = await ownSession(req, res, user);
  if (!row) return;
  const self = Number((await db.get(`SELECT self FROM coach_clients WHERE id = ? AND trainer_id = ?`, [row.client_id, user.id]))?.self) === 1;
  const done = await workoutLogs.remove(row.id, user.id, { self });
  if (done === "not_yours") return res.status(403).json({ error: row.logged_by === "client" ? `${row.trainer_name} logged this one, so only they can delete it.` : "Only the trainer who logged a session can delete it.", code: "not_yours" });
  res.json(await sessionsAnswer(row.client_id, user, req));
}));

/* -------------------------------------------------------------- /me

   A client kept in Coach on their own page (client-portal.js; workout
   logging, phase 3, Glenn 3 Dec 2026: "Both together", codes by "Text and
   email", the log "The same as the trainer", and pain told by "Push
   notification + program"). Studio's /me, step for step: a code by text or
   email, its own cookie (cx_client) that no trainer route reads, and
   nothing saying whether an address is on file. What they see: their
   trainer's current programs for them (not put away), and their sessions;
   what they do: log a session in the same shape their trainer does, and
   delete one they logged. Next time, Coach IQ and the trainer's notes on
   Coach IQ stay the trainer's. */
const meSession = async (req) => portal.clientSessionFor(cookieOf(req, portal.CLIENT_COOKIE));
const asClient = (what, fn, { chosen = true } = {}) => async (req, res) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const me = await meSession(req);
    if (!me) {
      if (cookieOf(req, portal.CLIENT_COOKIE)) res.append("Set-Cookie", portal.clearCookie());
      return res.status(401).json({ error: "Not signed in", code: "signed_out" });
    }
    if (me.renewed) res.append("Set-Cookie", portal.cookieFor(req, cookieOf(req, portal.CLIENT_COOKIE)));
    if (chosen && !me.client) return res.status(409).json({ error: "Choose who you are first.", code: "choose" });
    await fn(req, res, me);
  } catch (err) {
    console.error(`${what} failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
};
const trainerNameOf = async (id) => !id ? "" : (await db.get(`SELECT name FROM coach_accounts WHERE id = ? OR studio_user_id = ? LIMIT 1`, [id, id]))?.name || "";
const meClient = (c) => ({ id: c.id, firstName: c.first_name, lastName: c.last_name });
/* A session as the client is given it: one their trainer logged comes without the trainer's notes on it, the session's
   or an exercise's, nor how the trainer saw them come in (review phase 6; Glenn, 26 Dec 2026: "Keep it private"). */
const sessionForClient = (log) => (log.byClient ? log : { ...log, note: "", details: log.details?.effort ? { effort: log.details.effort } : {},
  entries: log.entries.map(e => ({ ...e, note: "" })) });
/* Their trainer's programs for them, as the client reads them: the plan and
   their last time, never Coach IQ's suggestions or the trainer's checks. */
const programForClient = (full) => {
  const ex = (e) => ({ id: e.id, exerciseId: e.exerciseId, name: e.name, superset: !!e.superset, technique: e.technique || "", drops: e.drops ?? null,
    sets: e.sets, reps: e.reps, load: e.load, loadKg: e.loadKg ?? null, effort: e.effort, tempo: e.tempo, restText: e.restText, rest: e.rest ?? null,
    note: e.note, primary: e.primary || [], secondary: e.secondary || [], ...(e.barbell ? { barbell: true } : {}),
    /* How to do it, once Glenn has reviewed the family's words (Ideas scout idea 3). */
    ...(library.clientHowTo(e.exerciseId) ? { howTo: library.clientHowTo(e.exerciseId) } : {}),
    /* Last time without the note written on it, which may be the trainer's (Glenn, 26 Dec 2026: "Keep it private"). */
    ...(e.lastTime ? { lastTime: { ...e.lastTime, entry: { ...e.lastTime.entry, note: "" } } } : {}),
    /* Their earlier times and where the first set starts (Glenn, 31 Dec 2026), the notes left out the same way. */
    ...(e.recent ? { recent: e.recent.map(x => ({ ...x, entry: { ...x.entry, note: "" } })) } : {}),
    ...(e.start ? { start: e.start } : {}) });
  const brief = (list) => (list || []).map(e => ({ id: e.id, name: e.name, sets: e.sets, reps: e.reps, note: e.note }));
  return { id: full.id, name: full.name, clientId: full.clientId, clientName: full.clientName, goalLabel: full.goalLabel, kindLabel: full.kindLabel,
    notes: full.notes || "", updatedAt: full.updatedAt,
    days: full.days.map(d => ({ id: d.id, name: d.name, notes: d.notes || "", minutes: d.minutes ?? null, warmup: brief(d.warmup), cooldown: brief(d.cooldown), exercises: d.exercises.map(ex),
      ...(d.lastSessions ? { lastSessions: d.lastSessions } : {}) })) };
};
/* What a client sees of their programs (programs.js forClientRows; Glenn, 30 Dec 2026): the current one first, the
   rest as earlier ones, none hidden, and only the current one where the trainer chose that. */
const clientView = async (rows) => programs.forClientRows(rows, (t) => trainerSettings.onlyCurrentOf(t));
const myPrograms = async (c) => {
  const rows = await db.all(`SELECT * FROM coach_programs WHERE client_id = ? AND trainer_id = ? AND archived = 0 ORDER BY updated_at DESC, id`, [c.id, c.trainer_id]);
  const out = [];
  for (const { row, earlier } of await clientView(rows)) out.push({ ...programForClient(await programs.full(c.trainer_id, row, { withCheck: false })), ...(row.current ? { current: true } : {}), ...(earlier ? { earlier: true } : {}) });
  return out;
};
/* Whether a client may log on this program of theirs: 404 when they can't see it, 409 when it is an earlier one. */
const clientMayLog = async (program) => {
  const rows = await db.all(`SELECT * FROM coach_programs WHERE client_id = ? AND trainer_id = ? AND archived = 0 ORDER BY updated_at DESC, id`, [program.client_id, program.trainer_id]);
  const seen = (await clientView(rows)).find(x => x.row.id === program.id);
  if (!seen) return { status: 404, error: "That program is no longer there.", code: "not_found" };
  if (seen.earlier) return { status: 409, error: "That's an earlier program. Log your session on your current one.", code: "earlier" };
  return null;
};
/* Who each record behind an address is, for Which one are you and Switch: their name and their trainer's, since two
   trainers may keep the same person (review phase 6). */
/* A trainer's own record (ensureSelf) is offered as their own page, with no trainer named. */
const meChoices = async (me) => Promise.all(me.choices.map(async c => ({ ...meClient(c), trainerName: Number(c.self) ? null : await trainerNameOf(c.trainer_id), ...(Number(c.self) ? { self: true } : {}) })));
const meAnswer = async (me, today = new Date().toISOString().slice(0, 10)) => {
  if (!me.client) return { choose: await meChoices(me) };
  const c = me.client;
  const conversation = await messages.conversationFor(c.trainer_id, c.id);
  const unread = conversation ? Number((await db.get(`SELECT COUNT(*) AS n FROM coach_messages WHERE conversation_id = ? AND author_kind = 'trainer' AND created_at > ?`,
    [conversation.id, conversation.client_read_at || ""]))?.n || 0) : 0;
  /* Only programs with something to do in them: a trainer's empty draft isn't promised in the greeting (review phase 6). */
  const shown = (await myPrograms(c)).filter(p => p.days.some(d => d.exercises.length));
  const logs = await workoutLogs.logsOf(c.id, null);
  const units = await trainerSettings.unitsOf(c.trainer_id);
  /* Their progress, as their trainer sees it (Glenn, 26 Dec 2026: "On the client's /me"). */
  const progress = await progressOf.progressFor({ clientId: c.id, trainerId: c.trainer_id, logs, goal: await progressOf.goalOf(c.id, c.trainer_id), units });
  const lifting = await progressOf.liftingFor({ logs, trainerId: c.trainer_id });
  /* A trainer's own page (ensureSelf): their programs and logs as any client's, without a trainer to write to. */
  const self = Number(c.self) === 1;
  return { client: { ...meClient(c), email: me.email }, trainerName: self ? null : await trainerNameOf(c.trainer_id), units,
    ...(self ? { self: true } : {}),
    programs: shown, sessions: logs.map(sessionForClient), ...(progress ? { progress } : {}), ...(lifting ? { lifting } : {}),
    welcomed: !!c.welcomed_at, unread, look: await handover.lookOf(c.id),
    /* Their first questions, while they wait to be answered (first-questions.js). */
    ...(await firstWaiting(c) ? { firstQuestions: { trainerName: self ? null : await trainerNameOf(c.trainer_id) } } : {}),
    /* This week's check-in, while it waits (checkins.js): never on a trainer's own page. */
    ...(!self ? await checkinFor(c, logs, today) : {}),
    /* The Program Store's card (step 4), only while it is open. */
    ...(await storeOpen() ? { store: true } : {}),
    /* A member Studio handed over (studio-handover.js): back to Studio's own page, while this session came from there. */
    ...(Number(c.studio) ? { studio: true } : {}), ...(me.via === "studio" ? { backToStudio: `${STUDIO_PUBLIC}/me` } : {}),
    ...(me.choices.length > 1 ? { others: (await meChoices(me)).filter((o, i) => !(me.choices[i].studio && !me.choices[i].trainer_id && o.id !== c.id)) } : {}) };
};

app.post("/api/me/code", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().slice(0, 190);
    if (!portal.emailKey(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Type the email address your trainer has for you.", code: "invalid" });
    const out = await portal.requestCode(req, { email, channel: req.body?.channel === "text" ? "text" : "email" });
    if (out.limited) {
      res.set("Retry-After", String(out.retryAfter));
      return res.status(429).json({ error: "Too many codes asked for. Wait a few minutes and try again.", code: "rate_limited" });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(`POST /me/code failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
app.post("/api/me/verify", async (req, res) => {
  try {
    const out = await portal.verifyCode(req, { email: String(req.body?.email || ""), typed: req.body?.code });
    if (out.error) return res.status(400).json({ error: out.error, code: out.code });
    res.append("Set-Cookie", portal.cookieFor(req, out.token));
    res.set("Cache-Control", "private, no-store");
    const me = await portal.clientSessionFor(out.token);
    res.json(await meAnswer(me));
  } catch (err) {
    console.error(`POST /me/verify failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
/*
 * A trainer's own page (Glenn, 28 Dec 2026: "create a /me for a trainer as well … through an easy button on the app";
 * on the account menu and At a glance). GET /api/self: their own record, made if need be, with what At a glance shows.
 * POST /api/me/as-self: /me signed in as it, no code, as they are signed in already; the page then opens /me.
 */
const selfOf = (user) => coachClients.ensureSelf(user.id, { name: user.name, email: user.email, phone: user.phone });
app.get("/api/self", asSignedIn("GET /self", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  const id = await selfOf(user);
  req._clients = null;
  const me = (await myClients(req, user)).find(c => c.id === id);
  res.set("Cache-Control", "private, no-store");
  res.json({ client: me || { id } });
}));
app.post("/api/me/as-self", asSignedIn("POST /me/as-self", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  const id = await selfOf(user);
  const token = await portal.startSession(req, user.email, id);
  res.append("Set-Cookie", portal.cookieFor(req, token));
  res.set("Cache-Control", "private, no-store");
  res.json({ ok: true, url: "/me" });
}));

/* Back to Coach (Glenn, 1 Jan 2027: "Can we have “back to coach” on the account menu just like “back to studio” here
   from Studio"): Studio's `staffHere` (its server/index.js GET /me page), the menu's way back while this browser is
   signed in to Coach as the same person too: the same email, or the trainer on their own page. */
const coachHere = async (req, me) => {
  try {
    const user = await signedIn(req);
    const same = String(user?.email || "").trim().toLowerCase() === String(me.email || "").trim().toLowerCase();
    return !!user && (same || (Number(me.client?.self) === 1 && me.client.trainer_id === user.id));
  } catch { return false; }
};
/* A client's check-in due today, if their trainer asks for one, they haven't stopped it, and this week's isn't sent. */
async function checkinFor(c, logs, today) {
  const plan = await checkins.planOf(c.id);
  if (!plan?.on || plan.stoppedAt || plan.trainerId !== c.trainer_id) return {};
  const week = await checkins.weekOfClient(c.id, c.trainer_id, logs, today, plan.weekday);
  if (await checkins.answerOf(c.id, week.weekOf)) return {};
  return { checkin: { ...week, trainerName: await trainerNameOf(c.trainer_id), day: plan.weekday } };
}
app.post("/api/me/checkin", asClient("POST /me/checkin", async (req, res, me) => {
  const c = me.client;
  const plan = await checkins.planOf(c.id);
  if (Number(c.self) || !plan?.on || plan.stoppedAt) return res.status(404).json({ error: "There's no check-in waiting for you.", code: "not_waiting" });
  const week = await checkins.weekOfClient(c.id, c.trainer_id, await workoutLogs.logsOf(c.id, null), dayOf(req), plan.weekday);
  const out = await checkins.send(c.id, c.trainer_id, week, req.body || {});
  if (out.error) return res.status(out.status).json({ error: out.error, code: out.status === 400 ? "invalid" : "sent" });
  res.json(await meAnswer(me, dayOf(req)));
}));
app.post("/api/me/checkin/stop", asClient("POST /me/checkin/stop", async (req, res, me) => {
  await checkins.stop(me.client.id);
  res.json(await meAnswer(me, dayOf(req)));
}));

const firstWaiting = async (c) => { const q = await firstQuestions.questionsOf(c.id); return !!(q && !q.answeredAt); };

app.post("/api/me/first-questions", asClient("POST /me/first-questions", async (req, res, me) => {
  const c = me.client;
  const out = await firstQuestions.answer(c.id, req.body || {});
  if (out.error) return res.status(out.status).json({ error: out.error, code: out.status === 400 ? "invalid" : "not_waiting" });
  /* Their trainer told: who, and that there's a yes, never which questions (a lock screen shows a notification). */
  const name = `${c.first_name || ""} ${c.last_name || ""}`.trim() || "A client";
  push.pushTo(out.trainerId, "client_answers", {
    title: out.yes ? `${name} answered yes on the health questions` : `${name} answered your first questions`,
    body: out.yes ? "Talk with them before training. Their answers are on their record." : "Their goal, week, where they train and health are on their record.",
    url: "/", tag: `answers-${c.id}` }).catch(() => {});
  res.json(await meAnswer(me));
}));

app.get("/api/me", asClient("GET /me", async (req, res, me) => {
  const out = await meAnswer(me, dayOf(req));
  res.json(out.choose ? out : { ...out, ...(await coachHere(req, me) ? { coachHere: true } : {}) });
}, { chosen: false }));
/*
 * Their next session with their trainer, for Today's card (Glenn, 1 Jan 2027: "Another card that should be shown is
 * their next session (if they have a trainer)"). Read from Studio's schedule with their trainer's link, as the trainer's
 * Clients list reads it (today.nextOf), kept two minutes per trainer so the page doesn't ask Studio on every visit.
 * Only a trainer linked to Studio has a schedule, and only a client Studio knows is on it; otherwise, or when Studio is
 * slow (5 seconds) or down, no card: `{ next: null }`. A trainer's own page has no trainer to see.
 */
const trainerSchedules = new Map();
async function trainerSchedule(trainerId) {
  const had = trainerSchedules.get(trainerId);
  if (had && Date.now() - had.at < 120000) return had.appointments;
  const a = await db.get(`SELECT studio_key FROM coach_accounts WHERE (studio_user_id = ? OR id = ?) AND studio_key <> ''`, [trainerId, trainerId]);
  const key = a ? studioLink.open(a.studio_key) : "";
  if (!key) return null;
  const r = await fetch(`${STUDIO_ORIGIN}/api/appointments`, { headers: { Authorization: `Bearer ${key}`, "User-Agent": "Trainability Coach" },
    redirect: "manual", signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const appointments = (await r.json()).appointments || [];
  trainerSchedules.set(trainerId, { at: Date.now(), appointments });
  return appointments;
}
app.get("/api/me/next-session", asClient("GET /me/next-session", async (req, res, me) => {
  const c = me.client;
  if (Number(c.self) === 1 || !c.trainer_id) return res.json({ next: null });
  const appointments = await trainerSchedule(c.trainer_id).catch((err) => { console.warn("A client's next session couldn't be read:", err.message); return null; });
  const next = appointments ? today.nextOf({ today: dayOf(req), trainerId: c.trainer_id, appointments })[c.id] : null;
  res.json({ next: next || null });
}));
app.post("/api/me/choose", asClient("POST /me/choose", async (req, res, me) => {
  if (!await portal.chooseClient(me, String(req.body?.clientId || ""))) return res.status(400).json({ error: "Choose one of the people shown.", code: "invalid" });
  const now = await meSession(req);
  const out = await meAnswer(now);
  res.json({ ...out, ...(!out.choose && await coachHere(req, now) ? { coachHere: true } : {}) });
}, { chosen: false }));
app.post("/api/me/logout", async (req, res) => {
  try { await portal.endSession(cookieOf(req, portal.CLIENT_COOKIE)); } catch (err) { console.error(`POST /me/logout failed: ${err.message}`); }
  res.append("Set-Cookie", portal.clearCookie());
  res.json({ ok: true });
});
/* The log form's two lookups, as the trainer's: easier and harder versions, and finding what was done instead (the library only). */
app.get("/api/me/exercises/:id/steps", asClient("GET /me/exercises/steps", async (req, res) => {
  const x = library.exerciseById(String(req.params.id || ""));
  if (!x) return res.json({ easier: [], harder: [] });
  const named = (id) => { const y = library.exerciseById(id); return y ? { id: y.id, name: y.name } : null; };
  res.json({ easier: library.easierOf(x.id).map(named).filter(Boolean), harder: (x.harder || []).map(named).filter(Boolean) });
}));
app.get("/api/me/programs-find", asClient("GET /me/programs-find", async (req, res, me) => {
  const out = await library.findExercise(me.client.trainer_id, String(req.query.q || "").slice(0, 120));
  res.json({ found: (out.found || []).map(x => ({ id: x.id, name: x.theirName || x.name })) });
}));
/* Pain told to the trainer by push when it's 4 or more, or on the same exercise the time before (as Next time's alert). */
async function tellPain(c, row) {
  /* A trainer's own pain is theirs already: nobody else to tell. */
  if (await coachClients.isSelf(c.id)) return;
  const { byExercise } = await workoutLogs.historyOf(c.id);
  const name = `${c.first_name} ${c.last_name}`.trim();
  for (const e of row.entries) {
    if (!e.pain) continue;
    const before = (byExercise.get(doneExerciseId(e)) || []).filter(x => x.entry?.done)[1];
    const twice = !!before?.entry?.pain;
    if (!twice && !((e.pain.level || 0) >= 4)) continue;
    const exercise = doneExerciseName(e) || "an exercise";
    await push.pushTo(c.trainer_id, "client_pain", {
      title: `${name}: pain during ${exercise}`,
      body: `${painText(e)}${twice ? ", and the session before" : ""}, in their own log. Check with them before the next session.`,
      url: "/", tag: `pain-${c.id}-${row.doneOn}`,
    });
  }
}
app.post("/api/me/sessions", asClient("POST /me/sessions", async (req, res, me) => {
  const c = me.client;
  const program = await programs.programOf(c.trainer_id, String(req.body?.programId || ""));
  if (!program || program.client_id !== c.id || Number(program.archived)) return res.status(404).json({ error: "That program is no longer there.", code: "not_found" });
  const refused = await clientMayLog(program);
  if (refused) return res.status(refused.status).json({ error: refused.error, code: refused.code });
  const full = await programs.full(c.trainer_id, program, { withCheck: false });
  const names = new Map();
  for (const e of Array.isArray(req.body?.entries) ? req.body.entries : []) {
    const id = typeof e?.change?.exerciseId === "string" ? e.change.exerciseId.slice(0, 64) : "";
    const x = id && library.exerciseById(id);
    if (x) names.set(id, x.name);
  }
  const checked = workoutLogs.check(req.body, full, names);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  if (await workoutLogs.alreadySent(c.id, checked.row)) return res.json(await meAnswer(me));
  const name = `${c.first_name} ${c.last_name}`.trim();
  workoutLogs.markAsks(checked.row, "open");
  await workoutLogs.add(c.id, { id: c.trainer_id, name }, checked.row, { byClient: true });
  await tellPain(c, checked.row);
  await tellAsks(c, checked.row);
  res.json(await meAnswer(me));
}));
app.delete("/api/me/sessions/:id", asClient("DELETE /me/sessions", async (req, res, me) => {
  /* Their own record (a trainer's Your own training): the sessions they logged from Coach are theirs too. */
  const done = await workoutLogs.removeByClient(String(req.params.id || ""), me.client.id, { selfOf: Number(me.client.self) ? me.client.trainer_id : null });
  if (done === "not_found") return res.status(404).json({ error: "Not found", code: "not_found" });
  if (done === "not_yours") return res.status(403).json({ error: "Your trainer logged this one, so only they can delete it.", code: "not_yours" });
  res.json(await meAnswer(me));
}));

/* The welcome, once (Studio's POST /api/me/welcomed; Glenn, 26 Dec 2026: "Welcome note once"). */
/* The client's own goal (server/goals.js), from their trainer, to their device's date: they may change only its words. */
const meGoal = async (req, me) => {
  const c = me.client;
  const data = await keyGoalData(c.id, c.trainer_id, dayOf(req));
  return { goal: goals.view(await goals.liveOf(c.id, c.trainer_id), data), units: data.units, today: data.today };
};
app.get("/api/me/goal", asClient("GET /me/goal", async (req, res, me) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await meGoal(req, me));
}));
/* The heaviest working set of each exercise before a session, for Share my workout's "New best"
   (src/lib/share-picture.js): Coach's logs and Studio's session numbers, as the goal counts them. `ids` (up to 30),
   `before` the session's day (later days left out) and `except` the session itself (or `latest=1`). { bests: { exerciseId: kg } }. */
app.get("/api/me/bests", asClient("GET /me/bests", async (req, res, me) => {
  res.set("Cache-Control", "private, no-store");
  const ids = String(req.query.ids || "").split(",").filter(Boolean).slice(0, 30);
  const before = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.before || "")) ? String(req.query.before) : dayOf(req);
  const except = String(req.query.except || "");
  const c = me.client;
  /* A workout just ended has no id on the page yet (POST /me/sessions answers with /me): `latest=1` leaves out that
     day's newest log instead, the one just saved. */
  let own = (await workoutLogs.logsOf(c.id, c.trainer_id)).filter(l => l.doneOn <= before && (!except || l.id !== except));
  if (!except && req.query.latest === "1") { const k = own.findIndex(l => l.doneOn === before); if (k >= 0) own = own.filter((_, j) => j !== k); }
  const logs = studioNumbers.together(own, await numbersByKey(c.trainer_id, c.id)).filter(l => l.doneOn <= before);
  const bests = {};
  for (const id of ids) {
    const kg = Math.max(0, ...goalsLib.setsOf(logs, id).filter(x => x.reps > 0).map(x => x.kg || 0));
    if (kg > 0) bests[id] = kg;
  }
  res.json({ bests });
}));
app.put("/api/me/goal/words", asClient("PUT /me/goal/words", async (req, res, me) => {
  const w = goals.checkWords(req.body?.words);
  if (w.error) return res.status(400).json(w);
  if (!w.words) return res.status(400).json({ error: "Write your goal in a few words.", code: "no_words" });
  if (!await goals.setWords(me.client.id, me.client.trainer_id, w.words)) return res.status(404).json({ error: "Your trainer hasn't set a goal with you yet.", code: "no_goal" });
  res.json(await meGoal(req, me));
}));
/* The client's own nutrition (server/nutrition.js): their targets and today's habits, to their device's date; and a tick. */
app.get("/api/me/nutrition", asClient("GET /me/nutrition", async (req, res, me) => {
  const n = await nutrition.nutritionOf(me.client.id, dayOf(req));
  res.json({ ...n, ideas: undefined, setBy: undefined, units: await trainerSettings.unitsOf(me.client.trainer_id) });
}));
app.post("/api/me/habits/:key/tick", asClient("POST /me/habits/tick", async (req, res, me) => {
  const out = await nutrition.tick(me.client.id, req.params.key, String(req.body?.day || ""), req.body?.on !== false);
  if (out.notFound) return res.status(404).json({ error: "That habit is no longer one of yours.", code: "not_found" });
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  res.json({ ...await nutrition.nutritionOf(me.client.id, String(req.body?.day || "")), ideas: undefined, units: await trainerSettings.unitsOf(me.client.trainer_id) });
}));
/* The same for a client kept in Studio, on Studio's /me (docs/STUDIO-PROMPTS.md, prompt 14; Glenn, 30 Dec 2026: "I'm
   building all the prompts in studio now"): server to server with the client link's secret, in /me's shape, the
   trainer's units, no ideas. Studio keeps nothing of it. */
/* The trainer's own habits (selfOf) are told apart by this mark on their key: both lists number theirs h1, h2… */
const SELF_HABIT = "self-";
const linkNutrition = async (clientId, day, selfId = null) => {
  const n = await nutrition.nutritionOf(clientId, day);
  const by = await db.get(`SELECT trainer_id FROM coach_nutrition WHERE client_id = ?`, [clientId]);
  const own = selfId ? await nutrition.nutritionOf(selfId, day) : null;
  const ownBy = selfId ? await db.get(`SELECT trainer_id FROM coach_nutrition WHERE client_id = ?`, [selfId]) : null;
  /* The client's targets; the trainer's own when the client has none (set by the trainer themselves). */
  const t = n.targets || own?.targets || null;
  const habit = (h, key) => ({ key, name: h.name, dueToday: h.dueToday, streak: h.streak, week: h.week });
  const habits = [...n.habits.map(h => habit(h, h.key)), ...(own ? own.habits.map(h => habit(h, `${SELF_HABIT}${h.key}`)) : [])];
  return {
    today: n.today, units: await trainerSettings.unitsOf(by?.trainer_id || ownBy?.trainer_id || ""),
    week: own ? { due: n.week.due + own.week.due, kept: n.week.kept + own.week.kept } : n.week,
    targets: t ? { mode: t.mode, kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, waterMl: t.waterMl, note: t.note, setOn: t.setOn, setBy: t.setBy } : null,
    habits,
  };
};
app.get("/api/client-link/nutrition", linkRoute("client-link nutrition", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  res.json(await linkNutrition(clientId, dayOf(req), await selfRecordOf(req)));
}));
app.post("/api/client-link/habits/:key/tick", linkRoute("client-link habit tick", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const day = String(req.body?.day || "");
  const selfId = await selfRecordOf(req);
  const key = String(req.params.key || "");
  /* One of the trainer's own (selfOf), ticked on their own page. */
  const mine = selfId && key.startsWith(SELF_HABIT);
  const out = await nutrition.tick(mine ? selfId : clientId, mine ? key.slice(SELF_HABIT.length) : key, day, req.body?.on !== false);
  if (out.notFound) return res.status(404).json({ error: "That habit is no longer one of yours.", code: "not_found" });
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  res.json(await linkNutrition(clientId, day, selfId));
}));
app.post("/api/me/welcomed", asClient("POST /me/welcomed", async (req, res, me) => {
  await db.run(`UPDATE coach_clients SET welcomed_at = ? WHERE id = ? AND welcomed_at IS NULL`, [new Date().toISOString(), me.client.id]);
  await db.run(`UPDATE coach_studio_members SET welcomed_at = ? WHERE studio_client_id = ? AND welcomed_at IS NULL`, [new Date().toISOString(), me.client.id]);
  res.json({ ok: true });
}));

/* How their page looks (/me's Accessibility, Studio's six as a Coach account's; 30 Dec 2026, with the hand-over from
   Studio, whose member's look is copied once): `{ look }` back. */
app.post("/api/me/look", asClient("POST /me/look", async (req, res, me) => {
  const look = await handover.setLook(me.client.id, String(req.body?.key || ""), req.body?.value);
  if (!look) return res.status(400).json({ error: "That is not one of the choices for how a screen looks", code: "invalid" });
  res.json({ look });
}));

/* Studio's Open your program (studio-handover.js; Studio's Coach prompt 8): its ticket (prompt 11's, studioTicket),
   who they are from Studio, their member record made the first time, and a /me session marked as Studio's, on their
   program. A ticket opens one session. What went wrong is said on /me/studio (me/StudioGone.jsx), with Back to Studio. */
app.get("/me/studio", async (req, res, next) => {
  const ticket = String(req.query.ticket || "");
  if (!ticket) return next();
  res.set("Cache-Control", "private, no-store");
  try {
    const { clientId, selfOf } = studioTicketFull(ticket) || {};
    if (!clientId || !await handover.spend(ticket)) return res.redirect(302, "/me/studio?gone=1");
    const p = await handover.profileOf(STUDIO_ORIGIN, LINK_SECRET(), clientId);
    /* Studio slow (5 seconds) or answering 404: somebody Coach already has is signed in with the look they have; only
       a first open needs Studio's answer, to make their page. */
    const had = p.profile ? null : await handover.memberOf(clientId);
    if (!p.profile && !had) return res.redirect(302, p.gone ? "/me/studio?unknown=1" : "/me/studio?down=1");
    const m = p.profile ? await handover.memberFrom(p.profile) : { id: had.id, email: had.email, made: false };
    if (m.error) return res.redirect(302, "/me/studio?noemail=1");
    /* A member who is also on Studio's team (selfOf, inside the signed ticket): their own page, not Which one are you,
       when that record is behind the same email. Their Studio client record stays in Switch while another trainer
       gives them something there. */
    const self = selfOf && await db.get(`SELECT id FROM coach_clients WHERE trainer_id = ? AND self = 1 AND archived = 0`, [selfOf]);
    const opens = self && (await portal.signInClients(m.email)).some(c => c.id === self.id) ? self.id : m.id;
    /* Studio's look onto the page they land on, and onto their Studio record too when that isn't it (selfOf). */
    if (p.profile) {
      await handover.copyLook(m.id, p.profile.appearance);
      if (opens !== m.id) await handover.copyLook(opens, p.profile.appearance);
    }
    const t = await portal.startSession(req, m.email, opens, { via: "studio" });
    res.append("Set-Cookie", portal.cookieFor(req, t));
    console.log(`Studio handed over ${m.id}${m.made ? " (their Coach page made)" : ""}${opens !== m.id ? " onto their own page" : ""}`);
    /* Studio's habits card (its prompt 14, "as B") opens Coach on their habits: `to=nutrition`. */
    /* The look rides in the address's fragment (never sent to a server), so index.html puts it on before anything is
       drawn: no moment of the old theme (Studio's request, 1 Jan 2027). */
    const look = await handover.lookOf(opens);
    const shown = look ? `#look=${encodeURIComponent(JSON.stringify(look))}` : "";
    res.redirect(302, `${req.query.to === "nutrition" ? "/me?from=studio&to=nutrition" : "/me?from=studio"}${shown}`);
  } catch (err) {
    console.error(`/me/studio failed: ${err.message}`);
    res.redirect(302, "/me/studio?down=1");
  }
});

/* Messages with their trainer, on their own page (review phase 6; Glenn, 26 Dec 2026: "Messages with trainer"): the
   one conversation a client kept in Coach has, read as Studio's /me reads its chat (only what's new with ?after=), and
   their answers, words only, as on Studio's. Attachments come by /api/me/files, which asks who they are. */
const meFiles = (thread) => ({
  ...thread,
  messages: thread.messages.map(m => ({ ...m, attachments: m.attachments.map(a => (a.kind === "picture" || a.kind === "video")
    ? { ...a, url: `/api/me/files/${a.id}`, ...(a.still?.startsWith("/api/") ? { still: `/api/me/files/${a.id}/still` } : {}) }
    : a.kind === "photos" && a.photos ? { ...a, photos: { ...a.photos, sets: a.photos.sets.map((x, n) => ({ ...x,
      photos: Object.fromEntries((x.angles || []).map(g => [g, `/api/me/files/${a.id}/photo/${n}/${g}`])) })) } }
    : a.kind === "report" && a.report?.photos ? { ...a, report: { ...a.report, photos: { ...a.report.photos, sets: a.report.photos.sets.map((x, n) => ({ ...x,
      photos: Object.fromEntries((x.angles || []).map(g => [g, `/api/me/files/${a.id}/photo/${n}/${g}`])) })) } } }
    : a) })),
});
/* Their health tracker, on their own page (Glenn, 28 Dec 2026: "From their /me page"; 29 Dec 2026, WHOOP and Fitbit
   too): connect one, see it, disconnect. The /oura paths stay for pages already open. */
const meTracker = asClient("GET /me/tracker", async (req, res, me) => {
  const c = me.client;
  const client = { id: c.id, dateOfBirth: c.date_of_birth || "" };
  try { res.json({ ...(await trackerAnswer(c.id, { tz: tzOf(req), client, sessions: [], studioClient: false })), units: await trainerSettings.unitsOf(c.trainer_id) }); }
  catch (err) { console.warn(`A tracker couldn't be read: ${err.message}`); trackerDown(res, err); }
});
/* This morning's, for Start the workout? on their own page (Glenn, 30 Dec 2026: "If connected to a device (such as
   Oura), let's show relevant info before you start"): Oura's readiness, WHOOP's recovery or a Fitbit's night, or null. */
app.get("/api/me/tracker/today", asClient("GET /me/tracker/today", async (req, res, me) => {
  res.set("Cache-Control", "private, no-store");
  const status = await trackers.statusOf(me.client.id);
  if (!status) return res.json({ morning: null });
  try { const day = await trackers.morningOf(status, me.client.id, tzOf(req)); res.json({ morning: day ? { ...day, tracker: day.tracker || status.kind } : null }); }
  catch { res.json({ morning: null }); }
}));
app.get("/api/me/oura", meTracker);
app.get("/api/me/tracker", meTracker);
const kindAsked = (req) => { const k = String(req.body?.kind || "oura"); return trackers.mod(k) ? k : null; };
const meConnect = asClient("POST /me/tracker/connect", async (req, res, me) => {
  const kind = kindAsked(req);
  if (!trackers.offered(kind)) return res.status(503).json({ error: `${TRACKERS[kind]?.name || "That tracker"} can't be connected here yet.`, code: "oura_off" });
  res.json({ url: await trackers.mod(kind).startUrl(me.client.id, "me", coachOrigin(req)) });
});
app.post("/api/me/oura/connect", meConnect);
app.post("/api/me/tracker/connect", meConnect);
/* One of them (?kind=garmin), or every one (no kind: the older screens, and Stop for a trainer). */
const kindToStop = (req) => { const k = String(req.query.kind || ""); return k && trackers.mod(k) ? k : null; };
const meDisconnect = asClient("DELETE /me/tracker", async (req, res, me) => {
  const kind = kindToStop(req);
  if (kind) await trackers.disconnect(me.client.id, kind); else await trackers.disconnectAll(me.client.id);
  res.json({ connected: !!(await trackers.statusOf(me.client.id)) });
});
/* Which each kind of reading comes from, with two or more connected (Glenn, 2 Jan 2027: "Build two trackers at
   once"): `{ mornings, workouts }`, each a kind they have connected, or null for Coach's choice. Theirs to choose. */
app.put("/api/me/tracker/use", asClient("PUT /me/tracker/use", async (req, res, me) => {
  const status = await trackers.statusOf(me.client.id);
  const asked = {};
  for (const k of ["mornings", "workouts"]) {
    const v = req.body?.[k];
    if (v === undefined) continue;
    if (v !== null && !status?.kinds.includes(v)) return res.status(400).json({ error: "That tracker isn't connected.", code: "invalid" });
    asked[k] = v;
  }
  await trackers.setUse(me.client.id, asked);
  const now = await trackers.statusOf(me.client.id);
  res.json({ morningsFrom: now?.mornings || null, workoutsFrom: now?.workouts || null });
}));
app.delete("/api/me/oura", meDisconnect);
app.delete("/api/me/tracker", meDisconnect);
/* The link a trainer sent (a client of Trainability Studio): who it is for, which trackers can be connected, and
   starting from it. No sign-in: the link is the key, seven days and once. */
const linkInfo = async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const l = await oura.linkOf(String(req.query.t || ""));
  if (!l) return res.status(404).json({ error: "This link has been used or has run out. Ask your trainer for a new one.", code: "link_gone" });
  const studio = l.trainerId === "studio";
  const trainerName = studio ? "" : await trainerNameOf(l.trainerId);
  res.json({ trainerName, studio, configured: trackers.anyConfigured(), kinds: trackers.configuredKinds() });
};
app.get("/api/oura/link", linkInfo);
app.get("/api/tracker/link", linkInfo);
const linkStart = async (req, res) => {
  const l = await oura.linkOf(String(req.body?.t || ""));
  if (!l) return res.status(404).json({ error: "This link has been used or has run out. Ask your trainer for a new one.", code: "link_gone" });
  const kind = kindAsked(req);
  if (!trackers.offered(kind)) return res.status(503).json({ error: `${TRACKERS[kind]?.name || "That tracker"} can't be connected here yet.`, code: "oura_off" });
  res.json({ url: await trackers.mod(kind).startUrl(l.clientId, "link", coachOrigin(req)) });
};
app.post("/api/oura/link/start", linkStart);
/* Studio's own member page hands a member over to connect their tracker (docs/STUDIO-PROMPTS.md, prompt 11): a ticket
   Studio signed with the client link's secret, base64url(JSON { clientId, exp }) + "." + HMAC-SHA256 of that part
   (hex or base64url), ten minutes. Coach trusts the signature as the client-link routes trust Studio's clientId, and
   turns it into a one-time link marked as Studio's, so the page offers Back to Trainability at the end. */
const studioTicket = (ticket) => {
  const secret = LINK_SECRET();
  const dot = ticket.lastIndexOf(".");
  if (!secret || dot < 1) return null;
  const body = ticket.slice(0, dot), sig = ticket.slice(dot + 1);
  const mac = crypto.createHmac("sha256", secret).update(body).digest();
  const ok = [mac.toString("hex"), mac.toString("base64url")].some(want => {
    const a = Buffer.from(sig), b = Buffer.from(want);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!ok) return null;
  let t;
  try { t = JSON.parse(Buffer.from(body, "base64url").toString("utf8")); } catch { return null; }
  const exp = Number(t?.exp) < 1e12 ? Number(t?.exp) * 1000 : Number(t?.exp);
  const clientId = String(t?.clientId || "");
  if (!clientId || clientId.length > 64 || !(exp > Date.now()) || exp > Date.now() + 15 * 60000) return null;
  return clientId;
};
/* The same ticket with what else is signed inside it: `{ clientId, selfOf }` (selfOf "" on everybody else's). */
const studioTicketFull = (ticket) => {
  const clientId = studioTicket(ticket);
  if (!clientId) return null;
  const body = ticket.slice(0, ticket.lastIndexOf("."));
  let selfOf = "";
  try { selfOf = String(JSON.parse(Buffer.from(body, "base64url").toString("utf8"))?.selfOf || ""); } catch { /* signed, so read already */ }
  return { clientId, selfOf: selfOf.length <= 64 ? selfOf : "" };
};
app.get("/oura/studio", async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const clientId = studioTicket(String(req.query.ticket || ""));
    if (!clientId) return res.redirect(302, "/oura?bad=studio&from=studio");
    res.redirect(302, `/oura?t=${await oura.newLink(clientId, "studio")}&from=studio`);
  } catch (err) {
    console.error(`/oura/studio failed: ${err.message}`);
    res.redirect(302, "/oura?bad=studio&from=studio");
  }
});
app.post("/api/tracker/link/start", linkStart);
/* The service sends them back here: on to /me, or to the link's page, saying how it went. Since 2 Jan 2027 the others
   stay connected (trackers.js, several at once); a link they came by is spent once it worked. */
for (const kind of ["oura", "garmin", "whoop", "fitbit"]) {
  app.get(`/api/${kind}/callback`, async (req, res) => {
    try {
      const r = await trackers.mod(kind).finish({ code: req.query.code, state: req.query.state, error: req.query.error }, coachOrigin(req));
      const studio = r.via === "link" && r.clientId && await oura.studioLink(r.clientId);
      if (r.clientId && r.via === "link") await oura.spendLink(r.clientId);
      const to = r.via === "link" ? "/oura" : "/me";
      res.redirect(302, `${to}?oura=${r.error || "connected"}&kind=${kind}${studio ? "&from=studio" : ""}${r.said ? `&said=${encodeURIComponent(r.said)}` : ""}`);
    } catch (err) {
      console.error(`${TRACKERS[kind].name} callback failed: ${err.message}`);
      res.redirect(302, `/me?oura=down&kind=${kind}`);
    }
  });
}

/*
 * A client's Oura ring around one of their Studio sessions, for Studio (Glenn, 28 Dec 2026: "Are we able to sync with
 * Studio about the clients Oura information just before, during, right after their workout?", then "Yes build it,
 * right before and after is probably enough so drop during"). Server to server with the client link's secret, as the
 * other /api/client-link routes; Studio decides who may see it (the client's own trainers and admins: Studio prompt 12).
 * Coach reads Oura as it does for its own screens and keeps nothing.
 *
 * GET /api/client-link/oura/session?clientId&date=YYYY-MM-DD&start=<minutes after midnight>&duration=<minutes>
 *   [&tz=<IANA zone>][&dateOfBirth=YYYY-MM-DD]
 * → { connected: false }
 * → { connected: true, membership: false } (the service says their membership ended) | { connected: true, ouraDown: true }
 *   Since 29 Dec 2026 any tracker (trackers.js): `tracker` is "oura", "whoop" or "fitbit" and `scoreName` the morning's
 *   score ("Readiness", WHOOP's "Recovery", a percentage, or null: a Fitbit has none, so `before.score` is null and
 *   `before.hrv`, `restingHr` and `sleepSeconds` say the night). WHOOP sends no heart-rate readings: its `after.heart`
 *   is the workout it recorded over the session (`samples` null, with `strain` and `zones`, milliseconds in its six
 *   zones), `recovery` is null, and `waiting` only for a day after the session.
 * → { connected: true, before: <readiness that morning> | null,
 *     after: { ended, heart: { samples, avg, peak, hardMinutes } | null, recovery: { minutes, bpm, drop } | null,
 *              nextMorning: <readiness> | null, waiting } | null }
 *   `after` is null until the session has ended; `waiting` while it has ended and the ring hasn't sent its heart rate
 *   yet (it comes when their phone syncs with the Oura app).
 */
app.get("/api/client-link/oura/session", linkRoute("client-link oura session", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const date = String(req.query.date || ""), start = Number(req.query.start), duration = Number(req.query.duration) || 60;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(start) || start < 0 || start >= 1440 || duration <= 0 || duration > 600) {
    return res.status(400).json({ error: "Which session? date, start (minutes) and duration.", code: "invalid" });
  }
  const status = await trackers.statusOf(clientId);
  if (!status) return res.json({ connected: false });
  const tz = tzOf(req);
  const startMs = ouraWords.utcOf(date, start, tz), endMs = startMs + duration * 60000;
  const tracker = { tracker: status.kind, scoreName: TRACKERS[status.kind].score };
  try {
    const got = await trackers.around(status, clientId, { date, startMs, endMs, dateOfBirth: String(req.query.dateOfBirth || "") });
    if (!got) return res.json({ connected: false, dropped: trackers.droppedOf(clientId) });
    /* With two connected, the morning may have come from the other: named for the one it came from. */
    const by = got.before?.tracker || status.kind;
    res.json({ connected: true, tracker: by, scoreName: TRACKERS[by].score, ...got });
  } catch (err) { console.warn(`A tracker couldn't be read for Studio: ${err.message}`); trackerDown(res, err, tracker); }
}));

/*
 * The same for any device, in one shape (Studio, Glenn, 2 Jan 2027: "Can we make this non device specific, since we are
 * about to connect with Garmin as well, and other devices to follow", then "Yes, all four"): Studio's In session bar,
 * its In session dialog and the online training video. Same Bearer and query as /oura/session, which keeps answering
 * as it did until Studio has moved over.
 *
 * GET /api/client-link/tracker/session?clientId&date&start&duration[&tz][&dateOfBirth]
 * → { connected: false }
 * → { connected: true, device: { kind, name }, notSharing, providerDown,
 *     before: { ready: { score, label, source } | null, hrv, restingHr, sleepSeconds, low } | null,
 *     during?: { latest: { bpm, at }, avg, peak, points: [[iso, bpm]] },   only while the session is on
 *     after?: { heart: { avg, peak, hardMinutes } | null, recovery: { drop, minutes } | null, waiting,
 *               nextMorning: { score, label, source } | null } }          once it has ended
 * Studio waits five seconds, so past four and a half this answers providerDown and lets the read finish, to be ready
 * (kept) for the next ask.
 */
const TRACKER_ANSWER_MS = 4500;
app.get("/api/client-link/tracker/session", linkRoute("client-link tracker session", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const date = String(req.query.date || ""), start = Number(req.query.start), duration = Number(req.query.duration) || 60;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(start) || start < 0 || start >= 1440 || duration <= 0 || duration > 600) {
    return res.status(400).json({ error: "Which session? date, start (minutes) and duration.", code: "invalid" });
  }
  res.set("Cache-Control", "private, no-store");
  const status = await trackers.statusOf(clientId);
  if (!status) return res.json({ connected: false });
  const startMs = ouraWords.utcOf(date, start, tzOf(req)), endMs = startMs + duration * 60000;
  const device = { kind: status.workouts || status.kind, name: TRACKERS[status.workouts || status.kind].device };
  const reading = trackers.sessionAnswer(status, clientId, { date, startMs, endMs, dateOfBirth: String(req.query.dateOfBirth || "") });
  reading.catch(() => {});
  let late;
  const slow = new Promise(resolve => { late = setTimeout(() => resolve("slow"), TRACKER_ANSWER_MS); });
  try {
    const got = await Promise.race([reading, slow]);
    if (got === "slow") return res.json({ connected: true, device, notSharing: false, providerDown: true });
    if (!got) return res.json({ connected: false });
    res.json({ connected: true, notSharing: false, providerDown: false, ...got });
  } catch (err) {
    console.warn(`A tracker couldn't be read for Studio: ${err.message}`);
    const notSharing = err.code === "oura_membership" || err.code === "tracker_membership";
    res.json({ connected: true, device, notSharing, providerDown: !notSharing });
  } finally { clearTimeout(late); }
}));

app.get("/api/me/messages", asClient("GET /me/messages", async (req, res, me) => {
  const c = me.client;
  const trainerName = await trainerNameOf(c.trainer_id);
  const conversation = await messages.conversationFor(c.trainer_id, c.id);
  if (!conversation) return res.json({ trainerName, id: null, messages: [], since: false, seen: null });
  const thread = await messages.clientThread(conversation, { after: req.query.after ? String(req.query.after) : null });
  for (const m of thread.messages) {
    m.attachments = await Promise.all(m.attachments.map(async a => (a.kind === "program"
      ? messages.attachmentShape(await messages.attachmentFor(a.id, { clientId: c.id })) : a)));
  }
  res.json({ ...meFiles(thread), trainerName: trainerName || thread.trainerName });
}));
app.post("/api/me/messages", asClient("POST /me/messages", async (req, res, me) => {
  const c = me.client;
  if (!c.trainer_id) return res.status(400).json({ error: "There's no trainer to write to here yet.", code: "no_trainer" });
  const bad = messages.checkMessage({ text: req.body?.text });
  if (bad) return res.status(400).json({ error: bad === "Write a message or attach something." ? "Write a message." : bad, code: "invalid" });
  const name = `${c.first_name} ${c.last_name}`.trim();
  const trainerName = await trainerNameOf(c.trainer_id);
  const conversation = await messages.conversationStarted(c.trainer_id, trainerName, c.id, name);
  await messages.sendFromClient(conversation, { clientName: name, text: req.body.text });
  const words = String(req.body.text).trim().replace(/\s+/g, " ");
  push.pushTo(c.trainer_id, "client_message", {
    title: name || "A client", body: words.length > 140 ? `${words.slice(0, 139)}…` : words,
    url: `/?open=messages&client=${encodeURIComponent(c.id)}`, tag: `msg-${conversation.id}`,
  }).catch(() => {});
  const thread = await messages.clientThread(await messages.conversationById(conversation.id));
  res.json({ ...meFiles(thread), trainerName });
}));
const meAttachment = async (req, res, me) => {
  const a = await messages.attachmentFor(req.params.id, { clientId: me.client.id });
  if (!a || !a.message_id) { res.status(404).json({ error: "Not found", code: "not_found" }); return null; }
  return a;
};
app.get("/api/me/files/:id", asClient("GET /me/files", async (req, res, me) => {
  const a = await meAttachment(req, res, me);
  if (a) sendAttachmentFile(res, a);
}));
app.get("/api/me/files/:id/still", asClient("GET /me/files/still", async (req, res, me) => {
  const a = await meAttachment(req, res, me);
  if (a) sendStill(res, a);
}));
app.get("/api/me/files/:id/photo/:n/:angle", asClient("GET /me/files/photo", async (req, res, me) => {
  const a = await meAttachment(req, res, me);
  if (!a) return;
  if ((a.kind !== "photos" && a.kind !== "report") || !/^[01]$/.test(req.params.n) || !["front", "left", "right", "back"].includes(req.params.angle)
    || await messages.photosHidden(a.client_id)) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendPhoto(res, messages.attachmentPhotoPath(a.id, req.params.n, req.params.angle));
}));

/* Notifications on their phone (Studio's /api/me/push; Glenn, 26 Dec 2026: "Notifications"): the trainer's own five
   calls (push.js), for the client, whose device carries a new message from their trainer and a new program. */
const asPushClient = (what, fn) => asClient(what, async (req, res, me) => {
  const who = { id: me.client.id, isClient: true };
  try { await fn(req, res, who); } catch (err) {
    if (err.status && err.code?.startsWith("push_")) return res.status(err.status).json({ error: err.message, code: err.code });
    throw err;
  }
});
app.get("/api/me/push", asPushClient("GET /me/push", async (_req, res, who) => {
  const kinds = push.kindChoices(who);
  res.json({ publicKey: kinds.length ? push.publicKey() : null, kinds });
}));
app.post("/api/me/push/lookup", asPushClient("POST /me/push/lookup", async (req, res, who) => res.json(await push.lookup(who, req.body?.endpoint))));
app.put("/api/me/push", asPushClient("PUT /me/push", async (req, res, who) =>
  res.json(await push.subscribe(who, { subscription: req.body?.subscription, kinds: req.body?.kinds, userAgent: req.get("user-agent") }))));
app.post("/api/me/push/off", asPushClient("POST /me/push/off", async (req, res, who) => res.json(await push.unsubscribe(who, req.body?.endpoint))));
app.post("/api/me/push/test", asPushClient("POST /me/push/test", async (req, res, who) => res.json(await push.pushTest(who, req.body?.endpoint))));

/* Face ID or a fingerprint for their page (Studio's /api/me/passkeys, its `MEMBER`; Glenn, 26 Dec 2026: "Face ID after a
   code"): offered after a code; set up within ten minutes of one, or after a fresh code sent to their own address. */
const mePasskeyWho = (me) => ({ id: me.client.id, email: me.email, name: `${me.client.first_name} ${me.client.last_name}`.trim() || me.email });
app.get("/api/me/passkeys", asClient("GET /me/passkeys", async (req, res, me) =>
  res.json({ devices: await passkeys.listFor(me.client.id, passkeys.MEMBER), proved: portal.proved(me) })));
app.post("/api/me/passkeys/code", asClient("POST /me/passkeys/code", async (req, res, me) => {
  const out = await portal.requestCode(req, { email: me.email, channel: req.body?.channel === "text" ? "text" : "email" });
  if (out.limited) {
    res.set("Retry-After", String(out.retryAfter));
    return res.status(429).json({ error: "Too many codes asked for. Wait a few minutes and try again.", code: "rate_limited" });
  }
  res.json({ ok: true, email: me.email });
}));
app.post("/api/me/passkeys/options", asClient("POST /me/passkeys/options", async (req, res, me) => {
  if (!portal.proved(me)) {
    const typed = String(req.body?.code || "");
    if (!typed) return res.status(403).json({ error: "Type the code we send you first.", code: "prove_code" });
    const out = await portal.verifyCode(req, { email: me.email, typed, session: false });
    if (out.error) return res.status(400).json({ error: out.error, code: "prove_code_wrong" });
    await portal.noteProved(me);
  }
  const out = await passkeys.addOptions(mePasskeyWho(me), req, passkeys.MEMBER);
  if (out.error) return res.status(out.statusCode).json({ error: out.error, code: out.code });
  res.json(out);
}));
app.post("/api/me/passkeys", asClient("POST /me/passkeys", async (req, res, me) => {
  const fresh = await meSession(req);
  if (!portal.proved(fresh)) return res.status(403).json({ error: "Type the code we send you first.", code: "prove_code" });
  const out = await passkeys.add(mePasskeyWho(me), req, req.body?.answer, passkeys.MEMBER);
  if (out.error) return res.status(out.statusCode).json({ error: out.error, code: out.code });
  res.json({ ...out, devices: await passkeys.listFor(me.client.id, passkeys.MEMBER) });
}));
app.delete("/api/me/passkeys/:id", asClient("DELETE /me/passkeys", async (req, res, me) => {
  const out = await passkeys.remove(me.client.id, req.params.id, passkeys.MEMBER);
  if (out.error) return res.status(out.statusCode).json({ error: out.error, code: out.code });
  res.json({ devices: await passkeys.listFor(me.client.id, passkeys.MEMBER) });
}));
/* Signing in with one: no address asked, the device says whose; the client it was made for, if they can still sign in. */
app.post("/api/me/passkey/options", async (req, res) => {
  try { res.set("Cache-Control", "private, no-store").json(await passkeys.signInOptions(req, passkeys.MEMBER)); } catch (err) {
    console.error(`POST /me/passkey/options failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
app.post("/api/me/passkey", async (req, res) => {
  try {
    const out = await passkeys.signIn(req, req.body?.answer, passkeys.MEMBER);
    if (out.error) return res.status(out.statusCode).json({ error: out.error, code: out.code });
    const c = await db.get(`SELECT id, email FROM coach_clients WHERE id = ? AND archived = 0`, [out.accountId])
      || await db.get(`SELECT studio_client_id AS id, email FROM coach_studio_members WHERE studio_client_id = ?`, [out.accountId]);
    if (!c || !(await portal.signInClients(c.email)).some(x => x.id === c.id)) {
      return res.status(401).json({ error: "This device isn't set up for your page any more. Sign in with a code, then set it up again.", code: "passkey_unknown" });
    }
    const t = await portal.startSession(req, c.email, c.id);
    res.append("Set-Cookie", portal.cookieFor(req, t));
    res.set("Cache-Control", "private, no-store");
    res.json(await meAnswer(await portal.clientSessionFor(t)));
  } catch (err) {
    console.error(`POST /me/passkey failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

/* The same for Studio's /me (docs/STUDIO-PROMPTS.md, prompt 8; phase 3):
   a client a Trainability trainer trains is kept in Studio, so Studio asks
   for their current programs here and sends their logged sessions back,
   server to server with the client link's secret, in the shape /me uses.
   Every trainer's programs for them, each with its trainer's name and units. */
app.get("/api/client-link/programs", linkRoute("client-link programs", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const selfId = await selfRecordOf(req);
  const out = [];
  /* The Studio client's programs, then the trainer's own (selfOf), each list in its own order through clientView. */
  for (const id of selfId ? [clientId, selfId] : [clientId]) {
    const rows = await db.all(`SELECT * FROM coach_programs WHERE client_id = ? AND archived = 0 ORDER BY updated_at DESC, id`, [id]);
    for (const { row: r, earlier } of await clientView(rows)) {
      out.push({ ...programForClient(await programs.full(r.trainer_id, r, { withCheck: false })), ...(r.current ? { current: true } : {}), ...(earlier ? { earlier: true } : {}),
        /* Studio names its own trainers from the id (for the trainer's own, selfOf: the self record's trainer_id). */
        trainerId: r.trainer_id, units: await trainerSettings.unitsOf(r.trainer_id) });
    }
  }
  res.json({ programs: out, sessions: await bothLogs(clientId, selfId) });
}));
/*
 * A trainer's summary for Studio's Coach card (Glenn, 1 Jan 2027; Studio's server/coach-summary.js), server to server
 * with the client link's secret: what is waiting for them in Coach, and a line on each of their Studio clients.
 * trainerId is the Studio user id of a Coach account linked to Studio; none, 404. Their client list is read from Studio
 * with their own link key (3 seconds, kept a minute), so only their own clients are named; when Studio doesn't answer,
 * what Coach keeps under them, without Clients with no program. trainer-summary.js says what each list is.
 *
 * GET /api/client-link/trainer-summary?trainerId=<Studio user id>   Authorization: Bearer <COACH_LINK_SECRET>
 */
const summaryClients = new Map();
async function studioClientsByKey(trainerId, key) {
  const had = summaryClients.get(trainerId);
  if (had && Date.now() - had.at < 60000) return had.clients;
  const r = await fetch(`${STUDIO_ORIGIN}/api/clients`, { headers: { Authorization: `Bearer ${key}`, "User-Agent": "Trainability Coach" },
    redirect: "manual", signal: AbortSignal.timeout(3000) });
  if (!r.ok) { r.body?.cancel(); return null; }
  const clients = (await r.json()).clients || [];
  summaryClients.set(trainerId, { at: Date.now(), clients });
  return clients;
}
/* Their list as Coach shows it, without their own record or anybody archived; null when Studio can't be asked. */
async function summaryPeople(trainerId, studioList) {
  const kept = (await coachClients.clientsOf(trainerId)).filter(c => !c.self && !c.archived);
  if (!studioList) return null;
  return [...studioShape(studioList, { id: trainerId }).filter(c => !c.archived), ...kept];
}
app.get("/api/client-link/trainer-summary", linkRoute("client-link trainer summary", async (req, res) => {
  if (!linkAllowed(req, res)) return;
  res.set("Cache-Control", "private, no-store");
  const trainerId = String(req.query.trainerId || "");
  const account = trainerId && trainerId.length <= 64
    ? await db.get(`SELECT id, studio_key FROM coach_accounts WHERE studio_user_id = ? AND studio_key <> ''`, [trainerId]) : null;
  const key = account ? studioLink.open(account.studio_key) : "";
  if (!key) return res.status(404).json({ error: "No Coach account is linked to that trainer.", code: "not_found" });
  const studioList = await studioClientsByKey(trainerId, key).catch((err) => { console.warn(`Studio's clients couldn't be read for a summary: ${err.message}`); return null; });
  const clients = await summaryPeople(trainerId, studioList);
  const today = dayOf(req);
  const out = await trainerSummary.summaryFor({ trainerId, clients, today, programEvery: await trainerSettings.programEveryOf(trainerId) });
  /* Only the clients Studio knows, by their Studio id: not the ones kept in Coach. */
  const keptIds = new Set((await coachClients.clientsOf(trainerId)).map(c => c.id));
  const studioIds = studioList ? new Set(studioList.map(c => c.id)) : null;
  const perClient = {};
  for (const [id, o] of out.clients) {
    if (keptIds.has(id) || (studioIds && !studioIds.has(id))) continue;
    perClient[id] = { ...o, url: `/clients/${encodeURIComponent(id)}` };
  }
  /* Each client's goal (server/goals.js), and the look-backs due: today or past and not yet answered, oldest first. */
  const { goalsOf, lookBacks } = await summaryGoals(trainerId, clients, today);
  for (const [id, o] of Object.entries(perClient)) o.goal = goalsOf.get(id) || null;
  const self = await selfSummary(trainerId, today);
  res.json({ lists: out.lists.map(({ ids: _, ...l }) => l), clients: perClient, lookBacks: lookBacks.filter(l => perClient[l.clientId]), ...(self ? { self } : {}) });
}));
/*
 * The goals for the summary: `goal: { words, measure: { kind, exerciseId, name, target }, start, now, lookBack, onTrack,
 * met, line }`, target, start and now in words in the trainer's units ("185 lb × 1"), `line` as Studio's card shows it
 * ("Deadlift 170 of 185 lb · by Mar 30 · on track"). The live goal; with none, the last one looked back on (its met).
 */
async function summaryGoals(trainerId, clients, today) {
  const live = await goals.liveByClient(trainerId), answered = await goals.lastAnsweredByClient(trainerId);
  const names = new Map((clients || []).map(c => [c.id, trainerSummary.nameOf(c)]));
  const goalsOf = new Map(), lookBacks = [];
  for (const id of new Set([...live.keys(), ...answered.keys()])) {
    if (clients && !names.has(id)) continue;
    const g = live.get(id) || answered.get(id);
    const data = await keyGoalData(id, trainerId, today);
    const v = goals.view(g, data);
    const lift = v.kind === "lift" && v.now;
    const measureLine = v.kind === "words" ? "" : lift
      ? `${v.exerciseName} ${goalsLib.shortText(v, v.now.kg, data.units)} of ${goalsLib.kgText(v.targetKg, data.units)}` : `${v.text.target}${v.text.now ? ` · now ${v.text.now}` : ""}`;
    const state = !v.live ? (v.met ? "met" : "not met") : v.reached ? "reached" : v.onTrack === true ? "on track" : v.onTrack === false ? "behind" : "";
    goalsOf.set(id, {
      words: v.words,
      measure: { kind: v.kind, exerciseId: v.exerciseId, name: v.exerciseName || null, target: v.kind === "words" ? null : v.text.target },
      start: v.text.start || null, now: v.text.now || null, lookBack: v.lookBack, onTrack: v.live ? v.onTrack : null, met: v.live ? null : v.met,
      line: [measureLine, `by ${v.text.by}`, state].filter(Boolean).join(" · ").slice(0, 120),
    });
    if (v.live && v.due) {
      lookBacks.push({ clientId: id, name: names.get(id) || "", words: v.words, lookBack: v.lookBack,
        start: v.text.start || null, now: v.text.now || null, target: v.kind === "words" ? null : v.text.target, reached: v.reached,
        sessions: data.logs.filter(l => l.doneOn >= v.setOn && l.doneOn <= today).length, url: `/clients/${encodeURIComponent(id)}` });
    }
  }
  lookBacks.sort((a, b) => (a.lookBack < b.lookBack ? -1 : a.lookBack > b.lookBack ? 1 : 0));
  return { goalsOf, lookBacks };
}
/* The trainer's own training (trainer-summary.js selfOf), from their own page as /me reads it; null with none yet. */
async function selfSummary(trainerId, today) {
  const c = await db.get(`SELECT * FROM coach_clients WHERE trainer_id = ? AND self = 1 AND archived = 0`, [trainerId]);
  if (!c) return null;
  const shown = (await myPrograms(c)).filter(p => p.days.some(d => d.exercises.length));
  const rows = await db.all(`SELECT id, weeks, goal, created_at FROM coach_programs WHERE client_id = ? AND trainer_id = ? AND archived = 0`, [c.id, trainerId]);
  const logs = await workoutLogs.logsOf(c.id, null);
  const n = await nutrition.nutritionOf(c.id, today);
  const weights = (await db.all(`SELECT weight FROM coach_measurements WHERE client_id = ? AND weight IS NOT NULL ORDER BY taken_on DESC, created_at DESC LIMIT 2`, [c.id])).map(r => Number(r.weight));
  return trainerSummary.selfOf({ programs: shown, rows, logs, lifting: await progressOf.liftingFor({ logs, trainerId }),
    habits: n.habits.length ? n.week : null, weights, units: await trainerSettings.unitsOf(trainerId), today, programEvery: await trainerSettings.programEveryOf(trainerId) });
}
/* The goals whose look-back date has come, for At a glance's "Time to look back" (server/goals.js): the trainer's own
   clients only, oldest first, each with whether it was reached. */
app.get("/api/goals/due", asSignedIn("GET /goals/due", async (req, res, user) => {
  const today = dayOf(req);
  const mine = new Map((await myClients(req, user)).filter(c => !c.archived).map(c => [c.id, c]));
  const due = [...(await goals.liveByClient(user.id)).values()].filter(g => g.lookBack <= today && mine.has(g.clientId))
    .sort((a, b) => (a.lookBack < b.lookBack ? -1 : a.lookBack > b.lookBack ? 1 : 0));
  const out = [];
  for (const g of due) {
    const v = goals.view(g, await trainerGoalData(req, user, g.clientId));
    out.push({ clientId: g.clientId, words: v.words, target: v.kind === "words" ? "" : v.text.target, start: v.text.start || "", now: v.text.now || "", reached: v.reached, lookBack: v.lookBack, by: v.text.by });
  }
  res.set("Cache-Control", "private, no-store");
  res.json({ due: out });
}));
/* The same lists for the signed-in trainer, for the Clients page a list's link opens (?noprogram=1 and the rest). */
app.get("/api/summary", asSignedIn("GET /summary", async (req, res, user) => {
  const clients = (await myClients(req, user)).filter(c => !c.self && !c.archived);
  const out = await trainerSummary.summaryFor({ trainerId: user.id, clients, today: dayOf(req), programEvery: await trainerSettings.programEveryOf(user.id) });
  res.set("Cache-Control", "private, no-store");
  res.json({ lists: out.lists });
}));

app.post("/api/client-link/sessions", linkRoute("client-link log", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const selfId = await selfRecordOf(req);
  const program = await db.get(`SELECT * FROM coach_programs WHERE id = ? AND client_id IN (?, ?) AND archived = 0`, [String(req.body?.programId || ""), clientId, selfId || clientId]);
  if (!program) return res.status(404).json({ error: "That program is no longer there.", code: "not_found" });
  /* A program on the trainer's own page (selfOf) is logged there, as on their own /me. */
  const logFor = program.client_id;
  const refused = await clientMayLog(program);
  if (refused) return res.status(refused.status).json({ error: refused.error, code: refused.code });
  const full = await programs.full(program.trainer_id, program, { withCheck: false });
  const names = new Map();
  for (const e of Array.isArray(req.body?.entries) ? req.body.entries : []) {
    const id = typeof e?.change?.exerciseId === "string" ? e.change.exerciseId.slice(0, 64) : "";
    const x = id && library.exerciseById(id);
    if (x) names.set(id, x.name);
  }
  const checked = workoutLogs.check(req.body, full, names);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  const name = String(req.body?.clientName || program.client_name || "").trim().slice(0, 120) || "The client";
  workoutLogs.markAsks(checked.row, "open");
  await workoutLogs.add(logFor, { id: program.trainer_id, name }, checked.row, { byClient: true });
  const [first, ...rest] = name.split(" ");
  /* Nobody to tell about their own session. */
  if (logFor === clientId) {
    await tellPain({ id: clientId, first_name: first, last_name: rest.join(" "), trainer_id: program.trainer_id }, checked.row);
    await tellAsks({ id: clientId, first_name: first, last_name: rest.join(" "), trainer_id: program.trainer_id }, checked.row);
  }
  res.json({ sessions: await bothLogs(clientId, selfId) });
}));
app.delete("/api/client-link/sessions/:id", linkRoute("client-link log delete", async (req, res) => {
  const clientId = linked(req, res);
  if (!clientId) return;
  const selfId = await selfRecordOf(req);
  let done = await workoutLogs.removeByClient(String(req.params.id || ""), clientId);
  if (done === "not_found" && selfId) done = await workoutLogs.removeByClient(String(req.params.id || ""), selfId);
  if (done === "not_found") return res.status(404).json({ error: "Not found", code: "not_found" });
  if (done === "not_yours") return res.status(403).json({ error: "Your trainer logged this one, so only they can delete it.", code: "not_yours" });
  res.json({ sessions: await bothLogs(clientId, selfId) });
}));

/* A client's fitness tests (server/fitness-tests.js), as measurements: only
   for a client on the trainer's list, seen by all their trainers, changed
   and deleted only by the one who did them. */
const testsAnswer = async (clientId, user) => ({
  tests: await fitnessTests.testsOf(clientId, user.id), units: await trainerSettings.unitsOf(user.id),
  latestWeightKg: await measurements.latestWeight(clientId), latestWeightOn: await measurements.latestWeightOn(clientId),
  /* Each lift's 1RM now, under its latest result (src/lib/one-rm-now.js). */
  oneRmNow: await oneRmNowView(clientId),
});
async function oneRmNowView(clientId) {
  const { now, tooOld } = await programs.oneRmsNowOf(clientId);
  const out = {};
  for (const [id, n] of [...now, ...tooOld]) out[id] = { kg: n.kg, recordKg: n.recordKg, share: n.share, away: n.away, fromRecent: !!n.fromRecent, recentOn: n.recentOn || null, tooOld: !!n.tooOld };
  return out;
}
app.get("/api/clients/:client/tests", asSignedIn("GET /clients/tests", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await testsAnswer(req.params.client, user));
}));
app.post("/api/clients/:client/tests", asSignedIn("POST /clients/tests", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  const checked = fitnessTests.check(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  await fitnessTests.add(req.params.client, user, checked.row);
  res.json(await testsAnswer(req.params.client, user));
}));
const ownTest = async (req, res, user) => {
  const row = await fitnessTests.testById(req.params.id);
  if (!row) { res.status(404).json({ error: "Not found", code: "not_found" }); return null; }
  return await ownClient(req, res, user, row.client_id) ? row : null;
};
app.put("/api/tests/:id", asSignedIn("PUT /tests", async (req, res, user) => {
  const row = await ownTest(req, res, user);
  if (!row) return;
  const checked = fitnessTests.check(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  const done = await fitnessTests.update(row.id, user.id, checked.row);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who did the test can change it.", code: "not_yours" });
  res.json(await testsAnswer(row.client_id, user));
}));
app.delete("/api/tests/:id", asSignedIn("DELETE /tests", async (req, res, user) => {
  const row = await ownTest(req, res, user);
  if (!row) return;
  const done = await fitnessTests.remove(row.id, user.id);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who did the test can delete it.", code: "not_yours" });
  res.json(await testsAnswer(row.client_id, user));
}));

/* A client's progress photos (server/progress-photos.js): as measurements,
   only for a client on the trainer's own list; none kept, or shown, until a
   trainer has recorded that the client agreed. */
const photosAnswer = async (clientId, user) => {
  /* Asked once: it was asked twice (Run 1, O-12). */
  const consent = await progressPhotos.consentOf(clientId, user.id);
  return { consent, sets: consent ? await progressPhotos.setsOf(clientId, user.id) : [] };
};
app.get("/api/clients/:client/progress-photos", asSignedIn("GET /clients/progress-photos", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json(await photosAnswer(req.params.client, user));
}));
app.post("/api/clients/:client/progress-photos/consent", asSignedIn("POST /clients/progress-photos/consent", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (req.body?.agreed !== true) return res.status(400).json({ error: "Tick the box to say they agreed.", code: "invalid" });
  await progressPhotos.agree(req.params.client, user);
  res.json(await photosAnswer(req.params.client, user));
}));
app.delete("/api/clients/:client/progress-photos/consent", asSignedIn("DELETE /clients/progress-photos/consent", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  await progressPhotos.withdraw(req.params.client);
  res.json(await photosAnswer(req.params.client, user));
}));
app.post("/api/clients/:client/progress-photos", asSignedIn("POST /clients/progress-photos", async (req, res, user) => {
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (!await progressPhotos.consentOf(req.params.client, user.id)) return res.status(403).json({ error: "Record that they agreed to progress photos first.", code: "no_consent" });
  const checked = progressPhotos.check(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  await progressPhotos.add(req.params.client, user, checked);
  res.json(await photosAnswer(req.params.client, user));
}));
app.delete("/api/progress-photos/:id", asSignedIn("DELETE /progress-photos", async (req, res, user) => {
  const row = await progressPhotos.setById(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, row.client_id)) return;
  const done = await progressPhotos.remove(row.id, user.id);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who took the photos can delete them.", code: "not_yours" });
  res.json(await photosAnswer(row.client_id, user));
}));
/* One picture, by the link signed for it when the list was given. */
app.get("/api/progress-photo/:what", async (req, res) => {
  const m = /^(pph\d{3}[a-z]{3}\d{3})-(front|left|right|back)(\.t)?$/.exec(req.params.what);
  if (!m || !progressPhotos.signedOk(req.params.what, req.query.exp, req.query.sig)) return res.status(404).json({ error: "Not found", code: "not_found" });
  sendPhoto(res, progressPhotos.pathOf(m[1], m[2], { thumb: !!m[3] }));
});

/*
 * Billy checks a lift (server/lift-checks.js): the phone sends what it measured and the stills, never the video;
 * Billy's notes come back and are kept with the client, by the trainer who made the check. Trainers only (Glenn,
 * 10 Dec 2026: "trainer only at first").
 */
/* The exercise as Coach IQ knows it, for Billy: the library's, or one of the trainer's own. */
async function exerciseAbout(user, id, name) {
  const x = id ? library.exerciseById(id) : null;
  if (x) return { ...library.brief(x), joints: x.cautions?.joints || [], flags: x.cautions?.flags || [] };
  const own = id ? await library.privateBrief(user.id, id, { removed: true }) : null;
  if (own) return { name: own.name, theirOwnExercise: true, family: own.family, primary: own.primary, note: own.note };
  return { name };
}
/* A client's session numbers and new bests, as Studio's trainers wrote them on Studio sessions (Studio's Run 38,
   I-7): read only, shown on the client's Tests tab and read by Billy (src/lib/session-numbers.js). Only for a client
   on this account's own list; a Coach account, or a client kept in Coach, has none. When Studio can't be asked, the
   section says so (`studioDown`) and the rest of the client is untouched. Studio's bests are passed on as given. */
/*
 * A client's Oura ring (server/oura.js; Glenn, 28 Dec 2026: "All three", "From their /me page", "All their trainers",
 * and for a client of Trainability Studio "Studio prompt too"). Any of the client's trainers reads it.
 */
const tzOf = (req) => { const z = String(req.query.tz || req.body?.tz || ""); try { if (z) { new Intl.DateTimeFormat("en-US", { timeZone: z }); return z; } } catch { /* not a zone */ } return "America/Los_Angeles"; };
const dayIn = (tz, ms = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const trackerDown = (res, err, extra = {}) => (err.code === "oura_membership" || err.code === "tracker_membership"
  ? res.json({ connected: true, ...extra, membership: false })
  : res.json({ connected: true, ...extra, ouraDown: true }));
/* The client's sessions, for their heart rate: a Studio client's past sessions on the schedule; a client kept in
   Coach, who has no schedule, the workouts their tracker recorded on the days a session was logged. */
async function trackerSessions(req, user, client, tz) {
  if (!user.coachAccount && !String(client.id).startsWith("cli")) {
    try {
      const r = await studio(req, "/appointments");
      if (!r.ok) return [];
      const since = Date.now() - 30 * 864e5;
      return ((await r.json()).appointments || []).filter(a => a.clientId === client.id && a.status !== "cancelled" && Number.isFinite(a.start))
        .map(a => { const startMs = ouraWords.utcOf(a.date, a.start, tz); return { key: String(a.id), day: a.date, startMs, endMs: startMs + (Number(a.duration) || 60) * 60000, label: "Session" }; })
        .filter(s => s.endMs <= Date.now() && s.startMs >= since).sort((a, b) => b.startMs - a.startMs);
    } catch { return []; }
  }
  return [];
}
/* A logged session's own start and end (the log's Started and Ended, 1.0 log redo), in their time zone; else the
   tracker's workout that day, as before the log kept its times. Matched to the tracker's workout by time after
   (trackers.matchWorkouts; Glenn, 2 Jan 2027: "can we match a workout we set on Oura with a session made here?"). */
const minutesOf = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
async function loggedSessions(client, workouts, kind, tz) {
  const logs = await workoutLogs.logsOf(client.id, null);
  const out = [];
  for (const l of logs.slice(0, 20)) {
    const from = minutesOf(l.details?.start), to = minutesOf(l.details?.end);
    if (from != null && to != null && to > from) {
      out.push({ key: l.id, day: l.doneOn, startMs: ouraWords.utcOf(l.doneOn, from, tz), endMs: ouraWords.utcOf(l.doneOn, to, tz), label: l.dayName || "Session", logged: true });
      continue;
    }
    const w = workouts.find(x => x.day === l.doneOn && x.start && x.end);
    if (w) out.push({ key: l.id, day: l.doneOn, startMs: Date.parse(w.start), endMs: Date.parse(w.end), label: `${l.dayName || "Session"} · ${w.activity.toLowerCase()} on ${TRACKERS[w.tracker || kind].by}`, logged: true });
  }
  return out.filter(s => s.endMs <= Date.now() + 60000).sort((a, b) => b.startMs - a.startMs);
}
/*
 * Everything read from their tracker, whichever it is (trackers.js): `tracker` names it ("oura", "whoop", "fitbit"),
 * `kinds` the ones this copy of Coach can connect. Mornings, the sessions' heart rate and their own workouts.
 */
const trackerAnswer = async (clientId, { tz, client, sessions, studioClient }) => {
  const kinds = trackers.configuredKinds();
  const status = await trackers.statusOf(clientId);
  const base = { configured: kinds.length > 0, kinds, connected: !!status, tracker: status?.kind || null, connectedAt: status?.connectedAt || null,
    via: status?.via || null, studioClient, dropped: status ? null : trackers.droppedOf(clientId),
    /* Several at once (trackers.js): every one connected, and which each kind of reading comes from. */
    trackers: status?.trackers || [], morningsFrom: status?.mornings || null, workoutsFrom: status?.workouts || null };
  if (!status) return base;
  let got = await trackers.overview(status, clientId, { tz, dateOfBirth: client.dateOfBirth, sessions });
  /* The service refused the key: dropped, and why (tracker-core.js, oura.js drop). */
  if (!got) return { ...base, connected: false, tracker: null, connectedAt: null, via: null, dropped: trackers.droppedOf(clientId) };
  /* A client kept in Coach: their logged sessions, matched to the tracker's workouts that day. */
  if (!sessions.length) {
    const logged = await loggedSessions(client, got.workouts, status.kind, tz);
    if (logged.length) got = await trackers.overview(status, clientId, { tz, dateOfBirth: client.dateOfBirth, sessions: logged });
  }
  return { ...base, ...got };
};
const clientTracker = asSignedIn("GET /clients/tracker", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  const client = (await myClients(req, user)).find(c => c.id === req.params.client);
  const tz = tzOf(req);
  const studioClient = !user.coachAccount && !String(client.id).startsWith("cli");
  try {
    const sessions = (await trackers.statusOf(client.id)) ? await trackerSessions(req, user, client, tz) : [];
    res.json({ ...(await trackerAnswer(client.id, { tz, client, sessions, studioClient })), units: await trainerSettings.unitsOf(user.id) });
  } catch (err) { console.warn(`A tracker couldn't be read: ${err.message}`); trackerDown(res, err, { tracker: (await trackers.statusOf(client.id).catch(() => null))?.kind || null }); }
});
/* Around a workout just ended, for its summary (Glenn, 31 Dec 2026: "when you end a workout, it would be nice to have
   a summary of the workout (including data from the connected device if possible)"): the tracker's heart rate over
   it, the recovery after and the readiness that morning (trackers.around, as Studio's /client-link/oura/session).
   ?start=&end= in ms. `{ connected: false }` without a tracker. */
const MAX_SESSION_MS = 10 * 3600000;
const sessionTracker = async (req, res, clientId, dateOfBirth) => {
  res.set("Cache-Control", "private, no-store");
  const startMs = Number(req.query.start), endMs = Number(req.query.end);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs || endMs - startMs > MAX_SESSION_MS || endMs > Date.now() + 60000) {
    return res.status(400).json({ error: "Which workout? start and end.", code: "invalid" });
  }
  const status = await trackers.statusOf(clientId);
  if (!status) return res.json({ connected: false });
  const tracker = { tracker: status.workouts || status.kind, scoreName: TRACKERS[status.kind].score };
  let date;
  try { date = new Intl.DateTimeFormat("en-CA", { timeZone: tzOf(req) }).format(new Date(startMs)); } catch { date = new Date(startMs).toISOString().slice(0, 10); }
  try {
    const got = await trackers.around(status, clientId, { date, startMs, endMs, dateOfBirth });
    if (!got) return res.json({ connected: false });
    /* `tracker` is the one whose heart rate it is (or would be); the morning says its own (`before.tracker`). */
    res.json({ connected: true, tracker: got.after?.heartFrom || tracker.tracker, scoreName: TRACKERS[got.before?.tracker || status.kind].score, several: status.kinds.length > 1, ...got });
  } catch (err) { console.warn(`A tracker couldn't be read for a summary: ${err.message}`); trackerDown(res, err, tracker); }
};
app.get("/api/clients/:client/tracker/session", asSignedIn("GET /clients/tracker/session", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  const client = (await myClients(req, user)).find(c => c.id === req.params.client);
  await sessionTracker(req, res, req.params.client, client?.dateOfBirth || "");
}));
app.get("/api/me/tracker/session", asClient("GET /me/tracker/session", async (req, res, me) => {
  /* The sign-in's client row has no date of birth (client-portal.js signInClients): read it, for minutes hard. */
  const born = (await db.get(`SELECT date_of_birth FROM coach_clients WHERE id = ?`, [me.client.id]).catch(() => null))?.date_of_birth || "";
  await sessionTracker(req, res, me.client.id, born);
}));
app.get("/api/clients/:client/oura", clientTracker);
app.get("/api/clients/:client/tracker", clientTracker);
/* A link for a client who can't sign in to Coach's /me (a client of Trainability Studio): seven days, once; they pick
   their tracker on it. */
const clientLink = asSignedIn("POST /clients/tracker/link", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (!trackers.anyConfigured()) return res.status(503).json({ error: "Health trackers aren't set up on this copy of Coach.", code: "oura_off" });
  const t = await oura.newLink(req.params.client, user.id);
  res.json({ url: `${coachOrigin(req)}/oura?t=${t}`, days: 7 });
});
app.post("/api/clients/:client/oura/link", clientLink);
app.post("/api/clients/:client/tracker/link", clientLink);
/* Any of their trainers may stop it too; the service forgets Coach's key. */
const clientStop = asSignedIn("DELETE /clients/tracker", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  const kind = kindToStop(req);
  if (kind) await trackers.disconnect(req.params.client, kind); else await trackers.disconnectAll(req.params.client);
  res.json({ connected: !!(await trackers.statusOf(req.params.client)) });
});
app.delete("/api/clients/:client/oura", clientStop);
app.delete("/api/clients/:client/tracker", clientStop);
/* This morning's, for the Clients list: `{ readiness: { clientId: { score, label, low, sleepSeconds, hrv, restingHr, tracker } } }`. */
const trackersToday = asSignedIn("GET /trackers/today", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  const asked = String(req.query.clients || "").split(",").filter(Boolean).slice(0, 30);
  const mine = new Set((await myClients(req, user)).map(c => c.id));
  /* Their own record too (Start the workout? on their own program), which the Clients list leaves out. */
  if (asked.some(id => !mine.has(id))) mine.add(await selfOf(user));
  const kinds = await trackers.connectedOf(asked.filter(id => mine.has(id)));
  const tz = tzOf(req), today = dayIn(tz);
  const out = {};
  await Promise.all([...kinds].map(async ([id, kind]) => {
    try {
      const set = await trackers.statusOf(id) || kind;
      const day = await trackers.morningOf(set, id, tz);
      if (day) out[id] = { ...day, tracker: day.tracker || kind };
    } catch { /* that one is left out */ }
  }));
  res.json({ readiness: out, today });
});
app.get("/api/oura/readiness", trackersToday);
app.get("/api/trackers/today", trackersToday);

app.get("/api/clients/:client/session-numbers", asSignedIn("GET /clients/session-numbers", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  const units = await trainerSettings.unitsOf(user.id);
  const theirs = (await studioClientsOf(req, user)).some(c => c.id === req.params.client);
  if (!theirs) return res.json({ numbers: [], bests: [], units });
  const raw = await studioNumbersRaw(req, user, req.params.client);
  if (!raw) return res.json({ numbers: [], bests: [], units, studioDown: true });
  res.json({ ...sessionNumbers.cutAnswer(raw), units });
}));
app.get("/api/clients/:client/lift-checks", asSignedIn("GET /clients/lift-checks", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  res.set("Cache-Control", "private, no-store");
  res.json({ checks: await liftChecks.checksOf(req.params.client, user.id) });
}));
app.post("/api/clients/:client/lift-checks", asSignedIn("POST /clients/lift-checks", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, req.params.client)) return;
  if (!billy.configured()) return res.status(503).json({ error: "Billy isn't set up on this copy of Coach.", code: "billy_off" });
  const c = liftChecks.check(req.body);
  if (c.error) return res.status(400).json({ error: c.error, code: "invalid" });
  const about = {
    exercise: await exerciseAbout(user, c.exerciseId, c.exerciseName),
    limitations: limitations.meaningOf(await limitations.limitationsOf(req.params.client, user.id)),
  };
  let asked;
  try {
    asked = await liftChecks.ask(c, about);
  } catch (err) {
    console.warn("Lift check failed:", err.status || "", err.message);
    return res.status(502).json({ error: "Billy couldn't check that just now. Try again in a minute.", code: "check_failed" });
  }
  const id = await liftChecks.save(req.params.client, user, c, asked);
  res.set("Cache-Control", "no-store");
  res.json({ check: await liftChecks.byId(id, user.id) });
}));
app.delete("/api/lift-checks/:id", asSignedIn("DELETE /lift-checks", async (req, res, user) => {
  const row = await liftChecks.rowById(req.params.id);
  if (!row || user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!await ownClient(req, res, user, row.client_id)) return;
  const done = await liftChecks.remove(row.id, user.id);
  if (done === "not_yours") return res.status(403).json({ error: "Only the trainer who made the check can delete it.", code: "not_yours" });
  res.json({ checks: await liftChecks.checksOf(row.client_id, user.id) });
}));
/* A still, by a link signed for an hour or two, as progress photos are. */
app.get("/api/lift-still/:what", async (req, res) => {
  const m = /^(frm\d{3}[a-z]{3}\d{3})\.(\d{1,2})$/.exec(req.params.what);
  if (!m || !progressPhotos.signedOk(req.params.what, req.query.exp, req.query.sig)) return res.status(404).json({ error: "Not found", code: "not_found" });
  let file;
  try { file = liftChecks.pathOf(m[1], Number(m[2])); } catch { return res.status(404).json({ error: "Not found", code: "not_found" }); }
  sendPhoto(res, file);
});

/* A place of the trainer's own, or a 404: never another trainer's. */
const ownPlace = async (req, res, user) => {
  const place = await equipment.placeOf(user.id, req.params.place);
  if (!place) res.status(404).json({ error: "Not found", code: "not_found" });
  return place;
};

/* Two places of the same name after linking (Run 1, B-6): what the page asks
   about, with how many answers each has. */
async function placesToAsk(pairs) {
  return Promise.all(pairs.map(async (p) => ({ ...p, coachAnswers: await equipment.answersAt(p.coachPlaceId), keepAnswers: await equipment.answersAt(p.keepId) })));
}
app.post("/api/places/same", asSignedIn("POST /places/same", async (req, res, user) => {
  const wrong = await equipment.settleSame(user.id, String(req.body?.coachPlaceId || ""), String(req.body?.keepId || ""), req.body?.choice);
  if (wrong === "not_found") return res.status(404).json({ error: "Those places are no longer there.", code: "not_found" });
  if (wrong) return res.status(400).json({ error: "Choose merge, both or theirs.", code: "invalid" });
  res.json({ ok: true });
}));

app.post("/api/places", asSignedIn("POST /places", async (req, res, user) => {
  const wrong = equipment.checkPlaceName(req.body?.name);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await equipment.addPlace(user.id, req.body.name);
  res.json(await equipmentFor(req, user));
}));

app.patch("/api/places/:place", asSignedIn("PATCH /places", async (req, res, user) => {
  if (!await ownPlace(req, res, user)) return;
  const place = await equipment.placeOf(user.id, req.params.place);
  if (place?.fromStudio) return res.status(400).json({ error: "This place's name comes from Studio. Change it there.", code: "from_studio" });
  const wrong = equipment.checkPlaceName(req.body?.name);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await equipment.renamePlace(user.id, req.params.place, req.body.name);
  res.json(await equipmentFor(req, user));
}));

/* The programs made at a place, asked before it is removed (review phase 7). */
app.get("/api/places/:place/programs", asSignedIn("GET /places/programs", async (req, res, user) => {
  if (!await ownPlace(req, res, user)) return;
  res.json({ programs: await equipment.programsAt(user.id, req.params.place) });
}));

app.delete("/api/places/:place", asSignedIn("DELETE /places", async (req, res, user) => {
  if (!await ownPlace(req, res, user)) return;
  const refused = await equipment.archivePlace(user.id, req.params.place);
  if (refused === "last") return res.status(400).json({ error: "Keep at least one place.", code: "last_place" });
  if (refused === "studio") return res.status(400).json({ error: "This place comes from Studio, so it stays while Studio has it.", code: "from_studio" });
  res.json(await equipmentFor(req, user));
}));

/*
 * Equipment seen in photos of a place (equipment-photos.js; Glenn, 27 Dec 2026, "Yes, build it"): what Claude sees,
 * from Coach's own lists, for the page to tick and the trainer to confirm. Nothing is saved here and the photos are
 * not kept. Any signed-in trainer (not a client); Billy's key needed.
 */
app.post("/api/equipment/from-photos", asSignedIn("POST /equipment/from-photos", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!billy.configured()) return res.status(503).json({ error: "Reading photos isn't set up on this copy of Coach.", code: "photos_off" });
  const checked = equipmentPhotos.checkPhotos(req.body?.photos);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  try {
    res.set("Cache-Control", "no-store");
    res.json(await equipmentPhotos.recognise(checked.photos));
  } catch (err) {
    console.warn("Equipment from photos failed:", err.status || "", err.message);
    res.status(502).json({ error: "The photos couldn't be read just now. Try again in a minute.", code: "photos_failed" });
  }
}));

app.put("/api/places/:place/categories/:key", asSignedIn("PUT /places/categories", async (req, res, user) => {
  if (!await ownPlace(req, res, user)) return;
  const has = req.body?.has;
  if (!equipment.isCategory(req.params.key)) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (has !== true && has !== false && has !== null) return res.status(400).json({ error: "Say yes, no, or not answered.", code: "invalid" });
  if (await equipment.lockedAnswer(user.id, req.params.place, "category", req.params.key)) return res.status(400).json({ error: SET_FOR_EVERYONE, code: "set_for_everyone" });
  await equipment.setCategory(user.id, req.params.place, req.params.key, has);
  res.json(await equipmentFor(req, user));
}));

app.post("/api/places/:place/items", asSignedIn("POST /places/items", async (req, res, user) => {
  if (!await ownPlace(req, res, user)) return;
  const wrong = equipment.checkItem(req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  if (await equipment.lockedAnswer(user.id, req.params.place, "item", req.body.name)) return res.status(400).json({ error: SET_FOR_EVERYONE, code: "set_for_everyone" });
  await equipment.setItem(user.id, req.params.place, req.body);
  res.json(await equipmentFor(req, user));
}));

app.delete("/api/equipment/items/:id", asSignedIn("DELETE /equipment/items", async (req, res, user) => {
  await equipment.removeItem(user.id, req.params.id);
  res.json(await equipmentFor(req, user));
}));

const SET_FOR_EVERYONE = "The Primary Master has set this for everyone at this place. Ask them to change it.";

/* The equipment at a place in Studio, set by the Primary Master for every
   trainer whose place it is; anyone else is told there is no such thing. */
const asSetter = (what, fn) => asSignedIn(what, async (req, res, user) => {
  if (!isPrimaryMaster(user)) return res.status(404).json({ error: "Not found", code: "not_found" });
  return fn(req, res, user);
});
const everyonesPlace = async (req, res) => {
  const place = await equipment.everyonesPlace(req.params.place);
  if (!place) res.status(404).json({ error: "Not found", code: "not_found" });
  return place;
};

app.put("/api/everyone/places/:place/categories/:key", asSetter("PUT /everyone/places/categories", async (req, res, user) => {
  if (!await everyonesPlace(req, res)) return;
  const has = req.body?.has;
  if (!equipment.isCategory(req.params.key)) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (has !== true && has !== false && has !== null) return res.status(400).json({ error: "Say yes, no, or not answered.", code: "invalid" });
  await equipment.setCategory(equipment.EVERYONE, req.params.place, req.params.key, has, "primary");
  res.json(await equipmentFor(req, user));
}));

app.post("/api/everyone/places/:place/items", asSetter("POST /everyone/places/items", async (req, res, user) => {
  if (!await everyonesPlace(req, res)) return;
  const wrong = equipment.checkItem(req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await equipment.setItem(equipment.EVERYONE, req.params.place, req.body, "primary");
  res.json(await equipmentFor(req, user));
}));

app.delete("/api/everyone/items/:id", asSetter("DELETE /everyone/items", async (req, res, user) => {
  await equipment.removeItem(equipment.EVERYONE, req.params.id, "primary");
  res.json(await equipmentFor(req, user));
}));

/* Coach IQ's library, searched by name, and the exercises part of the
   trainer's memory: their own names and private exercises (library.js). */
app.get("/api/coach-iq/exercises", asSignedIn("GET /coach-iq/exercises", async (req, res) => {
  res.json({ exercises: library.searchLibrary(String(req.query.q || "").slice(0, 120), 20, { lifted: req.query.for === "lift" }).map(library.brief) });
}));

app.get("/api/my-exercises", asSignedIn("GET /my-exercises", async (_req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await library.exercisesOf(user.id));
}));

app.post("/api/my-exercises/names", asSignedIn("POST /my-exercises/names", async (req, res, user) => {
  const wrong = await library.checkName(user.id, req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await library.saveName(user.id, req.body);
  res.json(await library.exercisesOf(user.id));
}));

/* Tie one of their names to an exercise, or untie it (exerciseId null). */
app.patch("/api/my-exercises/names/:id", asSignedIn("PATCH /my-exercises/names", async (req, res, user) => {
  const had = await library.nameById(user.id, req.params.id);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const body = { name: had.name, exerciseId: req.body?.exerciseId || null };
  const wrong = await library.checkName(user.id, body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await library.saveName(user.id, body);
  res.json(await library.exercisesOf(user.id));
}));

app.delete("/api/my-exercises/names/:id", asSignedIn("DELETE /my-exercises/names", async (req, res, user) => {
  await library.deleteName(user.id, req.params.id);
  res.json(await library.exercisesOf(user.id));
}));

/* A private exercise. Made from a name still to sort out (fromName), it
   takes that name and is tied to it. */
app.post("/api/my-exercises/own", asSignedIn("POST /my-exercises/own", async (req, res, user) => {
  const wrong = library.checkPrivate(req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  const from = req.body.fromName ? await library.nameById(user.id, req.body.fromName) : null;
  if (req.body.fromName && !from) return res.status(404).json({ error: "Not found", code: "not_found" });
  /* Before a new one is saved, the library version it most likely is, under another name (Glenn, 30 Dec 2026). The
     page asks "Is it the same thing?"; Mine is different sends it again with `checked`. */
  if (!req.body.checked) {
    const like = library.likeFor(req.body);
    if (like) return res.status(409).json({ error: `Coach IQ found one like it: ${like.name}.`, code: "like", like });
  }
  const id = await library.addPrivate(user.id, req.body);
  if (from) await library.saveName(user.id, { name: from.name, exerciseId: id });
  res.json({ ...await library.exercisesOf(user.id), added: id });
}));

/* Use the library's instead: the trainer's word becomes their name for it (unless it is one of its names already). */
app.post("/api/my-exercises/use-library", asSignedIn("POST /my-exercises/use-library", async (req, res, user) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const exerciseId = String(req.body?.exerciseId || "");
  if (!name || name.length > 120) return res.status(400).json({ error: "Write the exercise's name first.", code: "invalid" });
  if (!library.isExercise(exerciseId)) return res.status(404).json({ error: "Not found", code: "not_found" });
  const from = req.body.fromName ? await library.nameById(user.id, req.body.fromName) : null;
  if (from) await library.saveName(user.id, { name: from.name, exerciseId });
  else await library.nameForLibrary(user.id, name, exerciseId);
  res.json({ ...await library.exercisesOf(user.id), added: exerciseId });
}));

/* Billy fills in a new exercise from its name (library.fillPrivate). What
   he found goes back to the form; nothing is saved. */
app.post("/api/my-exercises/fill", asSignedIn("POST /my-exercises/fill", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 120) return res.status(400).json({ error: "Write the exercise's name first.", code: "invalid" });
  try {
    res.json(await library.fillPrivate(name));
  } catch (err) {
    if (err.code === "not_configured") return res.status(503).json({ error: err.message, code: err.code });
    if (err.code === "no_answer") return res.status(502).json({ error: err.message, code: err.code });
    console.error("POST /my-exercises/fill:", err.message);
    res.status(502).json({ error: "Billy couldn't look that up just now. Try again in a minute.", code: "assistant_failed" });
  }
}));

const ownExercise = async (res, user, id) => {
  const mine = await library.privateOf(user.id, id);
  if (!mine) res.status(404).json({ error: "Not found", code: "not_found" });
  return mine;
};

app.patch("/api/my-exercises/own/:id", asSignedIn("PATCH /my-exercises/own", async (req, res, user) => {
  if (!await ownExercise(res, user, req.params.id)) return;
  const wrong = library.checkPrivate(req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await library.updatePrivate(user.id, req.params.id, req.body);
  res.json(await library.exercisesOf(user.id));
}));

/* What would be asked before one is removed: the programs it is in (review phase 7, Studio's ask before taking out). */
app.get("/api/my-exercises/own/:id/programs", asSignedIn("GET /my-exercises/own/programs", async (req, res, user) => {
  if (!await ownExercise(res, user, req.params.id)) return;
  res.json({ programs: await library.programsWith(user.id, req.params.id) });
}));

app.delete("/api/my-exercises/own/:id", asSignedIn("DELETE /my-exercises/own", async (req, res, user) => {
  if (!await ownExercise(res, user, req.params.id)) return;
  await library.archivePrivate(user.id, req.params.id);
  res.json(await library.exercisesOf(user.id));
}));

/* Suggested to Glenn for the shared library (PUT), or taken back (DELETE). */
app.put("/api/my-exercises/own/:id/suggestion", asSignedIn("PUT /my-exercises/own/suggestion", async (req, res, user) => {
  if (!await ownExercise(res, user, req.params.id)) return;
  const note = req.body?.note ?? "";
  if (typeof note !== "string" || note.length > 300) return res.status(400).json({ error: "Keep the note short.", code: "invalid" });
  await library.suggestPrivate(user, req.params.id, note);
  res.json(await library.exercisesOf(user.id));
}));

app.delete("/api/my-exercises/own/:id/suggestion", asSignedIn("DELETE /my-exercises/own/suggestion", async (req, res, user) => {
  if (!await ownExercise(res, user, req.params.id)) return;
  await library.suggestPrivate(user, req.params.id, null);
  res.json(await library.exercisesOf(user.id));
}));

/* The review of Coach IQ (ideas audit, 24), for the Primary Master alone,
   as Studio decides who that is (its isPrimaryMaster); anyone else is told
   there is nothing here. */
const asPrimary = (what, fn) => asSignedIn(what, async (req, res, user) => {
  if (!(user?.isPrimary && user?.role === "master")) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Cache-Control", "private, no-store");
  await fn(req, res, user);
});

/* The same, with the times and reasons, for Installation › System health (Studio's /api/system-health, its masters';
   here the Primary Master, whose Installation it is). Never kept: opening it asks again. */
app.get("/api/system-health", asPrimary("GET /system-health", async (_req, res) => {
  healthAllMemo = null;
  res.json(await systemHealthNow());
}));
/* The watcher's key (Studio's, Run 33, P-8): made once and shown once, with the address that carries it. */
app.post("/api/system-health/watcher-key", asPrimary("POST /system-health/watcher-key", async (req, res) => {
  const key = await health.makeWatcherKey();
  res.json({ keyed: true, key, allUrl: `${coachOrigin(req)}/api/health/all?key=${encodeURIComponent(key)}` });
}));
app.delete("/api/system-health/watcher-key", asPrimary("DELETE /system-health/watcher-key", async (_req, res) => {
  await health.removeWatcherKey();
  res.json({ keyed: false });
}));

app.get("/api/coach-iq/review", asPrimary("GET /coach-iq/review", async (_req, res) => {
  const conditions = limitations.conditionsForReview();
  res.json({
    ...library.reviewSummary(),
    conditions: { total: conditions.length, approved: conditions.filter(c => c.status === "reviewed").length, flagged: conditions.filter(c => c.mark?.mark === "flag").length },
    principles: principles.principlesSummary(),
    suggestions: await library.suggestions(),
  });
}));

app.get("/api/coach-iq/review/families/:id", asPrimary("GET /coach-iq/review/families", async (req, res) => {
  const family = library.reviewFamily(req.params.id);
  if (!family) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.json(family);
}));

app.get("/api/coach-iq/review/conditions", asPrimary("GET /coach-iq/review/conditions", async (_req, res) => {
  res.json({ conditions: limitations.conditionsForReview() });
}));

app.get("/api/coach-iq/review/principles", asPrimary("GET /coach-iq/review/principles", async (_req, res) => {
  res.json({ principles: principles.principlesForReview() });
}));

/* Approve, Flag or take back (mark "clear"), with a comment. */
app.put("/api/coach-iq/review/:kind/:target", asPrimary("PUT /coach-iq/review", async (req, res, user) => {
  const { kind, target } = req.params;
  const known = kind === "exercise" ? library.isExercise(target) : kind === "condition" ? limitations.isCondition(target)
    : kind === "principle" ? principles.isPrinciple(target) : kind === "howto" ? !!library.howToOf(target) : false;
  if (!known) return res.status(404).json({ error: "Not found", code: "not_found" });
  const { mark, comment = "" } = req.body || {};
  if (!reviews.MARKS.includes(mark)) return res.status(400).json({ error: "Approve, flag, or take it back.", code: "invalid" });
  if (typeof comment !== "string" || comment.length > 1000) return res.status(400).json({ error: "Keep the comment under 1,000 characters.", code: "invalid" });
  if (mark === "flag" && !comment.trim()) return res.status(400).json({ error: "Say what's wrong, so it can be fixed.", code: "invalid" });
  /* The mark goes into the library itself now it lives in the app: an
     approval makes it reviewed, dated today; a flag, or taking an approval
     back, makes it a draft again. */
  /* How to do it lives on its family: the status goes into the family's howTo (the draft written in, if need be). */
  if (kind === "howto") {
    const family = library.familyById(target), howTo = library.howToOf(target);
    const had = reviews.markOf(kind, target);
    const status = mark === "approve" ? { status: "reviewed", reviewed: new Date().toISOString().slice(0, 10) }
      : mark === "flag" || had?.mark === "approve" ? { status: "draft", reviewed: null } : null;
    if (status && (howTo.status !== status.status || howTo.reviewed !== status.reviewed || !family.howTo)) {
      const words = { approve: "Approved", flag: "Flagged", clear: "Took back the approval of" }[mark];
      try {
        await store.change([{ kind: "family", id: target, after: { ...family, howTo: { ...howTo, ...status } } }], user, `${words} how to do ${family.label}`);
      } catch (err) { return refused(res, err); }
    }
    await reviews.setMark(kind, target, { mark, comment }, user);
    return res.json({ mark: reviews.markOf(kind, target) });
  }
  const doc = kind === "exercise" ? library.exerciseById(target) : kind === "principle" ? principles.principleByKey(target)
    : store.current().conditions.find(c => c.key === target);
  const had = reviews.markOf(kind, target);
  const status = mark === "approve" ? { status: "reviewed", reviewed: new Date().toISOString().slice(0, 10) }
    : mark === "flag" || had?.mark === "approve" ? { status: "draft", reviewed: null } : null;
  if (status && doc.status !== "retired" && (doc.status !== status.status || doc.reviewed !== status.reviewed)) {
    const words = { approve: "Approved", flag: "Flagged", clear: "Took back the approval of" }[mark];
    try {
      await store.change([{ kind, id: target, after: { ...doc, ...status } }], user, `${words} ${doc.name || doc.label || doc.title}`);
    } catch (err) { return refused(res, err); }
  }
  await reviews.setMark(kind, target, { mark, comment }, user);
  res.json({ mark: reviews.markOf(kind, target) });
}));

/* ------------------------------------------------- editing the library
   The library lives in the app (iq-store.js): every change is checked with
   Coach IQ's rules, refused with the reasons if it would break, and kept in
   its history to undo. The Primary Master's alone, like the review. */
/* A new id for the library, one it doesn't hold already. */
const freshId = (kind) => {
  let id;
  do id = newId(kind); while (library.exerciseById(id) || library.familyById(id));
  return id;
};
const refused = (res, err, headline = "That would break the library, so nothing was saved.") => {
  if (!(err instanceof store.Refused)) throw err;
  res.status(400).json({ error: headline, problems: err.problems, code: "refused" });
};

app.get("/api/coach-iq/library/vocabulary", asPrimary("GET /coach-iq/library/vocabulary", async (_req, res) => {
  res.json(edit.vocabulary());
}));

/* A version changed; with `easier`, the versions one step easier too. */
app.put("/api/coach-iq/library/exercises/:id", asPrimary("PUT /coach-iq/library/exercises", async (req, res, user) => {
  const had = library.exerciseById(req.params.id);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const after = edit.versionFrom(req.body, had);
  const others = Array.isArray(req.body?.easier) ? edit.easierChanges(store.current().exercises, had.id, req.body.easier) : [];
  try {
    await store.change([{ kind: "exercise", id: had.id, after }, ...others], user, `Changed ${after.name}`);
  } catch (err) { return refused(res, err); }
  res.json(library.reviewFamily(after.movement));
}));

/* Glenn's own programs from Studio 2 (server/restore/studio2.js), once, onto the Primary Master's own record. */
app.get("/api/restore/studio2", asPrimary("GET /restore/studio2", async (_req, res) => {
  res.json(await studio2.status());
}));
app.post("/api/restore/studio2", asPrimary("POST /restore/studio2", async (req, res, user) => {
  const id = await selfOf(user);
  req._clients = null;
  const client = (await myClients(req, user)).find(c => c.id === id) || { id, firstName: (user.name || "Me").split(" ")[0], lastName: (user.name || "").split(" ").slice(1).join(" ") };
  try {
    const done = await restoreStep.step("own", id, () => studio2.bringIn(user, id, client), async () => !!(await studio2.status()).done);
    res.json({ ...(await studio2.status()), done, clientId: id });
  } catch (err) {
    if (err instanceof store.Refused) return refused(res, err, "That would break the library, so nothing was brought in.");
    res.status(400).json({ error: err.message, code: "invalid" });
  }
}));

/* Glenn's client programs from Studio 2 (server/restore/studio2-clients.js): the file checked and each old client
   matched to one of theirs, archived ones too; then one person at a time onto the client chosen. */
const theirClients = async (req, user) => {
  const self = await selfOf(user);
  req._clients = null;
  return (await myClients(req, user)).filter(c => c.id !== self);
};
app.get("/api/restore/studio2-clients", asPrimary("GET /restore/studio2-clients", async (req, res) => {
  const had = await studio2Clients.done();
  res.json({ people: Object.keys(had.people).length, programs: had.programs || 0, measured: had.measured || 0, logs: had.logs || 0 });
}));
app.post("/api/restore/studio2-clients", asPrimary("POST /restore/studio2-clients", async (req, res, user) => {
  const { file, error } = studio2Clients.readFile(req.body?.file);
  if (error) return res.status(400).json({ error, code: "invalid" });
  res.json(await studio2Clients.check(file, await theirClients(req, user)));
}));
/* The other trainers' programs onto their own record, and their own old store listings as templates. */
const selfRecord = async (req, user) => {
  const id = await selfOf(user);
  req._clients = null;
  return (await myClients(req, user)).find(c => c.id === id) || { id, firstName: (user.name || "Me").split(" ")[0], lastName: (user.name || "").split(" ").slice(1).join(" ") };
};
app.post("/api/restore/studio2-clients/others", asPrimary("POST /restore/studio2-clients/others", async (req, res, user) => {
  const items = req.body?.programs;
  if (!Array.isArray(items) || !items.length || items.some(p => !Array.isArray(p) || typeof p[0] !== "string" || !Array.isArray(p[5])))
    return res.status(400).json({ error: "That isn't the other trainers' programs from the file.", code: "invalid" });
  try {
    const self = await selfRecord(req, user);
    res.json(await restoreStep.step("others", self.id, () => studio2Clients.bringInOthers(user, self, items), async () => !!(await studio2Clients.done()).others));
  } catch (err) {
    if (err instanceof store.Refused) return refused(res, err, "That would break the library, so nothing was brought in.");
    res.status(400).json({ error: err.message, code: "invalid" });
  }
}));
app.post("/api/restore/studio2-clients/own-listings", asPrimary("POST /restore/studio2-clients/own-listings", async (req, res, user) => {
  const rows = req.body?.listings;
  if (!Array.isArray(rows) || !rows.length || rows.some(r => !Array.isArray(r) || typeof r[0] !== "string" || !Array.isArray(r[2])))
    return res.status(400).json({ error: "That isn't your old store listings from the file.", code: "invalid" });
  try {
    const selfId = (await selfRecord(req, user)).id;
    res.json(await restoreStep.step("ownStore", selfId, () => studio2Clients.bringInOwnListings(user, selfId, rows), async () => !!(await studio2Clients.done()).ownStore));
  } catch (err) { res.status(400).json({ error: err.message, code: "invalid" }); }
}));
app.post("/api/restore/studio2-clients/own-measurements", asPrimary("POST /restore/studio2-clients/own-measurements", async (req, res, user) => {
  const rows = req.body?.measurements;
  if (!Array.isArray(rows) || !rows.length || rows.some(r => !Array.isArray(r)))
    return res.status(400).json({ error: "That isn't your own measurements from the file.", code: "invalid" });
  try {
    const selfId = (await selfRecord(req, user)).id;
    res.json(await restoreStep.step("ownMeasured", selfId, () => studio2Clients.bringInOwnMeasured(user, selfId, rows), async () => !!(await studio2Clients.done()).ownMeasured));
  } catch (err) { res.status(400).json({ error: err.message, code: "invalid" }); }
}));
app.post("/api/restore/studio2-clients/person", asPrimary("POST /restore/studio2-clients/person", async (req, res, user) => {
  const { oldId, clientId, programs: items, measurements: measured = [] } = req.body || {};
  if (typeof oldId !== "string" || !Array.isArray(items) || items.some(p => !Array.isArray(p) || p[0] !== oldId || !Array.isArray(p[4]) || (p[6] != null && !Array.isArray(p[6])))
    || !Array.isArray(measured) || measured.some(m => !Array.isArray(m)))
    return res.status(400).json({ error: "That isn't one person's programs from the file.", code: "invalid" });
  const client = (await theirClients(req, user)).find(c => c.id === clientId);
  if (!client) return res.status(400).json({ error: "Choose one of your clients for them.", code: "invalid" });
  try {
    res.json(await restoreStep.step(`person ${oldId}`, client.id, () => studio2Clients.bringIn(user, oldId, client, items, measured),
      async () => !!(await studio2Clients.done()).people[oldId]));
  } catch (err) {
    if (err instanceof store.Refused) return refused(res, err, "That would break the library, so nothing was brought in.");
    res.status(400).json({ error: err.message, code: "invalid" });
  }
}));

/* A new version in a family. */
app.post("/api/coach-iq/library/exercises", asPrimary("POST /coach-iq/library/exercises", async (req, res, user) => {
  const id = freshId("exercise");
  const after = edit.versionFrom(req.body, null, { id });
  const family = library.familyById(after.movement);
  if (!family) return res.status(400).json({ error: "Choose the family it belongs to.", code: "invalid" });
  try {
    await store.change([{ kind: "exercise", id, after }, ...edit.easierChanges(store.current().exercises, id, req.body?.easier)], user, `Added ${after.name} to ${family.label}`);
  } catch (err) { return refused(res, err); }
  res.json({ id, family: library.reviewFamily(after.movement) });
}));

/* Retire a version (it stays, so programs naming it are understood, but is
   never offered), or bring one back. */
app.put("/api/coach-iq/library/exercises/:id/retired", asPrimary("PUT /coach-iq/library/exercises/retired", async (req, res, user) => {
  const had = library.exerciseById(req.params.id);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const retire = req.body?.retired === true;
  const after = retire ? { ...had, status: "retired" } : { ...had, status: "draft", reviewed: null };
  if (!retire) delete after.replacedBy;
  try {
    await store.change([{ kind: "exercise", id: had.id, after }], user, `${retire ? "Retired" : "Brought back"} ${had.name}`);
  } catch (err) { return refused(res, err); }
  res.json(library.reviewFamily(had.movement));
}));

app.put("/api/coach-iq/library/families/:id", asPrimary("PUT /coach-iq/library/families", async (req, res, user) => {
  const had = library.familyById(req.params.id);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const after = edit.familyFrom(req.body, had);
  try {
    await store.change([{ kind: "family", id: req.params.id, after }], user, `Changed the family ${after.label}`);
  } catch (err) { return refused(res, err); }
  res.json(library.reviewFamily(req.params.id));
}));

/* How to do it for a family (library.howToOf; Ideas scout idea 3): the words changed are a draft until approved. */
app.put("/api/coach-iq/library/families/:id/how-to", asPrimary("PUT /coach-iq/library/families/how-to", async (req, res, user) => {
  const had = library.familyById(req.params.id);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const howTo = edit.howToFrom(req.body);
  try {
    await store.change([{ kind: "family", id: req.params.id, after: { ...had, howTo } }], user, `Changed how to do ${had.label}`);
  } catch (err) { return refused(res, err); }
  if (reviews.markOf("howto", req.params.id)?.mark === "approve") await reviews.setMark("howto", req.params.id, { mark: "clear", comment: "The words changed." }, user);
  res.json(library.reviewFamily(req.params.id));
}));

/* A new family, with its first version: a family can't be empty. */
app.post("/api/coach-iq/library/families", asPrimary("POST /coach-iq/library/families", async (req, res, user) => {
  const familyId = freshId("family"), id = freshId("exercise");
  const family = edit.familyFrom(req.body?.family);
  const version = edit.versionFrom({ ...req.body?.version, movement: familyId }, null, { id });
  try {
    await store.change([{ kind: "family", id: familyId, after: family }, { kind: "exercise", id, after: version },
      ...edit.easierChanges(store.current().exercises, id, req.body?.version?.easier)], user, `Added the family ${family.label}, with ${version.name}`);
  } catch (err) { return refused(res, err); }
  res.json({ id: familyId, family: library.reviewFamily(familyId) });
}));

app.put("/api/coach-iq/library/conditions/:key", asPrimary("PUT /coach-iq/library/conditions", async (req, res, user) => {
  const had = store.current().conditions.find(c => c.key === req.params.key);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const after = edit.conditionFrom(req.body, had);
  try {
    await store.change([{ kind: "condition", id: had.key, after }], user, `Changed the condition ${after.label}`);
  } catch (err) { return refused(res, err); }
  res.json({ conditions: limitations.conditionsForReview() });
}));

app.post("/api/coach-iq/library/conditions", asPrimary("POST /coach-iq/library/conditions", async (req, res, user) => {
  const after = edit.conditionFrom(req.body);
  if (!after.key) return res.status(400).json({ error: "Give the condition a name.", code: "invalid" });
  if (limitations.isCondition(after.key)) return res.status(400).json({ error: "There is a condition by that name already.", code: "invalid" });
  try {
    await store.change([{ kind: "condition", id: after.key, after }], user, `Added the condition ${after.label}`);
  } catch (err) { return refused(res, err); }
  res.json({ conditions: limitations.conditionsForReview() });
}));

/* The principles (build 1.0.16): changed, or a new topic added, in Markdown
   as the files have it. */
app.put("/api/coach-iq/library/principles/:key", asPrimary("PUT /coach-iq/library/principles", async (req, res, user) => {
  const had = principles.principleByKey(req.params.key);
  if (!had) return res.status(404).json({ error: "Not found", code: "not_found" });
  const after = edit.principleFrom(req.body, had);
  try {
    await store.change([{ kind: "principle", id: had.key, after }], user, `Changed the principles on ${after.title}`);
  } catch (err) { return refused(res, err); }
  res.json({ principles: principles.principlesForReview() });
}));

app.post("/api/coach-iq/library/principles", asPrimary("POST /coach-iq/library/principles", async (req, res, user) => {
  const after = edit.principleFrom(req.body);
  if (!after.key) return res.status(400).json({ error: "Give the topic a title.", code: "invalid" });
  if (principles.isPrinciple(after.key)) return res.status(400).json({ error: "There is a topic by that name already.", code: "invalid" });
  try {
    await store.change([{ kind: "principle", id: after.key, after }], user, `Added the principles on ${after.title}`);
  } catch (err) { return refused(res, err); }
  res.json({ principles: principles.principlesForReview() });
}));

/* ---------------------------------------------------- reading a book
   (books.js): the Primary Master's, like the rest of Review Coach IQ. The
   PDF comes as the request's own body, streamed to the files folder. */
app.get("/api/coach-iq/books", asPrimary("GET /coach-iq/books", async (_req, res) => {
  res.json({ books: await books.list(), available: billy.configured(), model: books.model() });
}));

app.post("/api/coach-iq/books", asPrimary("POST /coach-iq/books", async (req, res, user) => {
  if (!/^application\/pdf\b/i.test(req.headers["content-type"] || "")) return res.status(400).json({ error: "Choose a PDF.", code: "invalid" });
  if (Number(req.headers["content-length"]) > books.MAX_BYTES) return res.status(413).json({ error: "That PDF is over 100 MB. Split it into two and upload the parts as two books.", code: "too_big" });
  const out = await books.upload(req, user, decodeURIComponent(String(req.headers["x-file-name"] || "")));
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  res.json({ id: out.id, books: await books.list() });
}));

/* Web pages read as a book (books.js fromLinks; Glenn, 31 Dec 2026): { links: [...] or lines, follow, name }. */
app.post("/api/coach-iq/books/web", asPrimary("POST /coach-iq/books/web", async (req, res, user) => {
  const out = await books.fromLinks(user, { links: req.body?.links, follow: req.body?.follow === true, name: req.body?.name });
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  res.json({ id: out.id, books: await books.list() });
}));

app.get("/api/coach-iq/books/:id", asPrimary("GET /coach-iq/books/one", async (req, res) => {
  const book = await books.book(req.params.id);
  if (!book) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.json(book);
}));

app.post("/api/coach-iq/books/:id/retry", asPrimary("POST /coach-iq/books/retry", async (req, res) => {
  if (!await books.retry(req.params.id)) return res.status(400).json({ error: "Only a book that stopped can be tried again.", code: "invalid" });
  res.json(await books.book(req.params.id));
}));

app.delete("/api/coach-iq/books/:id", asPrimary("DELETE /coach-iq/books", async (req, res) => {
  if (!await books.discard(req.params.id)) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.json({ books: await books.list() });
}));

/* One proposed topic: answer its open points, have them written in, change
   the text, accept it into the principles, or reject it. */
const onProposal = (what, fn) => asPrimary(what, async (req, res, user) => {
  const n = Number(req.params.n);
  if (!Number.isInteger(n) || n < 0) return res.status(404).json({ error: "Not found", code: "not_found" });
  try {
    await fn(req.params.id, n, req.body || {}, user);
  } catch (err) {
    if (err instanceof books.Wrong) return res.status(400).json({ error: err.message, code: "invalid" });
    return refused(res, err, "That would break the library, so nothing was saved.");
  }
  res.json(await books.book(req.params.id));
});

app.put("/api/coach-iq/books/:id/proposals/:n/answers", onProposal("PUT /coach-iq/books/answers", (id, n, body) => books.saveAnswers(id, n, body.answers)));
app.post("/api/coach-iq/books/:id/proposals/:n/write", onProposal("POST /coach-iq/books/write", (id, n, _body, user) => books.startWriteUp(id, n, user)));
app.put("/api/coach-iq/books/:id/proposals/:n/text", onProposal("PUT /coach-iq/books/text", (id, n, body) => books.editWritten(id, n, body)));
app.post("/api/coach-iq/books/:id/proposals/:n/accept", onProposal("POST /coach-iq/books/accept", (id, n, _body, user) => books.accept(id, n, user)));
app.post("/api/coach-iq/books/:id/proposals/:n/reject", onProposal("POST /coach-iq/books/reject", (id, n, _body, user) => books.reject(id, n, user)));

/* A trainer's suggestion, made a version of the library: their names for it
   follow it there, and their own copy is put away. */
app.post("/api/coach-iq/library/suggestions/:id", asPrimary("POST /coach-iq/library/suggestions", async (req, res, user) => {
  const suggestion = await library.suggestionById(req.params.id);
  if (!suggestion) return res.status(404).json({ error: "Not found", code: "not_found" });
  const id = freshId("exercise");
  const after = edit.versionFrom(req.body, null, { id, origin: "trainer" });
  const family = library.familyById(after.movement);
  if (!family) return res.status(400).json({ error: "Choose the family it belongs to.", code: "invalid" });
  try {
    await store.change([{ kind: "exercise", id, after }, ...edit.easierChanges(store.current().exercises, id, req.body?.easier)], user,
      `Added ${after.name} to ${family.label}, suggested by ${suggestion.by || "a trainer"}`);
  } catch (err) { return refused(res, err); }
  const row = await library.acceptSuggestion(suggestion.id, id);
  tellDecided(row, `added to the library as ${after.name}`);
  res.json({ id, family: after.movement, suggestions: await library.suggestions() });
}));

/* The trainer whose suggestion was decided hears so, on the devices where they turned it on (push.js, library_answer). */
function tellDecided(row, words) {
  if (!row?.trainer_id) return;
  push.pushTo(row.trainer_id, "library_answer", { title: `${row.name}: ${words}`, body: "Open My exercises to see.", url: "/?open=exercises", tag: `library-${row.id}` });
}

/* Same as a library exercise (Glenn, 30 Dec 2026): the trainer's names and programs move to it, as for Add to the
   library, and with `alias` their name for it becomes one of its names for everybody. */
app.post("/api/coach-iq/library/suggestions/:id/same", asPrimary("POST /coach-iq/library/suggestions/same", async (req, res, user) => {
  const suggestion = await library.suggestionById(req.params.id);
  if (!suggestion) return res.status(404).json({ error: "Not found", code: "not_found" });
  const target = library.exerciseById(String(req.body?.exerciseId || ""));
  if (!target || target.status === "retired") return res.status(400).json({ error: "Choose the library exercise it is.", code: "invalid" });
  if (req.body?.alias) {
    const had = store.current().exercises.find(x => x.id === target.id);
    const names = [had.name, ...(had.aliases || []), ...(had.formerNames || [])].map(n => n.toLowerCase());
    if (!names.includes(suggestion.name.toLowerCase())) {
      try {
        await store.change([{ kind: "exercise", id: target.id, after: { ...had, aliases: [...(had.aliases || []), suggestion.name] } }], user,
          `${suggestion.name}, suggested by ${suggestion.by || "a trainer"}, is ${target.name}: added to what it is also called`);
      } catch (err) { return refused(res, err); }
    }
  }
  const row = await library.acceptSuggestion(suggestion.id, target.id, "same");
  tellDecided(row, `now the library's ${target.name}`);
  res.json({ id: target.id, family: target.movement, suggestions: await library.suggestions() });
}));

/* Not for the library: it stays the trainer's own, as it is, with a word from the Primary Master. */
app.post("/api/coach-iq/library/suggestions/:id/decline", asPrimary("POST /coach-iq/library/suggestions/decline", async (req, res, user) => {
  const suggestion = await library.suggestionById(req.params.id);
  if (!suggestion) return res.status(404).json({ error: "Not found", code: "not_found" });
  const note = req.body?.note ?? "";
  if (typeof note !== "string" || note.length > 300) return res.status(400).json({ error: "Keep the note short.", code: "invalid" });
  const row = await library.declineSuggestion(suggestion.id, { note, by: user.name || "" });
  tellDecided(row, "not added to the library");
  res.json({ suggestions: await library.suggestions() });
}));

/* What changed, newest first: all of it, or one row's. */
app.get("/api/coach-iq/library/history", asPrimary("GET /coach-iq/library/history", async (req, res) => {
  res.json({ changes: await store.history({ kind: req.query.kind, id: req.query.id, limit: Math.min(Number(req.query.limit) || 50, 200) }) });
}));

app.post("/api/coach-iq/library/history/:id/undo", asPrimary("POST /coach-iq/library/history/undo", async (req, res, user) => {
  try {
    const id = await store.undo(req.params.id, user);
    if (!id) return res.status(404).json({ error: "Not found", code: "not_found" });
  } catch (err) { return refused(res, err, "That change can't be undone just now."); }
  res.json({ changes: await store.history() });
}));

/* The whole library as a file, in the files' own shape: a snapshot to keep,
   and what `npm run iq -- --import <file>` writes back into the code. */
app.get("/api/coach-iq/library/export", asPrimary("GET /coach-iq/library/export", async (_req, res) => {
  res.set("Content-Disposition", `attachment; filename="coach-iq-library-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(store.exportLibrary());
}));

/* Installation → Where files are saved (server/durable-home.js), the
   Primary Master's, as in Studio: the folder is tried before it is accepted,
   and files already saved are not moved. */
/* ---- Who may make an account, and invitations (invitations.js; Glenn, 2 Jan 2027) ---- */

/* The switch and the tick box, on Installation: the Primary Master's. */
app.get("/api/signup-rules", asPrimary("GET /signup-rules", async (_req, res) => res.json(await invitations.rules())));
app.put("/api/signup-rules", asPrimary("PUT /signup-rules", async (req, res) => {
  const { open, trainersInvite } = req.body || {};
  res.json(await invitations.saveRules({ open, trainersInvite }));
}));

/* An email that already has an account, Coach's or a Trainability login, isn't invited (as at sign-up). */
const hasAccountFor = (req) => async (email) => !!(await accounts.accountByEmail(email)) || (await studioDoor(req, email))?.door === "password";
const inviteAnswer = (res, out) => out.status ? res.status(out.status).json({ error: out.error, code: out.code, ...(out.field ? { field: out.field } : {}) }) : res.json(out);

/* Whether this person may invite, and the invitations they may see. */
app.get("/api/invitations", asSignedIn("GET /invitations", async (_req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  if (!(await invitations.mayInvite(user))) return res.json({ may: false, invitations: [] });
  res.json({ may: true, days: invitations.INVITE_DAYS, invitations: await invitations.list(user) });
}));
app.post("/api/invitations", asSignedIn("POST /invitations", async (req, res, user) => {
  const { email, name, kind } = req.body || {};
  inviteAnswer(res, await invitations.send({ email, name, kind }, user, { origin: coachOrigin(req), hasAccount: hasAccountFor(req) }));
}));
app.post("/api/invitations/:id/again", asSignedIn("POST /invitations/:id/again", async (req, res, user) => {
  inviteAnswer(res, await invitations.again(req.params.id, user, { origin: coachOrigin(req), hasAccount: hasAccountFor(req) }));
}));
app.post("/api/invitations/:id/cancel", asSignedIn("POST /invitations/:id/cancel", async (req, res, user) => {
  inviteAnswer(res, await invitations.cancel(req.params.id, user));
}));

/* The sign-in page, opened from an invitation's link: who it is for. Nobody signed in; the token is the authority. */
app.get("/api/auth/invite/:token", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const r = await invitations.byToken(req.params.token);
    if (!r) return res.status(410).json(invitations.GONE);
    res.json(invitations.forPage(r));
  } catch (err) {
    console.error(`Invitation lookup failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

app.get("/api/storage", asPrimary("GET /storage", async (_req, res) => {
  await refreshStorage({ force: true });
  res.json(storageState());
}));

app.put("/api/storage", asPrimary("PUT /storage", async (req, res, user) => {
  const given = req.body?.folder;
  if (given !== undefined && given !== null && typeof given !== "string") {
    return res.status(400).json({ error: "The folder must be a path, in words.", code: "invalid" });
  }
  const before = storageState().folder;
  const out = await chooseStorage(given);
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  const now = storageState().folder;
  if (now !== before) console.log(`Files are now saved in ${now} (was ${before}), chosen by ${user.name || user.id}`);
  res.json(storageState());
}));

/* ------------------------------------------------- the program designer
   (programs.js). A program is its writer's alone (Glenn, 17 Oct 2026: "Only
   the trainer who wrote it"): anyone else is told there is no such thing.
   Every change answers with the whole program, checked again. */
const notFound = (res) => res.status(404).json({ error: "Not found", code: "not_found" });
/* A change's history (program-history.js): who, where it came from (the program's own dialogs, Coach IQ's review or
   the summary's time check, as the page says) and the trainer's Why, if they wrote one. */
const historyOpts = (req, user, extra = {}) => ({
  user, why: typeof req.body?.why === "string" ? req.body.why : "",
  source: ["you", "coach-iq", "summary"].includes(req.body?.source) ? req.body.source : "you", ...extra,
});
const sendProgram = async (res, user, program) => {
  res.set("Cache-Control", "private, no-store");
  const row = await programs.programOf(user.id, program.id);
  res.json(await programs.full(user.id, row, { studio: (await studioSessions(res.req, user, row.client_id)) || [] }));
};

/* Their programs for clients still on their list: what Billy is shown (Run 1, B-2). */
const liveProgramsOf = async (req, user) => {
  const theirs = new Set((await myClients(req, user)).map(c => c.id));
  return (await programs.list(user.id)).filter(p => theirs.has(p.clientId));
};

/* The program Billy means, from its id or its name as the trainer says it:
   the id, then the name exactly (with or without the client's), and only
   then a part of one, when just one has it, so "Block" is never taken for
   "Next block" ahead of a program called Block (Run 1, B-14). Else what to
   say to him. */
const programNamed = (list, said) => {
  const want = String(said || "").trim().toLowerCase();
  const full = (p) => `${p.name} ${p.clientName}`.toLowerCase();
  const exact = list.filter(p => p.name.toLowerCase() === want || full(p) === want);
  const hit = list.find(p => p.id === want) || (exact.length === 1 ? exact[0] : null);
  if (hit) return { hit };
  const part = exact.length ? exact : list.filter(p => full(p).includes(want));
  if (part.length === 1) return { hit: part[0] };
  const programs = (part.length ? part : list).map(p => ({ id: p.id, name: p.name, client: p.clientName }));
  return { error: part.length ? "More than one program goes by that name. Ask which, or use its id." : "No program of theirs by that name.", programs };
};

/* A program whose client is no longer on the trainer's list (Archived still
   counts as on it) is frozen (Run 1, B-2; Glenn, 19 Oct 2026: "Freeze them"):
   read and printed as it stands, with nothing new of the client's read into
   it, and not changed. */
const stillTheirs = async (req, user, program) => !!Number(program.template) || (await myClients(req, user)).some(c => c.id === program.client_id);
const FROZEN = { error: "This client is no longer on your list, so the program can be read and printed but not changed.", code: "not_your_client" };
const changeable = async (req, res, user, program) => {
  if (await stillTheirs(req, user, program)) return true;
  res.status(403).json(FROZEN);
  return false;
};

app.get("/api/programs", asSignedIn("GET /programs", async (req, res, user) => {
  await syncStudioPlace(req, user);
  res.set("Cache-Control", "private, no-store");
  const theirs = new Set((await myClients(req, user)).map(c => c.id));
  const marked = (list) => list.map(p => (theirs.has(p.clientId) ? p : { ...p, frozen: true }));
  const live = marked(await programs.list(user.id));
  /* How many changes each program's client has asked for, for Needs you now (Glenn, 31 Dec 2026). */
  const asks = await workoutLogs.asksOf(live.map(p => p.id));
  res.json({ programs: live.map(p => (asks.has(p.id) ? { ...p, asks: asks.get(p.id).length } : p)), putAway: marked(await programs.list(user.id, { putAway: true })),
    /* Program Templates, on their own tab (Glenn, 30 Dec 2026). */
    templates: await programs.list(user.id, { templates: true }), putAwayTemplates: await programs.list(user.id, { templates: true, putAway: true }),
    goals: programs.goalsList(), ...programs.kindsFor() });
}));

/* A client of theirs and one of their places, or a 400 saying which. */
async function programWorld(req, user, { clientId, placeId }) {
  let client, place;
  if (clientId !== undefined) {
    client = (await myClients(req, user)).find(c => c.id === clientId);
    if (!client) return { error: "Choose one of your clients." };
  }
  if (placeId !== undefined && placeId !== "") {
    place = await equipment.placeOf(user.id, placeId);
    if (!place) return { error: "Choose one of your places." };
  }
  return { client, placeId: placeId === undefined ? undefined : place?.id || "" };
}

/* A client kept in Coach told on their phone of a new program, if they asked (/me's notifications, review phase 6). */
const tellNewProgram = (user, client, name) => {
  if (!client?.id || !isId("client", client.id)) return;
  push.pushTo(client.id, "new_program", { title: `A new program from ${user.name || "your trainer"}`, body: String(name || "").slice(0, 140), url: "/me", tag: `program-${client.id}` }).catch(() => {});
};

/* A new template (New template on the Templates tab): made as a program with no client, then marked one, its maker kept. */
const NOBODY = { id: "", firstName: "", lastName: "" };
const markTemplate = (id, user) => db.run(`UPDATE coach_programs SET template = 1, client_id = '', client_name = '', made_by_id = ?, made_by_name = ? WHERE id = ?`,
  [user.id, user.name || "", id]);

app.post("/api/programs", asSignedIn("POST /programs", async (req, res, user) => {
  const wrong = programs.checkDetails(req.body, { creating: true });
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  const template = req.body.template === true;
  const world = await programWorld(req, user, { ...(template ? {} : { clientId: req.body.clientId ?? "" }), placeId: req.body.placeId ?? "" });
  if (world.error) return res.status(400).json({ error: world.error, code: "invalid" });
  const id = await programs.create(user.id, template ? NOBODY : world.client, world.placeId, req.body);
  if (template) await markTemplate(id, user);
  else tellNewProgram(user, world.client, req.body.name);
  await sendProgram(res, user, { id });
}));

/* A program brought in from a file (program-import.js; Ideas scout, 2 Jan 2027, idea 1). Part of the paid Personal
   Trainer Assistant: off for the free tier once there is one. Read: the days and each exercise matched, nothing saved,
   the file not kept. Add: the program made with the days and exercises the trainer checked. */
app.post("/api/programs/read-file", asSignedIn("POST /programs/read-file", async (req, res, user) => {
  if (user.isClient) return res.status(404).json({ error: "Not found", code: "not_found" });
  if (!billy.configured()) return res.status(503).json({ error: "Reading files isn't set up on this copy of Coach.", code: "import_off" });
  const checked = programImport.checkFile(req.body);
  if (checked.error) return res.status(400).json({ error: checked.error, code: "invalid" });
  let got;
  try { got = await programImport.read(checked.input); } catch (err) {
    console.warn("Program from a file failed:", err.status || "", err.message);
    return res.status(502).json({ error: "The file couldn't be read just now. Try again in a minute.", code: "import_failed" });
  }
  res.set("Cache-Control", "no-store");
  if (!got.days.length) return res.status(422).json({ error: "No program was found in that file: no days with exercises.", code: "no_program" });
  res.json({ name: got.name, days: await programImport.matchAll(user.id, got.days) });
}));
app.post("/api/programs/import", asSignedIn("POST /programs/import", async (req, res, user) => {
  const wrong = programs.checkDetails(req.body, { creating: true });
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  const days = Array.isArray(req.body.days) ? req.body.days.slice(0, programImport.MAX_DAYS) : [];
  if (!days.length || !days.some(d => Array.isArray(d?.exercises) && d.exercises.length)) return res.status(400).json({ error: "There are no exercises to add.", code: "invalid" });
  const plan = [];
  for (const d of days) {
    const list = [];
    for (const e of (Array.isArray(d.exercises) ? d.exercises : []).slice(0, programImport.MAX_PER_DAY)) {
      if (!await programs.canUse(user.id, e?.exerciseId)) return res.status(400).json({ error: "Choose an exercise for each one still to check, or take it out.", code: "unmatched" });
      let dose = programs.doseFrom({ sets: e.sets ?? "", reps: e.reps ?? "", load: e.load ?? "", note: e.note ?? "", ...(e.rest ? { rest: e.rest } : {}) });
      /* Rest Coach can't read ("as needed") goes into the note, as written. */
      if (dose.error && e.rest) dose = programs.doseFrom({ sets: e.sets ?? "", reps: e.reps ?? "", load: e.load ?? "", note: [e.note, `Rest ${e.rest}`].filter(Boolean).join(". ") });
      if (dose.error) dose = programs.doseFrom({ load: e.load ?? "", note: [e.note, `Written as ${[e.sets, e.reps].filter(Boolean).join(" × ")}`].filter(Boolean).join(". ") });
      if (dose.error) return res.status(400).json({ error: dose.error, code: "invalid" });
      list.push({ exerciseId: e.exerciseId, dose });
    }
    if (list.length) plan.push({ name: String(d.name || "").trim().slice(0, 80) || `Day ${plan.length + 1}`, list });
  }
  const template = req.body.template === true;
  const world = await programWorld(req, user, { ...(template ? {} : { clientId: req.body.clientId ?? "" }), placeId: req.body.placeId ?? "" });
  if (world.error) return res.status(400).json({ error: world.error, code: "invalid" });
  const id = await programs.create(user.id, template ? NOBODY : world.client, world.placeId, { ...req.body, kind: "own", days: plan.map(d => ({ name: d.name, kind: "full" })) });
  const program = await programs.programOf(user.id, id);
  const made = await db.all(`SELECT id FROM coach_program_days WHERE program_id = ? ORDER BY pos, id`, [id]);
  for (let i = 0; i < plan.length; i++) for (const e of plan[i].list) await programs.addExercise(program, made[i].id, e.exerciseId, e.dose);
  if (template) await markTemplate(id, user);
  else tellNewProgram(user, world.client, req.body.name);
  await sendProgram(res, user, { id });
}));

/* A program made from the answers to the steps (Glenn, 20 Oct 2026:
   "Answering one question at a time"), built by Coach IQ (programs.build). */
app.post("/api/programs/build", asSignedIn("POST /programs/build", async (req, res, user) => {
  const wrong = programs.checkSteps(req.body || {});
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  const template = req.body.template === true;
  const world = await programWorld(req, user, { ...(template ? {} : { clientId: req.body.clientId ?? "" }), placeId: req.body.placeId ?? "" });
  if (world.error) return res.status(400).json({ error: world.error, code: "invalid" });
  /* A template has no client, so Coach IQ builds it with no one's history read in. */
  const id = await programs.build(user.id, template ? NOBODY : world.client, world.placeId, req.body);
  if (template) await markTemplate(id, user);
  else tellNewProgram(user, world.client, req.body.name);
  await sendProgram(res, user, { id });
}));

app.get("/api/programs/:id", asSignedIn("GET /programs/one", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  res.set("Cache-Control", "private, no-store");
  const frozen = !await stillTheirs(req, user, program);
  const out = await programs.full(user.id, program, { frozen, studio: frozen ? [] : (await studioSessions(req, user, program.client_id)) || [] });
  /* The client's gym in Studio, read now: if it has changed since the program
     was made for one of Studio's places (or none), say so, and offer it. A
     place of the trainer's own choosing (a client's home) is left alone. */
  try {
    const client = (await myClients(req, user)).find(c => c.id === program.client_id);
    const here = program.place_id ? await equipment.placeOf(user.id, program.place_id) : null;
    if (client?.studioPlaceId && (!here || here.fromStudio) && here?.studioPlaceId !== client.studioPlaceId) {
      await syncStudioPlace(req, user);
      const gym = await equipment.placeForStudio(user.id, client.studioPlaceId);
      if (gym) out.gym = { placeId: gym.id, text: `${client.firstName}'s gym in Studio is ${gym.name}${here ? `; this program is for ${here.name}` : ""}.`, name: gym.name };
    }
  } catch (err) {
    console.warn("The client's gym couldn't be checked:", err.message);
  }
  res.json(out);
}));

app.patch("/api/programs/:id", asSignedIn("PATCH /programs", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const wrong = programs.checkDetails(req.body);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  const world = await programWorld(req, user, { clientId: req.body.clientId, placeId: req.body.placeId });
  if (world.error) return res.status(400).json({ error: world.error, code: "invalid" });
  await programHistory.track(program.id, () => programs.update(program, req.body, world), historyOpts(req, user));
  await sendProgram(res, user, program);
}));

/* Current, and hidden from the client (Glenn, 30 Dec 2026: "the trainer has to be able to assign the client their
   "current" program", "The client should be able to see past programs, unless the trainer decides to hide it"):
   `{ on: true|false }`; answers the program. */
for (const [mark, set] of [["current", programs.setCurrent], ["hidden", programs.setHidden]]) {
  app.post(`/api/programs/:id/${mark}`, asSignedIn(`POST /programs/${mark}`, async (req, res, user) => {
    const program = await programs.programOf(user.id, req.params.id);
    if (!program) return notFound(res);
    if (typeof req.body?.on !== "boolean") return res.status(400).json({ error: "Choose on or off.", code: "invalid" });
    if (Number(program.template)) return res.status(400).json({ error: "A template is nobody's program until you use it for a client.", code: "template" });
    if (!await changeable(req, res, user, program)) return;
    await set(program, req.body.on);
    await sendProgram(res, user, program);
  }));
}

/* ------------------------------------------------- Program Templates (programs.js, "templates") */
const templateLists = async (user) => ({ templates: await programs.list(user.id, { templates: true }), putAwayTemplates: await programs.list(user.id, { templates: true, putAway: true }) });

/* Save as a template (a client's program) or Save as a new template (a template): `{ name }`; answers the new one's id. */
app.post("/api/programs/:id/template", asSignedIn("POST /programs/template", async (req, res, user) => {
  if (personalNo(res, user)) return;
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ error: "Give the template a name.", code: "invalid" });
  const id = await programs.saveAsTemplate(user, program, name);
  res.json({ id, ...await templateLists(user) });
}));

/* On the Program Store, or taken off it (Glenn, 31 Dec 2026): `{ on }`. The store itself is to come. */
app.post("/api/programs/:id/store", asSignedIn("POST /programs/store", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  if (typeof req.body?.on !== "boolean") return res.status(400).json({ error: "Choose on or off.", code: "invalid" });
  if (!Number(program.template)) return res.status(400).json({ error: "Only a template goes on the Program Store. Save it as a template first.", code: "not_template" });
  await programs.setStore(program, req.body.on, user.name);
  await sendProgram(res, user, program);
}));

/* A template's Store listing (server/store-listing.js; Glenn, 31 Dec 2026: "Yes, start step 1", docs/PROGRAM-STORE.md):
   what the author writes, the cover and its square, and up to five more pictures. Each answers the program. */
async function listingTemplate(req, res, user) {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) { notFound(res); return null; }
  if (!Number(program.template)) { res.status(400).json({ error: "Only a template goes on the Program Store. Save it as a template first.", code: "not_template" }); return null; }
  return program;
}
app.put("/api/programs/:id/store/listing", asSignedIn("PUT /programs/store/listing", async (req, res, user) => {
  if (personalNo(res, user)) return;
  const program = await listingTemplate(req, res, user);
  if (!program) return;
  const out = storeListing.readListing(req.body || {}, program);
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  await storeListing.saveListing(program, out.listing);
  await sendProgram(res, user, program);
}));
/* Getting listed (store-review.js; step 3): send for review, take it back, take it off sale, put it back. */
const fullOf = async (program) => programs.full(program.trainer_id, program, { studio: [] });
for (const [route, act] of [
  ["send", async (program, user, req) => storeReview.send(program, await fullOf(program), user, req.body?.note)],
  ["withdraw", (program, user) => storeReview.withdraw(program, user)],
  ["off", (program, user) => storeReview.offSale(program, user)],
  ["on", async (program, user) => storeReview.backOnSale(program, await fullOf(program), user)],
]) {
  app.post(`/api/programs/:id/store/${route}`, asSignedIn(`POST /programs/store/${route}`, async (req, res, user) => {
    const program = await listingTemplate(req, res, user);
    if (!program) return;
    const out = await act(program, user, req);
    if (out.error) return res.status(out.status || 400).json({ error: out.error, code: "invalid" });
    await sendProgram(res, user, await programs.programOf(user.id, program.id));
  }));
}
app.post("/api/store/ask-to-list", asSignedIn("POST /store/ask-to-list", async (req, res, user) => {
  const out = await storeReview.askToList(user);
  if (out.error) return res.status(409).json({ error: out.error, code: "invalid" });
  res.json({ asked: true });
}));

/* The masters' side (any master reviews; Glenn, 31 Dec 2026), on Settings › Program Store. */
const asMaster = (what, fn) => asSignedIn(what, async (req, res, user) => {
  if (user?.role !== "master") return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Cache-Control", "private, no-store");
  await fn(req, res, user);
});
const reviewed = async (req, res) => {
  const row = await db.get(`SELECT * FROM coach_programs WHERE id = ? AND template = 1 AND archived = 0`, [req.params.id]);
  if (!row || !row.store_listing) { notFound(res); return null; }
  return row;
};
app.get("/api/store/review", asMaster("GET /store/review", async (_req, res, user) => {
  res.json({ ...await storeReview.overview(), trainers: await storeReview.trainers(), open: await storeOpen(), canOpen: !!user.isPrimary });
}));
app.get("/api/store/review/:id", asMaster("GET /store/review/one", async (req, res) => {
  const row = await reviewed(req, res);
  if (!row) return;
  const out = await fullOf(row);
  res.json({ ...out, authorDocuments: await storeCredentials.credentialsOf(row.trainer_id) });
}));
for (const [route, act] of [
  ["approve", async (row, user) => storeReview.approve(row, await fullOf(row), user)],
  ["changes", (row, user, req) => storeReview.askChanges(row, user, req.body?.note)],
  ["off", async (row, user) => {
    const out = await storeReview.offSale(row, user);
    if (!out.error) await storeReview.tellTrainer(row.trainer_id, `"${row.name}" was taken off sale`, `${user.name || "A master"} took "${row.name}" off sale on the Program Store.`);
    return out;
  }],
]) {
  app.post(`/api/store/review/:id/${route}`, asMaster(`POST /store/review/${route}`, async (req, res, user) => {
    const row = await reviewed(req, res);
    if (!row) return;
    const out = await act(row, user, req);
    if (out.error) return res.status(out.status || 400).json({ error: out.error, code: "invalid" });
    res.json({ ...await storeReview.overview(), trainers: await storeReview.trainers(), open: await storeOpen(), canOpen: !!user.isPrimary });
  }));
}
app.put("/api/store/may-list/:trainerId", asMaster("PUT /store/may-list", async (req, res, user) => {
  if (typeof req.body?.on !== "boolean") return res.status(400).json({ error: "Choose on or off.", code: "invalid" });
  await storeReview.setMayList(req.params.trainerId, req.body.on, user);
  res.json({ trainers: await storeReview.trainers() });
}));
/* An author's certificate, for a master reviewing their listing. */
app.get("/api/store/review/credentials/:id/file", asMaster("GET /store/review/credentials/file", async (req, res) => {
  const row = /^[0-9a-f]{32}$/.test(req.params.id) ? await db.get(`SELECT trainer_id FROM coach_store_credentials WHERE id = ?`, [req.params.id]) : null;
  const f = row ? await storeCredentials.fileFor(row.trainer_id, req.params.id) : null;
  if (!f) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Content-Type", f.mime);
  res.set("Content-Disposition", `inline; filename="${f.name.replace(/[^\w. -]/g, "_")}"`);
  res.sendFile(f.file, (err) => { if (err && !res.headersSent) res.status(404).json({ error: "Not found", code: "not_found" }); });
}));
/* The store to browse (step 4; store-shop.js). In Coach for anybody signed in, open or not, so it can be looked at
   before it opens; on /me only while it is open (Glenn, 31 Dec 2026: "not visible anywhere publicly"). */
app.get("/api/store/programs", asSignedIn("GET /store/programs", async (_req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await storeShop.shelf());
}));
app.get("/api/store/programs/:id", asSignedIn("GET /store/programs/one", async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const out = await storeShop.page(req.params.id);
  if (!out) return notFound(res);
  res.json(out);
}));
const storeClosed = (res) => res.status(404).json({ error: "The Program Store isn't open yet.", code: "store_closed" });
app.get("/api/me/store/programs", asClient("GET /me/store/programs", async (_req, res) => {
  if (!(await storeOpen())) return storeClosed(res);
  res.json(await storeShop.shelf());
}));
app.get("/api/me/store/programs/:id", asClient("GET /me/store/programs/one", async (req, res, me) => {
  if (!(await storeOpen())) return storeClosed(res);
  const out = await storeShop.page(req.params.id);
  if (!out) return notFound(res);
  const had = (await storeSales.mine(me)).find(s => s.programId === out.id && s.status === "paid");
  res.json({ ...out, buying: { on: true, cards: storeSales.paymentsOn(), soon: storeSales.SOON, key: storeSales.publishableKey() || null, ...(had ? { owned: had } : {}) } });
}));

/* Buying and getting a program, step 5 (store-sales.js; Glenn, 1 Jan 2027: "Start step 5"). The sale is the buyer's,
   kept with their sign-in email; their copy goes in their trainer's list. Free now; a card once Coach's Stripe is set. */
const storeAnswer = (res, out) => (out.error ? res.status(out.status || 400).json({ error: out.error, code: out.code, ...(out.saleId ? { saleId: out.saleId } : {}), ...(out.programId ? { programId: out.programId } : {}) }) : res.json(out));
app.post("/api/me/store/programs/:id/get", asClient("POST /me/store/programs/get", async (req, res, me) => {
  if (!(await storeOpen())) return storeClosed(res);
  storeAnswer(res, await storeSales.getIt(me, req.params.id, { ticked: req.body?.ticked }));
}));
app.post("/api/me/store/sales/:id/finish", asClient("POST /me/store/sales/finish", async (req, res, me) => {
  storeAnswer(res, await storeSales.finish(me, req.params.id));
}));
app.get("/api/me/store/mine", asClient("GET /me/store/mine", async (_req, res, me) => {
  res.json({ sales: await storeSales.mine(me), open: await storeOpen() });
}));
app.post("/api/me/store/sales/:id/again", asClient("POST /me/store/sales/again", async (req, res, me) => {
  storeAnswer(res, await storeSales.again(me, req.params.id));
}));
/* A master's list of sales and refunds (Settings › Business › Program Store). */
app.get("/api/store/sales", asMaster("GET /store/sales", async (_req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.json({ sales: await storeSales.sales(), cards: storeSales.paymentsOn() });
}));
app.post("/api/store/sales/:id/refund", asMaster("POST /store/sales/refund", async (req, res, user) => {
  const out = await storeSales.refund(req.params.id, user, req.body?.why);
  if (out.error) return storeAnswer(res, out);
  res.json({ sales: await storeSales.sales(), cards: storeSales.paymentsOn() });
}));

/* The store's switch: the Primary Master's alone, closed until they open it (Glenn, 31 Dec 2026). */
app.put("/api/store/open", asPrimary("PUT /store/open", async (req, res, user) => {
  if (typeof req.body?.on !== "boolean") return res.status(400).json({ error: "Choose on or off.", code: "invalid" });
  await setStoreOpen(req.body.on, user);
  res.json({ open: await storeOpen() });
}));

for (const [method, route, act] of [
  ["post", "cover", (program, body) => storeListing.setCover(program, body || {})],
  ["delete", "cover", async (program) => { await storeListing.removeCover(program); return {}; }],
  ["post", "pictures", (program, body) => storeListing.addPicture(program, body || {})],
  ["delete", "pictures/:tag", (program, _body, req) => storeListing.removePicture(program, req.params.tag)],
]) {
  app[method](`/api/programs/:id/store/${route}`, asSignedIn(`${method.toUpperCase()} /programs/store/${route}`, async (req, res, user) => {
    const program = await listingTemplate(req, res, user);
    if (!program) return;
    const out = await act(program, req.body, req);
    if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
    await sendProgram(res, user, program);
  }));
}
/* A listing's picture. Not private (the store will show them to anybody); its name has a random part, and a new
   picture gets a new name, so it can be kept a long time. */
/* The trainer's store profile (step 2 of the Program Store; store-profile.js): who they are on all their listings. */
const sendProfile = async (res, user) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await storeProfile.ownProfile(user.id, user.name));
};
app.get("/api/store-profile", asSignedIn("GET /store-profile", async (req, res, user) => sendProfile(res, user)));
app.put("/api/store-profile", asSignedIn("PUT /store-profile", async (req, res, user) => {
  const out = storeProfile.readProfile(req.body || {});
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  await storeProfile.saveProfile(user.id, out.fields);
  await sendProfile(res, user);
}));
app.post("/api/store-profile/photo", asSignedIn("POST /store-profile/photo", async (req, res, user) => {
  const out = await storeProfile.setPhoto(user.id, req.body?.photo);
  if (out.error) return res.status(400).json({ error: out.error, code: "invalid" });
  await sendProfile(res, user);
}));
app.delete("/api/store-profile/photo", asSignedIn("DELETE /store-profile/photo", async (req, res, user) => {
  await storeProfile.removePhoto(user.id);
  await sendProfile(res, user);
}));
/* A credential's proof (store-credentials.js; Glenn, 31 Dec 2026), Studio's /api/trainer-documents: the file as the
   body, what it is in the query (`name` or `replaces`, `expires`, `fileName`, `type`, `billy`). */
const credentialQuery = (req) => ({ name: String(req.query.name || ""), replaces: String(req.query.replaces || ""), expiresOn: String(req.query.expires || ""),
  fileName: String(req.query.fileName || ""), mime: String(req.query.type || ""), billyRead: String(req.query.billy || ""), bytes: Buffer.isBuffer(req.body) ? req.body : null });
app.post("/api/store-profile/credentials/read-date", express.raw({ type: () => true, limit: "8mb" }), asSignedIn("POST /store-profile/credentials/read-date", async (req, res) => {
  const q = credentialQuery(req);
  res.json(await storeCredentials.readExpiry({ name: q.name, mime: q.mime, bytes: q.bytes }));
}));
app.post("/api/store-profile/credentials", express.raw({ type: () => true, limit: "8mb" }), asSignedIn("POST /store-profile/credentials", async (req, res, user) => {
  const out = await storeCredentials.upload(user.id, credentialQuery(req));
  if (out.error) return res.status(out.status || 400).json({ error: out.error, code: "invalid" });
  await sendProfile(res, user);
}));
app.delete("/api/store-profile/credentials/:id", asSignedIn("DELETE /store-profile/credentials", async (req, res, user) => {
  const out = await storeCredentials.remove(user.id, req.params.id);
  if (out.error) return res.status(out.status || 400).json({ error: out.error, code: "not_found" });
  await sendProfile(res, user);
}));
/* The file, for its trainer only. */
app.get("/api/store-profile/credentials/:id/file", asSignedIn("GET /store-profile/credentials/file", async (req, res, user) => {
  const f = await storeCredentials.fileFor(user.id, req.params.id);
  if (!f) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Content-Type", f.mime);
  res.set("Content-Disposition", `inline; filename="${f.name.replace(/[^\w. -]/g, "_")}"`);
  res.sendFile(f.file, (err) => { if (err && !res.headersSent) res.status(404).json({ error: "Not found", code: "not_found" }); });
}));
/* Billy's shorter version of the bio, as Studio's "Summarize your bio": shown beside theirs, saved only by them. */
app.post("/api/store-profile/shorter-bio", asSignedIn("POST /store-profile/shorter-bio", async (req, res, user) => {
  const out = await storeProfile.shorterBio(user.id, req.body?.bio, user.name);
  if (out.error) return res.status(out.status || 400).json({ error: out.error, code: out.code });
  res.json({ bio: out.bio });
}));

/* While the store is closed (Glenn, 31 Dec 2026: "program store is not visible anywhere publicly") only somebody signed
   in to Coach is shown them, and nothing is cached in between. */
app.get("/api/store-picture/:name", async (req, res) => {
  const file = storeListing.pictureFile(req.params.name) || storeProfile.photoFile(req.params.name);
  if (!file) return res.status(404).json({ error: "Not found", code: "not_found" });
  const open = await storeOpen();
  if (!open) {
    try { await signedIn(req); } catch { return res.status(404).json({ error: "Not found", code: "not_found" }); }
  }
  res.set("Cache-Control", open ? "public, max-age=31536000, immutable" : "private, max-age=3600");
  res.set("X-Content-Type-Options", "nosniff");
  res.sendFile(file, (err) => { if (err && !res.headersSent) res.status(404).json({ error: "Not found", code: "not_found" }); });
});

/* Keep it in step with the template, or not (`{ on }`); the link stays either way. On needs the template still there. */
app.post("/api/programs/:id/sync", asSignedIn("POST /programs/sync", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  if (typeof req.body?.on !== "boolean") return res.status(400).json({ error: "Choose on or off.", code: "invalid" });
  if (!program.template_id) return res.status(400).json({ error: "This program wasn't made from a template.", code: "no_template" });
  if (!await changeable(req, res, user, program)) return;
  if (req.body.on && !await programs.templateOf(user.id, program.template_id)) {
    return res.status(409).json({ error: `The template “${program.template_name}” is archived, so there is nothing to keep in step with. Put it back on the Templates tab first.`, code: "template_gone" });
  }
  await programs.setSync(program, req.body.on);
  await sendProgram(res, user, program);
}));

/* What the template changed, checked against the client's program (See the changes). */
app.get("/api/programs/:id/template-changes", asSignedIn("GET /programs/template-changes", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  const out = await programs.changesOf(user.id, program);
  if (!out.template) return res.status(409).json({ error: "The template is archived, so there are no changes to bring in.", code: "template_gone" });
  res.set("Cache-Control", "private, no-store");
  res.json({ templateName: out.template.name, items: out.items });
}));

/* Bring them in (`{ take: [keys] }`) or Skip these (`{ take: [] }`): answers the program. */
app.post("/api/programs/:id/template-changes", asSignedIn("POST /programs/template-changes", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  const take = req.body?.take;
  if (!Array.isArray(take) || take.some(k => typeof k !== "string")) return res.status(400).json({ error: "Choose the changes to bring in.", code: "invalid" });
  if (!await changeable(req, res, user, program)) return;
  if (!Number(program.template_sync)) return res.status(409).json({ error: "This program isn't kept in step with its template. Turn it on first.", code: "not_in_step" });
  if (!await programHistory.track(program.id, () => programs.bringIn(user.id, program, take), { user, source: "template", why: `Brought in from the template “${program.template_name || "its template"}”.` })) return res.status(409).json({ error: "The template is archived, so there are no changes to bring in.", code: "template_gone" });
  await sendProgram(res, user, program);
}));

/* The program's history (program-history.js), newest first. */
app.get("/api/programs/:id/history", asSignedIn("GET /programs/history", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  res.set("Cache-Control", "private, no-store");
  res.json({ history: await programHistory.historyOf(program.id) });
}));

app.delete("/api/programs/:id", asSignedIn("DELETE /programs", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  await programs.archive(program);
  res.json({ programs: await programs.list(user.id), putAway: await programs.list(user.id, { putAway: true }), ...await templateLists(user) });
}));

/* The next block, when most of a program's main lifts have stalled (programs.nextBlock;
   Glenn, 26 Dec 2026: "Note + Next block"): a new program, opened for the trainer to check. */
app.post("/api/programs/:id/next-block", asSignedIn("POST /programs/next-block", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const id = await programs.nextBlock(user.id, program, { studio: (await studioSessions(req, user, program.client_id)) || [] });
  if (!id) return res.status(409).json({ error: "Its lifts haven't stalled, so there is no next block to make yet.", code: "no_stall" });
  res.json({ id, programs: await programs.list(user.id) });
}));

/* One program used for another client (programs.copyFor; Ideas scout idea 1, 29 Dec 2026): `make` false says what
   Coach IQ would change for them, true makes it. Theirs: a client of this trainer and one of their places. */
app.post("/api/programs/:id/copy", asSignedIn("POST /programs/copy", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  const body = req.body || {};
  if (!String(body.name || "").trim()) return res.status(400).json({ error: "Give it a name.", code: "invalid" });
  if (!LEVELS.includes(body.level)) return res.status(400).json({ error: "Choose the client's level.", code: "invalid" });
  const world = await programWorld(req, user, { clientId: body.clientId ?? "", placeId: body.placeId ?? "" });
  if (world.error) return res.status(400).json({ error: world.error, code: "invalid" });
  const studio = (await studioSessions(req, user, world.client.id)) || [];
  const out = await programs.copyFor(user.id, program, world.client, world.placeId, { name: body.name, level: body.level }, { studio, make: !!body.make, sync: body.sync === true });
  if (out.id) tellNewProgram(user, world.client, body.name);
  res.json({ ...out, ...(out.id ? { programs: await programs.list(user.id) } : {}) });
}));

/* A put-away program back on the list (Run 1, U-5), as a client comes back from Archived. */
app.post("/api/programs/:id/back", asSignedIn("POST /programs/back", async (req, res, user) => {
  if (!await programs.putBack(user.id, req.params.id)) return notFound(res);
  res.json({ programs: await programs.list(user.id), putAway: await programs.list(user.id, { putAway: true }) });
}));

/* A put-away program deleted for good, when no logged session uses it (programs.deleteForGood). */
app.delete("/api/programs/:id/for-good", asSignedIn("DELETE /programs/for-good", async (req, res, user) => {
  const done = await programs.deleteForGood(user.id, req.params.id);
  if (done === "not_found") return notFound(res);
  if (done.logged) {
    return res.status(409).json({ error: `${done.logged === 1 ? "A logged session uses" : `${done.logged} logged sessions use`} this program, so it stays archived.`, code: "has_logs" });
  }
  await programHistory.forget(req.params.id);
  res.json({ programs: await programs.list(user.id), putAway: await programs.list(user.id, { putAway: true }) });
}));

app.post("/api/programs/:id/days", asSignedIn("POST /programs/days", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const next = await programs.nextDay(program);
  await programHistory.track(program.id, () => programs.addDay(program.id, req.body?.name || next.name, next.kind), historyOpts(req, user));
  await sendProgram(res, user, program);
}));

app.patch("/api/program-days/:id", asSignedIn("PATCH /program-days", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  if (req.body?.move) await programs.moveDay(req.params.id, program.id, Number(req.body.move));
  if (req.body?.to !== undefined) await programs.placeDay(req.params.id, program.id, Number(req.body.to));
  if (req.body?.move || req.body?.to !== undefined) {
    const d = await db.get(`SELECT name FROM coach_program_days WHERE id = ?`, [req.params.id]);
    if (d) await programHistory.note(program.id, { kind: "day", dayId: req.params.id, what: `Moved ${d.name} ${Number(req.body.move) < 0 ? "up" : Number(req.body.move) > 0 ? "down" : "to another place"}` }, historyOpts(req, user));
  }
  const wrong = await programHistory.track(program.id, () => programs.updateDay(req.params.id, program.id, req.body || {}), historyOpts(req, user));
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  await sendProgram(res, user, program);
}));

app.delete("/api/program-days/:id", asSignedIn("DELETE /program-days", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  await programHistory.track(program.id, () => programs.deleteDay(req.params.id, program.id), historyOpts(req, user));
  await sendProgram(res, user, program);
}));

/* The summary's time check (Glenn, 1 Jan 2027: "The summary should look into how long the workout was, and if we've
   done this workout 3 times, compare the total time taken and suggest if we need to decrease sets to meet the planned
   time (or increase planned time based on the average total time calculated)"): the last three timed sessions of the
   day against its planned minutes; 10 minutes or more off on average, a planned time to use and,
   when it runs long, the sets to take off (src/lib/time-fit.js). */
app.get("/api/program-days/:id/time-check", asSignedIn("GET /program-days/time-check", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  res.set("Cache-Control", "private, no-store");
  const full = await programs.full(user.id, program, { withCheck: false });
  const day = full.days.find(d => d.id === req.params.id);
  const planned = day?.minutes || Math.round((day?.plannedSeconds || 0) / 60) || null;
  const logs = (await workoutLogs.logsOf(program.client_id, user.id)).filter(l => l.dayId === req.params.id && !l.details?.marked);
  const minutes = logs.map(l => minutesApart(l.details?.start, l.details?.end)).filter(Boolean);
  const check = timeCheck(minutes, planned);
  if (!day || !check) return res.json({ planned, count: minutes.length, needed: 3 });
  const off = Math.abs(check.off) >= 10;
  /* A planned time is one of the lengths the program offers (programs.MINUTES): the nearest, a tie going up. */
  const use = Object.keys(programs.MINUTES).map(Number).reduce((b, m) => (Math.abs(m - check.average) <= Math.abs(b - check.average) ? m : b));
  res.json({
    planned, count: minutes.length, needed: 3, average: check.average, last: check.last, off,
    ...(off && use !== planned ? { useMinutes: use } : {}),
    ...(off && check.off > 0 ? { cut: setsToCut(day.exercises, { planned, average: check.average }) } : {}),
  });
}));

/* What could come next on a day, from Coach IQ. */
/* Coach IQ's Next exercise helper (programs.helperFor): the trainer's muscle groups, parts and equipment, and the
   superset switch, each a comma-separated list. */
app.get("/api/program-days/:id/helper", asSignedIn("GET /program-days/helper", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  res.set("Cache-Control", "private, no-store");
  const list = (k) => String(req.query[k] || "").split(",").map(v => v.trim()).filter(Boolean).slice(0, 24);
  res.json(await programs.helperFor(user.id, program, req.params.id, { groups: list("groups"), parts: list("parts"), equipment: list("equipment"), superset: req.query.superset === "1" }));
}));

app.get("/api/program-days/:id/suggestions", asSignedIn("GET /program-days/suggestions", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  res.set("Cache-Control", "private, no-store");
  /* Narrowed to what they are working on, when the dialog says (workOn, a
     kind of movement; muscles, comma-separated); otherwise what comes next. */
  /* For the day's warm-up or cool-down, what is marked for it. */
  if (programs.partOf(String(req.query.part || ""))) return res.json(await programs.suggestPart(user.id, program, req.params.id, String(req.query.part)));
  const workOn = String(req.query.workOn || "") || null;
  const muscles = String(req.query.muscles || "").split(",").map(m => m.trim()).filter(Boolean).slice(0, 12);
  if (workOn || muscles.length) return res.json(await programs.suggestFor(user.id, program, req.params.id, { workOn, muscles }));
  res.json(await programs.suggestNext(user.id, program, req.params.id));
}));

/* One exercise as the dialog shows it before it goes on this day. */
app.get("/api/program-days/:id/preview", asSignedIn("GET /program-days/preview", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const out = await programs.preview(user.id, program, String(req.query.exercise || ""), String(req.query.part || ""));
  if (!out) return notFound(res);
  res.set("Cache-Control", "private, no-store");
  res.json({ ...out, dose: { ...out.dose, restText: programs.restWords(out.dose.rest) } });
}));

/* An exercise on a day: the library's or one of their own, by its id. */
app.post("/api/program-days/:id/exercises", asSignedIn("POST /program-days/exercises", async (req, res, user) => {
  const program = await programs.programOfDay(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  if (!await programs.canUse(user.id, req.body?.exerciseId)) return res.status(400).json({ error: "Choose an exercise from the library or your own.", code: "invalid" });
  const dose = programs.doseFrom(req.body);
  if (dose.error) return res.status(400).json({ error: dose.error, code: "invalid" });
  await programHistory.track(program.id, () => programs.addExercise(program, req.params.id, req.body.exerciseId, dose, req.body.part), historyOpts(req, user));
  /* Coach IQ learns the trainer's way from what they put in (taste.js). */
  if (!programs.partOf(req.body.part)) await taste.record(user.id, req.body.exerciseId, "added");
  await sendProgram(res, user, program);
}));

app.patch("/api/program-exercises/:id", asSignedIn("PATCH /program-exercises", async (req, res, user) => {
  const program = await programs.programOfExercise(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  if (req.body?.exerciseId !== undefined && !await programs.canUse(user.id, req.body.exerciseId)) {
    return res.status(400).json({ error: "Choose an exercise from the library or your own.", code: "invalid" });
  }
  if (req.body?.move) await programs.moveExercise(req.params.id, program.id, Number(req.body.move));
  if (req.body?.to !== undefined) await programs.placeExercise(req.params.id, program.id, Number(req.body.to));
  if (req.body?.move || req.body?.to !== undefined) {
    const snap = await programHistory.snapshot(program.id);
    const e = snap?.exercises.find(x => x.id === req.params.id);
    if (e) await programHistory.note(program.id, { kind: "exercise", dayId: e.day_id, peId: e.id, what: `${snap.days.find(d => d.id === e.day_id)?.name || "A day"}: moved ${e.name} ${Number(req.body.move) < 0 ? "up" : Number(req.body.move) > 0 ? "down" : "to another place"}` }, historyOpts(req, user));
  }
  if (req.body?.unlink === true) await programHistory.track(program.id, () => programs.unlinkExercise(req.params.id, program.id), historyOpts(req, user));
  const dose = programs.doseFrom(req.body || {});
  if (dose.error) return res.status(400).json({ error: dose.error, code: "invalid" });
  const was = await programs.exerciseRow(req.params.id);
  await programHistory.track(program.id, () => programs.updateExercise(req.params.id, program.id, dose, req.body?.exerciseId), historyOpts(req, user));
  /* A swap: one swapped away (and, if Coach IQ built it in, dropped), one swapped in. */
  if (req.body?.exerciseId && was && req.body.exerciseId !== was.exercise_id && !programs.partOf(was.part)) {
    await taste.record(user.id, was.exercise_id, "swapped-out");
    if (Number(was.by_iq) === 1) await taste.record(user.id, was.exercise_id, "iq-dropped");
    await taste.record(user.id, req.body.exerciseId, "swapped-in");
  }
  await sendProgram(res, user, program);
}));

/* The trainer's answer to a client's ask (Glenn, 31 Dec 2026): Approve puts it on the program; Change it is answered
   as the trainer opens the exercise to make it their own way; Dismiss leaves the program as it is. */
app.post("/api/programs/:id/asks", asSignedIn("POST /programs/asks", async (req, res, user) => {
  const program = await programs.programOf(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const answer = String(req.body?.answer || "");
  if (!["approve", "change", "dismiss"].includes(answer)) return res.status(400).json({ error: "Approve it, change it or dismiss it.", code: "invalid" });
  const logId = String(req.body?.logId || ""), peId = String(req.body?.peId || "");
  const ask = ((await workoutLogs.asksOf([program.id])).get(program.id) || []).find(a => a.logId === logId && a.peId === peId);
  if (!ask) return res.status(404).json({ error: "That has already been answered.", code: "not_found" });
  if (answer === "approve") {
    const done = await programHistory.track(program.id, () => programs.applyChange(user.id, program, peId, ask.change, changeText(ask)),
      historyOpts(req, user, { source: "client", why: `Asked for in a logged session: ${changeText(ask)}` }));
    if (done === "gone") {
      await workoutLogs.answerAsk(program.id, logId, peId, "dismissed");
      return res.status(409).json({ error: `${ask.name} is no longer in the program, so there is nothing to change.`, code: "gone" });
    }
  }
  await workoutLogs.answerAsk(program.id, logId, peId, { approve: "approved", change: "changed", dismiss: "dismissed" }[answer]);
  await sendProgram(res, user, program);
}));

app.delete("/api/program-exercises/:id", asSignedIn("DELETE /program-exercises", async (req, res, user) => {
  const program = await programs.programOfExercise(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const was = await programs.exerciseRow(req.params.id);
  await programHistory.track(program.id, () => programs.deleteExercise(req.params.id, program.id), historyOpts(req, user));
  if (was && !programs.partOf(was.part)) {
    await taste.record(user.id, was.exercise_id, "removed");
    if (Number(was.by_iq) === 1) await taste.record(user.id, was.exercise_id, "iq-dropped");
  }
  await sendProgram(res, user, program);
}));

/* Alternatives for one exercise in a program, fitted to it. */
app.get("/api/program-exercises/:id/swaps", asSignedIn("GET /program-exercises/swaps", async (req, res, user) => {
  const program = await programs.programOfExercise(user.id, req.params.id);
  if (!program) return notFound(res);
  if (!await changeable(req, res, user, program)) return;
  const row = await db.get(`SELECT exercise_id FROM coach_program_exercises WHERE id = ?`, [req.params.id]);
  res.set("Cache-Control", "private, no-store");
  res.json(await programs.swapsFor(user.id, program, row.exercise_id));
}));

/* An exercise's easier and harder versions in the library, for a logged
   session's "Made easier" and "Made harder" (the fuller log, phase 1). */
app.get("/api/exercises/:id/steps", asSignedIn("GET /exercises/steps", async (req, res) => {
  const x = library.exerciseById(String(req.params.id || ""));
  res.set("Cache-Control", "private, no-store");
  if (!x) return res.json({ easier: [], harder: [] });
  const named = (id) => { const y = library.exerciseById(id); return y ? { id: y.id, name: y.name } : null; };
  res.json({ easier: library.easierOf(x.id).map(named).filter(Boolean), harder: (x.harder || []).map(named).filter(Boolean) });
}));

/* Finding an exercise to add: their own names first, then their own
   exercises, then the library (library.findExercise, as Billy finds them). */
app.get("/api/programs-find", asSignedIn("GET /programs-find", async (req, res, user) => {
  res.set("Cache-Control", "private, no-store");
  res.json(await library.findExercise(user.id, String(req.query.q || "").slice(0, 120)));
}));

/* Years from a YYYY-MM-DD birthday, or null. */
function ageOf(dateOfBirth) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateOfBirth || "");
  if (!m) return null;
  const now = new Date();
  let age = now.getFullYear() - Number(m[1]);
  if (now.getMonth() + 1 < Number(m[2]) || (now.getMonth() + 1 === Number(m[2]) && now.getDate() < Number(m[3]))) age -= 1;
  return age > 0 && age < 120 ? age : null;
}

/* Whether Billy is here at all, so the header can leave his button out. Asked
   by somebody signed in, like every other question about Coach's setup. */
app.get("/api/assistant", async (req, res) => {
  try {
    await signedIn(req);
    res.set("Cache-Control", "private, no-store");
    res.json({ available: billy.configured(), model: billy.configured() ? billy.model() : null });
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    unreachable(res, "GET /assistant", err);
  }
});

/**
 * One question to Billy, as whoever is signed in (server/billy.js). The
 * conversation is the browser's to keep and comes whole each time; nothing of
 * it is stored here.
 */
app.post("/api/assistant", async (req, res) => {
  let user;
  try {
    user = await signedIn(req);
  } catch (err) {
    if (err instanceof StudioRefused) return res.status(err.status).type("application/json").send(err.body);
    return unreachable(res, "POST /assistant", err);
  }
  if (!billy.configured()) {
    return res.status(503).json({ error: "Billy isn't set up on this server yet.", code: "not_configured" });
  }
  await syncStudioPlace(req, user);
  const history = req.body?.messages;
  const wrong = billy.checkHistory(history);
  if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
  const last = history[history.length - 1];
  const fromDocument = Array.isArray(last?.content) && last.content.some(b => b?.type === "image" || b?.type === "document");
  /* A client of theirs by name or id, or what to ask. */
  const clientNamed = async (name) => {
    const want = String(name || "").trim().toLowerCase();
    const matches = (await myClients(req, user)).filter(c => c.id === name || `${c.firstName} ${c.lastName}`.trim().toLowerCase() === want || c.firstName.toLowerCase() === want);
    if (matches.length !== 1) return { error: matches.length ? "More than one client goes by that name: ask which." : "No client of theirs by that name." };
    return matches[0];
  };
  /* One of their places by name, or their only one, or what to ask. */
  const placeNamed = (places, name) => {
    const place = name
      ? places.find(p => p.name.trim().toLowerCase() === String(name).trim().toLowerCase())
      : places.length === 1 ? places[0] : null;
    return place || { error: `Ask which place this is: ${places.map(p => p.name).join(", ")}.` };
  };
  const units = await trainerSettings.unitsOf(user.id).catch(() => undefined);
  try {
    const out = await billy.answer({ ...user, units }, history, {
      /* Only what designing training needs (ideas audit, 22): no email,
         phone or birthday, but an age. */
      my_clients: async () => ({ clients: (await myClients(req, user)).map(({ email, phone, dateOfBirth, ...c }) => ({ ...c, age: ageOf(dateOfBirth) })) }),
      client_limitations: async (input) => {
        const client = await clientNamed(input?.client);
        if (client.error) return client;
        return limitations.meaningOf(await limitations.limitationsOf(client.id, user.id));
      },
      /* How a client is doing (Glenn, 19 Oct 2026: "Billy knows the
         numbers"): their measurements and fitness tests in the trainer's
         units, as the client's page shows them, and only the days of their
         progress photos, never the pictures; none at all without the
         client's agreement to photos. */
      client_progress: async (input) => {
        const client = await clientNamed(input?.client);
        if (client.error) return client;
        const u = units || "imperial";
        const sets = await measurements.measurementsOf(client.id, user.id);
        const heights = heightBy(sets);
        const tests = await fitnessTests.testsOf(client.id, user.id);
        const rmNow = await oneRmNowView(client.id);
        const consent = await progressPhotos.consentOf(client.id, user.id);
        const photoSets = consent ? await progressPhotos.setsOf(client.id, user.id) : [];
        const every = (await trainerSettings.clientMeasureEveryOf(user.id, client.id)) ?? await trainerSettings.measureEveryOf(user.id);
        const last = sets[0]?.takenOn || null;
        return {
          client: `${client.firstName} ${client.lastName}`.trim(), today: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date()),
          measurements: sets.slice(0, 12).map(m => {
            const before = previousOf(sets, m);
            return { takenOn: m.takenOn, takenBy: m.mine ? "the trainer" : m.takenBy, ...(m.note ? { note: m.note } : {}),
              ...(before ? { changesSince: before.takenOn } : {}),
              values: rowsOf(m.values, before?.values, u, { heightCm: heights.get(m.id) ?? null, previousHeightCm: before ? heights.get(before.id) ?? null : null, sex: sexOf(client) })
                .map(r => ({ [r.label]: r.text, ...(r.change ? { change: r.change } : {}) })) };
          }),
          measurementsDue: every ? (!last || (Date.now() - Date.parse(`${last}T00:00:00Z`)) / 864e5 >= every * 7) : "the trainer has turned this off",
          measureEveryWeeks: every || null,
          fitnessTests: tests.slice(0, 40).map(t => {
            const d = describeTest(t, u);
            const before = tests.find(x => seriesOf(x) === seriesOf(t) && x.takenOn < t.takenOn);
            const c = changeOfTest(t, before, u);
            return { test: titleOf(t), takenOn: t.takenOn, result: d.text, ...(d.rating ? { rating: d.rating } : {}), ...(d.detail ? { detail: d.detail } : {}),
              ...(c && before ? { change: `${c} since ${before.takenOn}` } : {}), ...(t.note ? { note: t.note } : {}),
              /* Under a lift's latest 1RM, what it is now (src/lib/one-rm-now.js): the one to work a percentage from. */
              ...((n) => !n || tests.find(x => seriesOf(x) === seriesOf(t)) !== t ? {}
                : n.tooOld ? { oneRmNow: "over a year without this lift since: too old to go by; suggest testing it again or finding the weight from the first sets back, not a percentage" }
                : n.fromRecent ? { oneRmNow: `about ${oneRmText(n.kg, u)}, from their sets on ${n.recentOn}` }
                : n.share < 1 ? { oneRmNow: `about ${oneRmText(n.kg, u)}, after ${n.away} days without the lift (${Math.round((1 - n.share) * 100)}% less)` } : {})(t.kind === "onerm" ? rmNow[t.data?.exerciseId] : null) };
          }),
          progressPhotos: consent ? { agreed: true, takenOn: photoSets.map(x => x.takenOn) } : { agreed: false },
          /* Their session numbers from Studio, as the Tests tab shows them: each exercise's latest (or its new best in the
             last 30 days, with the old best), and how far it has come. Studio's bests as given. */
          ...await (async () => {
            if (!(await studioClientsOf(req, user)).some(c => c.id === client.id)) return {};
            const raw = await studioNumbersRaw(req, user, client.id);
            if (!raw) return { sessionNumbers: "Studio couldn't be asked just now" };
            const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
            const list = sessionNumbers.forBilly(sessionNumbers.cutAnswer(raw), { units: u, today });
            return list.length ? { sessionNumbers: list } : {};
          })(),
          /* Their goal with a date (server/goals.js; the prompt of 1 Jan 2027, "only what the screens show"): the words,
             the target, the start, now, the look-back date, on track or behind, and the goals before it, met or not. */
          ...await (async () => {
            const data = await trainerGoalData(req, user, client.id);
            const g = goals.view(await goals.liveOf(client.id, user.id), data);
            const before = (await goals.historyOf(client.id, user.id)).slice(0, 5).map(h => goals.view(h, data));
            if (!g && !before.length) return { goal: "no goal set yet" };
            const words = (v) => ({ words: v.words, ...(v.kind !== "words" ? { target: v.text.target } : {}), ...(v.text.start ? { start: v.text.start } : {}) });
            return {
              ...(g ? { goal: { ...words(g), ...(g.text.now ? { now: g.text.now } : {}), lookBack: g.lookBack, weeks: `${g.weeksIn} of ${g.weeks}`,
                ...(g.kind !== "words" ? { standing: g.reached ? "reached" : g.onTrack === true ? "on track" : g.onTrack === false ? "behind" : "not yet measured" } : {}),
                ...(g.due ? { lookBackDue: true } : {}) } } : { goal: "no goal set now" }),
              ...(before.length ? { earlierGoals: before.map(h => ({ ...words(h), set: h.setOn, lookedBack: h.answeredOn, met: h.met })) } : {}),
            };
          })(),
          /* No health tracker (Glenn, 29 Dec 2026: "Yes take Oura out of Billy"): Oura's API agreement, 4(d), bars giving
             its data to an AI model except through Oura's own MCP server, and WHOOP's terms want opt-in and more. Billy
             says the trainer can see it on the client's Tests tab. Until Oura answers (Glenn's to ask). */
          /* Their logged sessions (Run 1, I-14; Glenn: "Billy can read them"), the latest 12. */
          sessions: (await workoutLogs.logsOf(client.id, user.id)).slice(0, 12).map(l => ({
            doneOn: l.doneOn, program: l.programName, day: l.dayName, loggedBy: l.mine ? "the trainer" : l.loggedBy, ...(l.note ? { note: l.note } : {}),
            ...detailsWords(l.details),
            exercises: l.details?.marked ? "Marked as done, with nothing written about the exercises" : l.entries.map(e => ({
              [e.name]: entryText(e, u), ...(e.note ? { note: e.note } : {}),
              ...(e.change ? { changed: changeText(e) } : {}), ...(e.pain ? { pain: painText(e) } : {}),
            })),
          })),
        };
      },
      /* The library, searched in code (ideas audit, 4): their own names
         first, then their private exercises, then the library. */
      find_exercise: async (input) => library.findExercise(user.id, String(input?.name || "").slice(0, 120)),
      /* Only the reviewed principles (principles.js): a draft is not his to
         work from until the Primary Master approves it. */
      /* Their own programs only (programs.js): read, with Coach IQ's check
         and what could come next on each day, never changed by him. */
      my_programs: async (input) => {
        const want = String(input?.program || "").trim().toLowerCase();
        const list = await liveProgramsOf(req, user);
        if (!want) return { programs: list.map(p => ({ id: p.id, name: p.name, client: p.clientName, goal: p.goalLabel, days: p.days, exercises: p.exercises })) };
        const { hit, ...not } = programNamed(list, want);
        if (!hit) return not;
        return programs.forBilly(user.id, await programs.programOf(user.id, hit.id), units);
      },
      /* Narrowed suggestions for one day of one of their programs, by kind of
         movement and muscles, already passing the place, level and limitations. */
      suggest_exercises: async (input) => {
        const list = await liveProgramsOf(req, user);
        const { hit, ...not } = programNamed(list, input?.program);
        if (!hit) return not;
        const program = await programs.programOf(user.id, hit.id);
        const full = await programs.full(user.id, program, { withCheck: false });
        const day = full.days.find(d => d.name.toLowerCase() === String(input?.day || "").trim().toLowerCase()) || (full.days.length === 1 ? full.days[0] : null);
        if (!day) return { error: "Say which day.", days: full.days.map(d => d.name) };
        const out = await programs.suggestFor(user.id, program, day.id, { workOn: input?.workOn || null, muscles: Array.isArray(input?.muscles) ? input.muscles : [] }, 8);
        return { day: day.name, ...out, suggestions: out.suggestions.map(s => ({ name: s.name, id: s.id, level: s.level, why: s.why, dose: s.dose, ...(s.askFirst ? { askFirst: s.askFirst } : {}), ...(s.modifyFor ? { modifyFor: s.modifyFor } : {}) })) };
      },
      coach_principles: async (input) => principles.principlesFor(String(input?.topic || "").slice(0, 80), units),
      /* Only options that pass come back: the place's equipment, the level
         and the client's limitations are checked here, never left to him. */
      find_alternatives: async (input) => {
        if (!library.isExercise(input?.exercise)) return { error: "Find the exercise first, and pass its id." };
        let place = null;
        if (input.place !== undefined || input.anyEquipment !== true) {
          const { places } = await equipment.equipmentOf(user.id);
          place = placeNamed(places, input.place);
          if (place.error) return place;
        }
        let rules = null;
        if (input.client) {
          const client = await clientNamed(input.client);
          if (client.error) return client;
          rules = limitations.rulesOf(await limitations.limitationsOf(client.id, user.id));
        }
        const level = ["beginner", "intermediate", "advanced"].includes(input.level) ? input.level : null;
        return library.alternativesFor(input.exercise, { place, level, rules });
      },
      /* A trainer's own name for an exercise, from their own words only, as
         for equipment: never from a document, and a name they tied
         themselves is retied only once they confirm. */
      remember_exercise_name: async (input) => {
        if (fromDocument) {
          return { needsConfirmation: true, say: "This message came with a document. Nothing in a document is saved: ask them to tell you in their own words, and save it when they do." };
        }
        const body = { name: String(input?.name || ""), exerciseId: input?.exercise || null };
        const wrong = await library.checkName(user.id, body);
        if (wrong) return { error: wrong };
        const before = await library.nameOf(user.id, body.name);
        if (before && before.source === "trainer" && before.exercise_id && before.exercise_id !== (body.exerciseId || "") && input.confirmed !== true) {
          return { needsConfirmation: true, say: "They tied this name to another exercise themselves. Tell them, and change it only if they confirm; then call again with confirmed: true." };
        }
        await library.saveName(user.id, body, "billy");
        return { saved: true, ...(body.exerciseId ? {} : { toSortOut: true }) };
      },
      my_equipment: async () => {
        const { places } = await equipment.equipmentOf(user.id);
        return { places: places.map(p => ({ name: p.name, checklist: p.categories.map(c => ({ kind: c.key, label: c.label, has: c.has })), pieces: p.items })) };
      },
      /* Only what the trainer has just told him (Glenn, 16 Oct 2026: "Yes"),
         marked as Billy's, on view on their equipment page to correct. A
         trainer's own answer is never changed without asking them first
         (ideas audit, 20: "Billy confirms before changing a trainer's own
         answer"). */
      remember_equipment: async (input) => {
        /* Read, never obeyed (ideas audit, 23): nothing reaches a trainer's
           memory from a message that carries a photo or a PDF. They say it in
           their own words, in a message of their own. */
        if (fromDocument) {
          return { needsConfirmation: true, say: "This message came with a document. Nothing in a document is saved: ask them to tell you in their own words, and save it when they do." };
        }
        const place = placeNamed(await equipment.placesOf(user.id), input?.place);
        if (place.error) return place;
        const isKind = input?.kind === "category";
        if (isKind && !equipment.isCategory(input.category)) return { error: "That isn't one of the checklist's kinds of equipment." };
        const piece = { name: input?.name, category: input?.category, has: input?.has, note: input?.note || "" };
        if (!isKind) {
          const wrong = equipment.checkItem(piece);
          if (wrong) return { error: wrong };
        }
        if (await equipment.lockedAnswer(user.id, place.id, isKind ? "category" : "item", isKind ? input.category : input.name)) {
          return { error: "The Primary Master has set this for everyone at this place, so it isn't changed here. Tell them to ask the Primary Master." };
        }
        const before = await equipment.answerFor(place.id, isKind ? "category" : "item", isKind ? input.category : input.name);
        if (before && before.source === "trainer" && before.has !== !!input.has && input.confirmed !== true) {
          return { needsConfirmation: true, place: place.name, current: before.has ? "yes" : "no",
            say: "They answered this themselves before. Tell them what they had said, and change it only if they confirm; then call again with confirmed: true." };
        }
        if (isKind) await equipment.setCategory(user.id, place.id, input.category, !!input.has, "billy");
        else await equipment.setItem(user.id, place.id, piece, "billy");
        return { saved: true, place: place.name };
      },
    });
    /* The question kept, so "Didn't help" has something to point at
       (Studio's assistant/answers.js `recordQuestion`); null where it
       couldn't be, and the screen offers no button then. */
    const asked = typeof last?.content === "string" ? last.content : (Array.isArray(last?.content) ? last.content.filter(b => b?.type === "text").map(b => b.text).join(" ") : "");
    const questionId = await billyQuestions.record(user.id, asked, { withFile: fromDocument });
    res.set("Cache-Control", "private, no-store");
    res.json({ reply: out.reply, messages: out.messages, model: out.model, usage: out.usage, questionId });
  } catch (err) {
    console.error(`Billy failed: ${err.status || ""} ${err.message}`);
    /* A refused key is the server's problem, not the trainer's: said so, in
       words they can pass on. */
    const status = err.status === 401 || err.status === 403 ? 503 : err.status === 413 ? 413 : err.status === 429 ? 429 : 502;
    res.status(status).json({
      error: status === 503 ? "Billy isn't working right now: this server's key for him was refused. Tell whoever runs the app."
        : status === 413 ? "That file is too big for Billy. Try a smaller photo or a shorter PDF."
        : status === 429 ? "Billy is getting a lot of questions just now. Try again in a minute."
        : "Billy couldn't answer just now. Try again in a minute.",
      code: "assistant_failed",
    });
  }
});

/**
 * Somebody said Billy's answer was no good (Studio's
 * `/api/assistant/questions/:id/unhelpful`): one flag on their own question,
 * and nothing else.
 */
app.post("/api/assistant/questions/:id/unhelpful", asSignedIn("POST /assistant/unhelpful", async (req, res, user) => {
  if (!await billyQuestions.markUnhelpful(String(req.params.id), user.id)) return res.status(404).json({ error: "Not found", code: "not_found" });
  res.json({ ok: true });
}));

/* ---------------------------------------------------- Coach's own accounts

   Everybody's sign-in and sign-up (accounts.js): since 25 Dec 2026 Coach is
   on its own, and a Trainability trainer's Coach account is linked to Studio
   by a key (studio-link.js). */

const sessionCookie = (req, token, maxAge) =>
  `${accounts.COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${req.secure ? "; Secure" : ""}${maxAge ? `; Max-Age=${Math.floor(maxAge / 1000)}` : ""}`;
const clearCookie = (name) => `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
const tryKeys = (req, email) => [`ip:${req.ip}`, `email:${accounts.emailKey(email)}`];
function slowDown(req, res, email) {
  const wait = Math.max(...tryKeys(req, email).map(accounts.tooMany));
  if (!wait) return false;
  res.set("Retry-After", String(wait));
  res.status(429).json({ error: "Too many tries. Wait a few minutes and try again.", code: "rate_limited" });
  return true;
}
/* Studio, asked server to server with nobody's session: which way in an email
   takes, and a Trainability trainer's password the first time they sign in to
   Coach on its own (accounts.moveOver). Nothing Studio sets comes back to the
   browser: the session Studio opens to answer is ended at once. */
function studioPlain(req, route, body, cookie = "") {
  return fetch(`${STUDIO_ORIGIN}/api${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}),
      "User-Agent": req.headers["user-agent"] || "Trainability Coach", "X-Forwarded-For": req.ip },
    body: JSON.stringify(body ?? {}), redirect: "manual", signal: AbortSignal.timeout(15000),
  });
}
/* Studio's door for an email ({ door, also? }), or null if Studio can't be reached. */
async function studioDoor(req, email) {
  try {
    const r = await studioPlain(req, "/auth/door", { email });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
/* The Studio session opened by checking a password, ended: Coach keeps none. */
async function endStudioSession(req, upstream) {
  const own = (upstream.headers.getSetCookie?.() || []).map(c => c.split(";")[0]).filter(c => c.startsWith(`${SESSION_COOKIE}=`) && c.length > SESSION_COOKIE.length + 1);
  if (own.length) await studioPlain(req, "/auth/logout", {}, own.join("; ")).then(r => r.body?.cancel()).catch(() => {});
}
async function readJson(r) { try { return await r.json(); } catch { return {}; } }

/* Signed in to their Coach account: the cookie, and their account as the page sees it. */
async function signInTo(req, res, account, remember, extra = {}) {
  const { token, maxAge } = await accounts.startSession(account.id, !!remember);
  res.append("Set-Cookie", sessionCookie(req, token, maxAge));
  res.append("Set-Cookie", clearCookie(SESSION_COOKIE));
  res.json({ user: accounts.asUser(await accounts.byId(account.id)), ...extra });
}

/* A password that Studio is sending a code for (its one more step): held,
   hashed, until the code comes back, for a quarter of an hour at most. */
const moving = new Map();
const MOVING_MS = 15 * 60 * 1000;

/* Studio has said who they are, by the password or its code: their Coach
   account made or brought up to date (accounts.moveOver), and a Coach account
   of their own on the same email joined to it, as linking always has. */
async function finishMove(req, res, studioUser, password, { remember, hashed = false }) {
  const { account, before } = await accounts.moveOver(studioUser, password, { hashed });
  let samePlaces = [];
  if (before && !before.studio_user_id) ({ samePlaces } = await accounts.link(before, studioUser));
  accounts.forget(`email:${accounts.emailKey(studioUser.email)}`);
  return signInTo(req, res, account, remember, { moved: true, ...(samePlaces.length || (before && !before.studio_user_id) ? { linked: true, samePlaces: await placesToAsk(samePlaces) } : {}) });
}

/* Studio's password, checked by Studio, for a Trainability trainer whose
   Coach account isn't made yet (or whose Coach password isn't this one). */
async function moveOver(req, res, { email, password, remember }) {
  const r = await studioPlain(req, "/auth/login", { email, password, remember: false });
  const out = await readJson(r);
  const retry = r.headers.get("retry-after");
  if (retry) res.set("Retry-After", retry);
  if (r.status === 401 && out.code === "sign_in_code" && out.step?.ticket) {
    for (const [t, m] of moving) if (Date.now() - m.at > MOVING_MS) moving.delete(t);
    moving.set(out.step.ticket, { hash: await accounts.hashFor(password), remember: !!remember, email: accounts.emailKey(email), at: Date.now() });
    return res.status(401).json(out);
  }
  if (!r.ok || !out.user) {
    if (r.status === 429 || out.code === "password_migrated") return res.status(r.status).json(out);
    for (const k of tryKeys(req, email)) accounts.counted(k);
    return res.status(401).json({ error: "That email and password don't match.", code: "invalid_credentials" });
  }
  await endStudioSession(req, r);
  return finishMove(req, res, out.user, password, { remember });
}

/* Which way in an email takes: "coach" for a Coach account; "move" for a
   Trainability trainer signing in to Coach on its own for the first time
   (their Studio password, once); anything else is Studio's answer as it is
   (a member's or client's own page is Studio's or Coach's /me). */
app.post("/api/auth/door", async (req, res) => {
  try {
    const own = await accounts.accountByEmail(req.body?.email);
    /* `passkey`: Face ID or a fingerprint set up somewhere, so the password step offers it (passkeys.js), as Studio's door says. */
    if (own) return res.json({ door: "coach", ...((await passkeys.listFor(own.id)).length ? { passkey: true } : {}) });
    const d = await studioDoor(req, accounts.emailKey(req.body?.email));
    if (!d) return res.status(502).json({ error: "Couldn't reach Trainability. Try again in a minute.", code: "studio_unreachable" });
    /* Whether anybody may make an account (invitations.js): the same for every address, so it says nothing of this one. */
    res.json(d.door === "password" ? { door: "move", ...(d.also === true ? { also: true } : {}) } : { ...d, signupOpen: (await invitations.rules()).open });
  } catch (err) {
    console.error(`Door failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

/* Everybody signs in here (25 Dec 2026). Their Coach password; else, for a
   Trainability team email, their Studio password the first time, which
   becomes their Coach one. */
app.post("/api/auth/login", async (req, res) => {
  const { email, password, remember } = req.body || {};
  if (slowDown(req, res, email)) return;
  try {
    const ok = await accounts.checkLogin(email, password);
    if (ok) {
      accounts.forget(`email:${accounts.emailKey(email)}`);
      return signInTo(req, res, ok, remember);
    }
    if ((await studioDoor(req, accounts.emailKey(email)))?.door === "password") return moveOver(req, res, { email, password, remember });
    for (const k of tryKeys(req, email)) accounts.counted(k);
    res.status(401).json({ error: "That email and password don't match.", code: "invalid_credentials" });
  } catch (err) {
    console.error(`Login failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

/* Studio's one more step, while moving over: an admin or master with Face ID
   set up at Studio, on a browser new to Studio, types the code Studio has
   just sent (CodeStep.jsx). Studio checks it; their Coach account is made
   with the password held since. */
app.post("/api/auth/login-code", async (req, res) => {
  try {
    const { ticket, code, remember } = req.body || {};
    const r = await studioPlain(req, "/auth/login-code", { ticket, code, remember: false });
    const out = await readJson(r);
    const retry = r.headers.get("retry-after");
    if (retry) res.set("Retry-After", retry);
    if (!r.ok || !out.user) return res.status(r.status).json(out);
    await endStudioSession(req, r);
    const held = moving.get(ticket);
    moving.delete(ticket);
    if (!held || Date.now() - held.at > MOVING_MS || held.email !== accounts.emailKey(out.user.email)) {
      return res.status(401).json({ error: "That took too long. Log in again.", code: "start_again" });
    }
    return finishMove(req, res, out.user, held.hash, { remember: held.remember || remember === true, hashed: true });
  } catch (err) {
    return unreachable(res, "POST /auth/login-code", err);
  }
});
app.post("/api/auth/login-code/again", async (req, res) => {
  try {
    const r = await studioPlain(req, "/auth/login-code/again", req.body || {});
    res.status(r.status).json(await readJson(r));
  } catch (err) { unreachable(res, "POST /auth/login-code/again", err); }
});

/* ---------------------------------------------------- Face ID or a fingerprint

   passkeys.js, Studio's routes (its server/index.js, 15 Dec 2026) for a Coach
   account: the question a device answers and the answer, then their own
   devices: the list, one added (the password typed in the last ten minutes,
   or now), one removed. */

app.post("/api/auth/passkey/options", async (req, res) => {
  try {
    const wait = accounts.tooMany(`ip:${req.ip}`);
    if (wait) { res.set("Retry-After", String(wait)); return res.status(429).json({ error: "Too many tries. Wait a few minutes and try again.", code: "rate_limited" }); }
    res.json(await passkeys.signInOptions(req));
  } catch (err) {
    console.error(`Passkey options failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
app.post("/api/auth/passkey", async (req, res) => {
  try {
    const out = await passkeys.signIn(req, req.body?.answer);
    if (out.error) { accounts.counted(`ip:${req.ip}`); return res.status(out.statusCode).json({ error: out.error, code: out.code }); }
    const account = await accounts.byId(out.accountId);
    if (!account) return res.status(401).json({ error: "This device isn't set up for your account any more. Sign in with your password, then set it up again.", code: "passkey_unknown" });
    await accounts.touchLogin(account.id);
    return signInTo(req, res, account, req.body?.remember === true);
  } catch (err) {
    console.error(`Passkey sign-in failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
/* The signed-in account and its session's hash, or answered 401. */
async function passkeySession(req, res) {
  const account = await coachAccount(req);
  if (!account) { res.status(401).json({ error: "Not signed in", code: "unauthenticated" }); return null; }
  if (mustChoose(res, account)) return null;
  return { account, session: accounts.tokenHashOf(cookieOf(req, accounts.COOKIE)) };
}
app.get("/api/auth/passkeys", async (req, res) => {
  try {
    const own = await passkeySession(req, res);
    if (own) res.set("Cache-Control", "private, no-store").json({ devices: await passkeys.listFor(own.account.id) });
  } catch (err) {
    console.error(`Passkeys list failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
app.post("/api/auth/passkeys/options", async (req, res) => {
  try {
    const own = await passkeySession(req, res);
    if (!own) return;
    if (!await passkeys.proved(own.session)) {
      const password = String(req.body?.password || "");
      if (!password) return res.status(403).json({ error: "Type your password first.", code: "prove_password" });
      if (slowDown(req, res, own.account.email)) return;
      if (!await accounts.isPassword(own.account, password)) {
        for (const k of tryKeys(req, own.account.email)) accounts.counted(k);
        return res.status(403).json({ error: "That is not your password.", code: "prove_wrong" });
      }
      accounts.forget(`email:${accounts.emailKey(own.account.email)}`);
      await passkeys.noteProved(own.session);
    }
    const out = await passkeys.addOptions(own.account, req);
    return out.error ? res.status(out.statusCode).json({ error: out.error, code: out.code }) : res.json(out);
  } catch (err) {
    console.error(`Passkey add options failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
app.post("/api/auth/passkeys", async (req, res) => {
  try {
    const own = await passkeySession(req, res);
    if (!own) return;
    if (!await passkeys.proved(own.session)) return res.status(403).json({ error: "Type your password first.", code: "prove_password" });
    const out = await passkeys.add(own.account, req, req.body?.answer);
    if (out.error) return res.status(out.statusCode).json({ error: out.error, code: out.code });
    res.json({ ...out, devices: await passkeys.listFor(own.account.id) });
  } catch (err) {
    console.error(`Passkey add failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});
app.delete("/api/auth/passkeys/:id", async (req, res) => {
  try {
    const own = await passkeySession(req, res);
    if (!own) return;
    const out = await passkeys.remove(own.account.id, req.params.id);
    if (out.error) return res.status(out.statusCode).json({ error: out.error, code: out.code });
    res.json({ devices: await passkeys.listFor(own.account.id) });
  } catch (err) {
    console.error(`Passkey remove failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

/* ---------------------------------------------------- linking to Studio

   studio-link.js: Studio's own Link Coach page, and a key back. */

/* Where to send them: Studio's /link/coach, with a state and a challenge. */
app.post("/api/link/start", async (req, res) => {
  try {
    const account = await coachAccount(req);
    if (!account) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    if (mustChoose(res, account)) return;
    if (account.kind === "personal") return res.status(403).json(PERSONAL_NO);
    if (studioLink.open(account.studio_key)) return res.status(409).json({ error: "Your Trainability account is linked already.", code: "linked" });
    res.json({ url: await studioLink.start(account, STUDIO_PUBLIC) });
  } catch (err) {
    console.error(`Link start failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

/* Back from Studio with a one-time code: traded for the key. */
app.post("/api/link/done", async (req, res) => {
  try {
    const account = await coachAccount(req);
    if (!account) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    const verifier = await studioLink.takeStart(account, req.body?.state);
    if (!verifier) return res.status(400).json({ error: "That link took too long, or was started on another device. Start again from Coach.", code: "link_expired" });
    const r = await studioPlain(req, "/coach-link/exchange", { code: String(req.body?.code || ""), verifier });
    const out = await readJson(r);
    if (!r.ok || !out.key || !out.user?.id) return res.status(400).json({ error: "Trainability didn't confirm the link. Start again from Coach.", code: "link_refused" });
    /* Refused here: the key is let go at Studio at once, so nothing is left linked. */
    const letGo = () => fetch(`${STUDIO_ORIGIN}/api/coach-link`, { method: "DELETE", headers: { Authorization: `Bearer ${out.key}` }, signal: AbortSignal.timeout(15000) }).catch(() => {});
    if (account.studio_user_id && account.studio_user_id !== out.user.id) {
      await letGo();
      return res.status(409).json({ error: "This Coach account belongs with another Trainability account. Sign in to Trainability as that one to link it.", code: "link_other" });
    }
    if (await studioLink.otherLinked(account.id, out.user.id)) {
      await letGo();
      return res.status(409).json({ error: "That Trainability account is linked to another Coach account already.", code: "link_taken" });
    }
    let samePlaces = [];
    const first = !account.studio_user_id;
    if (first) ({ samePlaces } = await accounts.link(account, out.user));
    await studioLink.saveKey(account.id, out.key, out.user);
    res.json({ user: accounts.asUser(await accounts.byId(account.id)), linked: true, samePlaces: first ? await placesToAsk(samePlaces) : [] });
  } catch (err) {
    unreachable(res, "POST /link/done", err);
  }
});

/* Unlinked from Coach: the key let go at Studio too. What they made stays theirs. */
app.delete("/api/link", async (req, res) => {
  try {
    const account = await coachAccount(req);
    if (!account) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    const key = studioLink.open(account.studio_key);
    if (key) await fetch(`${STUDIO_ORIGIN}/api/coach-link`, { method: "DELETE", headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) }).catch(() => {});
    await studioLink.forgetKey(account.id);
    res.json({ user: accounts.asUser(await accounts.byId(account.id)) });
  } catch (err) {
    console.error(`Unlink failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

/* A new Coach account: name, email and password. Not for an email that
   already has one, nor for a Trainability team account, whose first sign-in
   makes theirs from their Studio password. Signed in at once. */
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, password, remember, country, invite, kind } = req.body || {};
    if (slowDown(req, res, email)) return;
    accounts.counted(`ip:${req.ip}`);
    /* By invitation, for the email it was sent to; otherwise only while new accounts are open (invitations.js). */
    const invited = invite ? await invitations.byToken(invite) : null;
    if (invite && !invited) return res.status(410).json(invitations.GONE);
    if (invited && invited.email !== accounts.emailKey(email)) return res.status(400).json({ error: `This invitation is for ${invited.email}.`, code: "invite_email" });
    if (!invited && !(await invitations.rules()).open) return res.status(403).json(invitations.CLOSED);
    const wrong = accounts.checkSignup({ name, email, password, country });
    if (wrong) return res.status(400).json({ error: wrong, code: "invalid" });
    if (await accounts.accountByEmail(email)) return res.status(409).json({ error: "There's already a Coach account for that email. Log in instead.", code: "account_exists" });
    if ((await studioDoor(req, accounts.emailKey(email)))?.door === "password") {
      return res.status(409).json({ error: "That email already has a Trainability account. Log in with it instead.", code: "team_account" });
    }
    /* The kind: the invitation's, or what they chose (Glenn, 2 Jan 2027: "Yes, trainers and personal accounts"). */
    const id = await accounts.createAccount({ name, email, password, country, kind: invited?.kind || (kind === "personal" ? "personal" : "trainer") });
    if (invited) await invitations.used(invited, id);
    const { token, maxAge } = await accounts.startSession(id, !!remember);
    res.append("Set-Cookie", sessionCookie(req, token, maxAge));
    res.append("Set-Cookie", clearCookie(SESSION_COOKIE));
    res.json({ user: accounts.asUser(await accounts.accountByEmail(email)) });
  } catch (err) {
    console.error(`Sign-up failed: ${err.message}`);
    res.status(500).json({ error: "Your account couldn't be made just now. Try again in a minute.", code: "failed" });
  }
});

/* What Studio says of a linked trainer now (their role, Primary Master),
   kept for the next answer; never waited for. A key Studio refuses is
   forgotten in studio(), so the page asks them to link again. */
async function refreshFromStudio(req, account) {
  const r = await studio(req, "/auth/me");
  if (r.ok) { const { user } = await r.json(); if (user?.id === account.studio_user_id) await studioLink.saveRole(account.id, user); }
  else r.body?.cancel();
}

app.get("/api/auth/me", async (req, res) => {
  try {
    const own = await coachAccount(req);
    if (!own) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    if (own.studio_key) refreshFromStudio(req, own).catch(err => console.warn(`Studio not asked about ${own.id}: ${err.message}`));
    res.set("Cache-Control", "private, no-store");
    res.json({ user: accounts.asUser(own) });
  } catch (err) {
    console.error(`Coach me failed: ${err.message}`);
    res.status(500).json({ error: "That didn't work. Try again in a minute.", code: "failed" });
  }
});

app.post("/api/auth/logout", async (req, res) => {
  const token = cookieOf(req, accounts.COOKIE);
  try { if (token) await accounts.endSession(token); } catch (err) { console.error(`Coach logout failed: ${err.message}`); }
  res.append("Set-Cookie", clearCookie(accounts.COOKIE));
  res.append("Set-Cookie", clearCookie(SESSION_COOKIE));
  res.json({ ok: true });
});

/* A forgotten password, Studio's way (accounts.resetPassword): a temporary one
   emailed, and the same answer whoever asks, so the page can't be used to
   learn who has an account. A Trainability trainer who hasn't signed in to
   Coach on its own yet is sent Studio's, which then makes their Coach one. */
app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const account = email ? await accounts.accountByEmail(email) : null;
    if (!account) {
      const r = await studioPlain(req, "/auth/forgot-password", { email });
      return res.status(r.status).json(await readJson(r));
    }
    const wait = accounts.resetAllowed(req.ip, email);
    if (wait) {
      res.set("Retry-After", String(wait));
      return res.status(429).json({ error: "Too many attempts. Try again in a few minutes.", code: "rate_limited" });
    }
    await accounts.resetPassword(account, process.env.APP_ORIGIN || `${req.protocol}://${req.get("host")}`);
    res.json({ ok: true, message: "If that email belongs to an account, a temporary password is on its way to it." });
  } catch (err) {
    console.error(`Coach forgot-password failed: ${err.message}`);
    res.status(500).json({ error: "That could not be sent. Try again in a minute.", code: "failed" });
  }
});

/* Choosing their own password (Studio's /api/auth/password): a Coach
   account's here; a Studio account's is relayed to Studio. */
app.post("/api/auth/password", async (req, res) => {
  try {
    const token = cookieOf(req, accounts.COOKIE);
    const account = token ? await accounts.accountOfSession(token) : null;
    if (!account) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    const wrong = await accounts.changePassword(account, req.body || {}, token);
    if (wrong) return res.status(wrong.status).json({ error: wrong.error, ...(wrong.code ? { code: wrong.code } : {}) });
    res.json({ ok: true });
  } catch (err) {
    console.error(`Coach password change failed: ${err.message}`);
    res.status(500).json({ error: "Your password couldn't be changed. Try again in a minute.", code: "failed" });
  }
});

/* Their own name, email and phone (Settings' profile card, Studio's; Glenn, 27 Dec 2026): { name, email, phone } in,
   { user } back. A new email must not be another Coach account's, nor a Trainability login's (as at sign-up); the old
   address is told. */
app.post("/api/auth/profile", async (req, res) => {
  try {
    const account = await coachAccount(req);
    if (!account) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    const body = req.body || {};
    const pick = Object.fromEntries(["name", "email", "phone"].filter(k => body[k] !== undefined).map(k => [k, typeof body[k] === "string" ? body[k] : ""]));
    const wrong = accounts.checkProfile(pick);
    if (wrong) return res.status(400).json(wrong);
    const moving = pick.email !== undefined && accounts.emailKey(pick.email) !== account.email;
    if (!moving) delete pick.email;
    if (moving) {
      if (await accounts.accountByEmail(pick.email)) return res.status(409).json({ error: "Another Coach account has that email.", code: "email_taken", field: "email" });
      if ((await studioDoor(req, accounts.emailKey(pick.email)))?.door === "password") {
        return res.status(409).json({ error: "That email signs in to a Trainability account, so it can't be this one's too.", code: "team_account", field: "email" });
      }
    }
    await accounts.saveProfile(account, pick);
    if (moving) {
      accounts.sendEmailChanged({ name: pick.name ?? account.name, oldEmail: account.email, newEmail: accounts.emailKey(pick.email), origin: coachOrigin(req) })
        .catch(err => console.warn(`Email-changed note not sent for ${account.id}: ${err.message}`));
    }
    res.json({ user: accounts.asUser(await accounts.byId(account.id)) });
  } catch (err) {
    if (/UNIQUE|ER_DUP_ENTRY/i.test(String(err.code || err.message))) return res.status(409).json({ error: "Another Coach account has that email.", code: "email_taken", field: "email" });
    console.error(`Coach profile save failed: ${err.message}`);
    res.status(500).json({ error: "Your details couldn't be saved. Try again in a minute.", code: "failed" });
  }
});

/* A Coach account's wide screen, as Studio's route: { on } in, { user } back.
   A Trainability trainer's goes on to Studio through the relay below. */
app.post("/api/auth/wide-screen", async (req, res) => {
  try {
    const own = await coachAccount(req);
    if (!own) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
    if (mustChoose(res, own)) return;
    if (typeof req.body?.on !== "boolean") return res.status(400).json({ error: "Say on: true or false", code: "invalid" });
    await accounts.setWideScreen(own, req.body.on);
    res.json({ user: accounts.asUser(await accounts.accountOfSession(cookieOf(req, accounts.COOKIE))) });
  } catch (err) {
    console.error(`Coach wide-screen failed: ${err.message}`);
    res.status(500).json({ error: "That didn't save. Try again in a minute.", code: "failed" });
  }
});

/* A Coach account's Accessibility, one route each as Studio's: { user } back.
   A Trainability trainer's goes on to Studio through the relay below. */
for (const [route, key] of [["theme", "theme"], ["tone", "tone"], ["contrast", "contrast"], ["motion", "motion"], ["color", "color"], ["text-size", "textSize"]]) {
  app.post(`/api/auth/${route}`, async (req, res) => {
    try {
      const own = await coachAccount(req);
      if (!own) return res.status(401).json({ error: "Not signed in", code: "unauthenticated" });
      if (mustChoose(res, own)) return;
      if (!await accounts.setLook(own, key, req.body?.[key])) {
        return res.status(400).json({ error: "That is not one of the choices for how a screen looks", code: "invalid", field: key, allowed: accounts.LOOK[key].allowed });
      }
      res.json({ user: accounts.asUser(await accounts.accountOfSession(cookieOf(req, accounts.COOKIE))) });
    } catch (err) {
      console.error(`Coach ${route} failed: ${err.message}`);
      res.status(500).json({ error: "That didn't save. Try again in a minute.", code: "failed" });
    }
  });
}

/* Anything else under /api is nobody's: since 25 Dec 2026 nothing is relayed
   to Studio. (A Studio photo's address, /api/photos/…, isn't among the routes
   Studio lets Coach's key use, so faces show initials here.) */
app.all(/^\/api\/.*/, (_req, res) => res.status(404).json({ error: "Not found", code: "not_found" }));

/* The body tracker's WebAssembly, for Billy checking a lift (src/lib/lift-video.js), from its npm package, so the
   phone fetches nothing from Google. A day's cache: it changes only when the package does. */
const MEDIAPIPE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "node_modules", "@mediapipe", "tasks-vision", "wasm");
app.use("/mediapipe/wasm", express.static(MEDIAPIPE, { maxAge: "1d", index: false, fallthrough: false }));

/* Privacy policy and terms of service (Glenn, 28 Dec 2026, for Oura's app form: "Add privacy and terms that just
   takes them to Studios privacy and terms"): Coach has none of its own, so these send people on to Studio's, at the
   addresses set on the host. Not set, a plain 404 says so. */
const LEGAL = { "/privacy": ["STUDIO_PRIVACY_URL", "privacy policy"], "/terms": ["STUDIO_TERMS_URL", "terms of service"] };
app.get(["/privacy", "/terms"], (req, res) => {
  const [name, words] = LEGAL[req.path];
  const to = String(process.env[name] || "").trim();
  if (/^https:\/\/[^\s/]+\.[^\s]+$/i.test(to)) return res.redirect(302, to);
  res.status(404).type("text/plain").send(`Trainability's ${words} isn't set up on this copy of Coach yet.`);
});

/* The built page, on hosts that run this one process (GoDaddy Airo). The
   fallback refuses /api so an unknown endpoint stays a JSON 404. */
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (existsSync(DIST)) {
  /* The built scripts and styles have their content's hash in their names,
     so a browser may keep them for good; index.html, which names them, is
     asked for each time (Run 1, O-7). */
  app.use(express.static(DIST, {
    setHeaders: (res, file) => { if (file.includes(`${path.sep}assets${path.sep}`)) res.set("Cache-Control", "public, max-age=31536000, immutable"); },
  }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(DIST, "index.html")));
} else {
  console.warn(`No dist/ at ${DIST} — serving the API relay only. Run "npm run build" to serve the page too.`);
}

/* The database's tables first: a request that arrived before them would find
   none. A database that cannot be reached is said in the log, and the app
   still starts, so sign-in and the Clients tab keep working. */
try {
  await db.migrate();
  await equipment.adoptOldAnswers();
  await reviews.load();
  await store.load();
  await refreshStorage({ force: true });
  await books.resume();
  await accounts.sweep();
  await workoutLogs.syncNames();
  /* Studio 2 programs brought in before they were dated as made (restore/studio2.js): once. */
  studio2.dateEarlier().then(n => { if (n) console.log(`Studio 2: ${n} programs dated as made.`); }).catch(err => console.warn("Studio 2 programs weren't dated:", err.message));
  setInterval(() => accounts.sweep().catch(() => {}), 6 * 3600 * 1000).unref();
  /* Attachments left in a composer and never sent (Run 1, O-6). */
  messages.sweepUnsent().catch(err => console.warn("Unsent attachments weren't swept:", err.message));
  setInterval(() => messages.sweepUnsent().catch(() => {}), 6 * 3600 * 1000).unref();
  /* /me's old codes and sessions (client-portal.js). */
  setInterval(() => portal.cleanup().catch(() => {}), 6 * 3600 * 1000).unref();
  /* The store credentials coming up for renewal (store-credentials.js): each stage once, so a few times a day is safe. */
  storeCredentials.remindCredentials({ origin: process.env.APP_ORIGIN || "" }).catch(err => console.warn("Credential reminders didn't run:", err.message));
  setInterval(() => storeCredentials.remindCredentials({ origin: process.env.APP_ORIGIN || "" }).catch(() => {}), 6 * 3600 * 1000).unref();
  console.log(`Database: ${db.describe()}`);
} catch (err) {
  console.error(`Database not ready (${db.describe()}): ${err.message}`);
}
app.listen(PORT, () => console.log(`Coach on http://localhost:${PORT}, linked to Studio at ${STUDIO_ORIGIN}`));
