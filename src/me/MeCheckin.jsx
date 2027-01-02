import React, { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { apiRequest } from "../lib/api";
import { SORE, ENERGY, SLEEP, WEEK, DAYS, MAX_NOTE, shortDay, exampleFor, weekdayOf } from "../lib/checkin";

/**
 * A client's weekly check-in on /me (src/lib/checkin.js; Ideas scout, 2 Jan 2027, idea 3): **Your week** at the top
 * of their page on the day their trainer picked, until they send it or skip it. Each session they logged that week,
 * "The days after, were you sore?", and Where?; a day of their program not logged, with Log it now; energy and sleep
 * unless a session already asked; the week overall; Anything else. Only their trainer sees it; they can stop it.
 */
const muted = { color: "var(--iron)" };

function Pick({ options, value, onChange, many = false, label, inset = false }) {
  const on = (k) => (many ? (value || []).includes(k) : value === k);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map(([k, words]) => (
        <button key={k} type="button" aria-pressed={on(k)} className="px-3.5 py-2 rounded-full text-sm"
          style={on(k) ? { background: "var(--fill-cerulean)", color: "#fff", border: "1px solid transparent" }
            : { background: inset ? "transparent" : "var(--ghost-fill)", color: "var(--ink)", border: `1px solid ${inset ? "var(--iron-line)" : "transparent"}` }}
          onClick={() => onChange(many ? (on(k) ? value.filter(x => x !== k) : [...(value || []), k]) : (on(k) ? null : k))}>{words}</button>
      ))}
    </div>
  );
}

export function MeCheckin({ checkin: w, programs, onLog, onDone, onSignedOut }) {
  const [sore, setSore] = useState({});
  const [energy, setEnergy] = useState(null);
  const [sleep, setSleep] = useState(null);
  const [week, setWeek] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [stopping, setStopping] = useState(false);
  const who = w.trainerName || "Your trainer";
  const first = who.split(/\s+/)[0];
  const today = weekdayOf(w.to) === new Date().getDay();
  const setOne = (id, change) => setSore(s => ({ ...s, [id]: { ...(s[id] || {}), ...change } }));

  async function go(path, body, key) {
    setBusy(key); setProblem("");
    try { onDone(await apiRequest("POST", path, body), key); }
    catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setProblem(err.status ? err.message || "That didn't send. Try again." : "No connection. Your answers are still here: try again when it's back.");
    } finally { setBusy(""); }
  }
  const send = (e) => { e.preventDefault(); if (!week) { setProblem("Say how the week went overall."); return; } go("/me/checkin", { sore, energy, sleep, week, note }, "send"); };
  const dayOfProgram = (dayId) => { for (const p of programs || []) { const d = p.days?.find(x => x.id === dayId); if (d) return { p, d }; } return null; };
  const q = (title, children, extra) => (
    <div className="grid gap-2" {...extra}><span className="text-sm font-medium" style={{ color: "var(--ink)" }}>{title}</span>{children}</div>
  );

  return (
    <form className="cx-card p-4 sm:p-5 grid gap-4" onSubmit={send} data-me-checkin="">
      <div className="flex items-start gap-3">
        <CalendarCheck size={24} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
        <div className="min-w-0">
          <h2 className="cx-display text-lg">Your week</h2>
          <p className="text-sm" style={muted}>{who} asks each {DAYS[w.day]} how your week went{today ? "" : `: the week to ${shortDay(w.to)}`}. Only {first} sees your answers. Skip a week, or stop these, whenever you like.</p>
        </div>
      </div>

      {(w.sessions.length > 0 || w.notLogged.length > 0) && (
        <div className="grid gap-2" data-checkin-sessions="">
          <span className="text-sm font-medium">Your sessions this week</span>
          {w.sessions.map(s => (
            <div key={s.logId} className="rounded-xl p-3 grid gap-2" style={{ background: "var(--ghost-fill)" }} data-checkin-session="">
              <span className="text-sm font-medium">{s.dayName}, {shortDay(s.doneOn)}</span>
              {s.fromNext ? (
                <span className="text-sm" style={muted}>You said how sore you were when you came in on {DAYS[weekdayOf(s.fromNext.on)]}.</span>
              ) : (
                <>
                  <span className="text-sm" style={muted}>The days after, were you sore?</span>
                  <Pick inset label={`${s.dayName}: sore`} options={SORE} value={sore[s.logId]?.sore || null} onChange={(v) => setOne(s.logId, { sore: v, ...(v === "no" || !v ? { where: [] } : {}) })} />
                  {["little", "very"].includes(sore[s.logId]?.sore) && s.where.length > 0 && (
                    <>
                      <span className="text-sm" style={muted}>Where?</span>
                      <Pick inset label={`${s.dayName}: where`} many options={s.where.map(x => [x, x])} value={sore[s.logId]?.where || []} onChange={(v) => setOne(s.logId, { where: v })} />
                    </>
                  )}
                </>
              )}
            </div>
          ))}
          {w.notLogged.map(d => {
            const found = dayOfProgram(d.dayId);
            return (
              <div key={d.dayId} className="rounded-xl px-3 py-2.5 flex items-center justify-between gap-3" style={{ border: "1px dashed var(--iron-line)" }} data-checkin-not-logged="">
                <span className="text-sm min-w-0"><span className="font-medium">{d.dayName}</span><span style={muted}> · not logged</span></span>
                {found && <button type="button" className="cx-link text-sm flex-none" onClick={() => onLog(found.p, found.d)} data-checkin-log-now="">Log it now</button>}
              </div>
            );
          })}
        </div>
      )}

      {w.askEnergy && q("Energy", <Pick label="Energy" options={ENERGY} value={energy} onChange={setEnergy} />, { "data-checkin-energy": "" })}
      {w.askSleep && q("Sleep", <Pick label="Sleep" options={SLEEP} value={sleep} onChange={setSleep} />, { "data-checkin-sleep": "" })}
      {q("The week overall", <Pick label="The week overall" options={WEEK} value={week} onChange={setWeek} />, { "data-checkin-week": "" })}
      {q("Anything else?", <textarea className="cx-input w-full" rows={2} maxLength={MAX_NOTE} aria-label="Anything else" placeholder={exampleFor(w, sore)} value={note} onChange={(e) => setNote(e.target.value)} />)}

      {problem && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
      <div className="grid gap-2">
        <button type="submit" className="cx-btn-primary py-3 text-base" disabled={!!busy} aria-busy={busy === "send"} data-checkin-send="">{busy === "send" ? "Sending…" : `Send to ${first}`}</button>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <button type="button" className="cx-quiet text-sm py-1" disabled={!!busy} onClick={() => go("/me/checkin", { skip: true }, "skip")} data-checkin-skip="">{busy === "skip" ? "Skipping…" : "Skip this week"}</button>
          {!stopping && <button type="button" className="cx-quiet text-sm py-1" onClick={() => setStopping(true)} data-checkin-stop="">Stop these</button>}
        </div>
        {stopping && (
          <div className="rounded-lg p-3 grid gap-2 text-sm" style={{ background: "var(--ghost-fill)" }} data-checkin-stop-ask="">
            <span>Stop the weekly check-ins? {first} is told they're off, and can ask you again.</span>
            <div className="flex gap-3">
              <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" disabled={!!busy} onClick={() => go("/me/checkin/stop", {}, "stop")}>{busy === "stop" ? "Stopping…" : "Stop them"}</button>
              <button type="button" className="cx-quiet text-sm px-2" onClick={() => setStopping(false)}>Keep them</button>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
