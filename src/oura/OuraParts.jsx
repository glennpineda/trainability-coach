import React, { useState } from "react";
import { Activity, HeartPulse, Moon, NotebookPen } from "lucide-react";
import { sleepWords, heartLine, readinessLine } from "../lib/oura";
import { trackerOf, nightLine, sourceChanges } from "../lib/trackers";

/* With two or more connected (Glenn, 2 Jan 2027): where a reading came from, small, beside it. */
const From = ({ kind }) => (kind ? <span className="text-xs font-normal" style={muted} data-from={kind}> · from {trackerOf(kind).name}</span> : null);

/**
 * A client's health tracker as Coach shows it (server/oura.js; Glenn, 28 Dec 2026: "All three"; 29 Dec 2026, WHOOP
 * and Fitbit too, server/trackers.js): each morning, their sessions' heart rate, and their own workouts. The trainer's
 * view on the client's record (OuraSection.jsx) and the client's own on /me use the same parts; `data.tracker` says
 * which device, and the words follow it (src/lib/trackers.js): Oura's readiness, WHOOP's recovery (a percentage, in
 * its green, yellow and red), and for a Fitbit, which has no score, last night's HRV, resting heart rate and sleep.
 */
const muted = { color: "var(--iron)" };
export const dayWords = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/* Oura's and WHOOP's words, in Coach's colours: Optimal, Good and Green the accent, Fair and Yellow amber, Pay
   attention and Red ember. */
export const toneOf = (label) => (label === "Pay attention" || label === "Red" ? "var(--ember)" : label === "Fair" || label === "Yellow" ? "var(--amber)" : "var(--accent)");
/* "Readiness 58", "Recovery 31%". */
const scoreWords = (kind, score) => `${trackerOf(kind).score} ${score}${trackerOf(kind).unit}`;
/* What Coach reads from each, said before they agree. */
const READS = {
  oura: "your daily readiness and sleep, your heart rate, and the workouts your ring records",
  garmin: "your Body Battery, sleep, heart rate variability and heart rate, and the activities your watch records",
  whoop: "your recovery and sleep, and the workouts WHOOP records with their heart rate",
  fitbit: "your heart rate, heart rate variability and sleep, and the workouts your Fitbit records",
};
const KEY_FROM = { oura: "Oura", garmin: "Garmin", whoop: "WHOOP", fitbit: "Google" };
/* What Coach keeps, said truly for each (Glenn, 2 Jan 2027, offering Garmin): the others are asked each time, so only
   their key is kept; Garmin sends what the watch records and Coach keeps it (server/garmin.js), until they disconnect. */
const keepWords = (kind) => {
  if (kind === "garmin") return "Garmin sends Coach what your watch records, and Coach keeps it (heart rate every 15 seconds for 45 days) until you disconnect; disconnect at any time and it is all deleted.";
  if (kind) return `Coach keeps only the key ${KEY_FROM[kind]} gives it, never your data; disconnect at any time and the key is deleted.`;
  return "From a ring, Coach keeps only the key Oura gives it, never your data; a Garmin watch sends Coach what it records, and Coach keeps it until you disconnect. Disconnect at any time and it is all deleted.";
};

/** What they agree to, said before they go to the service's page; `kind` null when they are still choosing. */
export function OuraConsent({ trainer = "your trainer", self = false, kind = "oura" }) {
  return (
    <p className="text-sm" style={muted} data-oura-consent="">
      Coach will read {kind ? READS[kind] : "what your tracker records: how ready you are each morning, your heart rate and your workouts"},
      {self ? " so you see how ready you are before you train and how hard you worked. Only you see it."
        : ` so ${trainer} can see how ready you are before a session and how hard you worked in it. Every trainer you train with sees it, in Trainability Coach and Trainability Studio.`}
      {" "}{keepWords(kind)}
    </p>
  );
}

/** "Readiness 80", "Recovery 31%" or, from a Fitbit, "HRV 41", small, for a list row. */
export function ReadinessChip({ r }) {
  if (!r) return null;
  const kind = r.tracker || "oura";
  if (r.score == null) {
    if (r.hrv == null) return null;
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium" style={muted} data-readiness-chip="" title={nightLine(r, sleepWords)}>
        <HeartPulse size={12} aria-hidden="true" /> HRV {r.hrv}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: toneOf(r.label) }} data-readiness-chip="" title={kind === "oura" ? readinessLine(r) : `${scoreWords(kind, r.score)} · ${r.label}`}>
      <Moon size={12} aria-hidden="true" /> {scoreWords(kind, r.score)}
    </span>
  );
}

/* WHOOP's six zones as one bar: minutes in zones 1 to 5, the hard ones (4 and 5) in ember. */
function ZoneBar({ zones }) {
  if (!zones) return null;
  const parts = zones.slice(1);
  const total = parts.reduce((n, z) => n + z, 0);
  if (!total) return null;
  const colours = ["var(--iron-line)", "var(--sky, var(--accent))", "var(--accent)", "var(--ember)", "var(--ember)"];
  return (
    <span className="flex-none flex overflow-hidden rounded" style={{ width: 84, height: 10 }} aria-hidden="true" title="Minutes in WHOOP's zones 1 to 5">
      {parts.map((z, i) => z > 0 && <span key={i} style={{ width: `${(z / total) * 100}%`, background: colours[i], opacity: i === 3 ? 0.65 : 1 }} />)}
    </span>
  );
}

/* A session's heart rate as a line: the samples across it, with the hard zone shaded. */
function HeartTrace({ points, maxHr }) {
  if (!points || points.length < 2) return null;
  const W = 84, H = 30;
  const t0 = points[0][0], t1 = points.at(-1)[0];
  const lo = Math.min(...points.map(p => p[1]), maxHr ? maxHr * 0.5 : 60) - 5, hi = Math.max(...points.map(p => p[1]), maxHr ? maxHr * 0.85 : 120) + 5;
  const x = (t) => ((t - t0) / Math.max(1, t1 - t0)) * (W - 4) + 2;
  const y = (b) => H - 2 - ((b - lo) / Math.max(1, hi - lo)) * (H - 4);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="flex-none">
      {maxHr && <rect x="0" y="0" width={W} height={Math.max(0, y(maxHr * 0.8))} fill="var(--ember)" opacity="0.08" />}
      <polyline points={points.map(p => `${x(p[0])},${y(p[1])}`).join(" ")} fill="none" stroke="var(--ember)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function Readiness({ days, who, kind: main, several = false }) {
  const [all, setAll] = useState(false);
  const mainT = trackerOf(main);
  if (!days.length) return <p className="text-sm" style={muted}>Nothing yet: it comes once {who === "you" ? "your" : "their"} {mainT.device} has synced a night.</p>;
  const [first, ...rest] = days;
  /* Each morning is its own tracker's (several at once: another fills a gap), so its score is read in that one's terms. */
  const kind = first.tracker || main;
  const t = trackerOf(kind);
  const changes = several ? sourceChanges(days) : {};
  const shown = all ? rest : rest.slice(0, 6);
  /* A Fitbit has no score: the night's HRV leads, and the days before show theirs. */
  const scored = !!t.score;
  const big = scored ? first.score : first.hrv;
  return (
    <div data-oura-readiness="">
      <div className="flex items-end gap-3">
        <span className="text-3xl font-semibold tabular-nums leading-none" style={{ color: scored ? toneOf(first.label) : "var(--ink)" }}>{big ?? "—"}{scored && big != null ? t.unit : ""}</span>
        <span className="text-sm leading-tight">
          <span className="block font-medium" style={{ color: scored ? toneOf(first.label) : "var(--ink)" }}>{scored ? first.label || "No score" : "ms HRV"}</span>
          <span className="block text-xs" style={muted}>{scored ? t.score : "Last night"}, {dayWords(first.day)}{several && <From kind={kind} />}</span>
        </span>
      </div>
      <p className="text-sm mt-1.5">
        {kind === "oura" && (first.low.length ? <>Pulled down by {first.low.slice(0, 3).join(", ")}. </> : "Nothing pulling it down. ")}
        {kind === "oura"
          ? (first.sleepSeconds ? <span style={muted}>Slept {sleepWords(first.sleepSeconds)}{first.hrv ? `, HRV ${first.hrv} ms` : ""}{first.restingHr ? `, lowest heart rate ${first.restingHr}` : ""}.</span> : null)
          : <span style={muted}>{[first.sleepSeconds ? `Slept ${sleepWords(first.sleepSeconds)}` : "", scored && first.hrv != null ? `HRV ${first.hrv} ms` : "", first.restingHr != null ? `resting heart rate ${first.restingHr}` : ""].filter(Boolean).join(", ").replace(/^r/, "R")}.</span>}
      </p>
      {!scored && <p className="text-xs mt-1" style={muted}>A Fitbit gives no readiness score to other apps, so Coach shows the night: a lower HRV or a higher resting heart rate than usual can mean they need an easier day.</p>}
      {rest.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 mt-2" aria-label="The days before">
          {shown.map((d, i) => {
            const dk = d.tracker || main, dt = trackerOf(dk), ds = !!dt.score;
            /* A dashed mark where the source changed, so a jump there isn't read as progress ("Garmin from Jan 3").
               The first chip's own change is said by the one before it, so it is left out. */
            const newer = i === 0 ? first : shown[i - 1];
            const mark = changes[newer.day] && newer.day !== d.day ? changes[newer.day] : null;
            return (
              <React.Fragment key={d.day}>
                {mark && (
                  <li className="text-xs px-1.5 py-1 self-center" style={{ ...muted, borderLeft: "2px dashed var(--iron)" }} data-source-change={mark}>
                    {trackerOf(mark).name} from {new Date(`${newer.day}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </li>
                )}
                <li className="text-xs px-2 py-1 rounded-lg tabular-nums" title={`${dk === "oura" ? readinessLine(d) : ds ? `${scoreWords(dk, d.score)} · ${d.label}` : nightLine(d, sleepWords)}${several ? ` · from ${dt.name}` : ""}`}
                  style={{ background: "var(--ghost-fill)", color: "var(--ink)" }}>
                  <span style={muted}>{new Date(`${d.day}T00:00:00`).toLocaleDateString("en-US", { weekday: "short" })} </span>
                  <span className="font-semibold" style={{ color: ds ? toneOf(d.label) : "var(--ink)" }}>{(ds ? d.score : d.hrv) ?? "—"}</span>
                </li>
              </React.Fragment>
            );
          })}
          {!all && rest.length > 6 && <li><button type="button" className="cx-link text-xs px-1 py-1" onClick={() => setAll(true)}>All {rest.length + 1} days</button></li>}
        </ul>
      )}
    </div>
  );
}

function Sessions({ sessions, readiness, maxHr, who, kind, several = false }) {
  if (!sessions.length) return null;
  const t = trackerOf(kind);
  const byDay = new Map(readiness.map(r => [r.day, r]));
  return (
    <div data-oura-sessions="">
      <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-1"><HeartPulse size={15} aria-hidden="true" style={{ color: "var(--ember)" }} /> Heart rate in {who === "you" ? "your" : "their"} sessions</h4>
      <ul>
        {sessions.map(s => {
          const r = byDay.get(s.day);
          return (
            <li key={s.key} className="flex items-center gap-3 py-2 border-t" style={{ borderColor: "var(--iron-line)" }} data-oura-session="">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{dayWords(s.day)}, {timeOf(s.start)}</span>
                {s.label !== "Session" && <span className="block text-xs" style={muted}>{s.label}</span>}
                {/* The tracker's workout matched to it by time (Glenn, 2 Jan 2027). */}
                {s.workout && <span className="block text-xs" style={muted} data-session-workout="">{trackerOf(s.workout.tracker || kind).name}: {workoutLine(s.workout)}{s.workout.also?.length ? ` · also on ${s.workout.also.map(k => trackerOf(k).name).join(" and ")}` : ""}</span>}
                <span className="block text-sm tabular-nums">{s.heart ? <>{heartLine(s.heart)}{s.heart.strain != null ? ` · strain ${s.heart.strain}` : ""}{several && <From kind={s.heartFrom} />}</> : <span style={muted}>{kind === "whoop" ? "WHOOP didn't record it as a workout." : `The ${t.device} hasn't sent heart rate for it.`}</span>}</span>
                {r && r.score != null && <span className="block text-xs" style={{ color: toneOf(r.label) }}>{scoreWords(r.tracker || kind, r.score)} that morning</span>}
              </span>
              {(s.heartFrom || kind) === "whoop" ? <ZoneBar zones={s.heart?.zones} /> : <HeartTrace points={s.points} maxHr={maxHr} />}
            </li>
          );
        })}
      </ul>
      <p className="text-xs mt-1" style={muted}>
        {kind === "whoop"
          ? `WHOOP gives a session's heart rate when it recorded it as a workout (start Weightlifting or Strength Trainer on WHOOP to be sure). Hard is its zones 4 and 5: 80% of ${maxHr ? `${maxHr}, ` : ""}${who === "you" ? "your" : "their"} maximum, and up.`
          : <>{kind === "fitbit" ? "A Fitbit keeps a heart rate every few seconds. " : kind === "garmin" ? "A Garmin watch keeps a heart rate every 15 seconds; it reaches Coach when the watch syncs. " : "Oura keeps a heart rate about every five minutes. "}{maxHr ? `Hard is ${Math.round(maxHr * 0.8)} and up: 80% of ${maxHr}, 220 less ${who === "you" ? "your" : "their"} age.` : "Add a birthday to see the minutes spent hard."}</>}
      </p>
    </div>
  );
}

/* "Strength training · 53 min · moderate · 286 cal". */
const workoutLine = (w, extra = []) => [w.activity, w.minutes ? `${w.minutes} min` : "", w.intensity, ...extra, w.calories ? `${w.calories} cal` : ""].filter(Boolean).join(" · ");


function Workouts({ workouts: every, units, who, kind, onLogIt, several = false }) {
  const [all, setAll] = useState(false);
  /* One matched to a session shows on it, not here (Glenn, 2 Jan 2027). */
  const workouts = every.filter(w => !w.sessionKey);
  if (!workouts.length) return null;
  const shown = all ? workouts : workouts.slice(0, 5);
  const dist = (m) => (units === "metric" ? (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`) : (m >= 1609 ? `${(m / 1609.34).toFixed(1)} mi` : `${Math.round(m * 1.0936)} yd`));
  return (
    <div data-oura-workouts="">
      <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-1"><Activity size={15} aria-hidden="true" style={{ color: "var(--accent)" }} /> {who === "you" ? "Your" : "Their"} own workouts{several ? "" : `, by ${trackerOf(kind).by}`}</h4>
      <ul>
        {shown.map(w => (
          <li key={w.id} className="py-1.5 border-t text-sm" style={{ borderColor: "var(--iron-line)" }}>
            <span className="font-medium">{w.activity}</span>{w.label ? <span style={muted}> · {w.label}</span> : null}
            {several && <From kind={w.tracker} />}
            {/* The same workout recorded by two: shown once (Glenn, 2 Jan 2027), never counted twice. */}
            {w.also?.length > 0 && <span className="text-xs" style={muted} data-also=""> · also on {w.also.map(k => trackerOf(k).name).join(" and ")}</span>}
            <span className="block text-xs" style={muted}>
              {[dayWords(w.day), w.minutes ? `${w.minutes} min` : "", w.intensity, w.distanceM ? dist(w.distanceM) : "", w.calories ? `${w.calories} cal` : ""].filter(Boolean).join(" · ")}
            </span>
            {/* Logged in Coach with its day and times (Glenn, 2 Jan 2027: "Build it, with Log it as a session"). */}
            {onLogIt && w.start && w.end && (
              <button type="button" className="cx-link text-xs mt-0.5" onClick={() => onLogIt(w)} data-log-it="">
                <NotebookPen size={13} aria-hidden="true" /> Log it as a session
              </button>
            )}
          </li>
        ))}
      </ul>
      {!all && workouts.length > 5 && <button type="button" className="cx-link text-sm mt-1" onClick={() => setAll(true)}>All {workouts.length} in the last 30 days</button>}
    </div>
  );
}

/** Everything read from their tracker. `who` is "you" on /me. */
export function OuraView({ data, who = "them", onLogIt = null }) {
  const kind = data.tracker || "oura";
  const name = trackerOf(kind).name;
  const several = (data.trackers || []).length > 1;
  const work = data.workoutsFrom || kind;
  if (data.membership === false) return <p className="text-sm" style={{ color: "var(--amber)" }}>{name} won&apos;t share the data: {who === "you" ? "your" : "their"} {name} membership has ended. It comes back once it is renewed.</p>;
  if (data.ouraDown) return <p className="text-sm" style={muted}>{name} couldn&apos;t be asked just now. Try again in a minute.</p>;
  return (
    <div className="grid gap-4">
      <Readiness days={data.readiness || []} who={who} kind={data.morningsFrom || kind} several={several} />
      <Sessions sessions={data.sessions || []} readiness={data.readiness || []} maxHr={data.maxHr} who={who} kind={work} several={several} />
      <Workouts workouts={data.workouts || []} units={data.units} who={who} kind={work} onLogIt={onLogIt} several={several} />
    </div>
  );
}
