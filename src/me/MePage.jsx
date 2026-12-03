import React, { useEffect, useState } from "react";
import { History, KeyRound, LogOut, NotebookPen, Trash2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { HexBackdrop } from "../auth/HexBackdrop";
import { DriftingHexes } from "../chrome/DriftingHexes";
import { CoachLockup } from "../auth/CoachLockup";
import { CoachWordmark } from "../chrome/CoachWordmark";
import { useScheme } from "../hooks/useScheme";
import badgeMark from "../assets/coach-badge-light.svg";
import badgeMarkDark from "../assets/coach-badge-dark.svg";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { Toast } from "../chrome/Toast";
import { LogSession } from "../programs/LogSession";
import { labelsFor } from "../programs/Designer";
import { convertText } from "../lib/units";
import { weightText } from "../lib/one-rm";
import { techniqueText } from "../lib/techniques";
import { entryText, painText, changeText } from "../lib/workout-log";

/**
 * A client's own page in Coach, /me (workout logging, phase 3; Glenn, 3 Dec
 * 2026: "Both together", codes by "Text and email", the log "The same as the
 * trainer"). For a client a Coach trainer keeps (server/client-portal.js):
 * signing in with a code, as Studio's /me (its src/auth/CodeSignIn.jsx, the
 * same steps and words); then their trainer's programs, day by day, each day
 * with **Log this session** (the trainer's log form, said to them); and their
 * sessions, any they logged with a bin. A client a Trainability trainer
 * trains has Studio's /me.
 */
const clientLoad = (e, units) => (e.loadKg ? weightText(e.loadKg, units) : convertText(e.load, units));
const muted = { color: "var(--iron)" };
const dayText = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/* The address a link carries as #email=…, as Studio's welcome link does: in the fragment, so it never reaches a server. */
function linkedEmail() {
  try {
    const got = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("email");
    return got && /^\S+@\S+\.\S+$/.test(got.trim()) ? got.trim() : "";
  } catch { return ""; }
}

function Frame({ children }) {
  return (
    <div className="min-h-dvh flex justify-center items-center p-4 relative overflow-hidden" style={{ background: "var(--ground)" }}>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}><DriftingHexes bodyShare={1.3} /></div>
      <HexBackdrop />
      <div className="w-full max-w-sm relative z-10">
        <div className="cx-card p-7" style={{ borderRadius: 20, boxShadow: "0 18px 50px rgba(0,0,0,0.35)" }}>
          <div className="flex flex-col items-center mb-6"><CoachLockup style={{ width: 150, height: "auto" }} /></div>
          {children}
        </div>
      </div>
    </div>
  );
}

const Problem = ({ children }) => (children ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{children}</p> : null);

/** Studio's CodeSignIn, in Coach's look: ask by email or by text, then the code. */
function CodeSignIn({ onIn }) {
  const [email, setEmail] = useState(linkedEmail);
  const [sentBy, setSentBy] = useState(null); // null | "email" | "text" | "have"
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const ready = /^\S+@\S+\.\S+$/.test(email.trim());

  async function send(channel) {
    setBusy(true); setProblem("");
    try { await apiRequest("POST", "/me/code", { email: email.trim(), channel }); setSentBy(channel); setCode(""); }
    catch (err) { setProblem(err.message); }
    finally { setBusy(false); }
  }
  async function verify(e) {
    e?.preventDefault();
    setBusy(true); setProblem("");
    try {
      const out = await apiRequest("POST", "/me/verify", { email: email.trim(), code });
      try { if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname); } catch { /* left as it was */ }
      onIn(out);
    } catch (err) {
      setProblem(err.message);
      if (err.code === "code_attempts" || err.code === "code_expired") setCode("");
    } finally { setBusy(false); }
  }
  const codeBox = (
    <label className="block">
      <span className="block text-sm font-medium mb-1" style={{ color: "var(--ink-soft)" }}>Code</span>
      <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code"
        autoFocus={sentBy !== "have" || !!email} className="cx-input text-center tracking-[0.4em] text-xl" aria-label="Code" />
    </label>
  );

  if (sentBy === "have") {
    return (
      <form onSubmit={verify} className="space-y-3">
        <h1 className="cx-display text-2xl text-center">Enter your code</h1>
        <p className="text-sm text-center" style={muted}>The email address your code came to, and the six-digit code.</p>
        <input type="email" className="cx-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" aria-label="Your email" placeholder="The email your trainer has for you" />
        {codeBox}
        <Problem>{problem}</Problem>
        <button type="submit" className="cx-btn-primary w-full py-2.5 text-base" disabled={busy || !ready || code.length !== 6} aria-busy={busy}>{busy ? "Checking…" : "Sign in"}</button>
        <button type="button" className="cx-quiet w-full text-sm" onClick={() => { setSentBy(null); setProblem(""); setCode(""); }}>No code? Get one instead</button>
      </form>
    );
  }
  if (sentBy) {
    return (
      <form onSubmit={verify} className="space-y-3">
        <h1 className="cx-display text-2xl text-center">Enter your code</h1>
        {/* The same words for an address nobody has: anything else would say whether it is on file. */}
        <p className="text-sm text-center" style={muted}>
          If {email.trim()} belongs to a client here, a six-digit code is on its way
          {sentBy === "text" ? " by text to the phone your trainer has for you (or by email if there isn't one)" : " by email"}. It lasts ten minutes.
        </p>
        {codeBox}
        <Problem>{problem}</Problem>
        <button type="submit" className="cx-btn-primary w-full py-2.5 text-base" disabled={busy || code.length !== 6} aria-busy={busy}>{busy ? "Checking…" : "Sign in"}</button>
        <div className="flex justify-between gap-2">
          <button type="button" className="cx-btn-row" disabled={busy} onClick={() => send(sentBy)}>Send another code</button>
          <button type="button" className="cx-quiet text-sm" onClick={() => { setSentBy(null); setProblem(""); }}>Use a different email</button>
        </div>
      </form>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold" style={{ color: "var(--accent)" }}>Your programs and sessions with your trainer.</p>
      <p className="text-sm" style={muted}>Clients sign in with a six-digit code, not a password.</p>
      <input type="email" className="cx-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" autoFocus aria-label="Your email"
        placeholder="The email your trainer has for you" onKeyDown={e => { if (e.key === "Enter" && ready) send("email"); }} />
      <Problem>{problem}</Problem>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="cx-btn-primary py-2.5 text-base" disabled={!ready || busy} onClick={() => send("email")}>Email me a code</button>
        <button type="button" className="cx-btn-quiet py-2.5 text-base" disabled={!ready || busy} onClick={() => send("text")}>Text me a code</button>
      </div>
      <div className="flex justify-center">
        <button type="button" className="cx-link text-sm flex items-center gap-1.5" onClick={() => { setSentBy("have"); setProblem(""); setCode(""); }}>
          <KeyRound size={15} aria-hidden="true" /> I have a code
        </button>
      </div>
    </div>
  );
}

function Choose({ choices, onIn, onOut }) {
  const [problem, setProblem] = useState("");
  const pick = async (id) => {
    try { onIn(await apiRequest("POST", "/me/choose", { clientId: id })); } catch (err) { setProblem(err.message); }
  };
  return (
    <div className="space-y-3">
      <h1 className="cx-display text-2xl text-center">Which one are you?</h1>
      <p className="text-sm text-center" style={muted}>More than one person uses this email address.</p>
      {choices.map(c => (
        <button key={c.id} type="button" className="w-full text-left rounded-lg p-3 text-base font-medium" style={{ background: "var(--ghost-fill)" }} onClick={() => pick(c.id)}>
          {c.firstName} {c.lastName}
        </button>
      ))}
      <Problem>{problem}</Problem>
      <button type="button" className="cx-quiet w-full text-sm" onClick={onOut}>Sign out</button>
    </div>
  );
}

/* One exercise as the client reads it: what to do, and how it went last time. */
function Exercise({ e, label, units }) {
  const dose = [e.sets && e.reps ? `${e.sets} × ${e.reps}` : e.reps || e.sets, clientLoad(e, units), e.effort, e.tempo ? `tempo ${e.tempo}` : "",
    e.restText ? `rest ${e.restText}` : "", e.technique ? techniqueText(e) : ""].filter(Boolean).join(" · ");
  return (
    <li className="flex gap-3 py-2.5" style={{ borderTop: "1px solid var(--iron-line)" }}>
      <span className="w-7 shrink-0 font-semibold text-sm" style={{ color: "var(--accent)" }}>{label}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{e.name}</span>
        {dose && <span className="block text-sm">{dose}</span>}
        {e.note && <span className="block text-xs cx-wrap" style={muted}>{e.note}</span>}
        {e.lastTime && (
          <span className="block text-xs mt-0.5" style={muted}>
            <History size={12} className="inline mr-1 align-[-1px]" aria-hidden="true" />
            Last time ({dayText(e.lastTime.doneOn)}): {entryText(e.lastTime.entry, units)}
            {e.lastTime.entry.done && e.lastTime.entry.change && <> · {changeText(e.lastTime.entry)}</>}
            {e.lastTime.entry.pain && <span style={{ color: "var(--ember)" }}> · {painText(e.lastTime.entry)}</span>}
          </span>
        )}
      </span>
    </li>
  );
}
const partLine = (list) => list.map(e => `${e.name}${e.sets && e.reps ? `, ${e.sets} × ${e.reps}` : e.reps ? `, ${e.reps}` : ""}`).join("; ");

function Program({ p, units, onLog }) {
  const days = p.days.filter(d => d.exercises.length > 0);
  const [at, setAt] = useState(0);
  const d = days[Math.min(at, days.length - 1)];
  if (!d) return null;
  const labels = labelsFor(d.exercises);
  return (
    <section className="cx-card p-4 sm:p-5 grid gap-3">
      <div>
        <h2 className="cx-display text-xl">{p.name}</h2>
        <p className="text-sm" style={muted}>{[p.goalLabel, p.kindLabel].filter(Boolean).join(" · ")}</p>
        {p.notes && <p className="text-sm mt-1 cx-wrap">{p.notes}</p>}
      </div>
      {days.length > 1 && (
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label={`${p.name}: days`}>
          {days.map((x, i) => (
            <button key={x.id} type="button" role="tab" aria-selected={x === d} className="rounded-full px-3 py-1.5 text-sm whitespace-nowrap"
              style={x === d ? { background: "var(--accent)", color: "#fff" } : { background: "var(--ghost-fill)", color: "var(--ink)" }} onClick={() => setAt(i)}>{x.name}</button>
          ))}
        </div>
      )}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-medium">{d.name}{d.minutes ? <span className="text-sm font-normal" style={muted}> · {d.minutes} min</span> : null}</h3>
          <button type="button" className="cx-btn-primary px-3 py-2 text-sm flex items-center gap-1.5 shrink-0" onClick={() => onLog(p, d)}>
            <NotebookPen size={15} aria-hidden="true" /> Log this session
          </button>
        </div>
        {d.notes && <p className="text-sm cx-wrap mt-1" style={muted}>{d.notes}</p>}
        {d.warmup?.length > 0 && <p className="text-sm mt-2"><span className="font-medium">Warm-up: </span>{partLine(d.warmup)}</p>}
        <ul className="mt-2">{d.exercises.map((e, i) => <Exercise key={e.id} e={e} label={labels[i].label} units={units} />)}</ul>
        {d.cooldown?.length > 0 && <p className="text-sm mt-2"><span className="font-medium">Cool-down: </span>{partLine(d.cooldown)}</p>}
        {labels.some(l => l.inPair) && <p className="text-xs mt-2" style={muted}>Exercises sharing a number (3a, 3b) are done together, one after the other, before resting.</p>}
      </div>
    </section>
  );
}

function Sessions({ sessions, trainerName, onDelete }) {
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!sessions.length) return null;
  return (
    <section className="cx-card p-4 sm:p-5">
      <h2 className="cx-display text-xl mb-1">Your sessions</h2>
      <ul>
        {sessions.slice(0, 30).map(log => {
          const done = log.entries.filter(e => e.done).length;
          return (
            <li key={log.id} className="flex items-center gap-3 py-2.5" style={{ borderTop: "1px solid var(--iron-line)" }}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{dayText(log.doneOn)}</span>
                <span className="block text-xs" style={muted}>
                  {log.programName}, {log.dayName} · {done} of {log.entries.length} done{log.details?.effort ? ` · effort ${log.details.effort}/10` : ""}
                  {log.entries.some(e => e.pain) ? " · pain" : ""} · logged by {log.byClient ? "you" : (log.loggedBy || trainerName)}
                </span>
              </span>
              {log.byClient && (
                <button type="button" className="cx-icon-btn" aria-label={`Delete the session on ${dayText(log.doneOn)}`} title="Delete" onClick={() => setAsking(log)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {asking && (
        <ConfirmDialog title="Delete this session?" yes="Delete" no="Keep it" busy={busy} onNo={() => setAsking(null)}
          onYes={async () => { setBusy(true); await onDelete(asking); setBusy(false); setAsking(null); }}>
          {dayText(asking.doneOn)}, {asking.dayName}. Your trainer will no longer see it.
        </ConfirmDialog>
      )}
    </section>
  );
}

export function MePage() {
  const [me, setMe] = useState(undefined); // undefined loading, null signed out
  const [logging, setLogging] = useState(null);
  const [toast, setToast] = useState(null);
  const [problem, setProblem] = useState("");
  const scheme = useScheme();
  useEffect(() => {
    document.title = "My page · Trainability Coach";
    apiRequest("GET", "/me").then(setMe).catch(() => setMe(null));
  }, []);
  const signOut = async () => { try { await apiRequest("POST", "/me/logout"); } catch { /* signed out here anyway */ } setMe(null); };

  if (me === undefined) return <div className="min-h-dvh" style={{ background: "var(--ground)" }} />;
  if (!me) return <Frame><CodeSignIn onIn={setMe} /></Frame>;
  if (me.choose) return <Frame><Choose choices={me.choose} onIn={setMe} onOut={signOut} /></Frame>;

  const program = (p) => ({ ...p, clientName: `${me.client.firstName} ${me.client.lastName}` });
  return (
    <div className="min-h-dvh" style={{ background: "var(--ground)", color: "var(--ink)" }}>
      {/* The app's header bar (chrome/Header.jsx), with only the mark and Sign out. */}
      <header className="cx-headbar">
        <div className="flex items-center gap-2.5 max-w-3xl mx-auto" style={{ minHeight: 36 }}>
          <img src={scheme === "dark" ? badgeMarkDark : badgeMark} alt="" style={{ width: 36, height: 36, display: "block" }} />
          <span style={{ color: "var(--wordmark)" }}><CoachWordmark className="h-[15px] sm:h-[17px] w-auto" /></span>
          <span className="flex-1" />
          <button type="button" className="cx-quiet text-sm flex items-center gap-1.5" onClick={signOut}><LogOut size={15} aria-hidden="true" /> Sign out</button>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-10 grid gap-4">
        <div className="cx-card p-4 sm:p-5">
          <h1 className="cx-display text-2xl">Hi {me.client.firstName}</h1>
          <p className="text-sm" style={muted}>
            {me.programs.length ? `Your program${me.programs.length > 1 ? "s" : ""}${me.trainerName ? ` from ${me.trainerName}` : ""}. Log a session when you train on your own, and ${me.trainerName ? me.trainerName.split(" ")[0] : "your trainer"} sees how it went.`
              : `${me.trainerName || "Your trainer"} hasn't given you a program here yet.`}
          </p>
        </div>
        <Problem>{problem}</Problem>
        {me.programs.map(p => <Program key={p.id} p={p} units={me.units} onLog={(pp, d) => setLogging({ program: program(pp), day: d })} />)}
        <Sessions sessions={me.sessions} trainerName={me.trainerName}
          onDelete={async (log) => { try { setMe(await apiRequest("DELETE", `/me/sessions/${log.id}`)); setProblem(""); } catch (err) { setProblem(err.message); } }} />
      </main>
      {logging && (
        <LogSession self program={logging.program} day={logging.day} units={me.units} onClose={() => setLogging(null)}
          onSaved={(out) => { setMe(out); setLogging(null); setToast({ message: `${logging.day.name} logged.`, id: Date.now() }); }} />
      )}
      <Toast toast={toast} onGone={() => setToast(null)} />
    </div>
  );
}
