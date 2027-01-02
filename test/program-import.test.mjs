import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { xlsxText, tidy, checkFile } from "../server/program-import.js";

/*
 * A program brought in from a file (Ideas scout, 2 Jan 2027, idea 1), through the real server with Claude stood in by
 * a local fake (billy.js reads ASSISTANT_API_BASE on 127.0.0.1): a spreadsheet read, each name matched or left to check,
 * nothing made until Add, then the program made with the checked exercises.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let studio, claude, server, base, dir, log = "", asked = "";
before(async () => {
  studio = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
      res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  claude = await new Promise(resolve => {
    const s = http.createServer((req, res) => {
      let body = ""; req.on("data", c => { body += c; });
      req.on("end", () => {
        asked = body;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ id: "msg_test", type: "message", role: "assistant", model: "test", stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 },
          content: [{ type: "tool_use", id: "tu_1", name: "report_program", input: { name: "Spring block", days: [
            { name: "Day 1: Lower", exercises: [{ name: "Goblet squat", sets: "3", reps: "10", load: "16 kg", rest: "90s" }, { name: "Romanian deadlift", sets: "3", reps: "8", rest: "as needed" }] },
            { name: "Day 2: Upper", exercises: [{ name: "Zercher mystery hold", sets: "2", reps: "30s" }, { name: "", sets: "1" }] },
            { name: "Notes", exercises: [] },
          ] } }] }));
      });
    });
    s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
  });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-import-"));
  const port = 6400 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test", ANTHROPIC_API_KEY: "test-key", ASSISTANT_API_BASE: claude.url, COACH_LINK_SECRET: "import-test-secret-0123456789abcdefg" },
  });
  server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); await claude?.close(); });

let cookie = "";
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

let client = "";
const asClient = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(client ? { Cookie: client } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_client=")) client = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

/* A zip of the two files an .xlsx needs, one stored deflated, as a spreadsheet app writes them. */
function xlsx(files) {
  const locals = [], centrals = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = zlib.deflateRawSync(Buffer.from(text)); const n = Buffer.from(name);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(at, 42);
    locals.push(local, n, data); centrals.push(central, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(centrals); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...locals, dir, end]);
}

test("a spreadsheet read as rows, the file checked, the reading tidied", () => {
  const book = xlsx({
    "xl/sharedStrings.xml": '<sst><si><t>Exercise</t></si><si><t>Goblet squat</t></si><si><r><t>Sets &amp; </t></r><r><t>reps</t></r></si></sst>',
    "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>3</v></c><c r="C2" t="inlineStr"><is><t>3 x 10</t></is></c></row></sheetData></worksheet>',
  });
  assert.equal(xlsxText(book), "Exercise\t\tSets & reps\nGoblet squat\t3\t3 x 10");
  assert.equal(xlsxText(Buffer.from("not a zip")), null);
  assert.match(checkFile({}).error, /PDF, photos, or a spreadsheet/);
  assert.match(checkFile({ file: { kind: "photos", photos: [] } }).error, /first/);
  assert.match(checkFile({ file: { kind: "xlsx", data: Buffer.from("nope").toString("base64") } }).error, /couldn't be opened/);
  assert.equal(checkFile({ file: { kind: "xlsx", data: book.toString("base64") } }).input.kind, "sheet");
  const t = tidy({ days: [{ name: "", exercises: [{ name: "  Push-up " }, { name: "" }] }, { name: "Empty", exercises: [] }] });
  assert.deepEqual(t.days, [{ name: "Day 1", exercises: [{ name: "Push-up", sets: "", reps: "", load: "", rest: "", note: "" }] }]);
});

test("read, matched or left to check, nothing made until Add, then the program", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Rae Kim", email: "rae.import@example.test", password: "goodpassword", country: "US" })).status, 200);
  const id = (await call("POST", "/clients", { firstName: "Jordan", lastName: "Lee", email: "jordan.import@example.test", phone: "415-555-0179" })).body.clientId;
  const before = (await call("GET", "/programs")).body.programs.length;
  const csv = Buffer.from("Day,Exercise,Sets,Reps\nDay 1,Goblet squat,3,10\n").toString("base64");
  const r = await call("POST", "/programs/read-file", { file: { kind: "csv", data: csv } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.match(asked, /Goblet squat,3,10/);
  assert.equal(r.body.name, "Spring block");
  assert.deepEqual(r.body.days.map(d => d.name), ["Day 1: Lower", "Day 2: Upper"]);
  const [squat, rdl] = r.body.days[0].exercises;
  assert.equal(squat.match.name, "Goblet squat");
  assert.ok(rdl.match, "Romanian deadlift found by name");
  const odd = r.body.days[1].exercises[0];
  assert.equal(odd.match, undefined);
  assert.ok(Array.isArray(odd.options));
  assert.equal((await call("GET", "/programs")).body.programs.length, before, "nothing made by reading");

  /* Add refuses one not chosen, then makes it. */
  const days = [{ name: "Day 1: Lower", exercises: [squat, rdl].map(e => ({ exerciseId: e.match.id, ...e.said })) }, { name: "Day 2: Upper", exercises: [{ exerciseId: "", ...odd.said }] }];
  const details = { clientId: id, name: "Spring block", goal: "general", level: "beginner" };
  assert.equal((await call("POST", "/programs/import", { ...details, days })).body.code, "unmatched");
  days[1].exercises[0].exerciseId = squat.match.id;
  const made = await call("POST", "/programs/import", { ...details, days });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const p = (await call("GET", `/programs/${made.body.id}`)).body;
  assert.deepEqual(p.days.map(d => [d.name, d.exercises.length]), [["Day 1: Lower", 2], ["Day 2: Upper", 1]]);
  const g = p.days[0].exercises[0];
  assert.deepEqual([g.sets, g.reps, g.load, g.rest], ["3", "10", "16 kg", 90]);
  assert.match(p.days[0].exercises[1].note, /Rest as needed/);
  assert.equal(p.clientId, id);
  /* A client never reads files; someone else's client can't be given one. */
  await call("POST", "/auth/logout"); cookie = "";
  await call("POST", "/auth/signup", { name: "Other Trainer", email: "other.import@example.test", password: "goodpassword", country: "US" });
  assert.equal((await call("POST", "/programs/import", { ...details, days })).status, 400);
});
