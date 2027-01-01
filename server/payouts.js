import Stripe from "stripe";
import { all, get, run } from "./db.js";
import * as w8ben from "./w8ben.js";
import { heard } from "./health.js";

/**
 * A trainer's payouts in Coach (Glenn, 9 Nov 2026: "prepare Trainability
 * Coach's trainer sign-up so every trainer sets up payouts when they join").
 *
 * Coach's own Stripe accounts, apart from Studio's (Glenn chose option B):
 * Studio's trainers have v1 Express accounts paid by destination charges,
 * and Stripe advises against direct charges on those ("Direct charges aren't
 * recommended for legacy v1 Express and Custom accounts", docs.stripe.com/
 * connect/charges). Coach takes direct charges with an application fee, so
 * it makes v2 accounts of its own. Studio's accounts and payouts are never
 * read or touched from here; a team trainer who takes paid work in Coach
 * sets up a Coach payout account beside their Studio one.
 *
 * Which kind, by the trainer's country of residence:
 *
 *   - **merchant**: where Stripe makes connected accounts (its own list,
 *     /v1/country_specs, read once a day; never a list of ours). A v2 Account
 *     with the merchant configuration, set as Stripe recommends for direct
 *     charges (docs.stripe.com/connect/integration-recommendations): card
 *     payments, the Express dashboard, Stripe collecting its fees from the
 *     account (so Coach's application fee is only Coach's share) and Stripe
 *     liable for negative balances. Onboarded on Stripe's hosted form.
 *   - **recipient**: anywhere else, a Global Payouts recipient (a v2 Account
 *     with the recipient configuration), paid by Trainability by local bank
 *     transfer or wire, its details on Stripe's hosted form, and marked a
 *     contractor paid by Trainability, who signs a W-8BEN (w8ben.js) before
 *     the first payout. Where Stripe can't pay out to the country either, it
 *     refuses, and that is the answer, not a list of ours.
 *
 * Kept here: Stripe's ids and statuses, and the names of what Stripe still
 * needs; never a bank detail, which Stripe's own forms take. One account per
 * trainer, ever: starting again resumes it, and the creation carries an
 * idempotency key, so a double tap can't make two.
 *
 * Status, as the trainer's profile shows it:
 *   not_started  no account yet
 *   needs_info   Stripe is waiting on the trainer (or a contractor's W-8BEN)
 *   verified     nothing waiting on them; Stripe's review or payouts pending
 *   payouts_on   payouts switched on (and card payments, for a merchant)
 * Paid work is allowed at verified and payouts_on (requirePayoutsReady).
 */

const KEY = String(process.env.STRIPE_SECRET_KEY || "").trim();
export const payoutsConfigured = () => !!KEY;

/* Test mode only while building (Studio's guard, its payments-stripe.js): a
   live key is refused unless the host says this is production. */
const LIVE_REFUSED = KEY.startsWith("sk_live_") && process.env.NODE_ENV !== "production";

export const STATUSES = ["not_started", "needs_info", "verified", "payouts_on"];
export const READY = new Set(["verified", "payouts_on"]);

function payoutsOff(message = "Payouts aren't set up on this copy of Coach yet.") {
  return Object.assign(new Error(message), { status: 503, code: "payouts_off" });
}

/* One client, made when first needed. STRIPE_API_BASE points it at a stand-in
   for the tests (test/fake-stripe.mjs); never set on the host. */
let client = null;
export function stripe() {
  if (!KEY) throw payoutsOff();
  if (LIVE_REFUSED) throw payoutsOff("A live Stripe key is refused outside production. Use a test key (sk_test_…).");
  if (!client) {
    const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
    client = new Stripe(KEY, {
      maxNetworkRetries: 1,
      ...(base ? { host: base.hostname, port: Number(base.port) || 80, protocol: base.protocol.replace(":", "") } : {}),
    });
    /* Whether Stripe answers, for System health (health.js): a refused key or Stripe's own failure is its latest
       word; a 4xx about one account is that account's, not Stripe's. */
    client.on("response", (e) => {
      const bad = e.status >= 500 || e.status === 401;
      heard("stripe", !bad, bad ? `Stripe answered ${e.status}` : null);
    });
  }
  return client;
}
/** For the tests: forget the client so the next one reads the settings again. */
export function _resetClient() { client = null; countries = null; }

/* ------------------------------------------------------------ countries */

const DAY = 24 * 3600 * 1000;
let countries = null; // { at, set }

/** Where Stripe makes connected accounts: its country specs, read once a day. */
export async function connectCountries() {
  if (countries && Date.now() - countries.at < DAY) return countries.set;
  const set = new Set();
  for await (const spec of stripe().countrySpecs.list({ limit: 100 })) set.add(String(spec.id).toUpperCase());
  countries = { at: Date.now(), set };
  return set;
}

/** "merchant" where Stripe makes connected accounts, else "recipient". */
export async function kindFor(country) {
  return (await connectCountries()).has(String(country || "").toUpperCase()) ? "merchant" : "recipient";
}

export const looksLikeCountry = (c) => /^[A-Z]{2}$/.test(String(c || ""));

/* -------------------------------------------------------------- status */

const DUE = new Set(["currently_due", "past_due"]);
const active = (cap) => cap?.status === "active";

/** The payout methods a recipient can be paid by, active or not. */
function recipientCaps(account) {
  const caps = account?.configuration?.recipient?.capabilities || {};
  return [...Object.values(caps.bank_accounts || {}), caps.cards, caps.crypto_wallets].filter(Boolean);
}

/**
 * Where a v2 Account stands: its status, and the names of what Stripe still
 * wants from the trainer (descriptions, never values). Pure, so the tests can
 * hold it to every case. `w8Signed` counts for a recipient only.
 */
export function statusOf(account, kind, { w8Signed = false } = {}) {
  const entries = account?.requirements?.entries || [];
  const due = entries.filter(e => e.awaiting_action_from === "user" && DUE.has(e.minimum_deadline?.status)).map(e => e.description);
  const merchant = account?.configuration?.merchant?.capabilities || {};
  const chargesActive = kind === "merchant" ? active(merchant.card_payments) : false;
  const payoutsActive = kind === "merchant" ? active(merchant.stripe_balance?.payouts) : recipientCaps(account).some(active);
  const needsW8 = kind === "recipient" && !w8Signed;
  let status;
  if (due.length || needsW8) status = "needs_info";
  else if (payoutsActive && (kind === "recipient" || chargesActive)) status = "payouts_on";
  else status = "verified";
  return { status, due: [...new Set(due)], needsW8, chargesActive, payoutsActive, detailsComplete: due.length === 0 };
}

/* --------------------------------------------------------------- store */

const now = () => new Date().toISOString();
const parseList = (s) => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

export const recordOf = (trainerId) => get(`SELECT * FROM coach_payout_accounts WHERE trainer_id = ?`, [trainerId]);
export const recordByAccount = (accountId) => get(`SELECT * FROM coach_payout_accounts WHERE account_id = ?`, [accountId]);

async function save(trainerId, fields) {
  const keys = Object.keys(fields);
  await run(`UPDATE coach_payout_accounts SET ${keys.map(k => `${k} = ?`).join(", ")}, updated_at = ? WHERE trainer_id = ?`,
    [...keys.map(k => fields[k]), now(), trainerId]);
}

/** A trainer's payouts as their profile shows them. */
export async function summaryOf(trainerId) {
  const r = await recordOf(trainerId);
  const w8 = await w8ben.statusOf(trainerId);
  if (!r) return { status: "not_started", configured: payoutsConfigured(), ready: false };
  return {
    status: r.status, ready: READY.has(r.status), configured: payoutsConfigured(),
    kind: r.kind, country: r.country, contractor: r.kind === "recipient",
    due: parseList(r.requirements_due), chargesActive: !!Number(r.charges_active), payoutsActive: !!Number(r.payouts_active),
    ...(r.kind === "recipient" ? { w8ben: w8 } : {}),
    updatedAt: r.updated_at,
  };
}

const INCLUDE = { merchant: ["configuration.merchant", "requirements"], recipient: ["configuration.recipient", "requirements"] };

/** Read the account again from Stripe and keep its status: the webhook's, the return's and the profile's. */
export async function sync(trainerId) {
  const r = await recordOf(trainerId);
  if (!r) return null;
  const account = await stripe().v2.core.accounts.retrieve(r.account_id, { include: INCLUDE[r.kind] });
  const s = statusOf(account, r.kind, { w8Signed: (await w8ben.statusOf(trainerId)).signed });
  await save(trainerId, { status: s.status, requirements_due: JSON.stringify(s.due), charges_active: s.chargesActive ? 1 : 0,
    payouts_active: s.payoutsActive ? 1 : 0, details_complete: s.detailsComplete ? 1 : 0 });
  return s;
}

/** The status again without asking Stripe: after a W-8BEN is signed, which only Coach knows. */
export async function restate(trainerId) {
  const r = await recordOf(trainerId);
  if (!r) return;
  const due = parseList(r.requirements_due);
  const signed = (await w8ben.statusOf(trainerId)).signed;
  const fake = {
    requirements: { entries: due.map(d => ({ awaiting_action_from: "user", minimum_deadline: { status: "currently_due" }, description: d })) },
    configuration: r.kind === "merchant"
      ? { merchant: { capabilities: { card_payments: { status: Number(r.charges_active) ? "active" : "pending" }, stripe_balance: { payouts: { status: Number(r.payouts_active) ? "active" : "pending" } } } } }
      : { recipient: { capabilities: { bank_accounts: { any: { status: Number(r.payouts_active) ? "active" : "pending" } } } } },
  };
  await save(trainerId, { status: statusOf(fake, r.kind, { w8Signed: signed }).status });
}

/* ------------------------------------------------------------- creating */

/* The payout methods asked for a recipient, most to least: both bank rails,
   then wire alone, then local alone. Stripe says which a country can take by
   refusing the rest. */
const RECIPIENT_TRIES = [["local", "swift"], ["swift"], ["local"]];

async function createRecipient({ trainerId, name, email, country }) {
  let last = null;
  for (const rails of RECIPIENT_TRIES) {
    try {
      return await stripe().v2.core.accounts.create({
        contact_email: email, display_name: name,
        identity: { country: country.toLowerCase(), entity_type: "individual" },
        configuration: { recipient: { capabilities: { bank_accounts: Object.fromEntries(rails.map(r => [r, { requested: true }])) } } },
        metadata: { coachTrainerId: trainerId, contractor: "paid by Trainability" },
        include: INCLUDE.recipient,
      }, { idempotencyKey: `coach-payouts-${trainerId}-recipient-${rails.join("-")}` });
    } catch (err) {
      if (err?.statusCode !== 400) throw err;
      last = err;
    }
  }
  throw Object.assign(new Error(`Stripe can't pay out to ${country} yet, so payouts can't be set up there. ${last?.message || ""}`.trim()), { status: 422, code: "country_unsupported" });
}

function createMerchant({ trainerId, name, email, country }) {
  return stripe().v2.core.accounts.create({
    contact_email: email, display_name: name, dashboard: "express",
    identity: { country: country.toLowerCase(), entity_type: "individual" },
    configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
    defaults: { responsibilities: { fees_collector: "stripe", losses_collector: "stripe" } },
    metadata: { coachTrainerId: trainerId },
    include: INCLUDE.merchant,
  }, { idempotencyKey: `coach-payouts-${trainerId}-merchant` });
}

/**
 * Begin or resume a trainer's payout setup: the account made on the first
 * call and kept, then a fresh Stripe-hosted link, minted per tap (links are
 * single-use and last minutes). `{ url, kind }`.
 */
export async function start({ trainerId, name, email, country, origin }) {
  let r = await recordOf(trainerId);
  if (!r) {
    if (!looksLikeCountry(country)) throw Object.assign(new Error("Choose your country of residence first."), { status: 400, code: "invalid" });
    const kind = await kindFor(country);
    const account = kind === "merchant" ? await createMerchant({ trainerId, name, email, country }) : await createRecipient({ trainerId, name, email, country });
    const s = statusOf(account, kind, { w8Signed: (await w8ben.statusOf(trainerId)).signed });
    const stamp = now();
    await run(`INSERT INTO coach_payout_accounts (trainer_id, account_id, kind, country, status, requirements_due, charges_active, payouts_active, details_complete, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [trainerId, account.id, kind, country, s.status, JSON.stringify(s.due), s.chargesActive ? 1 : 0, s.payoutsActive ? 1 : 0, s.detailsComplete ? 1 : 0, stamp, stamp]);
    r = await recordOf(trainerId);
  }
  const back = (what) => `${origin}/?payouts=${what}`;
  const link = await stripe().v2.core.accountLinks.create({
    account: r.account_id,
    use_case: { type: "account_onboarding", account_onboarding: { configurations: [r.kind], return_url: back("return"), refresh_url: back("refresh") } },
  });
  return { url: link.url, kind: r.kind };
}

/** The Express dashboard, for a merchant account (Studio's Open Stripe dashboard). */
export async function dashboardLink(trainerId) {
  const r = await recordOf(trainerId);
  if (!r || r.kind !== "merchant") throw Object.assign(new Error("There is no Stripe dashboard for this payout account."), { status: 409, code: "no_dashboard" });
  const link = await stripe().accounts.createLoginLink(r.account_id);
  return { url: link.url };
}

/* ------------------------------------------------------------ the gate */

/**
 * Paid work waits until payouts are verified (Glenn: "Let trainers finish
 * payout setup later, but block accepting paid work until it's verified").
 * Throws a 403 the route passes on; nothing in Coach pays yet, so the
 * Programs add-on's queue is the first that will call it.
 */
export async function requirePayoutsReady(trainerId) {
  const r = await recordOf(trainerId);
  if (r && READY.has(r.status)) return true;
  throw Object.assign(new Error(r ? "Finish setting up payouts before taking paid work." : "Set up payouts before taking paid work."),
    { status: 403, code: "payouts_not_ready" });
}

/* ------------------------------------------------------------ webhooks */

/**
 * A webhook from Stripe, already checked. Whatever it says about an account
 * of ours, the account is read again (as Studio's account.updated does: an
 * event body can be at an older API version). v1 snapshot events
 * (account.updated) and v2 thin events (v2.core.account…) both arrive here.
 * The trainer's id, or null for an account that isn't Coach's.
 */
export async function accountChanged(accountId) {
  const r = accountId ? await recordByAccount(accountId) : null;
  if (!r) return null;
  await sync(r.trainer_id);
  return r.trainer_id;
}

const SNAPSHOT_SECRET = () => String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
const THIN_SECRET = () => String(process.env.STRIPE_THIN_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET || "").trim();

/** A v1 snapshot event's account id, from a raw body and its signature, or throws. */
export function readSnapshot(raw, signature) {
  if (!SNAPSHOT_SECRET()) throw payoutsOff("Stripe's webhook secret isn't set on this copy of Coach.");
  const event = stripe().webhooks.constructEvent(raw, signature, SNAPSHOT_SECRET());
  /* A Program Store payment (store-sales.js fromStripe): through, failed, or refunded in Stripe. */
  if (["payment_intent.succeeded", "payment_intent.payment_failed", "charge.refunded"].includes(event.type)) return { type: event.type, object: event.data?.object || null };
  return event.type === "account.updated" || event.type.startsWith("capability.") ? (event.data?.object?.account || event.data?.object?.id || null) : null;
}

/** A v2 thin event's account id, from a raw body and its signature, or throws. */
export function readThin(raw, signature) {
  if (!THIN_SECRET()) throw payoutsOff("Stripe's webhook secret isn't set on this copy of Coach.");
  const note = stripe().parseEventNotification(raw, signature, THIN_SECRET());
  return String(note.type || "").startsWith("v2.core.account") ? note.related_object?.id || null : null;
}

/** Every trainer's payouts, for a test or a report: ids and statuses only. */
export const everyRecord = () => all(`SELECT trainer_id, kind, country, status FROM coach_payout_accounts ORDER BY created_at`);
