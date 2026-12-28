import React, { useEffect, useState } from "react";
import { ChevronRight, Dumbbell } from "lucide-react";
import { apiRequest } from "../lib/api";
import { todayIso } from "../lib/date";
import { DialogShell } from "../chrome/DialogShell";
import { exercisesOf, setWords, dayWords, SHOWN } from "../lib/session-numbers";

/**
 * Session numbers · from Studio, on the client's Tests tab under Fitness tests: what Studio's trainers wrote on this
 * client's Studio sessions, one row an exercise, the one done most recently first, and Studio's **new bests** (its
 * Run 38, I-7; Coach shows them as given, src/lib/session-numbers.js). Read only: numbers are written in Studio, on the
 * session. Left out when there are none; when Studio can't be asked, it says so and nothing else on the client fails.
 *
 * Studio's /me Progress is the template (its src/public/MyProgress.jsx): the figure, "▲ 25 lb since Oct 1", the line
 * of each day's best with a gold ring on the new best, and the New best tag. In Coach's look tokens only (the accent
 * for the line, Studio's magenta for a new best: Glenn, 28 Dec 2026, "Studio's magenta"), so every theme, dark, reduced colour and high contrast follow.
 */

const muted = { color: "var(--iron)" };

function NewBestTag() {
  return (
    <span className="text-xs font-semibold px-2 rounded-full border whitespace-nowrap" data-new-best=""
      style={{ color: "var(--studio)", background: "var(--studio-soft)", borderColor: "var(--studio)" }}>New best</span>
  );
}

/* Each day's best as a little line, the newest point bigger; the new best's point ringed in gold. */
function Line({ points, ringed, label }) {
  if (points.length < 2) return null;
  const W = 96, H = 34, P = 5;
  const t0 = Date.parse(points[0].day), t1 = Date.parse(points[points.length - 1].day);
  const vs = points.map(p => p.best.value), lo = Math.min(...vs), hi = Math.max(...vs);
  const x = (p) => P + ((Date.parse(p.day) - t0) / Math.max(1, t1 - t0)) * (W - 2 * P);
  const y = (p) => (hi === lo ? H / 2 : H - P - ((p.best.value - lo) / (hi - lo)) * (H - 2 * P));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="flex-none" role="img" aria-label={label}>
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={points.map(p => `${x(p)},${y(p)}`).join(" ")} />
      {points.map((p, i) => <circle key={p.day} cx={x(p)} cy={y(p)} r={i === points.length - 1 ? 3.2 : 2.2} fill="var(--accent)" />)}
      {points.filter(p => p.day === ringed).map(p => <circle key="ring" cx={x(p)} cy={y(p)} r="5.5" fill="none" stroke="var(--studio)" strokeWidth="2" data-best-ring="" />)}
    </svg>
  );
}

function Row({ e, units, today }) {
  const gold = !!e.best;
  const first = e.line[0], last = e.line[e.line.length - 1];
  return (
    <li className="rounded-lg p-2.5 mt-2 flex items-center gap-3" data-numbers-row="" data-gold={gold ? "" : undefined}
      style={gold ? { background: "var(--studio-soft)", boxShadow: "inset 3px 0 0 var(--studio)" } : { background: "var(--ghost-fill)" }}>
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-medium truncate">{e.name}</span>
        <span className="flex items-center gap-2 flex-wrap">
          <span className="text-base font-semibold">{setWords(e.shown.set, units)}</span>
          {gold && <NewBestTag />}
        </span>
        <span className="block text-xs" style={muted}>
          {dayWords(e.shown.day, today)}
          {e.since && <> · <span style={{ color: e.since.up ? "var(--accent)" : "var(--iron)" }} className="font-medium">{e.since.up ? "▲" : "▼"} {e.since.words}</span> since {dayWords(e.since.day, today)}</>}
          {!e.since && e.firstTime && <> · the first time</>}
        </span>
        {gold && <span className="block text-xs" style={{ color: "var(--studio)" }}>was {setWords(e.best.was.set, units)} on {dayWords(e.best.was.day, today)}</span>}
      </div>
      <Line points={e.line} ringed={e.best?.day || null}
        label={`From ${setWords(first.top, units)} on ${dayWords(first.day, today)} to ${setWords(last.top, units)} on ${dayWords(last.day, today)}`} />
    </li>
  );
}

export function SessionNumbers({ client, onSignedOut }) {
  const [data, setData] = useState(null);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/clients/${encodeURIComponent(client.id)}/session-numbers`)
      .then(d => { if (alive) setData(d); })
      .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); else setData({ numbers: [], bests: [], studioDown: !err.status || err.status >= 500 }); });
    return () => { alive = false; };
  }, [client.id, onSignedOut]);
  if (!data) return null;
  const today = todayIso(), units = data.units || "imperial";
  const list = exercisesOf(data, { units, today });
  if (!list.length && !data.studioDown) return null;

  return (
    <section className="mt-5 pt-3 border-t" style={{ borderColor: "var(--iron-line)" }} data-session-numbers="">
      <div className="flex items-center gap-2">
        <Dumbbell size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <h3 className="text-sm font-semibold">Session numbers <span className="font-normal" style={muted}>· from Studio</span></h3>
      </div>
      {data.studioDown ? (
        <p className="text-sm mt-1" style={muted} role="status">Session numbers from Trainability Studio couldn&apos;t be read just now. Try again in a minute.</p>
      ) : (
        <>
          <ul>{list.slice(0, SHOWN).map(e => <Row key={e.key} e={e} units={units} today={today} />)}</ul>
          {list.length > SHOWN && (
            <button type="button" className="cx-link text-sm mt-2 inline-flex items-center gap-0.5" onClick={() => setAll(true)} data-numbers-all="">
              All {list.length} exercises <ChevronRight size={15} aria-hidden="true" />
            </button>
          )}
          <p className="text-xs mt-2" style={muted}>Written on their Studio sessions. Read only here.</p>
        </>
      )}
      {all && (
        <DialogShell title={client.firstName ? `${client.firstName}'s session numbers` : "Session numbers"} onClose={() => setAll(false)} footer={
          <div className="cx-btn-share"><button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={() => setAll(false)}>Done</button></div>
        }>
          <p className="text-xs" style={muted}>From their Trainability Studio sessions, the most recent first. Read only here.</p>
          <ul>{list.map(e => <Row key={e.key} e={e} units={units} today={today} />)}</ul>
        </DialogShell>
      )}
    </section>
  );
}
