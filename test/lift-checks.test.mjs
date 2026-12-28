import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

/*
 * Billy checks a lift (Glenn, 10 Dec 2026, "trainer only at first"; 28 Dec 2026, "Only stills and numbers", "Billy, and
 * the session log"; ids frm). The measuring runs on made-up bodies (a squat side on, a squat front on with the knees
 * caving on the last reps, a push-up); the server runs for real with a stand-in Claude (ASSISTANT_API_BASE).
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const { measureSet, findReps, LIFT_OF_PATTERN } = await import("../src/lib/lift-measure.js");

/* A body, frame by frame: `pose(d, rep)` places the points for depth d (0 standing, 1 the turning point). */
function clip({ reps = 5, per = 3, fps = 15, W = 720, H = 1280, pose }) {
  const frames = [];
  for (let i = 0; i <= (reps * per + 1) * fps; i++) {
    const t = i / fps, inRep = t >= 0.5 && t < 0.5 + reps * per;
    const rep = Math.floor((t - 0.5) / per) + 1;
    const d = inRep ? Math.sin((Math.PI * ((t - 0.5) % per)) / per) : 0;
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
    for (const [k, p] of Object.entries(pose(d, inRep ? rep : 0))) lm[k] = { x: p[0] / W, y: p[1] / H, visibility: p[2] ?? 0.95 };
    frames.push({ t, lm });
  }
  return { frames, width: W, height: H };
}
const side = (d) => {
  const hipY = 700 + 330 * d, kneeX = 380 + 70 * d;
  return { 23: [300 - 60 * d, hipY], 25: [kneeX, 920 - 10 * d], 27: [360, 1150], 29: [330, 1160], 31: [420, 1165],
    11: [300 - 60 * d + 300 * Math.sin((10 + 35 * d) * Math.PI / 180), hipY - 300 * Math.cos((10 + 35 * d) * Math.PI / 180)],
    12: [300, 400, 0.2], 24: [300, 700, 0.2] };
};
const front = (d, rep) => {
  const cave = rep >= 4 ? 40 * d : 0, hipY = 650 + 250 * d;
  return { 11: [280, 380], 12: [440, 380], 23: [300, hipY], 24: [420, hipY], 25: [280 + cave, 900], 26: [440 - cave, 900], 27: [270, 1150], 28: [450, 1150], 13: [250, 500], 14: [470, 500], 15: [300, 520], 16: [420, 520] };
};

test("a squat side on: five reps, their timing, depth and lean, and the stills to draw", () => {
  const m = measureSet({ ...clip({ pose: side }), lift: "squat", view: "side" });
  assert.equal(m.reps.length, 5);
  for (const r of m.reps) {
    assert.ok(r.down > 1 && r.down < 1.6 && r.up > 1 && r.up < 1.6, JSON.stringify(r));
    assert.ok(r.depth > 0, "hip below the knee at the bottom");
    assert.ok(r.trunkLean > 40 && r.trunkLean < 50);
  }
  assert.deepEqual(m.stills.map(s => s.what), ["start", "turn", "turn", "turn", "turn", "turn"]);
  assert.equal(m.side, "left");
});

test("front on, the knees caving on the last two reps make rep 4 or 5 the worst, with a still of the knees", () => {
  const m = measureSet({ ...clip({ pose: front }), lift: "squat", view: "front" });
  assert.equal(m.reps.length, 5);
  assert.ok(m.reps[0].kneesIn < 0.05 && m.reps[4].kneesIn > 0.2, JSON.stringify(m.reps.map(r => r.kneesIn)));
  assert.equal(m.reps[4].kneesInWhen, "on the way down");
  assert.ok([4, 5].includes(m.worst));
  assert.equal(m.stills.at(-1).what, "knees");
  assert.ok(m.stills.length <= 12);
});

test("nothing to measure: too few frames, no body, no movement", () => {
  assert.match(measureSet({ frames: [], lift: "squat", view: "side" }).error, /too short/);
  assert.match(measureSet({ frames: Array.from({ length: 30 }, (_, i) => ({ t: i / 15, lm: null })), lift: "squat", view: "side" }).error, /couldn't find a body/);
  const still = measureSet({ ...clip({ pose: (d) => side(0) }), lift: "squat", view: "side" });
  assert.equal(still.reps.length, 0);
  assert.match(still.notes.join(" "), /No reps/);
  assert.deepEqual(findReps([1, 1, 1, 1, 1, 1], "hipDrop"), []);
  assert.equal(LIFT_OF_PATTERN["pull-vertical"], "pullup");
});

/* The server, with a stand-in Claude. */
let studio, claude, server, base, dir, cookie = "", asked = [];
const listen = (handler) => new Promise(resolve => {
  const s = http.createServer(handler);
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
const start = async (env) => {
  const port = 5600 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ...env },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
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
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        id: "msg_test", type: "message", role: "assistant", model: "stand-in", stop_reason: "tool_use", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
        content: [{ type: "tool_use", id: "tu_1", name: "report_lift_check", input: {
          canTell: true, summary: "Steady.", good: ["Even depth", "", "Tall chest", "Fourth"],
          fixes: [{ what: "Knees in on the way up", reps: [4, 5, 9, 4], cue: "Push the floor apart" }], easier: "", formBroke: [5, 0, 77], filming: "",
        } }],
      }));
    });
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-lift-"));
});
after(async () => { server?.kill(); await studio?.close(); await claude?.close(); });
const call = async (method, route, body, extra = cookie) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(extra ? { Cookie: extra } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=") && extra === cookie) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
/* A tiny real JPEG's head and some bytes: enough to pass as one. */
const JPEG = `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 7)]).toString("base64")}`;

test("a check through the server: asked with stills, numbers, the exercise and limitations; kept, listed, signed stills, deleted", async () => {
  await start({ ANTHROPIC_API_KEY: "sk-test-stand-in", ASSISTANT_API_BASE: claude.url });
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria.lift@example.test", password: "goodpassword", country: "US" })).status, 200);
  const jo = await call("POST", "/clients", { firstName: "Jordan", lastName: "Reyes", email: "jordan.lift@example.test", phone: "415-555-0141" });
  assert.equal(jo.status, 200, JSON.stringify(jo.body));
  const id = jo.body.clientId;
  await call("POST", `/clients/${id}/limitations`, { text: "Left knee: sore on deep squats", joints: ["knees"] });
  const m = measureSet({ ...clip({ pose: front }), lift: "squat", view: "front" });
  const { stills: s, ...numbers } = m;
  const body = { lift: "squat", view: "front", exerciseId: "exr453uze970", exerciseName: "Goblet squat", setLabel: "Set 2", agreed: true, numbers,
    stills: s.map((x, n) => ({ label: `Still ${n}`, dataUrl: JPEG })) };

  assert.match((await call("POST", `/clients/${id}/lift-checks`, { ...body, agreed: false })).body.error, /agreed to be filmed/);
  assert.match((await call("POST", `/clients/${id}/lift-checks`, { ...body, lift: "hinge", view: "front" })).body.error, /side on or front on/);
  assert.match((await call("POST", `/clients/${id}/lift-checks`, { ...body, stills: [{ label: "x", dataUrl: "data:image/png;base64,AAAA" }] })).body.error, /couldn't be read/);
  assert.match((await call("POST", `/clients/${id}/lift-checks`, { ...body, numbers: { reps: [] } })).body.error, /No reps/);
  assert.equal((await call("POST", "/clients/cli000aaa000/lift-checks", body)).status, 404, "only their own clients");
  assert.equal(asked.length, 0, "nothing asked of Claude for a refused check");

  const r = await call("POST", `/clients/${id}/lift-checks`, body);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const c = r.body.check;
  assert.match(c.id, /^frm\d{3}[a-z]{3}\d{3}$/);
  /* The answer kept to its shape: empty lines out, three at most, reps only those of the set, each once. */
  assert.deepEqual(c.answer.good, ["Even depth", "Tall chest", "Fourth"]);
  assert.deepEqual(c.answer.fixes[0].reps, [4, 5]);
  assert.deepEqual(c.answer.formBroke, [5]);
  assert.equal(c.stills.length, s.length);
  assert.equal(c.setLabel, "Set 2");
  /* What Claude was sent: the stills, the numbers, the exercise as Coach IQ has it, the limitation, the one tool. */
  const sent = asked.at(-1);
  assert.equal(sent.messages[0].content.filter(b => b.type === "image").length, s.length);
  const words = sent.messages[0].content.at(-1).text;
  assert.match(words, /Goblet squat/); assert.match(words, /"pattern":"squat"/); assert.match(words, /Left knee: sore on deep squats/);
  assert.match(words, /"kneesIn":/); assert.match(words, /Coach, never diagnose/);
  assert.deepEqual(sent.tool_choice, { type: "tool", name: "report_lift_check" });
  /* Kept: on the list, a still by its signed link only, and on the Timeline. */
  const list = (await call("GET", `/clients/${id}/lift-checks`)).body.checks;
  assert.equal(list.length, 1);
  const still = await fetch(`${base}${list[0].stills[0].url}`);
  assert.equal(still.status, 200); assert.equal(still.headers.get("content-type"), "image/jpeg");
  assert.equal((await fetch(`${base}${list[0].stills[0].url.replace(/sig=[^&]+/, "sig=wrong")}`)).status, 404);
  const tl = (await call("GET", `/clients/${id}/timeline`)).body.items.find(i => i.kind === "liftCheck");
  assert.deepEqual([tl.name, tl.fixes], ["Goblet squat", 1]);
  /* Another trainer sees none of it and can't delete it. */
  let other = "";
  const so = await fetch(`${base}/api/auth/signup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Sam Other", email: "sam.lift@example.test", password: "goodpassword", country: "US" }) });
  other = (so.headers.getSetCookie() || []).find(x => x.startsWith("cx_session=")).split(";")[0];
  assert.equal((await call("DELETE", `/lift-checks/${c.id}`, null, other)).status, 404);
  assert.equal((await call("GET", `/clients/${id}/lift-checks`, null, other)).status, 404);
  /* Deleted: the row and the stills. */
  assert.deepEqual((await call("DELETE", `/lift-checks/${c.id}`)).body.checks, []);
  assert.equal(fs.readdirSync(path.join(dir, "files", "lift-checks")).length, 0);
  assert.equal((await fetch(`${base}${list[0].stills[0].url}`)).status, 404);
});
