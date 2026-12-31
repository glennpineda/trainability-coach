import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

/* The TrainHeroic blog's points read into the principles (Glenn, 31 Dec 2026: "write the eight points into principles
   files here"): a library holding the texts of build 1.0.324 gets the new ones once, as drafts; a topic edited in the
   app is left alone; the new topic, Warming up before a session, comes in as a draft of its own. */
const dir = mkdtempSync(join(tmpdir(), "trainheroic-"));
process.env.COACH_SQLITE_PATH = join(dir, "coach.sqlite");
for (const k of ["DB_HOST", "MYSQL_HOST", "DATABASE_URL"]) process.env[k] = "";

const oldText = (key) => execFileSync("git", ["show", `1d16e7a:coach-iq/principles/${key}.md`], { encoding: "utf8" });
const KEYS = ["terms", "load", "sets", "periodization", "designing", "frequency-and-variety"];

test("the blog's points become drafts, once; an edited topic is kept; the warm-up topic is added", async () => {
  const db = await import("../server/db.js");
  const { parsePrinciple } = await import("../server/principles-files.js");
  const store = await import("../server/iq-store.js");
  await db.migrate();
  await store.load();
  /* As live is now: build 1.0.324's texts, approved, without the new topic; and one (sets) edited in the app. */
  for (const key of KEYS) {
    const was = JSON.parse((await db.get(`SELECT data FROM coach_iq_docs WHERE kind = 'principle' AND id = ?`, [key])).data);
    const old = { ...was, ...parsePrinciple(key, oldText(key), was.covers), status: "reviewed", reviewed: "2026-12-30" };
    if (key === "sets") old.body += "\n\nGlenn's own line.";
    await db.run(`UPDATE coach_iq_docs SET data = ? WHERE kind = 'principle' AND id = ?`, [JSON.stringify(old), key]);
  }
  await db.run(`DELETE FROM coach_iq_docs WHERE kind = 'principle' AND id = 'warming-up'`);
  await db.run(`DELETE FROM coach_iq_history WHERE summary LIKE 'Read the TrainHeroic%'`);
  await store.load();
  const p = (key) => store.current().principles.find(x => x.key === key);
  assert.match(p("terms").body, /### Effort: RPE/);
  assert.equal(p("terms").status, "draft", "to approve again");
  assert.ok(p("terms").sources.some(s => /TrainHeroic/.test(s)));
  assert.match(p("load").body, /## From the gym floor[\s\S]*### Jumps \(plyometrics\)/, "coaches' practice after the research (Glenn, 31 Dec 2026)");
  assert.match(p("terms").body, /Zourdos/, "the RPE scale: research, in the main text");
  assert.doesNotMatch(p("periodization").body, /Open for Glenn/, "settled (Glenn, 31 Dec 2026)");
  assert.match(p("periodization").body, /about \*\*80%\*\*\s+of the week before for somebody recovering well/);
  assert.match(p("sets").body, /Glenn's own line/, "edited in the app: kept");
  assert.doesNotMatch(p("sets").body, /about 10% at most/);
  assert.equal(p("warming-up").status, "draft");
  const said = await db.all(`SELECT summary, changes FROM coach_iq_history WHERE summary LIKE 'Read the TrainHeroic%'`);
  assert.equal(said.length, 1);
  assert.match(said[0].summary, /Not changed, edited in the app since: Sets/);
  assert.equal(JSON.parse(said[0].changes).length, 5);
  /* Waiting for the Primary Master, at the top of Review Coach IQ and on Home (Glenn, 31 Dec 2026). */
  const { principlesSummary } = await import("../server/principles.js");
  const waiting = principlesSummary().waiting;
  const w = (key) => waiting.find(x => x.key === key);
  assert.ok(w("terms") && w("warming-up"), "the drafts wait");
  assert.equal(w("periodization").open, 0, "the point settled");
  assert.equal(w("terms").open, 0);
  assert.ok(!w("sets"), "an approved topic doesn't wait");
  await store.load();
  assert.equal((await db.all(`SELECT id FROM coach_iq_history WHERE summary LIKE 'Read the TrainHeroic%'`)).length, 1, "once only");
});

/* Live read the blog's points in with the point open (build 1.0.327): the settled text replaces that draft, once. */
test("a periodization read in with its point open takes the settled text", async () => {
  const db = await import("../server/db.js");
  const { parsePrinciple } = await import("../server/principles-files.js");
  const store = await import("../server/iq-store.js");
  const was = JSON.parse((await db.get(`SELECT data FROM coach_iq_docs WHERE kind = 'principle' AND id = 'periodization'`)).data);
  const open = execFileSync("git", ["show", "9879459:coach-iq/principles/periodization.md"], { encoding: "utf8" });
  await db.run(`UPDATE coach_iq_docs SET data = ? WHERE kind = 'principle' AND id = 'periodization'`,
    [JSON.stringify({ ...was, ...parsePrinciple("periodization", open, was.covers) })]);
  await db.run(`DELETE FROM coach_iq_history WHERE summary LIKE 'Settle how light%'`);
  await store.load();
  const p = store.current().principles.find(x => x.key === "periodization");
  assert.doesNotMatch(p.body, /Open for Glenn/);
  assert.equal(p.status, "draft");
  assert.equal((await db.all(`SELECT id FROM coach_iq_history WHERE summary LIKE 'Settle how light%'`)).length, 1);
});
