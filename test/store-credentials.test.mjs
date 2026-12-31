import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/*
 * The daily reminders for a store credential's proof (Glenn, 31 Dec 2026: "remind them to keep updating it when its
 * about to expire"), Studio's remindDocuments: once at 30 days, once at 7, once on the day; one email a trainer for all
 * that are due; marked only once it went; a stage gone past not sent late; and the store lists only those in date.
 */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-store-credentials-"));
process.env.DB_HOST = "";
process.env.COACH_SQLITE_PATH = path.join(dir, "coach.sqlite");
process.env.COACH_FILES_DIR = path.join(dir, "files");
process.env.ANTHROPIC_API_KEY = "";

const db = await import("../server/db.js");
const sc = await import("../server/store-credentials.js");
await db.migrate();

const NOW = new Date("2027-03-01T15:00:00Z");
const day = (n) => new Date(NOW.getTime() + n * 86400000).toISOString().slice(0, 10);
const PDF = Buffer.from("%PDF-1.4\n%%EOF\n");

/* An account, the table's other columns filled from what it needs. */
async function account(id, email, name) {
  const cols = (await db.all(`PRAGMA table_info(coach_accounts)`)).filter(c => c.notnull && c.dflt_value == null && c.name !== "id");
  await db.run(`INSERT INTO coach_accounts (id, ${cols.map(c => c.name).join(", ")}) VALUES (?, ${cols.map(() => "?").join(", ")})`,
    [id, ...cols.map(c => ({ email, name }[c.name] ?? "x"))]);
}

test("reminders at 30, 7 and the day, one email each, only once it went; the Primary Master told once when one runs out", async () => {
  await account("usr1", "casey@example.test", "Casey Lane");
  await account("usr9", "glenn.master@example.test", "Morgan Master");
  await db.run(`UPDATE coach_accounts SET studio_key = 'k', studio_user_id = 'stu9', studio_role = 'master', studio_primary = 1 WHERE id = 'usr9'`);
  /* Uploaded "today" in the real clock; the run is told the day it is. */
  const a = await sc.upload("usr1", { name: "CSCS", expiresOn: "2099-01-01", mime: "application/pdf", bytes: PDF });
  const b = await sc.upload("usr1", { name: "NASM CPT", expiresOn: "2099-01-01", mime: "application/pdf", bytes: PDF });
  assert.ok(a.credentials && b.credentials);
  const [cscs, nasm] = [a.credentials[0], b.credentials.find(c => c.name === "NASM CPT")];
  await db.run(`UPDATE coach_store_credentials SET expires_on = ? WHERE id = ?`, [day(20), cscs.id]);
  await db.run(`UPDATE coach_store_credentials SET expires_on = ? WHERE id = ?`, [day(90), nasm.id]);

  const mails = [];
  const send = async (m) => { mails.push(m); return { sent: true }; };
  let out = await sc.remindCredentials({ now: NOW, send });
  assert.equal(out.sent, 1);
  assert.equal(mails[0].to, "casey@example.test");
  assert.equal(mails[0].subject, `Your CSCS expires ${sc.dayWords(day(20))}`);
  assert.match(mails[0].text, /^Hi Casey,/);

  /* The same day again: nothing. */
  out = await sc.remindCredentials({ now: NOW, send });
  assert.equal(out.sent, 0);

  /* An email that didn't go is tried the next day. */
  const later = new Date(NOW.getTime() + 14 * 86400000); // CSCS 6 days off: the 7-day one
  out = await sc.remindCredentials({ now: later, send: async () => ({ sent: false, reason: "down" }) });
  assert.equal(out.sent, 0);
  out = await sc.remindCredentials({ now: new Date(later.getTime() + 86400000), send });
  assert.equal(out.sent, 1);
  assert.match(mails.at(-1).subject, /^Your CSCS expires /);

  /* The day it runs out, and both due at once: one email. */
  await db.run(`UPDATE coach_store_credentials SET expires_on = ? WHERE id = ?`, [day(50), nasm.id]);
  const onDay = new Date(NOW.getTime() + 20 * 86400000);
  out = await sc.remindCredentials({ now: onDay, send });
  assert.equal(out.sent, 1);
  const trainerMail = mails.find(m => m.subject === "2 of your credentials need renewing");
  assert.ok(trainerMail);
  assert.match(trainerMail.text, /CSCS: expires today/);
  /* The business: the Primary Master by email and in the app's notifications, once. */
  assert.equal(out.alerted, 1);
  const alert = mails.at(-1);
  assert.equal(alert.to, "glenn.master@example.test");
  assert.equal(alert.subject, "Casey Lane's CSCS expires today");
  assert.match(alert.text, /They have been emailed to upload the renewed one\./);
  const listed = await db.all(`SELECT * FROM coach_push_log WHERE user_id = 'stu9'`);
  assert.equal(listed.length, 1, "in the Primary Master's notifications");
  assert.equal(listed[0].kind, "alerts");
  const count = mails.length;
  out = await sc.remindCredentials({ now: new Date(onDay.getTime() + 86400000), send });
  assert.equal(mails.length, count, "told once");

  /* Past it: off the store. */
  await db.run(`UPDATE coach_store_credentials SET expires_on = ? WHERE id = ?`, ["2020-01-01", cscs.id]);
  assert.deepEqual(await sc.listedOf("usr1"), ["NASM CPT"]);
});
