import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

/* The ACSM position stand (2026) read into the principles (Glenn, 29 Dec 2026: "Yes to all, edit the principles here"):
   a library still holding the old texts gets the new ones once, as drafts; a topic edited in the app is left alone. */
const dir = mkdtempSync(join(tmpdir(), "acsm-"));
process.env.COACH_SQLITE_PATH = join(dir, "coach.sqlite");
for (const k of ["DB_HOST", "MYSQL_HOST", "DATABASE_URL"]) process.env[k] = "";

/* The texts before the change, from build 1.0.247's commit, the last with them. */
const oldText = (key) => execFileSync("git", ["show", `a9c3c3d:coach-iq/principles/${key}.md`], { encoding: "utf8" });

test("old texts become the new drafts, once; an edited topic is kept", async () => {
  const db = await import("../server/db.js");
  const { parsePrinciple } = await import("../server/principles-files.js");
  const store = await import("../server/iq-store.js");
  await db.migrate();
  await store.load();                 // a new library: loaded from the files, already new
  assert.equal((await db.all(`SELECT id FROM coach_iq_history WHERE summary LIKE 'Read the ACSM%'`)).length, 0, "nothing to read");
  /* Make it look like live: the old reviewed texts, and one (rest) edited in the app. */
  for (const key of ["sets", "load", "reps", "frequency-and-variety", "designing", "rest", "tempo", "periodization"]) {
    const row = await db.get(`SELECT data FROM coach_iq_docs WHERE kind = 'principle' AND id = ?`, [key]);
    const was = JSON.parse(row.data);
    const old = { ...was, ...parsePrinciple(key, oldText(key), was.covers) };
    if (key === "rest") old.body += "\n\nGlenn's own line.";
    await db.run(`UPDATE coach_iq_docs SET data = ? WHERE kind = 'principle' AND id = ?`, [JSON.stringify(old), key]);
  }
  await store.load();
  const p = (key) => store.current().principles.find(x => x.key === key);
  assert.match(p("sets").body, /10 hard sets a muscle a week/);
  assert.equal(p("sets").status, "draft");
  assert.ok(p("sets").sources.some(s => /ACSM/.test(s)));
  assert.match(p("reps").body, /2–3 reps short/);
  assert.match(p("rest").body, /Glenn's own line/, "edited in the app: kept");
  assert.doesNotMatch(p("rest").body, /Shorter rests cost little strength/);
  const said = await db.all(`SELECT summary, changes FROM coach_iq_history WHERE summary LIKE 'Read the ACSM%'`);
  assert.equal(said.length, 1);
  assert.match(said[0].summary, /Not changed, edited in the app since: Rest/);
  assert.equal(JSON.parse(said[0].changes).length, 7, "one change, seven topics, each with its before");
  await store.load();                 // once only
  assert.equal((await db.all(`SELECT id FROM coach_iq_history WHERE summary LIKE 'Read the ACSM%'`)).length, 1);
  assert.equal(readFileSync(new URL("../coach-iq/principles/sets.md", import.meta.url), "utf8").includes("_Status: draft."), true);
});
