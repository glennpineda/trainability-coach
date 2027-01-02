import React, { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { apiRequest } from "../lib/api";
import { Select } from "../chrome/Picker";
import { longDate } from "./format";
import { DAYS, ENERGY, SLEEP, WEEK } from "../lib/checkin";

/**
 * A client's weekly check-in on their Details (src/lib/checkin.js; Ideas scout, 2 Jan 2027, idea 3): the switch,
 * "Ask {first} how their week went", the day, and their last check-ins, each session's soreness as they said it.
 */
const muted = { color: "var(--iron)" };
const word = (list, k) => list.find(([x]) => x === k)?.[1] || "";

export function WeeklyCheckin({ client: c, onSignedOut }) {
  const [d, setD] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = c.firstName || "them";
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/clients/${c.id}/checkin`).then(r => { if (alive) setD(r); })
      .catch(err => { if (alive && err.status === 401) onSignedOut?.(); if (alive) setD(null); });
    return () => { alive = false; };
  }, [c.id, onSignedOut]);
  if (d === undefined || d === null) return null;
  const plan = d.plan || { on: false, weekday: 0, stoppedAt: null };
  const on = plan.on && !plan.stoppedAt;

  async function save(change) {
    setBusy(true); setError("");
    try { setD(await apiRequest("PUT", `/clients/${c.id}/checkin`, { on: plan.on && !plan.stoppedAt, weekday: plan.weekday, ...change })); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.status ? err.message : "No connection. Try again when it's back."); }
    finally { setBusy(false); }
  }

  return (
    <div className="sm:col-span-2 mt-2 pt-3 border-t grid gap-2" style={{ borderColor: "var(--iron-line)" }} data-weekly-checkin="">
      <div className="flex items-center gap-2">
        <CalendarCheck size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <span className="text-sm font-semibold">Weekly check-in</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" role="switch" aria-checked={on} disabled={busy} className="flex items-center gap-2.5 text-sm text-left" onClick={() => save({ on: !on })} data-checkin-switch="">
          <span className={`cx-switch${on ? " cx-switch-on" : ""}`} aria-hidden="true" />
          <span>Ask {first} how their week went</span>
        </button>
        {on && (
          <label className="flex items-center gap-2 text-sm">
            <span style={muted}>Each</span>
            <Select className="cx-input text-sm" aria-label="The day to ask" value={String(plan.weekday)} disabled={busy} onChange={(e) => save({ weekday: Number(e.target.value) })}>
              {DAYS.map((n, i) => <option key={n} value={String(i)}>{n}</option>)}
            </Select>
          </label>
        )}
      </div>
      <p className="text-sm" style={muted}>
        {plan.stoppedAt ? `${first} stopped these on ${longDate(plan.stoppedAt.slice(0, 10), true)}. Turn it on to ask them again.`
          : on ? `On ${DAYS[plan.weekday]}s their page asks about their sessions that week, energy, sleep and the week overall. Nothing is asked that a session already answered. Only you see it.`
          : "A few taps at the top of their page once a week: how sore each session left them, energy, sleep, and the week overall."}
      </p>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {d.recent.length > 0 && (
        <div className="grid gap-2" data-checkin-recent="">
          {d.recent.map(r => (
            <div key={r.weekOf} className="rounded-lg p-2.5 text-sm grid gap-1" style={{ background: "var(--ghost-fill)" }}>
              <span className="text-xs font-medium" style={muted}>Week to {longDate(r.weekOf, true)}</span>
              {r.skipped ? <span style={muted}>Skipped</span> : (
                <>
                  <span>The week: {word(WEEK, r.answers?.week)}{r.answers?.energy ? ` · Energy ${word(ENERGY, r.answers.energy).toLowerCase()}` : ""}{r.answers?.sleep ? ` · Sleep ${word(SLEEP, r.answers.sleep).toLowerCase()}` : ""}</span>
                  {r.lines.map(l => <span key={l}>{l}</span>)}
                  {r.answers?.note && <span className="cx-wrap">"{r.answers.note}"</span>}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
