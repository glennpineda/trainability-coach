import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * A template's Store listing, step 1 of the Program Store (Glenn, 31 Dec 2026: "Yes, start step 1";
 * docs/PROGRAM-STORE.md): what the author writes, checked; the cover and its square and more pictures as files; the
 * facts from the program; what is still to do. A client's program has none.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, server, base, dir;
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-store-listing-"));
  const port = 6300 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

let cookie = "";
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

/* A tiny real JPEG (1×1), as the browser's canvas makes one. */
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

test("a template's listing: written, checked, pictures kept as files, facts from the program", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Casey Lane", email: "casey.store@example.test", password: "goodpassword", country: "US" })).status, 200);
  const made = await call("POST", "/programs/build", { template: true, aim: "strength", days: [{ kind: "full", minutes: 45 }, { kind: "full", minutes: 45 }, { kind: "full", minutes: 45 }], level: "beginner", name: "Strength Foundations" });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const id = made.body.id;
  await call("PATCH", `/programs/${id}`, { weeks: 8 });
  let p = (await call("GET", `/programs/${id}`)).body;
  const l = p.storeListing;
  assert.ok(l, "a template has a listing");
  assert.equal(l.status, "draft");
  assert.equal(l.category, "strength", "from the goal");
  assert.equal(l.facts.daysAWeek, 3);
  assert.equal(l.facts.level, "beginner");
  assert.equal(l.facts.firstDay.exercises.length, p.days[0].exercises.length);
  assert.ok(Array.isArray(l.facts.equipment));
  assert.equal(new Set(l.facts.equipment).size, l.facts.equipment.length, "each piece once");
  assert.ok(l.facts.needs.length > 0);
  const { needSentence } = await import("../server/store-listing.js");
  assert.equal(needSentence(["Dumbbells", "A flat bench", "A suspension trainer (TRX)"]), "Dumbbells, a flat bench and a suspension trainer (TRX)");
  assert.equal(needSentence([]), "Nothing but your own body weight");
  assert.equal(l.ready.find(r => r.key === "cover").done, false);
  assert.equal(l.ready.find(r => r.key === "profile").soon, true);

  /* Checked. */
  const long = await call("PUT", `/programs/${id}/store/listing`, { line: "x".repeat(91) });
  assert.equal(long.status, 400); assert.match(long.body.error, /one line is up to 90/i);
  assert.match((await call("PUT", `/programs/${id}/store/listing`, { priceCents: 10 })).body.error, /from \$0.50 to \$1,000/);
  assert.match((await call("PUT", `/programs/${id}/store/listing`, { faq: [{ q: "How long?", a: "" }] })).body.error, /its answer/);
  assert.match((await call("PUT", `/programs/${id}/store/listing`, { category: "nope" })).body.error, /Choose a category/);

  /* Written. */
  const w = await call("PUT", `/programs/${id}/store/listing`, { line: "  Get stronger in the big three,   three days a week ", about: "Three full-body days.", forWho: "Somebody new to lifting.",
    priceCents: 2900, tags: ["Barbell", "barbell", "beginner"], faq: [{ q: "How long is a session?", a: "About 45 minutes." }] });
  assert.equal(w.status, 200, JSON.stringify(w.body));
  const wl = w.body.storeListing;
  assert.equal(wl.line, "Get stronger in the big three, three days a week");
  assert.deepEqual(wl.tags, ["barbell", "beginner"]);
  assert.equal(wl.priceCents, 2900);
  assert.equal(wl.ready.find(r => r.key === "price").done, true);

  /* The cover and its square; a picture that isn't a JPEG refused. */
  assert.match((await call("POST", `/programs/${id}/store/cover`, { cover: "data:image/png;base64,iVBORw0KGgo=", square: JPEG })).body.error, /JPEG/);
  const c = await call("POST", `/programs/${id}/store/cover`, { cover: JPEG, square: JPEG });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  const cover = c.body.storeListing.coverUrl;
  assert.match(cover, /^\/api\/store-picture\/prg[a-z0-9]+-[a-f0-9]{12}\.jpg$/);
  const got = await fetch(base + cover);
  assert.equal(got.status, 200); assert.equal(got.headers.get("content-type"), "image/jpeg");
  assert.equal((await fetch(base + c.body.storeListing.squareUrl)).status, 200);
  assert.equal(c.body.storeListing.ready.find(r => r.key === "rights").done, false, "pictures need the right to use them");
  assert.equal((await call("PUT", `/programs/${id}/store/listing`, { rights: true })).body.storeListing.ready.find(r => r.key === "rights").done, true);
  /* A new cover: the old one's files go. */
  const c2 = await call("POST", `/programs/${id}/store/cover`, { cover: JPEG, square: JPEG });
  assert.notEqual(c2.body.storeListing.coverUrl, cover);
  assert.equal((await fetch(base + cover)).status, 404);
  assert.equal((await fetch(`${base}/api/store-picture/..%2Fcoach.sqlite`)).status, 404);

  /* More pictures, up to five. */
  for (let i = 0; i < 5; i++) assert.equal((await call("POST", `/programs/${id}/store/pictures`, { picture: JPEG })).status, 200);
  assert.match((await call("POST", `/programs/${id}/store/pictures`, { picture: JPEG })).body.error, /Up to 5/);
  p = (await call("GET", `/programs/${id}`)).body;
  const tag = p.storeListing.pictures[0].tag;
  const gone = await call("DELETE", `/programs/${id}/store/pictures/${tag}`);
  assert.equal(gone.body.storeListing.pictures.length, 4);
  assert.equal((await fetch(base + p.storeListing.pictures[0].url)).status, 404);

  /* The list marks it as a draft listing. */
  const lists = (await call("GET", "/programs")).body;
  assert.equal(lists.templates.find(t => t.id === id).storeDraft, true);

  /* A client's program has no listing, and can't be given one. */
  const client = (await call("POST", "/clients", { firstName: "Blair", lastName: "Ito", email: "blair.store@example.test", phone: "415-555-0193" })).body.clientId;
  const theirs = (await call("POST", "/programs/build", { clientId: client, aim: "strength", days: [{ kind: "full", minutes: 45 }], level: "beginner", name: "Blair's" })).body;
  assert.equal(theirs.storeListing, undefined);
  assert.equal((await call("PUT", `/programs/${theirs.id}/store/listing`, { line: "x" })).status, 400);
});
