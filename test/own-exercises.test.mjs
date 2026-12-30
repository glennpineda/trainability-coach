import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { likeFor } from "../server/library.js";

/*
 * Adding an exercise that isn't in the library (Glenn, 30 Dec 2026: "While designing a program, what if we can't find
 * the exercise we want to add? Can we add on the fly? ... Do masters approve trainers exercises? Links them to existing
 * exercises wiith same or different names?"; then "Build it"), through the real server: Coach IQ's match before a new
 * one is saved, Use the library's, Mine is different, and the Primary Master's Same as a library exercise and Not for
 * the library, with what the trainer then sees.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const LIB = JSON.parse(fs.readFileSync(path.join(ROOT, "coach-iq/exercises.json"), "utf8"));
let studio, server, base, dir, log = "";

before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-own-ex-"));
  const port = 6400 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", COACH_LINK_SECRET: "own-ex-test-secret-0123456789abcdef0123", NODE_ENV: "test",
      MESSAGES_OFF: "", SMTP_HOST: "", EMAIL_GATEWAY: "", TWILIO_ACCOUNT_SID: "", ANTHROPIC_API_KEY: "" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });

const jar = { trainer: "", master: "", client: "" };
const call = async (who, method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(jar[who] ? { Cookie: jar[who] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) {
    if (c.startsWith("cx_session=") && who !== "client") jar[who] = c.split(";")[0];
    if (c.startsWith("cx_client=")) jar.client = c.split(";")[0];
  }
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const LIB_BY = (name) => LIB.exercises.find(x => x.name === name);

test("Coach IQ's match: the same name, a rare word with the muscles, and nothing for a loose likeness", () => {
  assert.equal(likeFor({ name: "Bulgarian split squat" }).sameName, true);
  assert.equal(likeFor({ name: "Bulgarians off the box", primary: ["quads", "glutes"] }).name, "Rear-foot-elevated split squat");
  assert.equal(likeFor({ name: "Sled push, heavy", needs: ["sled"] }).name, "Sled push");
  assert.equal(likeFor({ name: "Landmine rotation", primary: ["obliques", "abs"], needs: ["barbells"] }), null, "anti-rotation's word is too common to say so");
  assert.equal(likeFor({ name: "Seal row", primary: ["lats", "upper back"] }), null);
});

let ownId;
test("a trainer's new exercise: asked first when the library has one like it, then the library's or their own", async () => {
  assert.equal((await call("trainer", "POST", "/auth/signup", { name: "Jordan Reyes", email: "jordan.own@example.test", password: "goodpassword", country: "US" })).status, 200);
  const rfe = LIB_BY("Rear-foot-elevated split squat");
  const asked = await call("trainer", "POST", "/my-exercises/own", { name: "Bulgarians off the box", primary: ["quads", "glutes"], needs: ["dumbbells"] });
  assert.equal(asked.status, 409);
  assert.equal(asked.body.code, "like");
  assert.equal(asked.body.like.id, rfe.id);
  assert.equal((await call("trainer", "GET", "/my-exercises")).body.exercises.length, 0, "nothing saved while it asks");

  const used = await call("trainer", "POST", "/my-exercises/use-library", { name: "Bulgarians off the box", exerciseId: rfe.id });
  assert.equal(used.status, 200);
  assert.equal(used.body.added, rfe.id);
  assert.ok(used.body.names.some(n => n.name === "Bulgarians off the box" && n.exerciseId === rfe.id), "their word is their name for the library's");
  assert.equal(used.body.exercises.length, 0);
  assert.equal((await call("trainer", "POST", "/my-exercises/use-library", { name: "x", exerciseId: "exr000aaa000" })).status, 404);

  const plain = await call("trainer", "POST", "/my-exercises/own", { name: "Landmine rotation", primary: ["obliques"], needs: ["barbells"] });
  assert.equal(plain.status, 200, "nothing like it: saved at once");
  assert.ok(plain.body.added.startsWith("exr"));

  assert.equal((await call("trainer", "POST", "/my-exercises/own", { name: "Sled push, heavy", needs: ["sled"], primary: ["quads"] })).status, 409);
  const mine = await call("trainer", "POST", "/my-exercises/own", { name: "Sled push, heavy", needs: ["sled"], primary: ["quads"], checked: true });
  assert.equal(mine.status, 200, "Mine is different saves it");
  ownId = mine.body.added;
  assert.ok(mine.body.exercises.some(x => x.id === ownId));
});

test("the Primary Master: Not for the library sends a word back, Same as links it and keeps the trainer's name", async () => {
  assert.equal((await call("master", "POST", "/auth/signup", { name: "Glen Master", email: "glen.own@example.test", password: "goodpassword", country: "US" })).status, 200);
  const db = new DatabaseSync(path.join(dir, "coach.sqlite"));
  db.prepare(`UPDATE coach_accounts SET studio_key = 'x', studio_role = 'master', studio_primary = 1 WHERE email = ?`).run("glen.own@example.test");
  db.close();
  assert.equal((await call("trainer", "PUT", `/my-exercises/own/${ownId}/suggestion`, { note: "Heavier than the usual sled push." })).status, 200);
  const review = (await call("master", "GET", "/coach-iq/review")).body;
  const s = review.suggestions.find(x => x.id === ownId);
  assert.equal(s.like.name, "Sled push", "Coach IQ points out the likely match");
  assert.equal((await call("trainer", "POST", `/coach-iq/library/suggestions/${ownId}/decline`, { note: "no" })).status, 404, "only the Primary Master decides: to anyone else it isn't there");

  const no = await call("master", "POST", `/coach-iq/library/suggestions/${ownId}/decline`, { note: "Too close to Sled push. Keep yours, or use that one." });
  assert.equal(no.status, 200);
  assert.equal(no.body.suggestions.length, 0);
  let mine = (await call("trainer", "GET", "/my-exercises")).body.exercises.find(x => x.id === ownId);
  assert.equal(mine.suggestedAt, null);
  assert.equal(mine.declined.note, "Too close to Sled push. Keep yours, or use that one.");
  assert.equal(mine.declined.by, "Glen Master");

  assert.equal((await call("trainer", "PUT", `/my-exercises/own/${ownId}/suggestion`, { note: "Please look again." })).status, 200);
  mine = (await call("trainer", "GET", "/my-exercises")).body.exercises.find(x => x.id === ownId);
  assert.equal(mine.declined, undefined, "suggesting it again clears the answer");

  const sled = LIB_BY("Sled push");
  assert.equal((await call("master", "POST", `/coach-iq/library/suggestions/${ownId}/same`, { exerciseId: "exr000aaa000" })).status, 400);
  const yes = await call("master", "POST", `/coach-iq/library/suggestions/${ownId}/same`, { exerciseId: sled.id, alias: true });
  assert.equal(yes.status, 200, JSON.stringify(yes.body));
  assert.equal(yes.body.id, sled.id);
  const fam = (await call("master", "GET", `/coach-iq/review/families/${sled.movement}`)).body;
  const card = (fam.exercises || fam.versions || []).find(x => x.id === sled.id);
  assert.ok(card && JSON.stringify(card).includes("Sled push, heavy"), "the trainer's name is one of its names now");

  const after = (await call("trainer", "GET", "/my-exercises")).body;
  assert.equal(after.exercises.some(x => x.id === ownId), false, "their own copy left their list");
  assert.equal(after.takenIn[0].how, "same");
  assert.equal(after.takenIn[0].library.id, sled.id);
  const found = await call("trainer", "GET", `/coach-iq/exercises?q=${encodeURIComponent("sled push, heavy")}`);
  assert.equal(found.body.exercises[0].id, sled.id, "searching their word finds the library's");
});
