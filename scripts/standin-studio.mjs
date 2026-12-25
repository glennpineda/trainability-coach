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
  appt("cl5", 4, 18),
];
const clients = people.map(([id, firstName, lastName, gender], i) => {
  const theirs = appointments.filter(a => a.clientId === id && ["scheduled", "completed"].includes(a.status)).map(a => a.date).sort();
  const past = theirs.filter(d => d <= TODAY);
  return { id, firstName, lastName, gender, email: `${firstName.toLowerCase()}@example.test`, phone: `555000${1000 + i}`, pronouns: "", dateOfBirth: `19${80 + i}-0${(i % 9) + 1}-15`,
    trainerIds: [USER.id], archivedBy: [], linkedAt: { [USER.id]: day(-90 - i * 20) }, createdAt: day(-200), homePlaceId: i % 2 ? "plc200tst200" : "plc100tst100", placeIds: [],
    lastSessionOn: past[past.length - 1] || null, latestSessionOn: theirs[theirs.length - 1] || null, photoUrl: null };
});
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
const signedIn = (req) => /ts_session=standin/.test(req.headers.cookie || "");
http.createServer((req, res) => {
  let body = ""; req.on("data", c => body += c); req.on("end", () => {
    const send = (s, o, h = {}) => { res.writeHead(s, { "Content-Type": "application/json", ...h }); res.end(JSON.stringify(o)); };
    const b = (() => { try { return JSON.parse(body || "{}"); } catch { return {}; } })();
    const url = req.url.split("?")[0];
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
