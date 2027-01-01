import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/*
 * Getting listed, step 3 of the Program Store (Glenn, 31 Dec 2026: "Build it": masters let trainers in, any master
 * reviews, free listings allowed), and the store's switch ("let's put the program store behind a master switch …
 * not visible anywhere publicly").
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir, dbFile;
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-store-review-"));
  dbFile = path.join(dir, "coach.sqlite");
  const port = 6400 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: dbFile, COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "", MESSAGES_OFF: "on" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

const as = () => {
  let cookie = "";
  return async (method, route, body) => {
    const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => ({})), cookie: () => cookie };
  };
};
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

test("let in, send, changes asked, approved, changed after, off sale and back; the store closed to everyone outside", async () => {
  const casey = as(), morgan = as();
  assert.equal((await casey("POST", "/auth/signup", { name: "Casey Lane", email: "casey.review@example.test", password: "goodpassword", country: "US" })).status, 200);
  assert.equal((await morgan("POST", "/auth/signup", { name: "Morgan Master", email: "morgan.review@example.test", password: "goodpassword", country: "US" })).status, 200);
  /* Morgan is a master, as Studio says when linked: set on the account as the link would. */
  const db = new DatabaseSync(dbFile);
  db.prepare(`UPDATE coach_accounts SET studio_key = 'k', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("morgan.review@example.test");

  const made = await casey("POST", "/programs/build", { template: true, aim: "strength", days: [{ kind: "full", minutes: 45 }, { kind: "full", minutes: 45 }], level: "beginner", name: "Strength Foundations" });
  const id = made.body.id;
  let p = (await casey("GET", `/programs/${id}`)).body;
  assert.equal(p.storeListing.status, "draft");
  assert.equal(p.storeListing.mayList, false);
  assert.equal(p.storeListing.storeOpen, false, "closed until the Primary Master opens it");

  /* Not let in: can't send; asks; masters see the ask. */
  assert.equal((await casey("POST", `/programs/${id}/store/send`, {})).status, 403);
  assert.equal((await casey("POST", "/store/ask-to-list")).status, 200);
  assert.equal((await casey("GET", "/store/review")).status, 404, "a trainer has no review");
  let rv = (await morgan("GET", "/store/review")).body;
  const caseyRow = rv.trainers.find(t => t.name === "Casey Lane");
  assert.ok(caseyRow.askedAt && !caseyRow.mayList);
  assert.equal(rv.open, false);
  assert.equal(rv.canOpen, true);
  assert.equal((await morgan("PUT", `/store/may-list/${caseyRow.id}`, { on: true })).status, 200);

  /* Let in, but not finished: the missing parts named. */
  let r = await casey("POST", `/programs/${id}/store/send`, {});
  assert.equal(r.status, 400);
  assert.match(r.body.error, /^Finish these first: A cover, One line, About the program, Who it's for, A price/);

  /* Free is allowed now. */
  r = await casey("PUT", `/programs/${id}/store/listing`, { priceCents: 0, line: "Strong in eight weeks", about: "Two days a week.", forWho: "Beginners." });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.storeListing.priceCents, 0);
  assert.equal((await casey("PUT", `/programs/${id}/store/listing`, { priceCents: 10 })).body.error, "A price is from $0.50 to $1,000, or 0 for free.");
  await casey("POST", `/programs/${id}/store/cover`, { cover: JPEG, square: JPEG });
  await casey("PUT", `/programs/${id}/store/listing`, { rights: true });
  await casey("PUT", "/store-profile", { bio: "I coach beginners." });
  p = (await casey("GET", `/programs/${id}`)).body;
  const notDone = p.storeListing.ready.filter(x => !x.done).map(x => x.key);
  assert.deepEqual(notDone, [], "everything ticked");

  r = await casey("POST", `/programs/${id}/store/send`, { note: "First one" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.storeListing.status, "sent");
  assert.equal((await casey("POST", `/programs/${id}/store/send`, {})).status, 409);

  /* The master sees it waiting, with the author's certificates, and asks for changes. */
  rv = (await morgan("GET", "/store/review")).body;
  assert.equal(rv.waiting.length, 1);
  assert.equal(rv.waiting[0].note, "First one");
  const one = (await morgan("GET", `/store/review/${id}`)).body;
  assert.equal(one.storeListing.status, "sent");
  assert.ok(Array.isArray(one.authorDocuments));
  assert.equal((await morgan("POST", `/store/review/${id}/changes`, { note: "" })).body.error, "Write what to change, for the trainer to read.");
  rv = (await morgan("POST", `/store/review/${id}/changes`, { note: "Say who it isn't for." })).body;
  assert.equal(rv.waiting.length, 0);
  p = (await casey("GET", `/programs/${id}`)).body;
  assert.equal(p.storeListing.status, "changes");
  assert.equal(p.storeListing.review.note, "Say who it isn't for.");
  assert.equal(p.storeListing.review.by.name, "Morgan Master");
  /* Told in their notifications. */
  const told = db.prepare(`SELECT title FROM coach_push_log WHERE kind = 'store_review' ORDER BY sent_at`).all().map(x => x.title);
  assert.ok(told.includes("You can list on the Program Store"));
  assert.ok(told.includes(`Changes asked on "Strength Foundations"`));

  /* Changed and sent again; approved. */
  await casey("PUT", `/programs/${id}/store/listing`, { notFor: "A recent back injury." });
  assert.equal((await casey("POST", `/programs/${id}/store/send`, {})).status, 200);
  rv = (await morgan("POST", `/store/review/${id}/approve`)).body;
  assert.equal(rv.listed.length, 1);
  p = (await casey("GET", `/programs/${id}`)).body;
  assert.equal(p.storeListing.status, "listed");
  assert.equal(p.storeListing.changed, false);
  assert.equal(p.storeListing.live, undefined, "the reviewed copy isn't sent to the page");

  /* The store to browse (step 4): the tile and the page, in Coach for anybody signed in while it is closed. */
  let shelf = (await morgan("GET", "/store/programs")).body;
  assert.equal(shelf.open, false);
  assert.equal(shelf.programs.length, 1);
  const tile = shelf.programs[0];
  assert.equal(tile.title, "Strength Foundations");
  assert.equal(tile.priceCents, 0);
  assert.equal(tile.author, "Casey Lane");
  assert.match(tile.squareUrl, /\.s\.jpg$/);
  assert.deepEqual(shelf.categories.map(c => c.key), [tile.category]);
  let pg = (await casey("GET", `/store/programs/${id}`)).body;
  assert.equal(pg.line, "Strong in eight weeks");
  assert.equal(pg.notFor, "A recent back injury.");
  /* A look inside (1.0.352): the days and a taste, never the first day's exercises. */
  assert.equal(pg.facts.firstDay, undefined, "the first day's exercises stay with the buyer");
  assert.equal(pg.facts.days.length, 2);
  assert.match(pg.facts.days[0].name, /\S/);
  assert.equal(pg.facts.days[0].minutes, 45);
  assert.ok(pg.facts.days[0].exercises > 0);
  assert.match(pg.facts.taste, /^Starts with [a-z].*\.$/, "Coach's own taste");
  assert.equal(pg.taste, "", "no words of the author's");
  assert.equal(pg.author.bio, "I coach beginners.");
  /* Not to anybody outside, nor on /me while closed. */
  assert.equal((await fetch(`${base}/api/store/programs`)).status, 401);
  assert.equal((await fetch(`${base}/api/me/store/programs`)).status, 401);
  const firstCover = pg.coverUrl;

  /* The author's own taste is a word like the rest: a change, reviewed before the store shows it. */
  await casey("PUT", `/programs/${id}/store/listing`, { taste: "Every week opens with heavy squats." });
  assert.equal((await casey("GET", `/programs/${id}`)).body.storeListing.changed, true);
  assert.equal((await casey("GET", `/store/programs/${id}`)).body.taste, "", "not until it's reviewed");
  assert.equal((await casey("PUT", `/programs/${id}/store/listing`, { taste: "x".repeat(141) })).body.error, "A taste of it is up to 140 characters.");
  await casey("PUT", `/programs/${id}/store/listing`, { taste: "" });
  assert.equal((await casey("GET", `/programs/${id}`)).body.storeListing.changed, false, "emptied again: nothing to send");

  /* Changed after listing: still on sale as reviewed, the changes to send. */
  await casey("PUT", `/programs/${id}/store/listing`, { line: "Strong in eight weeks, two days a week" });
  await casey("POST", `/programs/${id}/store/cover`, { cover: JPEG, square: JPEG });
  p = (await casey("GET", `/programs/${id}`)).body;
  assert.equal(p.storeListing.status, "listed");
  assert.equal(p.storeListing.changed, true);
  pg = (await casey("GET", `/store/programs/${id}`)).body;
  assert.equal(pg.line, "Strong in eight weeks", "the store keeps what a master saw");
  assert.equal(pg.coverUrl, firstCover, "and its cover");
  assert.equal((await fetch(base + firstCover, { headers: { Cookie: (await casey("GET", "/store-profile")).cookie() } })).status, 200, "the reviewed cover's file stays");

  /* Off sale; back on only once the changes are reviewed. */
  assert.equal((await casey("POST", `/programs/${id}/store/off`)).body.storeListing.status, "off");
  assert.equal((await morgan("GET", "/store/programs")).body.programs.length, 0, "off sale: not on the store");
  assert.equal((await morgan("GET", `/store/programs/${id}`)).status, 404);
  r = await casey("POST", `/programs/${id}/store/on`);
  assert.equal(r.status, 409);
  assert.match(r.body.error, /Send the changes for review/);
  await casey("PUT", `/programs/${id}/store/listing`, { line: "Strong in eight weeks" });
  assert.equal((await casey("POST", `/programs/${id}/store/on`)).status, 409, "the new cover is a change still");
  assert.equal((await casey("POST", `/programs/${id}/store/send`, {})).status, 200);
  await morgan("POST", `/store/review/${id}/approve`);
  pg = (await casey("GET", `/store/programs/${id}`)).body;
  assert.notEqual(pg.coverUrl, firstCover, "the new cover on the store once approved");
  assert.equal((await fetch(base + firstCover, { headers: { Cookie: (await casey("GET", "/store-profile")).cookie() } })).status, 404, "the old one's file gone");
  assert.equal((await casey("POST", `/programs/${id}/store/off`)).status, 200);
  assert.equal((await casey("POST", `/programs/${id}/store/on`)).body.storeListing.status, "listed", "nothing changed since it was reviewed");
  p = (await casey("GET", `/programs/${id}`)).body;

  /* The switch: closed, the pictures only to somebody signed in; the Primary Master opens it. */
  const cover = p.storeListing.coverUrl;
  assert.equal((await fetch(base + cover)).status, 404, "closed: nobody outside");
  assert.equal((await fetch(base + cover, { headers: { Cookie: casey === casey ? (await casey("GET", "/store-profile")).cookie() : "" } })).status, 200);
  assert.equal((await casey("PUT", "/store/open", { on: true })).status, 404, "only the Primary Master");
  assert.equal((await morgan("PUT", "/store/open", { on: true })).body.open, true);
  assert.equal((await fetch(base + cover)).status, 200, "open: shown");
  assert.equal((await morgan("GET", "/store/programs")).body.open, true);
  await morgan("PUT", "/store/open", { on: false });
});
