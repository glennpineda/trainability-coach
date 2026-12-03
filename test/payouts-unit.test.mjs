import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* A database of its own, and a tax key, before the modules read them. */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-payouts-unit-"));
process.env.DB_HOST = "";
process.env.COACH_SQLITE_PATH = path.join(dir, "coach.sqlite");
process.env.PAYOUTS_TAX_KEY = "unit-test-tax-key-0123456789abcdef-unit";
process.env.STRIPE_SECRET_KEY = "";

const db = await import("../server/db.js");
const payouts = await import("../server/payouts.js");
const w8ben = await import("../server/w8ben.js");
const accounts = await import("../server/accounts.js");
await db.migrate();

const entry = (description, status = "currently_due", from = "user") => ({ awaiting_action_from: from, description, minimum_deadline: { status } });
const merchant = (card, payouts_, entries = []) => ({ requirements: { entries }, configuration: { merchant: { capabilities: { card_payments: { status: card }, stripe_balance: { payouts: { status: payouts_ } } } } } });
const recipient = (rail, entries = []) => ({ requirements: { entries }, configuration: { recipient: { capabilities: { bank_accounts: { swift: { status: rail } } } } } });

test("a merchant waiting on the trainer needs info, with only Stripe's names for what", () => {
  const s = payouts.statusOf(merchant("pending", "pending", [entry("individual.verification.document"), entry("external_account", "past_due")]), "merchant");
  assert.equal(s.status, "needs_info");
  assert.deepEqual(s.due, ["individual.verification.document", "external_account"]);
});

test("requirements eventually due, or Stripe's to act on, don't hold the trainer up", () => {
  const s = payouts.statusOf(merchant("pending", "pending", [entry("company.tax_id", "eventually_due"), entry("review", "currently_due", "stripe")]), "merchant");
  assert.equal(s.status, "verified");
  assert.deepEqual(s.due, []);
});

test("a merchant is payouts on only with card payments and payouts both active", () => {
  assert.equal(payouts.statusOf(merchant("active", "pending"), "merchant").status, "verified");
  assert.equal(payouts.statusOf(merchant("pending", "active"), "merchant").status, "verified");
  assert.equal(payouts.statusOf(merchant("active", "active"), "merchant").status, "payouts_on");
});

test("a recipient needs a signed W-8BEN before anything else counts", () => {
  assert.equal(payouts.statusOf(recipient("active"), "recipient", { w8Signed: false }).status, "needs_info");
  assert.equal(payouts.statusOf(recipient("active"), "recipient", { w8Signed: false }).needsW8, true);
  assert.equal(payouts.statusOf(recipient("pending"), "recipient", { w8Signed: true }).status, "verified");
  assert.equal(payouts.statusOf(recipient("active"), "recipient", { w8Signed: true }).status, "payouts_on");
  assert.equal(payouts.statusOf(recipient("active", [entry("payout_method")]), "recipient", { w8Signed: true }).status, "needs_info");
});

test("sign-up asks for a country of residence", () => {
  const ok = { name: "Ana Cruz", email: "ana@example.test", password: "goodpassword" };
  assert.equal(accounts.checkSignup(ok), "Choose your country of residence.");
  assert.equal(accounts.checkSignup({ ...ok, country: "Philippines" }), "Choose your country of residence.");
  assert.equal(accounts.checkSignup({ ...ok, country: "PH" }), null);
});

const goodForm = {
  name: "Ana Cruz", citizenship: "PH", residence: { line1: "12 Mabini St", city: "Quezon City", postal: "1100", country: "PH" },
  foreignTin: "123-456-789", dateOfBirth: "1990-05-01", signature: "ana cruz", certified: true, capacity: true,
};

test("a whole W-8BEN passes, signed with line 1's name", () => {
  const { form, error } = w8ben.checkForm(goodForm);
  assert.equal(error, undefined);
  assert.equal(form.name, "Ana Cruz");
});

test("a W-8BEN is refused for what the IRS form doesn't allow", () => {
  const no = (patch, why) => assert.match(w8ben.checkForm({ ...goodForm, ...patch }).error || "", why);
  no({ citizenship: "US" }, /W-9/);
  no({ residence: { ...goodForm.residence, line1: "PO Box 12" } }, /P\.O\. box/);
  no({ residence: { ...goodForm.residence, country: "US" } }, /W-9/);
  no({ foreignTin: "" }, /6a/);
  no({ signature: "Someone Else" }, /exactly as on line 1/);
  no({ certified: false }, /certification/);
  no({ capacity: false }, /capacity/);
  no({ dateOfBirth: "2999-01-01" }, /date of birth/);
  assert.equal(w8ben.checkForm({ ...goodForm, foreignTin: "", noForeignTin: true }).error, undefined);
});

test("a W-8BEN is sealed, opens again with the key, and lasts to the end of the third year after", () => {
  const sealed = w8ben.seal({ form: goodForm });
  assert.ok(!sealed.includes("123-456-789"), "the tax id isn't readable in what is stored");
  assert.equal(w8ben.open(sealed).form.foreignTin, "123-456-789");
  assert.equal(w8ben.expiresOn("2026-11-09T10:00:00.000Z"), "2029-12-31");
});

test("a signed W-8BEN is stored sealed, and only its dates are in the clear", async () => {
  const out = await w8ben.sign("usr-w8", w8ben.checkForm(goodForm).form, { ip: "203.0.113.5" });
  assert.equal(out.signed, true);
  const row = await db.get(`SELECT * FROM coach_w8ben WHERE trainer_id = ?`, ["usr-w8"]);
  assert.ok(!JSON.stringify(row).includes("Mabini"), "the address isn't readable in the table");
  assert.equal((await w8ben.statusOf("usr-w8")).signed, true);
  await db.run(`UPDATE coach_w8ben SET expires_on = '2020-12-31' WHERE trainer_id = ?`, ["usr-w8"]);
  assert.deepEqual(await w8ben.statusOf("usr-w8"), { signed: false, signedAt: out.signedAt, expiresOn: "2020-12-31", expired: true });
});

test("paid work waits until payouts are verified", async () => {
  const stamp = new Date().toISOString();
  await assert.rejects(payouts.requirePayoutsReady("usr-none"), (e) => e.status === 403 && /Set up payouts/.test(e.message));
  for (const [id, status] of [["usr-info", "needs_info"], ["usr-ver", "verified"], ["usr-on", "payouts_on"]]) {
    await db.run(`INSERT INTO coach_payout_accounts (trainer_id, account_id, kind, country, status, requirements_due, created_at, updated_at) VALUES (?, ?, 'merchant', 'US', ?, '[]', ?, ?)`,
      [id, `acct_${id}`, status, stamp, stamp]);
  }
  await assert.rejects(payouts.requirePayoutsReady("usr-info"), (e) => e.code === "payouts_not_ready" && /Finish setting up/.test(e.message));
  assert.equal(await payouts.requirePayoutsReady("usr-ver"), true);
  assert.equal(await payouts.requirePayoutsReady("usr-on"), true);
});

test("without a key, payouts say they're off rather than failing", async () => {
  assert.equal(payouts.payoutsConfigured(), false);
  assert.throws(() => payouts.stripe(), (e) => e.code === "payouts_off");
  assert.equal((await payouts.summaryOf("usr-none")).status, "not_started");
});
