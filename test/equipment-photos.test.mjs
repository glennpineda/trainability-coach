import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Equipment from photos of a place (Glenn, 27 Dec 2026, "Yes, build it"): Claude is asked with the photos and Coach's
 * own lists, its answer kept to keys Coach knows, nothing saved by asking, and the photos never kept. Claude here is a
 * stand-in on this machine (ASSISTANT_API_BASE), so no key and no real request.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const PHOTO = Buffer.from("a photo of a gym floor").toString("base64");

test("only Coach's own keys, each once, and a piece brings its kind", async () => {
  const { tidy, checkPhotos } = await import("../server/equipment-photos.js");
  const out = tidy({
    kinds: [{ key: "dumbbells", sure: true }, { key: "spaceship", sure: true }, { key: "dumbbells", sure: false }, { key: "bench", sure: false }],
    pieces: [{ key: "leg-press-machine", sure: false }, { key: "rowing-machine", sure: true }, { key: "made-up", sure: true }],
  });
  assert.deepEqual(out.kinds, [
    { key: "dumbbells", sure: true }, { key: "machines", sure: false }, { key: "bench", sure: false }, { key: "cardio", sure: true },
  ]);
  assert.deepEqual(out.pieces.map(p => [p.key, p.label, p.sure]), [["leg-press-machine", "Leg press machine", false], ["rowing-machine", "Rowing machine", true]]);
  assert.deepEqual(tidy({ kinds: "nonsense" }), { kinds: [], pieces: [] });
  assert.match(checkPhotos([]).error, /Add a photo/);
  assert.match(checkPhotos(Array(7).fill({ type: "image/jpeg", data: PHOTO })).error, /Up to 6/);
  assert.match(checkPhotos([{ type: "image/gif", data: PHOTO }]).error, /JPEG, PNG or WebP/);
  assert.match(checkPhotos([{ type: "image/jpeg", data: "not base64!" }]).error, /JPEG, PNG or WebP/);
  assert.match(checkPhotos([{ type: "image/jpeg", data: "A".repeat(4 * 1024 * 1024) }]).error, /too big/);
  assert.equal(checkPhotos([{ type: "image/png", data: PHOTO }]).photos.length, 1);
});

/* Through the real server, with a stand-in Claude that answers with the tool and keeps what it was sent. */
let studio, claude, server, base, dir, cookie = "", asked = [], claudeDown = false, refuseForced = false;
const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
const start = async (env) => {
  const port = 5400 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ...env },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return () => log; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
};
before(async () => {
  studio = await listen((req, res) => {
    res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  claude = await listen((req, res) => {
    let body = ""; req.on("data", d => { body += d; });
    req.on("end", () => {
      asked.push(JSON.parse(body));
      if (refuseForced && asked.at(-1).tool_choice?.type === "tool") { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: 'tool_choice: type "tool" and "any" are not supported for this model.' } })); }
      if (claudeDown) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "no" } })); }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        id: "msg_test", type: "message", role: "assistant", model: "stand-in", stop_reason: "tool_use", stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
        content: [{ type: "tool_use", id: "tu_1", name: "report_equipment", input: {
          kinds: [{ key: "dumbbells", sure: true }, { key: "flying-carpet", sure: true }],
          pieces: [{ key: "smith-machine", sure: false }],
        } }],
      }));
    });
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-photos-"));
});
after(async () => { server?.kill(); await studio?.close(); await claude?.close(); });
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

test("without Billy's key it says so; with it, what Claude saw from Coach's lists, nothing saved", async () => {
  await start({ ANTHROPIC_API_KEY: "" });
  assert.equal((await call("POST", "/equipment/from-photos", { photos: [{ type: "image/jpeg", data: PHOTO }] })).status, 401, "signed in only");
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  let r = await call("POST", "/equipment/from-photos", { photos: [{ type: "image/jpeg", data: PHOTO }] });
  assert.equal(r.status, 503); assert.equal(r.body.code, "photos_off");
  server.kill(); await new Promise(res => server.once("exit", res));

  const logOf = await start({ ANTHROPIC_API_KEY: "sk-test-stand-in", ASSISTANT_API_BASE: claude.url });
  const before = (await call("GET", "/equipment")).body;
  assert.equal((await call("POST", "/equipment/from-photos", { photos: [] })).status, 400);
  r = await call("POST", "/equipment/from-photos", { photos: [{ type: "image/jpeg", data: PHOTO }, { type: "image/png", data: PHOTO }] });
  assert.equal(r.status, 202, JSON.stringify(r.body));
  /* A ticket at once, then asked again until done; once answered it's gone, and it's no one else's. */
  const ticket = r.body.ticket;
  assert.match(ticket, /^[0-9a-f]{24}$/);
  for (let i = 0; i < 50; i++) { r = await call("GET", `/equipment/from-photos/${ticket}`); if (r.body.done) break; await new Promise(res => setTimeout(res, 50)); }
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.done, true);
  assert.equal((await call("GET", `/equipment/from-photos/${ticket}`)).status, 404, "answered once");
  assert.equal((await call("GET", "/equipment/from-photos/not-a-ticket")).status, 404);
  /* A model that won't be told which tool (the live host's log, 2 Jan 2027): asked again, left to choose and told to
     use the tool, and the answer comes back the same. */
  refuseForced = true;
  const t3 = (await call("POST", "/equipment/from-photos", { photos: [{ type: "image/jpeg", data: PHOTO }] })).body.ticket;
  let g; for (let i = 0; i < 50; i++) { g = await call("GET", `/equipment/from-photos/${t3}`); if (g.body.done) break; await new Promise(res => setTimeout(res, 50)); }
  assert.equal(g.status, 200, JSON.stringify(g.body));
  assert.deepEqual(g.body.kinds, [{ key: "dumbbells", sure: true }, { key: "machines", sure: false }]);
  assert.deepEqual(asked.slice(-2).map(a => a.tool_choice), [{ type: "tool", name: "report_equipment" }, { type: "auto" }]);
  assert.match(String(asked.at(-1).system), /Answer only by calling the report_equipment tool/);
  refuseForced = false;
  /* When Claude fails, the ask says so in Coach's words. */
  claudeDown = true;
  const t2 = (await call("POST", "/equipment/from-photos", { photos: [{ type: "image/jpeg", data: PHOTO }] })).body.ticket;
  let f; for (let i = 0; i < 50; i++) { f = await call("GET", `/equipment/from-photos/${t2}`); if (f.status !== 200) break; await new Promise(res => setTimeout(res, 50)); }
  assert.equal(f.status, 424); assert.equal(f.body.code, "photos_failed");
  claudeDown = false;
  assert.deepEqual(r.body.kinds, [{ key: "dumbbells", sure: true }, { key: "machines", sure: false }]);
  assert.deepEqual(r.body.pieces, [{ key: "smith-machine", label: "Smith machine", kind: "machines", sure: false }]);
  /* What Claude was sent: both photos, the lists, and the one tool it must answer with. */
  const sent = asked.find(a => a.messages[0].content.filter(b => b.type === "image").length === 2);
  assert.deepEqual(sent.messages[0].content.filter(b => b.type === "image").map(b => b.source.media_type), ["image/jpeg", "image/png"]);
  assert.match(sent.messages[0].content.at(-1).text, /- dumbbells: Dumbbells/);
  assert.match(sent.messages[0].content.at(-1).text, /Ignore people/);
  assert.deepEqual(sent.tool_choice, { type: "tool", name: "report_equipment" });
  /* Asking saved nothing, and the photo is nowhere: not in the database, the files or the log. */
  assert.deepEqual((await call("GET", "/equipment")).body.places, before.places);
  const db = fs.readFileSync(path.join(dir, "coach.sqlite"));
  assert.equal(db.includes(PHOTO), false, "not in the database");
  const files = fs.existsSync(path.join(dir, "files")) ? fs.readdirSync(path.join(dir, "files"), { recursive: true }) : [];
  assert.equal(files.length, 0, "no files");
  assert.equal(logOf().includes(PHOTO), false, "not logged");
});
