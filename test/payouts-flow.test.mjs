import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import Stripe from "stripe";
import { fakeStripe } from "./fake-stripe.mjs";

/*
 * Sign-up to payouts, through the real server: a stand-in Stripe
 * (fake-stripe.mjs), a stand-in Studio that knows nobody, a scratch
 * database. Test keys only, and none of them real.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const WEBHOOK_SECRET = "whsec_test_coach_payouts_flow";
let stripe, studio, server, base, dir;

const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});

before(async () => {
  stripe = await fakeStripe();
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-payouts-flow-"));
  const port = 4900 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "sk_test_coach_flow", STRIPE_API_BASE: stripe.url, STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
      PAYOUTS_TAX_KEY: "flow-test-tax-key-0123456789abcdef-flow", APP_ORIGIN: "https://coach.test", NODE_ENV: "test" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await stripe?.close(); await studio?.close(); });

/* A signed-in session's cookie jar, kept per trainer. */
function trainer() {
  let cookie = "";
  const call = async (method, route, body) => {
    const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.getSetCookie?.() || [];
    for (const c of set) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  return { call };
}
const sendWebhook = (route, payload) => {
  const raw = JSON.stringify(payload);
  const sig = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload: raw, secret: WEBHOOK_SECRET });
  return fetch(`${base}/api/stripe/${route}`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": sig }, body: raw });
};
const setStripe = (id, body) => fetch(`${stripe.url}/_test/accounts/${id}`, { method: "POST", headers: { Authorization: "Bearer sk_test_x", "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("sign-up refuses an account with no country, and keeps the one given", async () => {
  const t = trainer();
  const no = await t.call("POST", "/auth/signup", { name: "Sam Lee", email: "sam@example.test", password: "goodpassword" });
  assert.equal(no.status, 400);
  assert.match(no.body.error, /country of residence/);
  const ok = await t.call("POST", "/auth/signup", { name: "Sam Lee", email: "sam@example.test", password: "goodpassword", country: "US" });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.country, "US");
  assert.equal((await t.call("GET", "/payouts")).body.status, "not_started");
});

test("a trainer in a Stripe country gets a v2 merchant account, set for direct charges, and one only", async () => {
  const t = trainer();
  await t.call("POST", "/auth/signup", { name: "Jo Park", email: "jo@example.test", password: "goodpassword", country: "GB" });
  const before = stripe.state.created;
  const first = await t.call("POST", "/payouts/start", {});
  assert.equal(first.status, 200);
  assert.equal(first.body.kind, "merchant");
  assert.match(first.body.url, /^https:\/\/connect\.stripe\.test\/setup\/acct_/);
  const again = await t.call("POST", "/payouts/start", {});
  assert.equal(again.status, 200);
  assert.equal(stripe.state.created, before + 1, "starting again resumes the same account");
  const acct = [...stripe.state.accounts.values()].find(a => a.email === "jo@example.test");
  assert.equal(acct.dashboard, "express");
  assert.deepEqual(acct.defaults.responsibilities, { fees_collector: "stripe", losses_collector: "stripe" });
  const p = (await t.call("GET", "/payouts")).body;
  assert.equal(p.status, "needs_info");
  assert.equal(p.ready, false);
  assert.deepEqual(p.due, ["individual.verification.document", "external_account"]);
});

test("Stripe's webhooks move the status on: account.updated, and a v2 thin event", async () => {
  const t = trainer();
  await t.call("POST", "/auth/signup", { name: "Kim Ono", email: "kim@example.test", password: "goodpassword", country: "CA" });
  await t.call("POST", "/payouts/start", {});
  const acct = [...stripe.state.accounts.values()].find(a => a.email === "kim@example.test");
  assert.equal((await t.call("GET", "/payouts?quick=1")).body.status, "needs_info");

  await setStripe(acct.id, { due: [] });
  const snap = await sendWebhook("webhook", { id: "evt_1", object: "event", type: "account.updated", data: { object: { id: acct.id, object: "account" } } });
  assert.equal(snap.status, 200);
  assert.equal((await t.call("GET", "/payouts?quick=1")).body.status, "verified");

  await setStripe(acct.id, { complete: true });
  const thin = await sendWebhook("events", { id: "evt_2", object: "v2.core.event", type: "v2.core.account[configuration.merchant].capability_status_updated",
    livemode: false, created: new Date().toISOString(), related_object: { id: acct.id, type: "v2.core.account", url: `/v2/core/accounts/${acct.id}` } });
  assert.equal(thin.status, 200);
  const p = (await t.call("GET", "/payouts?quick=1")).body;
  assert.equal(p.status, "payouts_on");
  assert.equal(p.ready, true);
  const dash = await t.call("POST", "/payouts/dashboard", {});
  assert.match(dash.body.url, /express/);
});

test("a webhook without Stripe's signature is refused, and changes nothing", async () => {
  const r = await fetch(`${base}/api/stripe/webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": "t=1,v1=nope" }, body: "{}" });
  assert.equal(r.status, 400);
});

test("elsewhere, a Global Payouts recipient: a contractor, paid by wire where local isn't offered, needing a W-8BEN", async () => {
  const t = trainer();
  await t.call("POST", "/auth/signup", { name: "Ana Cruz", email: "ana@example.test", password: "goodpassword", country: "PH" });
  const s = await t.call("POST", "/payouts/start", {});
  assert.equal(s.status, 200);
  assert.equal(s.body.kind, "recipient");
  const acct = [...stripe.state.accounts.values()].find(a => a.email === "ana@example.test");
  assert.deepEqual(acct.rails, ["swift"], "Stripe refused local for PH, so wire alone");
  assert.equal(acct.metadata.contractor, "paid by Trainability");
  let p = (await t.call("GET", "/payouts")).body;
  assert.equal(p.contractor, true);
  assert.equal(p.status, "needs_info");
  assert.equal(p.w8ben.signed, false);

  await setStripe(acct.id, { complete: true });
  p = (await t.call("GET", "/payouts")).body;
  assert.equal(p.status, "needs_info", "bank details in, but no W-8BEN yet: no payouts");

  const bad = await t.call("POST", "/payouts/w8ben", { name: "Ana Cruz", citizenship: "PH", signature: "Ana Cruz", certified: true, capacity: true });
  assert.equal(bad.status, 400);
  const signed = await t.call("POST", "/payouts/w8ben", {
    name: "Ana Cruz", citizenship: "PH", residence: { line1: "12 Mabini St", city: "Quezon City", postal: "1100", country: "PH" },
    foreignTin: "123-456-789", dateOfBirth: "1990-05-01", signature: "Ana Cruz", certified: true, capacity: true });
  assert.equal(signed.status, 200);
  assert.equal(signed.body.status, "payouts_on");
  assert.equal(signed.body.w8ben.signed, true);
});

test("where Stripe can't pay out at all, it says so", async () => {
  const t = trainer();
  await t.call("POST", "/auth/signup", { name: "Lee Han", email: "lee@example.test", password: "goodpassword", country: "KP" });
  const s = await t.call("POST", "/payouts/start", {});
  assert.equal(s.status, 422);
  assert.match(s.body.error, /can't pay out to KP/);
  assert.equal((await t.call("GET", "/payouts")).body.status, "not_started");
});

test("a W-8BEN is only for a contractor", async () => {
  const t = trainer();
  await t.call("POST", "/auth/signup", { name: "Max Roy", email: "max@example.test", password: "goodpassword", country: "US" });
  assert.equal((await t.call("POST", "/payouts/w8ben", {})).status, 409);
});

test("nothing about payouts without signing in", async () => {
  assert.equal((await fetch(`${base}/api/payouts`)).status, 401);
  assert.equal((await fetch(`${base}/api/payouts/start`, { method: "POST" })).status, 401);
});

test("every Stripe call used a test key", () => {
  assert.ok(stripe.state.requests.length > 0);
  assert.ok(stripe.state.requests.every(r => r.auth.startsWith("Bearer sk_test_")));
});
