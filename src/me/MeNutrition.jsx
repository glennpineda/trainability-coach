/**
 * The client's own nutrition on their page (server/nutrition.js; Glenn, 29 Dec 2026, of the mock-ups: "Build it"):
 * today's habits to tick, their streak, the daily targets their trainer set with the trainer's note, and how the last
 * seven days went. Their day is their device's date. Nothing shows until the trainer has set targets or a habit.
 */
import React, { useEffect, useState } from "react";
import { Check, Flame } from "lucide-react";
import { apiRequest } from "../lib/api";
import { todayIso } from "../lib/date";
import { TargetTiles } from "../clients/Nutrition";

const muted = { color: "var(--iron)" };

export function MeNutrition({ trainerName, onSignedOut, empty = null }) {
  const [n, setN] = useState(null);
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/me/nutrition?today=${todayIso()}`).then(o => alive && setN(o)).catch(err => { if (err.status === 401) onSignedOut?.(); });
    return () => { alive = false; };
  }, [onSignedOut]);
  if (!n) return null;
  if (!n.targets && !n.habits.length) return empty;
  const today = n.habits.filter(h => h.dueToday);
  const ticked = (h) => h.week.find(d => d.day === n.today)?.kept;
  const tick = async (h) => {
    const on = !ticked(h);
    setBusy(h.key); setProblem("");
    /* At once on the screen; put back if it couldn't be saved. */
    setN(s => ({ ...s, habits: s.habits.map(x => (x.key === h.key ? { ...x, week: x.week.map(d => (d.day === s.today ? { ...d, kept: on } : d)) } : x)) }));
    try { setN(await apiRequest("POST", `/me/habits/${h.key}/tick`, { day: n.today, on })); }
    catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setProblem(err.message);
      setN(s => ({ ...s, habits: s.habits.map(x => (x.key === h.key ? { ...x, week: x.week.map(d => (d.day === s.today ? { ...d, kept: !on } : d)) } : x)) }));
    } finally { setBusy(null); }
  };
  const best = Math.max(0, ...n.habits.map(h => h.streak));
  const keptToday = today.filter(ticked).length;
  const trainerFirst = trainerName ? trainerName.split(" ")[0] : "";
  return (
    <>
      {n.habits.length > 0 && (
        <section className="cx-card p-4 sm:p-5" data-me-habits="" style={{ scrollMarginTop: "calc(76px + env(safe-area-inset-top))" }}>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold text-lg">Today's habits</h2>
            {best >= 2 && <span className="text-sm inline-flex items-center gap-1" style={{ color: "var(--moss)" }}><Flame size={15} aria-hidden="true" /> {best}-day streak</span>}
          </div>
          {today.length === 0 ? <p className="text-sm mt-1" style={muted}>Nothing to tick today.</p> : (
            <ul className="mt-1">
              {today.map(h => {
                const on = !!ticked(h);
                return (
                  <li key={h.key} className="cx-nut-habit">
                    <button type="button" role="checkbox" aria-checked={on} disabled={busy === h.key} onClick={() => tick(h)} className="flex items-center gap-3 flex-1 text-left py-0.5" data-tick={h.name}>
                      <span className={`cx-nut-tick${on ? " cx-nut-tick-on" : ""}`} aria-hidden="true">{on && <Check size={17} strokeWidth={3} />}</span>
                      <span>{h.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {today.length > 0 && <p className="text-xs mt-1" style={muted}>{keptToday} of {today.length} today · tick them any time before midnight</p>}
          {n.week.due > 0 && (
            <div className="mt-3">
              <div className="text-sm mb-1.5">Last 7 days: {n.week.kept} of {n.week.due} kept</div>
              <div className="cx-nut-bar" aria-hidden="true"><i style={{ width: `${Math.round((n.week.kept / n.week.due) * 100)}%` }} /></div>
            </div>
          )}
          {problem && <p className="text-sm mt-2" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
        </section>
      )}
      {n.targets && (
        <section className="cx-card p-4 sm:p-5" data-me-targets="">
          <h2 className="font-semibold text-lg">Your daily targets</h2>
          <TargetTiles t={n.targets} units={n.units} />
          {n.targets.note && <p className="text-sm mt-2 cx-wrap">“{n.targets.note}”{trainerFirst && <span style={muted}> — {trainerFirst}</span>}</p>}
          <p className="text-xs mt-2" style={muted}>A guide from {trainerFirst || "your trainer"}, not a diet. Ask them if anything doesn't suit you.</p>
        </section>
      )}
    </>
  );
}
