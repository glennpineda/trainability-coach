import React, { useState } from "react";
import { Activity, HeartPulse, Moon } from "lucide-react";
import { sleepWords, heartLine, readinessLine } from "../lib/oura";

/**
 * A client's Oura ring as Coach shows it (server/oura.js; Glenn, 28 Dec 2026: "All three"): readiness each morning,
 * their sessions' heart rate, and their own workouts. The trainer's view on the client's record (OuraSection.jsx)
 * and the client's own on /me use the same parts.
 */
const muted = { color: "var(--iron)" };
export const dayWords = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/* Oura's words, in Coach's colours: Optimal and Good the accent, Fair amber, Pay attention ember. */
export const toneOf = (label) => (label === "Pay attention" ? "var(--ember)" : label === "Fair" ? "var(--amber)" : "var(--accent)");

/** What they agree to, said before they go to Oura's page. */
export function OuraConsent({ trainer = "your trainer", self = false }) {
  return (
    <p className="text-sm" style={muted} data-oura-consent="">
      Coach will read your daily readiness and sleep, your heart rate, and the workouts your ring records,
      {self ? " so you see how ready you are before you train and how hard you worked. Only you see it."
        : ` so ${trainer} can see how ready you are before a session and how hard you worked in it. Every trainer you train with sees it, in Trainability Coach and Trainability Studio.`}
      {" "}Coach keeps only the key Oura gives it, never your data; disconnect at any time and the key is deleted.
    </p>
  );
}

/** "Readiness 80 · Good", small, for a list row. */
export function ReadinessChip({ r }) {
  if (!r || r.score == null) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: toneOf(r.label) }} data-readiness-chip="" title={readinessLine(r)}>
      <Moon size={12} aria-hidden="true" /> Readiness {r.score}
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

function Readiness({ days, who }) {
  const [all, setAll] = useState(false);
  if (!days.length) return <p className="text-sm" style={muted}>No readiness yet: it comes once {who === "you" ? "your" : "their"} ring has synced a night.</p>;
  const [first, ...rest] = days;
  const shown = all ? rest : rest.slice(0, 6);
  return (
    <div data-oura-readiness="">
      <div className="flex items-end gap-3">
        <span className="text-3xl font-semibold tabular-nums leading-none" style={{ color: toneOf(first.label) }}>{first.score ?? "—"}</span>
        <span className="text-sm leading-tight">
          <span className="block font-medium" style={{ color: toneOf(first.label) }}>{first.label || "No score"}</span>
          <span className="block text-xs" style={muted}>Readiness, {dayWords(first.day)}</span>
        </span>
      </div>
      <p className="text-sm mt-1.5">
        {first.low.length ? <>Pulled down by {first.low.slice(0, 3).join(", ")}. </> : "Nothing pulling it down. "}
        {first.sleepSeconds ? <span style={muted}>Slept {sleepWords(first.sleepSeconds)}{first.hrv ? `, HRV ${first.hrv} ms` : ""}{first.restingHr ? `, lowest heart rate ${first.restingHr}` : ""}.</span> : null}
      </p>
      {rest.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 mt-2" aria-label="The days before">
          {shown.map(d => (
            <li key={d.day} className="text-xs px-2 py-1 rounded-lg tabular-nums" title={readinessLine(d)}
              style={{ background: "var(--ghost-fill)", color: "var(--ink)" }}>
              <span style={muted}>{new Date(`${d.day}T00:00:00`).toLocaleDateString("en-US", { weekday: "short" })} </span>
              <span className="font-semibold" style={{ color: toneOf(d.label) }}>{d.score ?? "—"}</span>
            </li>
          ))}
          {!all && rest.length > 6 && <li><button type="button" className="cx-link text-xs px-1 py-1" onClick={() => setAll(true)}>All {rest.length + 1} days</button></li>}
        </ul>
      )}
    </div>
  );
}

function Sessions({ sessions, readiness, maxHr, who }) {
  if (!sessions.length) return null;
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
                <span className="block text-sm tabular-nums">{s.heart ? heartLine(s.heart) : <span style={muted}>The ring hasn&apos;t sent heart rate for it.</span>}</span>
                {r && r.score != null && <span className="block text-xs" style={{ color: toneOf(r.label) }}>Readiness {r.score} that morning</span>}
              </span>
              <HeartTrace points={s.points} maxHr={maxHr} />
            </li>
          );
        })}
      </ul>
      <p className="text-xs mt-1" style={muted}>
        Oura keeps a heart rate about every five minutes. {maxHr ? `Hard is ${Math.round(maxHr * 0.8)} and up: 80% of ${maxHr}, 220 less ${who === "you" ? "your" : "their"} age.` : "Add a birthday to see the minutes spent hard."}
      </p>
    </div>
  );
}

function Workouts({ workouts, units, who }) {
  const [all, setAll] = useState(false);
  if (!workouts.length) return null;
  const shown = all ? workouts : workouts.slice(0, 5);
  const dist = (m) => (units === "metric" ? (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`) : (m >= 1609 ? `${(m / 1609.34).toFixed(1)} mi` : `${Math.round(m * 1.0936)} yd`));
  return (
    <div data-oura-workouts="">
      <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-1"><Activity size={15} aria-hidden="true" style={{ color: "var(--accent)" }} /> {who === "you" ? "Your" : "Their"} own workouts, by the ring</h4>
      <ul>
        {shown.map(w => (
          <li key={w.id} className="py-1.5 border-t text-sm" style={{ borderColor: "var(--iron-line)" }}>
            <span className="font-medium">{w.activity}</span>{w.label ? <span style={muted}> · {w.label}</span> : null}
            <span className="block text-xs" style={muted}>
              {[dayWords(w.day), w.minutes ? `${w.minutes} min` : "", w.intensity, w.distanceM ? dist(w.distanceM) : "", w.calories ? `${w.calories} cal` : ""].filter(Boolean).join(" · ")}
            </span>
          </li>
        ))}
      </ul>
      {!all && workouts.length > 5 && <button type="button" className="cx-link text-sm mt-1" onClick={() => setAll(true)}>All {workouts.length} in the last 30 days</button>}
    </div>
  );
}

/** Everything read from the ring. `who` is "you" on /me. */
export function OuraView({ data, who = "them" }) {
  if (data.membership === false) return <p className="text-sm" style={{ color: "var(--amber)" }}>Oura won&apos;t share the data: {who === "you" ? "your" : "their"} Oura membership has ended. It comes back once it is renewed.</p>;
  if (data.ouraDown) return <p className="text-sm" style={muted}>Oura couldn&apos;t be asked just now. Try again in a minute.</p>;
  return (
    <div className="grid gap-4">
      <Readiness days={data.readiness || []} who={who} />
      <Sessions sessions={data.sessions || []} readiness={data.readiness || []} maxHr={data.maxHr} who={who} />
      <Workouts workouts={data.workouts || []} units={data.units} who={who} />
    </div>
  );
}
