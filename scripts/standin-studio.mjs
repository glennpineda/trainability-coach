/**
 * A stand-in for Studio's API, for a cloud session, which can't run Studio's
 * fixture (20 Oct 2026, written to take the manual's pictures there): one
 * trainer, fixture-style and never a real person (alex@fixture.test /
 * fixture-pass), six clients, a week of their sessions around today, and two
 * places with their rooms. The answers copy Studio's own shapes (its
 * auth.js publicUser, people.js clientRow, /api/appointments,
 * /api/locations), and a client's Last session is worked out from the
 * sessions as Studio's people.js does: the latest scheduled or completed one
 * on or before today.
 *
 *   node scripts/standin-studio.mjs          (port 4242)
 *   STUDIO_ORIGIN=http://localhost:4242 DB_HOST= COACH_SQLITE_PATH=<scratch> npm run server
 *   SHOT_URL=http://localhost:4800/ SHOT_EMAIL=alex@fixture.test SHOT_PASSWORD=fixture-pass \
 *     CHROME_PATH=/opt/pw-browsers/chromium-1194/chrome-linux/chrome npm run screenshots
 *
 * Only what the pictures and Home need; on Glenn's Mac, Studio's fixture
 * stays the real test.
 */
import http from "node:http";
import crypto from "node:crypto";
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = day(0);
const USER = { id: "usr100tst100", name: "Alex Morgan", email: "alex@fixture.test", role: "trainer", isAdmin: false, isStaff: false, isPrimary: false,
  defaultPlaceId: "plc100tst100", theme: "system", tone: "", contrast: "system", motion: "system", wideScreen: false, color: "full", textSize: "medium", mustChangePassword: false, photoUrl: null };
const PASSWORD = "fixture-pass";
const places = [{ id: "plc100tst100", name: "Trainability Downtown" }, { id: "plc200tst200", name: "Trainability Eastgate" }];
const studios = [{ id: "std1", placeId: "plc100tst100", name: "Studio One" }, { id: "std2", placeId: "plc100tst100", name: "Studio Two" }, { id: "std3", placeId: "plc200tst200", name: "Studio One" }];
const people = [
  ["cl1", "Avery", "Lane", "female"], ["cl2", "Jordan", "Reyes", "male"], ["cl3", "Sam", "Park", "male"],
  ["cl4", "Priya", "Shah", "female"], ["cl5", "Morgan", "Ellis", "nonbinary"], ["cl6", "Casey", "Brooks", "female"],
];
/* STANDIN_MORE=on: four more, so a list of people is long enough for its
   search box (PersonPicker shows one from 8 names up, as Studio's). */
if (process.env.STANDIN_MORE === "on") people.push(["cl7", "Rafael", "Núñez", "male"], ["cl8", "Gustav", "Lind", "male"], ["cl9", "Oliver", "Grant", "male"], ["cl10", "Zoë", "Adams", "female"]);
let n = 0;
const appt = (clientId, d, startH, status = "scheduled", studioId = "std1") => ({ id: `apt${++n}`, date: day(d), start: startH * 60, duration: 60, status, trainerId: USER.id, clientId, studioId, isAssessment: false });
const appointments = [
  appt("cl1", -7, 7, "completed"), appt("cl1", -2, 7, "completed"), appt("cl1", 0, 7), appt("cl1", 3, 7),
  appt("cl2", -5, 9, "completed"), appt("cl2", 0, 9, "scheduled", "std2"), appt("cl2", 5, 9),
  appt("cl3", -3, 17, "completed"), appt("cl3", 0, 17, "scheduled", "std3"), appt("cl3", 2, 17, "cancelled"),
  appt("cl4", -10, 12, "completed"), appt("cl4", 1, 12),
  appt("cl5", 4, 18), appt("cl6", -100, 10, "completed"),
];
const clients = people.map(([id, firstName, lastName, gender], i) => {
  const theirs = appointments.filter(a => a.clientId === id && ["scheduled", "completed"].includes(a.status)).map(a => a.date).sort();
  const past = theirs.filter(d => d <= TODAY);
  return { id, firstName, lastName, gender, email: `${firstName.toLowerCase()}@example.test`, phone: `555000${1000 + i}`, pronouns: "", dateOfBirth: `19${80 + i}-0${(i % 9) + 1}-15`,
    trainerIds: [USER.id], archivedBy: [], linkedAt: { [USER.id]: day(-90 - i * 20) }, createdAt: day(-200), homePlaceId: i % 2 ? "plc200tst200" : "plc100tst100", placeIds: [],
    lastSessionOn: past[past.length - 1] || null, latestSessionOn: theirs[theirs.length - 1] || null, photoUrl: null };
});
const OTHER = { id: "cl99", firstName: "Riley", lastName: "Stone", gender: "", email: "riley@example.test", phone: "5550009999", pronouns: "", dateOfBirth: "",
  trainerIds: ["usrOTHER"], archivedBy: [], linkedAt: {}, createdAt: day(-300), homePlaceId: null, placeIds: [], lastSessionOn: null, latestSessionOn: null, photoUrl: null };
/* Numbers written down on Avery's two completed sessions (Studio's
   session-numbers.js, one row a set, metric): a squat going up, a plank, and
   a name typed instead of picked. */
let m = 0;
const sets = (a, exerciseId, name, list, extra = {}) => list.map((v, i) => ({ id: `snm${++m}`, appointmentId: a.id, clientId: a.clientId, trainerId: USER.id, day: a.date,
  exerciseId, name, set: i + 1, weightKg: null, reps: null, seconds: null, distanceM: null, calories: null, perSide: false, ...extra, ...v }));
const [a1, a2] = appointments.filter(a => a.clientId === "cl1" && a.status === "completed");
const numbers = [
  ...sets(a1, "exr047jkx219", "Barbell back squat", [{ weightKg: 60, reps: 8 }, { weightKg: 60, reps: 8 }, { weightKg: 60, reps: 7 }]),
  ...sets(a1, "exr700kkl254", "Plank", [{ seconds: 40 }, { seconds: 35 }]),
  ...sets(a2, "exr047jkx219", "Barbell back squat", [{ weightKg: 61.23, reps: 8 }, { weightKg: 61.23, reps: 8 }, { weightKg: 61.23, reps: 8 }]),
  ...sets(a2, null, "goblet squats", [{ weightKg: 16, reps: 12 }, { weightKg: 16, reps: 12 }]),
];
/* Studio's Coach link (its coach-link.js, 25 Dec 2026): /link/coach asks
   once, Link Coach sends them back to Coach with a one-time code, Coach's
   server trades it (PKCE) for a key, and the key answers Coach's few routes.
   Here the page asks without a sign-in of its own: it is always Alex. */
const COACH = (process.env.STANDIN_COACH || "http://localhost:4803").replace(/\/+$/, "");
const codes = new Map(), keys = new Set();
const b64u = (b) => Buffer.from(b).toString("base64url");
const esc = (v) => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const linkPage = (state, challenge) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link Coach</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font-family:Roboto,system-ui,sans-serif;background:linear-gradient(115deg,#4a2a63,#9a6fb8 45%,#c2407f)">
<form method="post" action="/link/coach/approve" style="background:#fff;border-radius:20px;padding:24px;max-width:360px;margin:12px;box-shadow:0 18px 50px rgba(0,0,0,.38)">
<p style="font-size:13px;color:#7a6b86;margin:0 0 6px">Stand-in for Trainability Studio</p>
<h1 style="font-size:22px;margin:0 0 12px;color:#7c4fa3">Link Coach to your account?</h1>
<p style="margin:0 0 16px;color:#333">Signed in as ${esc(USER.name)}. Coach will read your clients and their numbers, and add and change clients. Never payments or other trainers' clients.</p>
<input type="hidden" name="state" value="${esc(state)}"><input type="hidden" name="challenge" value="${esc(challenge)}">
<button style="width:100%;height:48px;border:0;border-radius:12px;background:#7c4fa3;color:#fff;font-size:16px;font-weight:600">Link Coach</button>
<a href="${COACH}/link/done?dismissed=1" style="display:block;text-align:center;margin-top:12px;color:#555">Dismiss</a></form></body>`;
const keyOf = (req) => { const k = String(req.headers.authorization || "").replace(/^Bearer\s+/i, ""); return keys.has(k) ? k : ""; };
const signedIn = (req) => /ts_session=standin/.test(req.headers.cookie || "") || !!keyOf(req);
http.createServer((req, res) => {
  let body = ""; req.on("data", c => body += c); req.on("end", () => {
    const send = (s, o, h = {}) => { res.writeHead(s, { "Content-Type": "application/json", ...h }); res.end(JSON.stringify(o)); };
    const b = (() => { try { return JSON.parse(body || "{}"); } catch { return {}; } })();
    const url = req.url.split("?")[0];
    if (url === "/link/coach" && req.method === "GET") {
      const q = new URL(req.url, "http://x").searchParams;
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(linkPage(q.get("state") || "", q.get("challenge") || ""));
    }
    if (url === "/link/coach/approve" && req.method === "POST") {
      const f = new URLSearchParams(body), code = b64u(crypto.randomBytes(24));
      codes.set(code, { challenge: f.get("challenge"), at: Date.now() });
      const to = new URL(`${COACH}/link/done`); to.searchParams.set("code", code); to.searchParams.set("state", f.get("state") || "");
      res.writeHead(302, { Location: to.toString() }); return res.end();
    }
    if (url === "/api/coach-link/exchange") {
      const c = codes.get(b.code); codes.delete(b.code);
      const expected = b.verifier ? b64u(crypto.createHash("sha256").update(String(b.verifier)).digest()) : "";
      if (!c || Date.now() - c.at > 5 * 60 * 1000 || expected !== c.challenge) return send(400, { error: "That code isn't good any more. Start again from Coach.", code: "invalid_code" });
      const key = `cxk_${b64u(crypto.randomBytes(32))}`; keys.add(key);
      return send(200, { key, user: USER });
    }
    if (url === "/api/coach-link" && req.method === "DELETE") { keys.delete(keyOf(req)); return send(200, { ok: true }); }
    if (url === "/api/auth/door") return send(200, b.email === USER.email ? { door: "password", also: process.env.STANDIN_ALSO === "on" } : { door: "code" });
    /* STANDIN_CODE=on: Studio's one more step (passkeys.js), the code being
       123456, and a browser that has typed it (ts_browser=known) not asked
       again. */
    const knownBrowser = /(?:^|;\s*)ts_browser=known/.test(req.headers.cookie || "");
    const inCookies = { "Set-Cookie": ["ts_session=standin; Path=/; HttpOnly; SameSite=Lax", "ts_browser=known; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000"] };
    if (url === "/api/auth/login") {
      /* "temp-pass": signed in with a temporary password, so Coach asks for their own first. */
      if (b.email === USER.email && b.password === "temp-pass") return send(200, { user: { ...USER, mustChangePassword: true } }, { "Set-Cookie": "ts_session=standin; Path=/; HttpOnly; SameSite=Lax" });
      if (b.email !== USER.email || b.password !== PASSWORD) return send(401, { error: "Incorrect email or password", code: "bad_credentials" });
      if (process.env.STANDIN_CODE === "on" && !knownBrowser) return send(401, { error: "One more step: type the code we've just sent you.", code: "sign_in_code", step: { ticket: "t1", to: "a•••@fixture.test", by: "email" } });
      return send(200, { user: USER }, { "Set-Cookie": "ts_session=standin; Path=/; HttpOnly; SameSite=Lax" });
    }
    if (url === "/api/auth/login-code") return b.code === "123456" ? send(200, { user: USER }, inCookies)
      : send(401, { error: "That code doesn't match. Check it and try again.", code: "sign_in_code_wrong" });
    if (url === "/api/auth/login-code/again") return send(200, { ok: true, to: "a•••@fixture.test", by: "email" });
    /* Studio's answer whether or not the address has an account (its 2.4). */
    if (url === "/api/auth/forgot-password") return send(200, { ok: true, message: "If that email has an account, a temporary password is on its way to it." });
    if (url === "/api/auth/logout") return send(200, { ok: true }, { "Set-Cookie": "ts_session=; Path=/; Max-Age=0" });
    if (!signedIn(req)) return send(401, { error: "Not signed in", code: "unauthenticated" });
    if (url === "/api/auth/me") return send(200, { user: USER });
    if (url.startsWith("/api/auth/")) return send(200, { user: { ...USER, ...b } });
    /* Studio's add, match, link and edit, as Coach's key uses them (its
       server/index.js): enough for Add client's email first and an edit. One
       client of another trainer's, Riley, for a match that isn't on the list. */
    if (url === "/api/clients/match" && req.method === "POST") {
      const e = String(b.email || "").toLowerCase();
      const hit = [...clients, OTHER].find(c => e && c.email.toLowerCase() === e);
      return send(200, { match: hit ? { id: hit.id, firstName: hit.firstName, lastName: hit.lastName, email: hit.email, trainerIds: hit.trainerIds, archivedBy: hit.archivedBy } : null });
    }
    const link = /^\/api\/clients\/([^/]+)\/link$/.exec(url);
    if (link && req.method === "POST") {
      if (link[1] === OTHER.id && !clients.includes(OTHER)) clients.push(OTHER);
      const c = clients.find(x => x.id === link[1]);
      if (!c) return send(404, { error: "No such client" });
      c.trainerIds = [...new Set([...c.trainerIds, b.trainerId])]; c.archivedBy = c.archivedBy.filter(t => t !== b.trainerId);
      return send(200, { ok: true });
    }
    if (url === "/api/clients" && req.method === "POST") {
      const c = { id: `cl${clients.length + 10}`, firstName: b.firstName, lastName: b.lastName, email: b.email, phone: b.phone, gender: b.gender || "", pronouns: b.pronouns || "",
        dateOfBirth: b.dateOfBirth || "", emergencyContact: b.emergencyContact || "", trainerIds: [USER.id], archivedBy: [], linkedAt: { [USER.id]: TODAY }, createdAt: TODAY,
        homePlaceId: null, placeIds: [], lastSessionOn: null, latestSessionOn: null, photoUrl: null };
      clients.push(c);
      return send(200, { client: c });
    }
    const one = /^\/api\/clients\/([^/]+)$/.exec(url);
    if (one && req.method === "PATCH") {
      const c = clients.find(x => x.id === one[1]);
      if (!c) return send(404, { error: "No such client" });
      for (const k of ["firstName", "lastName", "email", "phone", "gender", "pronouns", "dateOfBirth", "emergencyContact"]) if (b[k] !== undefined) c[k] = b[k] ?? "";
      return send(200, { client: c });
    }
    if (url === "/api/clients") return send(200, { clients });
    /* Archiving or putting back, as Studio's POST /clients/:id/archive:
       the trainer's id in archivedBy, and the list back. */
    const arch = /^\/api\/clients\/([^/]+)\/archive$/.exec(url);
    if (arch && req.method === "POST") {
      const c = clients.find(x => x.id === arch[1]);
      if (!c) return send(404, { error: "No such client", code: "not_found" });
      c.archivedBy = b.archived === false ? c.archivedBy.filter(t => t !== b.trainerId) : [...new Set([...c.archivedBy, b.trainerId])];
      return send(200, { ok: true, clients });
    }
    const nums = /^\/api\/clients\/([^/]+)\/session-numbers$/.exec(url);
    if (nums) {
      if (!clients.some(c => c.id === nums[1])) return send(403, { error: "Only the client's trainers, or somebody who manages them, see their numbers.", code: "forbidden" });
      const since = new URL(req.url, "http://x").searchParams.get("since") || "0000-00-00";
      return send(200, { numbers: numbers.filter(r => r.clientId === nums[1] && r.day >= since) });
    }
    if (url === "/api/appointments") return send(200, { appointments, blocks: [] });
    if (url === "/api/locations") return send(200, { places, studios });
    send(404, { error: "Not here" });
  });
}).listen(Number(process.env.STANDIN_PORT) || 4242, () => console.log(`stand-in Studio on ${Number(process.env.STANDIN_PORT) || 4242}`));
