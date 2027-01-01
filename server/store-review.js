import crypto from "node:crypto";
import { all, get, run } from "./db.js";
import { listingOf, saveListing, factsOf, removeUnused } from "./store-listing.js";
import { alertBusiness } from "./alerts.js";
import { pushTo, logPush } from "./push.js";
import { sendEmail } from "./email.js";
import { emailShell, para, cta, esc, signedBy } from "./email-template.js";

/*
 * Getting listed, step 3 of the Program Store (Glenn, 31 Dec 2026: "Build it", after deciding: masters let trainers in,
 * any master reviews, free listings allowed, the six categories; docs/PROGRAM-STORE.md, "Getting listed").
 *
 * A trainer a master has let in sends a template's listing for review once everything on it is ticked; every master is
 * told (a business alert); a master opens it with the author's certificates and approves it or asks for changes with a
 * note; the trainer is told. Approving keeps a copy of what was reviewed (`live`): the listing's words, price, pictures
 * and the program's fingerprint, so what goes on sale is only ever what a master saw. Changed after that, the copy on
 * sale stays as it was until the changes are sent and approved. Taken off sale and put back as Studio's Store does
 * ("Take it off sale" / "Put it back on sale"), straight back when nothing changed since it was reviewed.
 *
 * Kept with the listing (coach_programs.store_listing): `live`, `off`, `review` (null, { state: "sent", at, note } or
 * { state: "changes", at, by, note }) and `history` (the last 40 steps, newest first). No ids of its own.
 */

const nowIso = () => new Date().toISOString();
const HISTORY_MAX = 40;
const NOTE_MAX = 600;
export const MAY_LIST = "store_may_list";
const ASKED = "store_asked_to_list";

/* What is reviewed of the listing: everything a buyer sees but the facts, which come from the program. */
const WORDS = ["title", "line", "about", "forWho", "notFor", "expect", "taste", "faq", "priceCents", "category", "tags", "cover", "pictures"];
const wordsOf = (l) => Object.fromEntries(WORDS.map(k => [k, l[k] ?? null]));
const plain = (l) => Object.fromEntries(WORDS.map(k => [k, l?.[k] === "" ? null : l?.[k] ?? null]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The program as a buyer would get it, as one short fingerprint: changed when any day, exercise or dose is. */
export function fingerprint(full) {
  const drop = new Set(["lastSessions", "realTime", "check", "storeListing", "updatedAt", "updated_at"]);
  const body = JSON.stringify({ weeks: full.weeks, level: full.level, goal: full.goal, kind: full.kind, days: full.days },
    (k, v) => (drop.has(k) ? undefined : v));
  return crypto.createHash("sha256").update(body).digest("hex").slice(0, 16);
}

/** Where a listing stands: draft, sent, changes, listed or off; with whether what is there now differs from the copy on sale. */
export function reviewOf(listing, full = null) {
  const live = listing.live || null;
  /* Both the same way: a word added since (taste, 1.0.352), missing from an older approval, and empty now, is no change. */
  const changed = !!live && (!same(plain(live.words), plain(listing)) || (full && live.program !== fingerprint(full)));
  const status = listing.review?.state === "sent" ? "sent" : listing.review?.state === "changes" ? "changes"
    : live && !listing.off ? "listed" : live ? "off" : "draft";
  return {
    status, onSale: !!live && !listing.off, changed, review: listing.review || null,
    listedAt: live?.at || null, listedBy: live?.by || null, history: (listing.history || []).slice(0, 10),
  };
}

const step = (listing, what, by, note = "") => [{ what, at: nowIso(), by: by ? { id: by.id, name: by.name || "" } : null, ...(note ? { note } : {}) }, ...(listing.history || [])].slice(0, HISTORY_MAX);

/* ------------------------------------------------------------ who may list */

export async function mayList(trainerId) {
  const r = await get(`SELECT value FROM coach_trainer_settings WHERE trainer_id = ? AND name = ?`, [trainerId, MAY_LIST]);
  return r?.value === "on";
}

async function setting(trainerId, name, value) {
  const at = nowIso();
  if (await get(`SELECT name FROM coach_trainer_settings WHERE trainer_id = ? AND name = ?`, [trainerId, name])) {
    await run(`UPDATE coach_trainer_settings SET value = ?, updated_at = ? WHERE trainer_id = ? AND name = ?`, [value, at, trainerId, name]);
  } else {
    await run(`INSERT INTO coach_trainer_settings (trainer_id, name, value, updated_at) VALUES (?, ?, ?, ?)`, [trainerId, name, value, at]);
  }
}

/** A master lets a trainer list, or stops them (their listings on sale stay; they can't send new ones). */
export async function setMayList(trainerId, on, master) {
  await setting(trainerId, MAY_LIST, on ? "on" : "off");
  if (on) await tellTrainer(trainerId, "You can list on the Program Store",
    `${master?.name || "A master"} has let you list your programs on the Program Store. Write a template's Store listing and send it for review.`);
}

/** A trainer asks to be let in: every master told, once. */
export async function askToList(user) {
  if (await mayList(user.id)) return { error: "You can list already." };
  await setting(user.id, ASKED, nowIso());
  await alertBusiness({ to: "masters", key: `store-ask:${user.id}`, once: true,
    title: `${user.name || "A trainer"} asks to list on the Program Store`,
    lead: `${user.name || "A trainer"} would like to sell their programs on the Program Store. Let them in under Settings, Program Store, Trainers who may list.` });
  return {};
}

/** The trainers a master may let in: each Coach account with a template, or already let in, or who asked. */
export async function trainers() {
  const accounts = await all(`SELECT id, studio_user_id, name, email FROM coach_accounts`);
  const byTrainer = new Map(accounts.map(a => [a.studio_user_id || a.id, a]));
  const counts = new Map((await all(`SELECT trainer_id, COUNT(*) AS n FROM coach_programs WHERE template = 1 AND archived = 0 GROUP BY trainer_id`)).map(r => [r.trainer_id, Number(r.n)]));
  const sets = await all(`SELECT trainer_id, name, value FROM coach_trainer_settings WHERE name IN (?, ?)`, [MAY_LIST, ASKED]);
  const ids = new Set([...counts.keys(), ...sets.map(s => s.trainer_id)]);
  return [...ids].filter(id => byTrainer.has(id)).map(id => {
    const a = byTrainer.get(id);
    return { id, name: a.name || a.email, email: a.email, templates: counts.get(id) || 0,
      mayList: sets.some(s => s.trainer_id === id && s.name === MAY_LIST && s.value === "on"),
      askedAt: sets.find(s => s.trainer_id === id && s.name === ASKED)?.value || null };
  }).sort((a, b) => (b.askedAt && !b.mayList) - (a.askedAt && !a.mayList) || a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------ the trainer's steps */

/** Send for review: let in, everything ticked, and not waiting already. */
export async function send(program, full, user, note = "") {
  if (!(await mayList(user.id))) return { status: 403, error: "A master lets trainers list on the Program Store. Tap Ask to list, and a master is told." };
  const l = listingOf(program);
  const r = reviewOf(l, full);
  if (r.status === "sent") return { status: 409, error: "It's waiting for review already." };
  if (r.status === "listed" && !r.changed) return { status: 409, error: "It's on sale as it is: there are no changes to send." };
  const missing = (full.storeListing?.ready || []).filter(x => !x.done).map(x => x.label);
  if (missing.length) return { status: 400, error: `Finish these first: ${missing.join(", ")}.` };
  const words = String(note || "").trim().slice(0, NOTE_MAX);
  const at = nowIso();
  await saveListing(program, { ...l, review: { state: "sent", at, ...(words ? { note: words } : {}) }, history: step(l, r.live ? "Changes sent for review" : "Sent for review", user, words) });
  await alertBusiness({ to: "masters", key: `store-sent:${program.id}:${at}`, once: true,
    title: `${user.name || "A trainer"} sent "${l.title || program.name}" for review`,
    lead: `${user.name || "A trainer"} sent ${r.status === "listed" || r.status === "off" ? "changes to" : ""} "${l.title || program.name}" for the Program Store.${words ? ` Their note: ${words}` : ""} Review it under Settings, Program Store.`.replace(/ {2}/g, " ") });
  return {};
}

/** Take it back from review, before a master decides. */
export async function withdraw(program, user) {
  const l = listingOf(program);
  if (l.review?.state !== "sent") return { status: 409, error: "It isn't waiting for review." };
  await saveListing(program, { ...l, review: null, history: step(l, "Taken back from review", user) });
  return {};
}

/** Take it off sale (the trainer or a master); put it back on sale straight away while nothing changed since it was reviewed. */
export async function offSale(program, by) {
  const l = listingOf(program);
  if (!l.live || l.off) return { status: 409, error: "It isn't on sale." };
  await saveListing(program, { ...l, off: true, history: step(l, "Taken off sale", by) });
  return {};
}
export async function backOnSale(program, full, by) {
  const l = listingOf(program);
  if (!l.live || !l.off) return { status: 409, error: "It isn't off sale." };
  if (!(await mayList(program.trainer_id))) return { status: 403, error: "A master lets trainers list on the Program Store. Tap Ask to list, and a master is told." };
  if (reviewOf(l, full).changed) return { status: 409, error: "It has changed since it was reviewed. Send the changes for review, and it goes back on sale once a master approves them." };
  await saveListing(program, { ...l, off: false, history: step(l, "Put back on sale", by) });
  return {};
}

/* ------------------------------------------------------------ the master's review */

/** Approve: on sale as it is now, kept as reviewed. */
export async function approve(program, full, master) {
  const l = listingOf(program);
  if (l.review?.state !== "sent") return { status: 409, error: "It isn't waiting for review." };
  const at = nowIso();
  /* The program's facts kept too (step 4): the store shows the weeks, days, equipment and first day as reviewed. */
  const next = { ...l, review: null, off: false, live: { at, by: { id: master.id, name: master.name || "" }, words: wordsOf(l), program: fingerprint(full), facts: factsOf(full) },
    history: step(l, "Approved and listed", master) };
  await saveListing(program, next);
  /* The program as approved, every day and exercise, for what buyers get (store-sales.js, step 5). */
  await (await import("./store-sales.js")).keepApproved(program.id, at);
  await removeUnused(program, l.live, next);
  await tellTrainer(program.trainer_id, `"${l.title || program.name}" is on the Program Store`,
    `${master.name || "A master"} approved "${l.title || program.name}". It's listed on the Program Store as you sent it.`);
  return {};
}

/** Ask for changes, with a note the trainer reads. */
export async function askChanges(program, master, note) {
  const l = listingOf(program);
  if (l.review?.state !== "sent") return { status: 409, error: "It isn't waiting for review." };
  const words = String(note || "").trim().slice(0, NOTE_MAX);
  if (!words) return { status: 400, error: "Write what to change, for the trainer to read." };
  await saveListing(program, { ...l, review: { state: "changes", at: nowIso(), by: { id: master.id, name: master.name || "" }, note: words },
    history: step(l, "Changes asked", master, words) });
  await tellTrainer(program.trainer_id, `Changes asked on "${l.title || program.name}"`,
    `${master.name || "A master"} asked for changes before "${l.title || program.name}" goes on the Program Store: ${words}`);
  return {};
}

/** The listings waiting for review and those on sale, for masters. */
export async function overview() {
  const rows = await all(`SELECT id, trainer_id, name, made_by_name, store_listing FROM coach_programs WHERE template = 1 AND archived = 0 AND store_listing IS NOT NULL`);
  const out = { waiting: [], listed: [] };
  for (const p of rows) {
    const l = listingOf(p);
    const r = reviewOf(l);
    const row = { id: p.id, name: l.title || p.name, author: p.made_by_name || "", trainerId: p.trainer_id, status: r.status, onSale: r.onSale };
    if (r.status === "sent") out.waiting.push({ ...row, sentAt: l.review.at, note: l.review.note || "", again: !!l.live });
    else if (r.onSale) out.listed.push({ ...row, listedAt: r.listedAt });
  }
  out.waiting.sort((a, b) => a.sentAt.localeCompare(b.sentAt));
  out.listed.sort((a, b) => b.listedAt.localeCompare(a.listedAt));
  return out;
}

/* ------------------------------------------------------------ telling the trainer */

const accountOf = (trainerId) => get(`SELECT name, email FROM coach_accounts WHERE id = ? OR studio_user_id = ? ORDER BY id = ? DESC`, [trainerId, trainerId, trainerId]);

/** In their notifications (pushed when they have it on, under Your store listings) and by email. Never throws. */
export async function tellTrainer(trainerId, title, lead, { origin = process.env.APP_ORIGIN || "", send: mail = sendEmail } = {}) {
  try {
    const pushed = await pushTo(trainerId, "store_review", { title, body: lead, url: "/", tag: `store:${trainerId}` });
    if (!pushed.sent) await logPush(trainerId, "store_review", { title, body: lead, url: "/" });
    const a = await accountOf(trainerId);
    if (!a?.email) return;
    const first = String(a.name || "").trim().split(/\s+/)[0] || "there";
    const site = origin ? `${origin.replace(/\/$/, "")}/` : "";
    await mail({ to: a.email, subject: title,
      text: signedBy("Trainability Coach", [`Hi ${first},`, "", lead, ...(site ? ["", site] : [])].join("\n")),
      html: emailShell({ title, origin, body: para(`Hi ${esc(first)},`) + para(esc(lead)) + (site ? cta(site, "Open Coach") : ""),
        footer: ["Sent when a master decides on a listing of yours for the Program Store."] }) });
  } catch (err) {
    console.warn("A trainer wasn't told about their listing:", err.message);
  }
}
