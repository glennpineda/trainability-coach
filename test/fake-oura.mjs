import http from "node:http";

/*
 * A stand-in for Oura (its OAuth and API v2, openapi 1.44) for the tests and the screenshots: never the real one.
 * /oauth/authorize sends the browser straight back agreed (or, with ?deny in the state's place, not); the token,
 * refresh and revoke ends answer as Oura does; readiness, sleep, workouts and heart rate are made up around today,
 * with a heart rate every five minutes that climbs in any window under three hours, as a session would.
 * `opts.status` forces an answer (403 for a lapsed membership); `seen` lists what was asked.
 */
export function fakeOura(opts = {}) {
  const seen = [];
  /* A renewal key works once, as Oura's (a second use is refused, invalid_grant). */
  let spent = false;
  /* "Today" in the tests' zone (Los Angeles), as Coach asks: in UTC, between midnight and 8 am it was already tomorrow
     (found 29 Dec 2026, a run at 02:00 UTC). */
  const day = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(Date.now() - n * 864e5));
  const days = (from, to) => { const out = []; for (let d = new Date(`${from}T00:00:00Z`); d.toISOString().slice(0, 10) < to; d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; };
  const scores = [58, 74, 81, 86, 69, 77, 83, 71, 88, 64, 79, 82, 75, 80];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    seen.push({ method: req.method, path: u.pathname, query: Object.fromEntries(u.searchParams), auth: req.headers.authorization || "" });
    const json = (code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
    if (u.pathname === "/oauth/authorize") {
      const back = new URL(u.searchParams.get("redirect_uri"));
      if (opts.deny) back.searchParams.set("error", "access_denied"); else back.searchParams.set("code", "code-123");
      back.searchParams.set("state", u.searchParams.get("state"));
      res.writeHead(302, { Location: back.toString() }); return res.end();
    }
    if (u.pathname === "/oauth/token") {
      let body = ""; req.on("data", d => { body += d; });
      req.on("end", () => {
        const f = new URLSearchParams(body);
        seen.at(-1).form = Object.fromEntries(f);
        if (f.get("client_secret") !== "oura-secret") return json(401, { error: "invalid_client" });
        if (f.get("grant_type") === "authorization_code" && f.get("code") === "code-123") { spent = false; return json(200, { access_token: "access-1", refresh_token: "refresh-1", expires_in: opts.expiresIn ?? 86400, scope: opts.scope || "daily heartrate workout" }); }
        if (f.get("grant_type") === "refresh_token" && f.get("refresh_token") === "refresh-1" && !spent) { spent = true; return json(200, { access_token: "access-2", refresh_token: "refresh-2", expires_in: 86400, scope: "daily heartrate workout" }); }
        json(400, { error: "invalid_grant" });
      });
      return undefined;
    }
    if (u.pathname === "/oauth/revoke") return json(200, {});
    if (!/^Bearer access-[12]$/.test(req.headers.authorization || "")) return json(401, { detail: "Unauthorized" });
    /* `refuse`: "old" refuses the first key only (a renewed one works), "all" every key. */
    if (opts.refuse === "all" || (opts.refuse === "old" && req.headers.authorization === "Bearer access-1")) return json(401, { detail: "Token is invalid" });
    if (opts.status) return json(opts.status, { detail: "No membership" });
    const name = u.pathname.replace("/v2/usercollection/", "");
    const from = u.searchParams.get("start_date"), to = u.searchParams.get("end_date");
    const n = (d) => Math.round((Date.parse(`${day(0)}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 864e5);
    if (name === "daily_readiness") return json(200, { data: days(from, to).filter(d => d <= day(0)).map(d => ({ id: `r-${d}`, day: d, score: scores[n(d) % scores.length],
      contributors: { previous_night: n(d) === 0 ? 52 : 78, hrv_balance: n(d) === 0 ? 61 : 82, resting_heart_rate: 88, sleep_balance: 74, recovery_index: 90, body_temperature: 95, activity_balance: 80, previous_day_activity: 85, sleep_regularity: null } })), next_token: null });
    if (name === "daily_sleep") return json(200, { data: days(from, to).filter(d => d <= day(0)).map(d => ({ id: `ds-${d}`, day: d, score: n(d) === 0 ? 61 : 80 })), next_token: null });
    if (name === "sleep") return json(200, { data: days(from, to).filter(d => d <= day(0)).map(d => ({ id: `s-${d}`, day: d, type: "long_sleep", total_sleep_duration: n(d) === 0 ? 20400 : 26100, average_hrv: n(d) === 0 ? 38 : 52, lowest_heart_rate: 54 })), next_token: null });
    if (name === "workout") return json(200, { data: [
      { id: "w1", day: day(1), activity: "cycling", calories: 410, distance: 18500, intensity: "moderate", label: null, source: "autodetected", start_datetime: `${day(1)}T14:05:00+00:00`, end_datetime: `${day(1)}T14:52:00+00:00` },
      { id: "w2", day: day(3), activity: "walking", calories: 160, distance: 3900, intensity: "easy", label: "Dog walk", source: "confirmed", start_datetime: `${day(3)}T15:10:00+00:00`, end_datetime: `${day(3)}T15:55:00+00:00` },
      { id: "w3", day: day(5), activity: "strength_training", calories: 300, distance: null, intensity: "hard", label: null, source: "manual", start_datetime: `${day(5)}T17:00:00+00:00`, end_datetime: `${day(5)}T18:00:00+00:00` },
    ].filter(w => w.day >= from && w.day < to), next_token: null });
    if (name === "heartrate") {
      const a = Date.parse(u.searchParams.get("start_datetime")), b = Date.parse(u.searchParams.get("end_datetime"));
      const short = b - a < 3 * 3600e3, out = [];
      for (let t = Math.ceil(a / 300e3) * 300e3, i = 0; t <= b; t += 300e3, i++) {
        const k = (t - a) / Math.max(1, b - a);
        const bpm = short ? Math.round(92 + 70 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) + (i % 3) * 6) : 64 + (i % 5);
        out.push({ timestamp: new Date(t).toISOString(), bpm, source: short ? "workout" : "awake" });
      }
      return json(200, { data: out, next_token: null });
    }
    json(404, { detail: "Not Found" });
  });
  return new Promise(resolve => server.listen(opts.port || 0, "127.0.0.1", () => resolve({
    url: `http://127.0.0.1:${server.address().port}`, seen, set: (o) => Object.assign(opts, o),
    close: () => new Promise(r => server.close(r)),
  })));
}

/* Run on its own for screenshots: node test/fake-oura.mjs 4254 */
if (process.argv[1] && process.argv[1].endsWith("fake-oura.mjs") && process.argv[2]) {
  fakeOura({ port: Number(process.argv[2]) }).then(o => console.log(`A stand-in Oura on ${o.url}`));
}
