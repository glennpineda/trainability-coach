import http from "node:http";

/**
 * A stand-in WHOOP and a stand-in Google (OAuth and the Health API) for the tests (test/trackers.test.mjs) and the
 * screenshots, never the real ones. Each answers as its developer pages say (whoop.js, fitbit.js): the authorize page
 * sends straight back with a code; keys, renewals (WHOOP's used once; Google's kept) and revoking; WHOOP's recovery,
 * sleep, workouts (paged by nextToken) and body; Google's identity and data points under a `filter`. Days are counted in
 * Los Angeles, as the tests ask.
 *
 * opts: whoopScope, googleScope (what each says it gave), googleExpires (seconds), notLinked (Google Health not set up),
 * whoopRefuse ("all": every WHOOP key refused).
 */
export function fakeTrackers(opts = {}) {
  const seen = [];
  const revoked = [];
  let whoopSpent = false;
  const day = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(Date.now() - n * 864e5));
  const daysBack = (n) => Array.from({ length: n }, (_, i) => day(i));
  const recoveries = [31, 72, 58, 81, 66, 44, 90, 63, 70, 52, 77, 85, 61, 69];
  const G = "https://www.googleapis.com/auth/googlehealth";
  const GSCOPES = [`${G}.health_metrics_and_measurements.readonly`, `${G}.activity_and_fitness.readonly`, `${G}.sleep.readonly`].join(" ");
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    let body = "";
    for await (const c of req) body += c;
    const form = new URLSearchParams(body);
    seen.push({ method: req.method, path: u.pathname, query: Object.fromEntries(u.searchParams), form: Object.fromEntries(form), auth: req.headers.authorization || "" });
    const json = (code, b) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(b === undefined ? "" : JSON.stringify(b)); };
    const back = (code) => { const to = new URL(u.searchParams.get("redirect_uri")); to.searchParams.set("code", code); to.searchParams.set("state", u.searchParams.get("state")); res.writeHead(302, { Location: to.toString() }); res.end(); };

    /* ---- WHOOP ---- */
    if (u.pathname === "/oauth/oauth2/auth") return back("whoop-code");
    if (u.pathname === "/oauth/oauth2/token") {
      if (form.get("grant_type") === "authorization_code" && form.get("code") === "whoop-code") { whoopSpent = false; return json(200, { access_token: "w-access-1", refresh_token: "w-refresh-1", expires_in: 3600, scope: opts.whoopScope ?? "read:recovery read:sleep read:workout read:body_measurement offline", token_type: "bearer" }); }
      if (form.get("grant_type") === "refresh_token" && form.get("refresh_token") === "w-refresh-1" && !whoopSpent) { whoopSpent = true; return json(200, { access_token: "w-access-2", refresh_token: "w-refresh-2", expires_in: 3600, scope: "read:recovery read:sleep read:workout read:body_measurement offline" }); }
      return json(400, { error: "invalid_grant" });
    }
    if (u.pathname.startsWith("/developer/v2/")) {
      if (!/^Bearer w-access-[12]$/.test(req.headers.authorization || "") || opts.whoopRefuse === "all") return json(401, { message: "Authorization was not valid" });
      if (u.pathname === "/developer/v2/user/access" && req.method === "DELETE") { revoked.push({ kind: "whoop", token: req.headers.authorization }); return json(204); }
      const start = Date.parse(u.searchParams.get("start")), end = Date.parse(u.searchParams.get("end") || new Date().toISOString());
      if (u.pathname === "/developer/v2/user/measurement/body") return json(200, { height_meter: 1.8, weight_kilogram: 80, max_heart_rate: 190 });
      if (u.pathname === "/developer/v2/activity/sleep") return json(200, { records: daysBack(14).map(d => ({ id: `s-${d}`, cycle_id: 1, start: `${d}T07:00:00.000Z`, end: `${d}T14:30:00.000Z`, timezone_offset: "-08:00", nap: false, score_state: "SCORED",
        score: { sleep_performance_percentage: 88, stage_summary: { total_light_sleep_time_milli: 13000000, total_slow_wave_sleep_time_milli: 6000000, total_rem_sleep_time_milli: 6200000 } } })).filter(s => Date.parse(s.end) >= start && Date.parse(s.end) < end), next_token: null });
      if (u.pathname === "/developer/v2/recovery") return json(200, { records: daysBack(14).map((d, i) => ({ cycle_id: i, sleep_id: `s-${d}`, created_at: `${d}T14:40:00.000Z`, score_state: "SCORED",
        score: { recovery_score: recoveries[i], resting_heart_rate: 55 + (i % 3), hrv_rmssd_milli: 48.3 - i, user_calibrating: false } })).filter(r => Date.parse(r.created_at) >= start && Date.parse(r.created_at) < end), next_token: null });
      if (u.pathname === "/developer/v2/activity/workout") {
        const all = [
          { id: "ww1", start: `${day(5)}T17:02:00.000Z`, end: `${day(5)}T17:58:00.000Z`, timezone_offset: "-08:00", sport_name: "weightlifting", score_state: "SCORED",
            score: { strain: 12.43, average_heart_rate: 128, max_heart_rate: 168, kilojoule: 1300, percent_recorded: 100, zone_durations: { zone_zero_milli: 0, zone_one_milli: 600000, zone_two_milli: 900000, zone_three_milli: 900000, zone_four_milli: 660000, zone_five_milli: 300000 } } },
          { id: "ww2", start: `${day(3)}T15:10:00.000Z`, end: `${day(3)}T15:50:00.000Z`, timezone_offset: "-08:00", sport_name: "running", score_state: "SCORED",
            score: { strain: 9.1, average_heart_rate: 141, max_heart_rate: 172, kilojoule: 1600, percent_recorded: 98, distance_meter: 6100, zone_durations: { zone_zero_milli: 0, zone_one_milli: 300000, zone_two_milli: 900000, zone_three_milli: 1200000, zone_four_milli: 0, zone_five_milli: 0 } } },
        ].filter(w => Date.parse(w.start) >= start && Date.parse(w.start) < end);
        /* One a page, to follow nextToken. */
        const at = Number(u.searchParams.get("nextToken") || 0);
        return json(200, { records: all.slice(at, at + 1), next_token: at + 1 < all.length ? String(at + 1) : null });
      }
      return json(404, { message: "Not found" });
    }

    /* ---- Google ---- */
    if (u.pathname === "/o/oauth2/v2/auth") return back("g-code");
    if (u.pathname === "/token") {
      if (form.get("grant_type") === "authorization_code" && form.get("code") === "g-code") return json(200, { access_token: "g-access-1", refresh_token: "g-refresh-1", expires_in: opts.googleExpires ?? 3599, scope: opts.googleScope ?? GSCOPES, token_type: "Bearer" });
      if (form.get("grant_type") === "refresh_token" && form.get("refresh_token") === "g-refresh-1") return json(200, { access_token: "g-access-2", expires_in: 3599, scope: GSCOPES, token_type: "Bearer" });
      return json(400, { error: "invalid_grant" });
    }
    if (u.pathname === "/revoke") { revoked.push({ kind: "google", token: form.get("token") }); return json(200, {}); }
    if (u.pathname.startsWith("/v4/users/me/")) {
      if (!/^Bearer g-access-[12]$/.test(req.headers.authorization || "")) return json(401, { error: { code: 401, status: "UNAUTHENTICATED" } });
      if (opts.notLinked) return json(400, { error: { code: 400, message: "The account is not linked to Google Health.", status: "FAILED_PRECONDITION", details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "ACCOUNT_NOT_LINKED" }] } });
      if (u.pathname === "/v4/users/me/identity") return json(200, { name: "users/me/identity", healthUserId: "111" });
      const type = u.pathname.split("/")[5];
      const f = u.searchParams.get("filter") || "";
      const m = f.match(/^(\S+) >= "([^"]+)" AND \1 < "([^"]+)"$/);
      if (!m) return json(400, { error: { code: 400, status: "INVALID_ARGUMENT", message: `bad filter: ${f}` } });
      const [, , from, to] = m;
      const civil = (d) => ({ year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)), day: Number(d.slice(8, 10)) });
      const inDays = daysBack(14).filter(d => d >= from && d < to);
      const back = (d) => daysBack(14).indexOf(d);  // days ago, so a day's numbers don't depend on what was asked
      if (type === "daily-resting-heart-rate") return json(200, { dataPoints: inDays.map(d => ({ dailyRestingHeartRate: { date: civil(d), beatsPerMinute: String(57 + (back(d) % 3)) } })) });
      if (type === "daily-heart-rate-variability") return json(200, { dataPoints: inDays.map(d => ({ dailyHeartRateVariability: { date: civil(d), averageHeartRateVariabilityMilliseconds: 41.4 + back(d) } })) });
      if (type === "sleep") return json(200, { dataPoints: inDays.map(d => ({ sleep: { interval: { startTime: `${d}T07:10:00Z`, startUtcOffset: "-28800s", endTime: `${d}T14:25:00Z`, endUtcOffset: "-28800s" }, metadata: { mainSleep: true }, summary: { minutesAsleep: "425" } } })) });
      if (type === "exercise") return json(200, { dataPoints: [
        { name: "users/1/dataTypes/exercise/dataPoints/e1", exercise: { interval: { startTime: `${day(5)}T17:00:00Z`, startUtcOffset: "-28800s", endTime: `${day(5)}T18:00:00Z`, endUtcOffset: "-28800s" }, exerciseType: "WEIGHTLIFTING", metricsSummary: { caloriesKcal: 310, averageHeartRateBeatsPerMinute: "126" } } },
      ].filter(p => p.exercise.interval.startTime.slice(0, 10) >= from && p.exercise.interval.startTime.slice(0, 10) < to) });
      if (type === "heart-rate") {
        const a = Date.parse(from), b = Date.parse(to), out = [];
        const short = b - a < 3 * 3600e3;
        for (let t = Math.ceil(a / 10e3) * 10e3, i = 0; t < b; t += 10e3, i++) {
          const k = (t - a) / Math.max(1, b - a);
          out.push({ heartRate: { sampleTime: { physicalTime: new Date(t).toISOString(), utcOffset: "0s" }, beatsPerMinute: String(short ? Math.round(90 + 72 * Math.sin(Math.PI * Math.min(1, k * 1.15))) : 62) } });
        }
        return json(200, { dataPoints: out, nextPageToken: "" });
      }
      return json(404, { error: { code: 404, status: "NOT_FOUND" } });
    }
    json(404, { error: "Not found" });
  });
  return new Promise(resolve => server.listen(Number(process.env.FAKE_TRACKERS_PORT || 0), "127.0.0.1", () => resolve({
    url: `http://127.0.0.1:${server.address().port}`, seen, revoked, opts, close: () => new Promise(r => server.close(r)),
  })));
}

/* Run on its own for screenshots: FAKE_TRACKERS_PORT=5951 node test/fake-trackers.mjs */
if (process.argv[1] && process.argv[1].endsWith("fake-trackers.mjs")) fakeTrackers().then(f => console.log(`Stand-in WHOOP and Google on ${f.url}`));
