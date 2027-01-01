import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import * as library from "./library.js";
import * as programs from "./programs.js";
import * as push from "./push.js";
import { listingOf } from "./store-listing.js";
import { fingerprint } from "./store-review.js";
import { profileOf } from "./store-profile.js";
import { stripe, payoutsConfigured } from "./payouts.js";

/*
 * Buying and getting a program, step 5 of the Program Store (Glenn, 1 Jan 2027: "Start step 5"; docs/PROGRAM-STORE.md).
 *
 * **A sale is the buyer's** (Glenn, asked whose list a bought program goes in: "Their own trainer, but what if we lose
 * or change trainer? We need to be prepared for that"). It is kept under their sign-in email, which stays theirs
 * whoever trains them, with who they were when they got it. Their copy goes in their trainer's list for them, marked
 * current, and the trainer is told. If the trainer changes, or the copy goes (archived, the trainer gone), Your store
 * programs on /me has **Get it again**: a fresh copy, under whoever trains them now, at no charge. A copy their trainer
 * only hid stays hidden: that is the trainer's call.
 *
 * **What a buyer gets is what a master approved**: the program is kept as it was at approval (coach_store_copies),
 * so the author's changes since don't reach buyers until they are reviewed again.
 *
 * **Free now, paid ready** (Glenn chose "Free now, paid ready"): a free program is got at once. A paid one is Studio's
 * pay page (its server/pay-links.js and src/public/PayPage.jsx): the card form first, one PaymentIntent a sale on
 * Coach's own Stripe account (kept with an idempotency key, the one still open reused), finished from the page or from
 * Stripe's notice, whichever comes first. Only Stripe's ids and statuses are stored. Refunds are of the whole sale, by a
 * master, with a reason, as Studio's; the copy is then hidden from the buyer.
 */

const nowIso = () => new Date().toISOString();
const clean = (v, n = 400) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const lower = (v) => String(v || "").trim().toLowerCase();
export const MIN_CARD_CENTS = 50;
const OUTAGE = "Card payments aren't working right now. Please try again later.";
export const SOON = "Buying programs with a card opens soon. Free programs can be got now.";
const err = (status, error, code, more = {}) => ({ status, error, code, ...more });

/** Whether a card can be taken: Coach's own Stripe key set, and a publishable key for the page's card form. */
export const paymentsOn = () => payoutsConfigured() && publishableKey().startsWith("pk_");
/** The page's key, only one of the same mode as the server's (Studio's payments-stripe.js publishableFor). */
export function publishableKey() {
  const pk = String(process.env.STRIPE_PUBLISHABLE_KEY || "").trim();
  const sk = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (!pk.startsWith("pk_") || !sk.startsWith("sk_")) return "";
  return pk.startsWith("pk_live_") === sk.startsWith("sk_live_") ? pk : "";
}

/* ------------------------------------------------------------ the copy as approved */

/** The program as a buyer gets it: the row, its days and its exercises, each with its name. */
async function bodyOf(programId) {
  const program = await get(`SELECT * FROM coach_programs WHERE id = ?`, [programId]);
  if (!program) return null;
  const days = await all(`SELECT * FROM coach_program_days WHERE program_id = ? ORDER BY pos, id`, [programId]);
  const rows = await all(`SELECT * FROM coach_program_exercises WHERE program_id = ? ORDER BY pos, id`, [programId]);
  const names = await programs.theirNames(program.trainer_id);
  for (const r of rows) {
    r.name = r.display_name || names.get(r.exercise_id) || library.exerciseById(r.exercise_id)?.name
      || (await library.privateBrief(program.trainer_id, r.exercise_id, { removed: true }).catch(() => null))?.name || "An exercise";
  }
  const { store_listing: _l, template_base: _b, ...row } = program;
  return { program: row, days, exercises: rows };
}

/** Kept at approval (store-review.js approve): the version's copy. */
export async function keepApproved(programId, versionAt) {
  const body = await bodyOf(programId);
  if (!body) return;
  await run(`DELETE FROM coach_store_copies WHERE program_id = ? AND version_at = ?`, [programId, versionAt]);
  await run(`INSERT INTO coach_store_copies (program_id, version_at, body, created_at) VALUES (?, ?, ?, ?)`, [programId, versionAt, JSON.stringify(body), nowIso()]);
}

/* The copy of a version. One approved before copies were kept (build 1.0.351) is kept now, if the program is still
   as it was reviewed; otherwise there is no telling what was approved, and it waits for the author to send it again. */
async function approvedBody(program, live) {
  const had = await get(`SELECT body FROM coach_store_copies WHERE program_id = ? AND version_at = ?`, [program.id, live.at]);
  if (had) { try { return JSON.parse(had.body); } catch { return null; } }
  const full = await programs.full(program.trainer_id, program, { studio: [] });
  if (fingerprint(full) !== live.program) return null;
  await keepApproved(program.id, live.at);
  return bodyOf(program.id);
}

/* What is on sale, for a buyer: the template, its approved words and version, or an error. */
async function onSale(id) {
  const program = await get(`SELECT * FROM coach_programs WHERE id = ? AND template = 1 AND archived = 0`, [String(id || "")]);
  const l = program && listingOf(program);
  if (!l?.live?.words || l.off) return err(404, "That program isn't on the Program Store any more.", "not_found");
  return { program, l, w: l.live.words };
}

/* ------------------------------------------------------------ the buyer's copy */

/** The copy made in the buyer's trainer's list, as approved, current; the author credited. Its id. */
async function makeCopy(sale, client) {
  const program = await get(`SELECT * FROM coach_programs WHERE id = ?`, [sale.program_id]);
  const live = program ? listingOf(program).live : null;
  let body = null;
  const kept = await get(`SELECT body FROM coach_store_copies WHERE program_id = ? AND version_at = ?`, [sale.program_id, sale.version_at]);
  if (kept) { try { body = JSON.parse(kept.body); } catch { body = null; } }
  if (!body && program && live?.at === sale.version_at) body = await approvedBody(program, live);
  if (!body) return null;
  const author = await profileOf(sale.author_id, body.program.made_by_name || "");
  const stamp = nowIso();
  const p = body.program;
  const clientName = `${client.first_name || ""} ${client.last_name || ""}`.trim();
  const id = await insertWithNewId("program", (newId) => programs.insertRow("coach_programs", {
    ...p, ...programs.FRESH, id: newId, trainer_id: client.trainer_id, client_id: client.id, client_name: clientName,
    place_id: "", name: clean(sale.title, 120) || p.name, archived: 0, created_at: stamp, updated_at: stamp,
    based_on_id: sale.program_id, based_on_name: clean(sale.title, 120), based_on_by: clean(author.shownName || p.made_by_name || "", 120),
    origin_id: p.origin_id || sale.program_id, origin_name: p.origin_name || clean(sale.title, 120), origin_by: p.origin_by || clean(author.shownName || "", 120),
    store_sale_id: sale.id,
  }));
  const dayIds = new Map();
  for (const d of body.days) dayIds.set(d.id, await insertWithNewId("programDay", (newId) => programs.insertRow("coach_program_days", { ...d, id: newId, program_id: id })));
  for (const r of body.exercises) {
    const { name, ...row } = r;
    if (!dayIds.has(r.day_id)) continue;
    /* One of the author's own exercises isn't in the buyer's trainer's list: its name goes with it. */
    const own = !library.exerciseById(r.exercise_id);
    await insertWithNewId("programExercise", (newId) => programs.insertRow("coach_program_exercises", {
      ...row, id: newId, program_id: id, day_id: dayIds.get(r.day_id), ...(own && !row.display_name ? { display_name: clean(name, 120) } : {}),
    }));
  }
  await programs.setCurrent({ id, client_id: client.id, trainer_id: client.trainer_id }, true);
  await run(`UPDATE coach_store_sales SET copy_program_id = ?, buyer_trainer_id = ? WHERE id = ?`, [id, client.trainer_id, sale.id]);
  return id;
}

/* The buyer's trainer told, by notification: they see it in the client's programs (the plan: "Your trainer will see
   you've started it", so they can step in). Not for the trainer's own /me. */
async function tellTrainer(client, sale, again = false) {
  if (Number(client.self)) return;
  const name = `${client.first_name || ""} ${client.last_name || ""}`.trim() || "A client";
  await push.pushTo(client.trainer_id, "store_bought", {
    title: `${name} ${again ? "got" : "has"} “${sale.title}” from the Program Store${again ? " again" : ""}`,
    body: `It's in ${client.first_name || "their"}'s programs now, as the current one. Look it over: change anything that doesn't suit them.`,
    url: "/", tag: `store-${sale.id}`,
  });
}

/* A paid sale finished: paid, its copy made once, the trainer told once. */
async function settle(sale, client, pi = null) {
  const won = await run(`UPDATE coach_store_sales SET status = 'paid', paid_at = ?, payment_status = ? WHERE id = ? AND status IN ('started', 'failed')`,
    [nowIso(), pi?.status || "", sale.id]);
  if (!(won?.changes ?? won?.affectedRows ?? 1)) return get(`SELECT * FROM coach_store_sales WHERE id = ?`, [sale.id]);
  const now = await get(`SELECT * FROM coach_store_sales WHERE id = ?`, [sale.id]);
  if (client) {
    const copy = await makeCopy(now, client);
    if (copy) await tellTrainer(client, now);
  }
  return get(`SELECT * FROM coach_store_sales WHERE id = ?`, [sale.id]);
}

/* ------------------------------------------------------------ buying */

const owned = (email, programId) => get(`SELECT * FROM coach_store_sales WHERE buyer_email = ? AND program_id = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 1`, [lower(email), programId]);

/** The client behind a sign-in (client-portal.js signInClients: Coach's own, or a Studio member with their trainer). */
export async function clientRow(client) {
  return { id: client.id, first_name: client.first_name || "", last_name: client.last_name || "", trainer_id: client.trainer_id || "", self: Number(client.self) || 0 };
}
const NO_TRAINER = "A program from the store goes with your trainer's programs, and you don't have a trainer in Coach yet.";

/**
 * Get a program: `{ ticked }`, one for each line of its Not for. Free: the sale and the copy, `{ got, saleId, programId }`.
 * Paid: `{ clientSecret, saleId, paymentIntentId, priceCents }` for the card form, or an error.
 */
export async function getIt(me, programId, { ticked = [] } = {}) {
  const found = await onSale(programId);
  if (found.error) return found;
  const { program, l, w } = found;
  const email = lower(me.email);
  if (!email || !me.client) return err(409, "Choose who you are first.", "choose");
  const notFor = String(w.notFor || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
  if (notFor.length && (!Array.isArray(ticked) || ticked.length !== notFor.length || !ticked.every(Boolean))) {
    return err(400, "Tick each line of Not for first, to say it isn't you.", "not_for");
  }
  const had = await owned(email, program.id);
  if (had) return err(409, "You have this program already. It's under Your store programs.", "owned", { saleId: had.id });
  if (!(await approvedBody(program, l.live))) {
    return err(409, "This program is being updated by its author. Try again in a day or two.", "no_copy");
  }
  const client = await clientRow(me.client);
  if (!client.trainer_id) return err(409, NO_TRAINER, "no_trainer");
  const price = Number(w.priceCents) || 0;
  const base = { program_id: program.id, version_at: l.live.at, author_id: program.trainer_id, buyer_email: email, buyer_client_id: client.id,
    buyer_name: `${client.first_name || ""} ${client.last_name || ""}`.trim().slice(0, 200), buyer_trainer_id: client.trainer_id,
    title: clean(w.title || program.name, 120), price_cents: price, not_for: clean(notFor.join(" | "), 2000), created_at: nowIso() };

  if (price === 0) {
    const id = await insertWithNewId("storeSale", (newId) => programs.insertRow("coach_store_sales", { ...base, id: newId, status: "paid", paid_at: base.created_at }));
    const sale = await get(`SELECT * FROM coach_store_sales WHERE id = ?`, [id]);
    const copy = await makeCopy(sale, client);
    if (copy) await tellTrainer(client, sale);
    return { got: true, saleId: id, programId: copy };
  }

  if (!paymentsOn()) return err(503, SOON, "payments_off");
  if (price < MIN_CARD_CENTS) return err(409, "This is less than a card can be charged.", "amount_too_small");
  /* One open payment a buyer and program, at this price: the same press again is the same payment. */
  const open = await get(`SELECT * FROM coach_store_sales WHERE buyer_email = ? AND program_id = ? AND status IN ('started', 'failed') ORDER BY created_at DESC LIMIT 1`, [email, program.id]);
  try {
    if (open?.payment_intent_id) {
      const pi = await stripe().paymentIntents.retrieve(open.payment_intent_id);
      if (pi.status === "succeeded") { const done = await settle(open, client, pi); return { got: true, saleId: done.id, programId: done.copy_program_id || null }; }
      if (pi.status === "processing") return { processing: true, saleId: open.id };
      if (pi.amount === price && open.version_at === l.live.at && ["requires_payment_method", "requires_confirmation", "requires_action"].includes(pi.status)) {
        return { clientSecret: pi.client_secret, saleId: open.id, paymentIntentId: pi.id, priceCents: price };
      }
      if (pi.status !== "canceled") await stripe().paymentIntents.cancel(pi.id).catch(() => {});
      await run(`UPDATE coach_store_sales SET status = 'failed', payment_status = 'canceled' WHERE id = ?`, [open.id]);
    }
    const id = await insertWithNewId("storeSale", (newId) => programs.insertRow("coach_store_sales", { ...base, id: newId, status: "started" }));
    const pi = await stripe().paymentIntents.create({
      amount: price, currency: process.env.STRIPE_CURRENCY || "usd", payment_method_types: ["card"],
      description: `“${base.title}”, Program Store`.slice(0, 250), receipt_email: email,
      metadata: { flow: "store_sale", saleId: id, programId: program.id, authorId: program.trainer_id },
    }, { idempotencyKey: `store-sale:${id}` });
    await run(`UPDATE coach_store_sales SET payment_intent_id = ?, payment_status = ? WHERE id = ?`, [pi.id, pi.status, id]);
    return { clientSecret: pi.client_secret, saleId: id, paymentIntentId: pi.id, priceCents: price };
  } catch (e) {
    if (e.code === "payouts_off" || e.status === 503 || !e.statusCode || e.statusCode >= 500) return err(503, OUTAGE, "payments_off");
    throw e;
  }
}

/** The page back from the card form: the sale finished now, if Stripe says it went through. */
export async function finish(me, saleId) {
  const sale = await get(`SELECT * FROM coach_store_sales WHERE id = ? AND buyer_email = ?`, [String(saleId || ""), lower(me.email)]);
  if (!sale) return err(404, "No such purchase.", "not_found");
  if (sale.status === "paid") return { got: true, saleId: sale.id, programId: sale.copy_program_id || null };
  if (!sale.payment_intent_id) return err(409, "Nothing was paid for this.", "not_paid");
  const pi = await stripe().paymentIntents.retrieve(sale.payment_intent_id);
  if (pi.status === "succeeded") {
    const done = await settle(sale, me.client ? await clientRow(me.client) : null, pi);
    return { got: true, saleId: done.id, programId: done.copy_program_id || null };
  }
  await run(`UPDATE coach_store_sales SET payment_status = ? WHERE id = ?`, [pi.status, sale.id]);
  return { got: false, status: pi.status };
}

/** Stripe's notice (payouts.readSnapshot): a store payment through, failed or refunded in Stripe. */
export async function fromStripe(type, object) {
  const saleId = object?.metadata?.saleId || null;
  const piId = type.startsWith("payment_intent.") ? object?.id : object?.payment_intent;
  const sale = saleId ? await get(`SELECT * FROM coach_store_sales WHERE id = ?`, [saleId])
    : piId ? await get(`SELECT * FROM coach_store_sales WHERE payment_intent_id = ?`, [piId]) : null;
  if (!sale) return null;
  if (type === "payment_intent.succeeded") {
    const client = sale.buyer_client_id ? await get(`SELECT * FROM coach_clients WHERE id = ?`, [sale.buyer_client_id]) : null;
    await settle(sale, client || (sale.buyer_client_id ? { id: sale.buyer_client_id, first_name: sale.buyer_name.split(" ")[0] || "", last_name: sale.buyer_name.split(" ").slice(1).join(" "), trainer_id: sale.buyer_trainer_id, self: 0 } : null), object);
  } else if (type === "payment_intent.payment_failed") {
    await run(`UPDATE coach_store_sales SET status = 'failed', payment_status = ? WHERE id = ? AND status = 'started'`, [object.status || "failed", sale.id]);
  } else if (type === "charge.refunded" && sale.status === "paid" && object?.refunded) {
    await markRefunded(sale, { name: "Stripe" }, "Refunded in Stripe", "");
  }
  return sale.id;
}

/* ------------------------------------------------------------ the buyer's list */

/** Your store programs: every program got with this email, newest first, and where each one's copy is for this client. */
export async function mine(me) {
  const rows = await all(`SELECT * FROM coach_store_sales WHERE buyer_email = ? AND status IN ('paid', 'refunded') ORDER BY created_at DESC`, [lower(me.email)]);
  const out = [];
  for (const s of rows) {
    const copy = me.client ? await get(`SELECT id, hidden FROM coach_programs WHERE store_sale_id = ? AND client_id = ? AND trainer_id = ? AND archived = 0 ORDER BY created_at DESC LIMIT 1`,
      [s.id, me.client.id, me.client.trainer_id]) : null;
    out.push({
      id: s.id, programId: s.program_id, title: s.title, priceCents: Number(s.price_cents) || 0, at: s.paid_at || s.created_at, status: s.status,
      ...(s.status === "refunded" ? { refundedAt: s.refunded_at } : {}),
      copy: copy ? { id: copy.id, hidden: !!Number(copy.hidden) } : null,
      canGetAgain: s.status === "paid" && !copy && !!me.client,
    });
  }
  return out;
}

/** Get it again: a fresh copy under whoever trains them now, at no charge. */
export async function again(me, saleId) {
  const sale = await get(`SELECT * FROM coach_store_sales WHERE id = ? AND buyer_email = ?`, [String(saleId || ""), lower(me.email)]);
  if (!sale || sale.status !== "paid") return err(404, "No such purchase.", "not_found");
  if (!me.client) return err(409, "Choose who you are first.", "choose");
  const has = await get(`SELECT id FROM coach_programs WHERE store_sale_id = ? AND client_id = ? AND trainer_id = ? AND archived = 0`, [sale.id, me.client.id, me.client.trainer_id]);
  if (has) return err(409, "It's in your programs already.", "has_copy", { programId: has.id });
  const client = await clientRow(me.client);
  if (!client.trainer_id) return err(409, NO_TRAINER, "no_trainer");
  const copy = await makeCopy(sale, client);
  if (!copy) return err(409, "This program can't be copied just now. Write to us and we'll sort it out.", "no_copy");
  await tellTrainer(client, sale, true);
  return { got: true, saleId: sale.id, programId: copy };
}

/* ------------------------------------------------------------ a master's list and refunds */

/** Every sale, newest first, for a master (Settings › Business › Program Store). */
export async function sales({ limit = 200 } = {}) {
  const rows = await all(`SELECT * FROM coach_store_sales WHERE status IN ('paid', 'refunded') ORDER BY created_at DESC LIMIT ?`, [limit]);
  return rows.map(s => ({
    id: s.id, title: s.title, buyer: s.buyer_name, priceCents: Number(s.price_cents) || 0, at: s.paid_at || s.created_at, status: s.status,
    ...(s.status === "refunded" ? { refundedAt: s.refunded_at, refundedBy: s.refunded_by, refundWhy: s.refund_why } : {}),
  }));
}

async function markRefunded(sale, by, why, refundId) {
  await run(`UPDATE coach_store_sales SET status = 'refunded', refunded_at = ?, refunded_by = ?, refund_why = ?, refund_id = ? WHERE id = ? AND status = 'paid'`,
    [nowIso(), clean(by?.name || "", 200), clean(why, 400), refundId || "", sale.id]);
  /* Refunded, it's no longer theirs: every copy of it hidden from them (their trainer still sees it and its logs). */
  await run(`UPDATE coach_programs SET hidden = 1 WHERE store_sale_id = ?`, [sale.id]);
}

/** A master refunds the whole sale, with a reason (Studio's rule). */
export async function refund(saleId, master, why) {
  const sale = await get(`SELECT * FROM coach_store_sales WHERE id = ?`, [String(saleId || "")]);
  if (!sale) return err(404, "No such sale.", "not_found");
  if (sale.status !== "paid") return err(409, "It isn't a paid sale.", "not_paid");
  if (!clean(why)) return err(400, "Say why it's refunded.", "why");
  if (!(Number(sale.price_cents) > 0)) return err(409, "It was free, so there's nothing to refund.", "free");
  let refundId = "";
  try {
    const r = await stripe().refunds.create({ payment_intent: sale.payment_intent_id, metadata: { flow: "store_sale", saleId: sale.id, why: clean(why, 100) } },
      { idempotencyKey: `store-refund:${sale.id}` });
    refundId = r.id;
  } catch (e) {
    if (e.code === "payouts_off") return err(503, OUTAGE, "payments_off");
    return err(502, `Stripe didn't refund it: ${e.message}`, "refund_failed");
  }
  await markRefunded(sale, master, why, refundId);
  return {};
}

/** A client moved into Studio (coach-clients.js moved): their sales follow their new id. */
export const clientMoved = (id, studioId) => run(`UPDATE coach_store_sales SET buyer_client_id = ? WHERE buyer_client_id = ?`, [studioId, id]);
