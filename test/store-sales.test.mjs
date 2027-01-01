import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import Stripe from "stripe";
import { fakeStripe } from "./fake-stripe.mjs";

/*
 * Buying and getting a program, step 5 of the Program Store (Glenn, 1 Jan 2027: "Start step 5"; "ord"; "Their own
 * trainer, but what if we lose or change trainer? We need to be prepared for that"; "Free now, paid ready"). A free
 * program got on /me, its copy in the trainer's list as approved, Get it again; a paid one through a faked Stripe,
 * finished from the page and from Stripe's notice, refunded by a master; without keys, "Buying opens soon".
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const SECRET = "whsec_store_sales_test";
let studio, stripe, server, base, dir, dbFile, log = "";
const start = async (env) => {
  const port = 6500 + Math.floor(Math.random() * 90);
  const url = `http://127.0.0.1:${port}`;
  const s = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: dbFile, COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "", MESSAGES_OFF: "on", ...env },
  });
  s.stderr.on("data", d => { log += d; }); s.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${url}/api/health`)).ok) return { s, url }; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
};
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  stripe = await fakeStripe();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-store-sales-"));
  dbFile = path.join(dir, "coach.sqlite");
  ({ s: server, url: base } = await start({ STRIPE_SECRET_KEY: "sk_test_store", STRIPE_PUBLISHABLE_KEY: "pk_test_store", STRIPE_API_BASE: stripe.url, STRIPE_WEBHOOK_SECRET: SECRET }));
});
after(async () => { server?.kill(); await studio?.close(); await stripe?.close(); });

const jar = (cookieName = "cx_session", at = () => base) => {
  let cookie = "";
  return async (method, route, body) => {
    const r = await fetch(`${at()}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith(`${cookieName}=`)) cookie = c.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
};
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
const hook = async (event) => {
  const raw = JSON.stringify(event);
  const sig = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload: raw, secret: SECRET });
  return fetch(`${base}/api/stripe/webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": sig }, body: raw });
};
const signIn = async (me, email) => {
  await me("POST", "/me/code", { email, channel: "email" });
  let code = null;
  const re = new RegExp(`sign-in code for ${email.replace(/\./g, "\\.")}: (\\d{6})`);
  for (let i = 0; i < 40 && !code; i++) { code = [...log.matchAll(new RegExp(re, "g"))].pop()?.[1]; if (!code) await new Promise(r => setTimeout(r, 100)); }
  assert.ok(code, "a sign-in code in the log");
  assert.equal((await me("POST", "/me/verify", { email, code })).status, 200);
};

/* Casey lists two programs (one free, one $19), approved by Morgan; Taylor trains Priya and Sam. */
async function listed(casey, morgan, db, name, priceCents, notFor) {
  const id = (await casey("POST", "/programs/build", { template: true, aim: "strength", days: [{ kind: "full", minutes: 45 }, { kind: "full", minutes: 45 }], level: "beginner", name })).body.id;
  await casey("PUT", `/programs/${id}/store/listing`, { priceCents, line: "Strong in eight weeks", about: "Two days a week.", forWho: "Beginners.", notFor, rights: true });
  await casey("POST", `/programs/${id}/store/cover`, { cover: JPEG, square: JPEG });
  const sent = await casey("POST", `/programs/${id}/store/send`, {});
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.equal((await morgan("POST", `/store/review/${id}/approve`)).status, 200);
  return id;
}

test("a free program got on /me, copied as approved to the trainer's list, Get it again; a paid one paid, finished and refunded", async () => {
  const casey = jar(), morgan = jar(), taylor = jar();
  for (const [j, n, e] of [[casey, "Casey Lane", "casey.sales@example.test"], [morgan, "Morgan Master", "morgan.sales@example.test"], [taylor, "Taylor Trainer", "taylor.sales@example.test"]]) {
    assert.equal((await j("POST", "/auth/signup", { name: n, email: e, password: "goodpassword", country: "US" })).status, 200);
  }
  const db = new DatabaseSync(dbFile);
  db.prepare(`UPDATE coach_accounts SET studio_key = 'k', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("morgan.sales@example.test");
  const caseyId = (await casey("GET", "/store-profile")).body?.id || db.prepare(`SELECT id FROM coach_accounts WHERE email = ?`).get("casey.sales@example.test").id;
  assert.equal((await morgan("PUT", `/store/may-list/${caseyId}`, { on: true })).status, 200);
  await casey("PUT", "/store-profile", { bio: "I coach beginners." });
  const free = await listed(casey, morgan, db, "Strength Foundations", 0, "A recent back injury.\nPregnancy.");
  const paid = await listed(casey, morgan, db, "Strength Plus", 1900, "");
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_store_copies`).get().n, 2, "the approved copy kept for each");

  const priyaId = (await taylor("POST", "/clients", { firstName: "Priya", lastName: "Shah", email: "priya.sales@example.test", phone: "415-555-0194", gender: "Female", dateOfBirth: "1992-03-14" })).body.clientId;
  const priya = jar("cx_client");
  await signIn(priya, "priya.sales@example.test");

  /* Closed: nothing. Opened by the Primary Master. */
  assert.equal((await priya("POST", `/me/store/programs/${free}/get`, { ticked: [true, true] })).status, 404);
  assert.equal((await morgan("PUT", "/store/open", { on: true })).body.open, true);

  let pg = (await priya("GET", `/me/store/programs/${free}`)).body;
  assert.equal(pg.buying.cards, true);
  assert.equal(pg.buying.key, "pk_test_store");
  assert.equal(pg.buying.owned, undefined);

  /* The author changes the template after approval: a buyer still gets what was reviewed. */
  const tpl = (await casey("GET", `/programs/${free}`)).body;
  const reviewedRows = tpl.days.reduce((n, d) => n + d.exercises.length, 0);
  const firstRow = tpl.days[0].exercises[0];
  assert.equal((await casey("DELETE", `/program-exercises/${firstRow.id}`)).status, 200);

  /* Is this for you? Every Not for line ticked first. */
  let r = await priya("POST", `/me/store/programs/${free}/get`, { ticked: [true] });
  assert.equal(r.status, 400);
  assert.equal(r.body.code, "not_for");
  r = await priya("POST", `/me/store/programs/${free}/get`, { ticked: [true, true] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.got, true);
  const copyId = r.body.programId;
  assert.match(r.body.saleId, /^ord\d{3}[a-z]{3}\d{3}$/);
  assert.equal((await priya("POST", `/me/store/programs/${free}/get`, { ticked: [true, true] })).body.code, "owned");

  /* The copy: Taylor's, for Priya, current, credited, as approved. */
  const copy = (await taylor("GET", `/programs/${copyId}`)).body;
  assert.equal(copy.clientId, priyaId);
  assert.equal(copy.current, true);
  assert.equal(copy.fromStore.by, "Casey Lane");
  assert.equal(copy.fromStore.title, "Strength Foundations");
  assert.equal(copy.days.reduce((n, d) => n + d.exercises.length, 0), reviewedRows, "the rows as reviewed, not the author's later change");
  assert.equal((await casey("GET", `/programs/${copyId}`)).status, 404, "not the author's");
  let mine = (await priya("GET", "/me/store/mine")).body.sales;
  assert.equal(mine.length, 1);
  assert.equal(mine[0].copy.id, copyId);
  assert.equal(mine[0].canGetAgain, false);
  assert.equal((await priya("GET", `/me/store/programs/${free}`)).body.buying.owned.id, r.body.saleId);

  /* The copy gone (archived by the trainer): Get it again, at no charge. */
  assert.equal((await taylor("DELETE", `/programs/${copyId}`)).status, 200);
  mine = (await priya("GET", "/me/store/mine")).body.sales;
  assert.equal(mine[0].copy, null);
  assert.equal(mine[0].canGetAgain, true);
  r = await priya("POST", `/me/store/sales/${mine[0].id}/again`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.notEqual(r.body.programId, copyId);
  assert.equal((await priya("POST", `/me/store/sales/${mine[0].id}/again`)).body.code, "has_copy");
  assert.equal(stripe.intents.size, 0, "nothing charged");

  /* Paid: the card form's PaymentIntent; the same press again is the same payment. */
  r = await priya("POST", `/me/store/programs/${paid}/get`, {});
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.clientSecret);
  assert.equal(r.body.priceCents, 1900);
  const pi = stripe.intents.get(r.body.paymentIntentId);
  assert.equal(pi.amount, 1900);
  assert.equal(pi.receipt_email, "priya.sales@example.test");
  assert.equal(pi.metadata.saleId, r.body.saleId);
  assert.equal((await priya("POST", `/me/store/programs/${paid}/get`, {})).body.paymentIntentId, pi.id);
  assert.equal((await priya("POST", `/me/store/sales/${r.body.saleId}/finish`)).body.got, false, "not paid yet");
  assert.equal((await priya("GET", "/me/store/mine")).body.sales.length, 1, "a payment begun isn't on the list");
  pi.status = "succeeded";
  const done = await priya("POST", `/me/store/sales/${r.body.saleId}/finish`);
  assert.equal(done.body.got, true);
  assert.ok(done.body.programId);
  /* Stripe's notice after the page: nothing twice. */
  assert.equal((await hook({ id: "evt_1", object: "event", type: "payment_intent.succeeded", data: { object: { ...pi, object: "payment_intent" } } })).status, 200);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM coach_programs WHERE store_sale_id = ?`).get(r.body.saleId).n, 1);

  /* Sam pays and closes the page: Stripe's notice finishes it. */
  const samId = (await taylor("POST", "/clients", { firstName: "Sam", lastName: "Ortiz", email: "sam.sales@example.test", phone: "415-555-0195", gender: "Male", dateOfBirth: "1990-05-02" })).body.clientId;
  const sam = jar("cx_client");
  await signIn(sam, "sam.sales@example.test");
  const samStart = (await sam("POST", `/me/store/programs/${paid}/get`, {})).body;
  stripe.intents.get(samStart.paymentIntentId).status = "succeeded";
  await hook({ id: "evt_2", object: "event", type: "payment_intent.succeeded", data: { object: { ...stripe.intents.get(samStart.paymentIntentId), object: "payment_intent" } } });
  const samCopy = db.prepare(`SELECT * FROM coach_programs WHERE store_sale_id = ?`).get(samStart.saleId);
  assert.equal(samCopy.client_id, samId);
  assert.equal(Number(samCopy.current), 1);

  /* A master's list and refund: a reason first; the copy hidden from the buyer. */
  let sales = (await morgan("GET", "/store/sales")).body.sales;
  assert.equal(sales.length, 3);
  assert.equal((await casey("GET", "/store/sales")).status, 404, "only a master");
  assert.equal((await morgan("POST", `/store/sales/${samStart.saleId}/refund`, { why: "" })).body.code, "why");
  assert.equal((await morgan("POST", `/store/sales/${mine[0].id}/refund`, { why: "Asked" })).body.code, "free");
  r = await morgan("POST", `/store/sales/${samStart.saleId}/refund`, { why: "Bought it twice by mistake" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  sales = r.body.sales;
  assert.equal(sales.find(s => s.id === samStart.saleId).status, "refunded");
  assert.equal(sales.find(s => s.id === samStart.saleId).refundedBy, "Morgan Master");
  assert.equal(stripe.refunds.length, 1);
  assert.equal(Number(db.prepare(`SELECT hidden FROM coach_programs WHERE id = ?`).get(samCopy.id).hidden), 1);
  const samMine = (await sam("GET", "/me/store/mine")).body.sales;
  assert.equal(samMine[0].status, "refunded");
  assert.equal(samMine[0].canGetAgain, false);
  assert.equal((await morgan("POST", `/store/sales/${samStart.saleId}/refund`, { why: "Again" })).status, 409, "once");
});

test("without Coach's Stripe keys a paid program says Buying opens soon; a free one is got still", async () => {
  server.kill();
  await new Promise(r => setTimeout(r, 300));
  ({ s: server, url: base } = await start({ STRIPE_SECRET_KEY: "", STRIPE_PUBLISHABLE_KEY: "", STRIPE_API_BASE: "", STRIPE_WEBHOOK_SECRET: "" }));
  const taylor = jar();
  assert.equal((await taylor("POST", "/auth/login", { email: "taylor.sales@example.test", password: "goodpassword" })).status, 200);
  await taylor("POST", "/clients", { firstName: "Lee", lastName: "Park", email: "lee.sales@example.test", phone: "415-555-0196", gender: "Female", dateOfBirth: "1995-01-09" });
  const lee = jar("cx_client");
  await signIn(lee, "lee.sales@example.test");
  const shelf = (await lee("GET", "/me/store/programs")).body.programs;
  const paid = shelf.find(t => t.priceCents > 0), free = shelf.find(t => t.priceCents === 0);
  const pg = (await lee("GET", `/me/store/programs/${paid.id}`)).body;
  assert.equal(pg.buying.cards, false);
  assert.equal(pg.buying.key, null);
  const r = await lee("POST", `/me/store/programs/${paid.id}/get`, {});
  assert.equal(r.status, 503);
  assert.equal(r.body.code, "payments_off");
  assert.match(r.body.error, /opens soon/);
  assert.equal((await lee("POST", `/me/store/programs/${free.id}/get`, { ticked: [true, true] })).body.got, true);
});
