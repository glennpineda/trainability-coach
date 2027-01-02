import React, { useEffect, useState } from "react";
import { Apple, CalendarClock, ChartLine, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, History, Home, KeyRound, NotebookPen, ScanFace, Store, Trash2, TrendingUp } from "lucide-react";
import { apiRequest } from "../lib/api";
import { applyLook, lookOf, rememberLook, DEFAULT_LOOK } from "../lib/look";
import { AccessibilityDialog } from "../chrome/AccessibilityDialog";
import { HexBackdrop } from "../auth/HexBackdrop";
import { DriftingHexes } from "../chrome/DriftingHexes";
import { CoachLockup } from "../auth/CoachLockup";
import { CoachWordmark } from "../chrome/CoachWordmark";
import { useScheme } from "../hooks/useScheme";
import badgeMark from "../assets/coach-badge-light.svg";
import badgeMarkDark from "../assets/coach-badge-dark.svg";
import badgeMarkBlack from "../assets/coach-badge-black.svg";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { Fold } from "../chrome/Fold";
import { Toast } from "../chrome/Toast";
import { LogSession, SessionSummary } from "../programs/LogSession";
import { LiveWorkout } from "../programs/LiveWorkout";
import { dropDrafts } from "../lib/log-drafts";
import { sendWaiting, ownerOf } from "../lib/log-outbox";
import { clearLive } from "../lib/live-workout";
import { labelsFor, SetsReps } from "../programs/Designer";
import { convertText } from "../lib/units";
import { Progress } from "../clients/Progress";
import { MeGoal } from "../clients/Goal";
import { FirstQuestions, FirstQuestionsCard } from "./MeFirstQuestions";
import { MeCheckin } from "./MeCheckin";
import { todayIso } from "../lib/date";
import { weightText } from "../lib/one-rm";
import { techniqueText } from "../lib/techniques";
import { entryText, painText, changeText, doneLine } from "../lib/workout-log";
import { timeWords } from "../lib/client-next";
import { greeting } from "../tabs/HomeTab";
import { canPasskey, mePasskeyHere, offerAfterCode, signInMeWithPasskey } from "../lib/passkeys";
import { MeOura } from "../oura/MeOura";
import { localMinutes } from "../lib/oura";
import { MeNutrition } from "./MeNutrition";
import { StoreBrowse } from "../store/StoreBrowse";
import { YourStorePrograms } from "../store/StoreBuy";
import { Lifting, amount } from "../clients/Lifting";
import { HowToLink, HowToSheet } from "./HowTo";
import { SegRow } from "../chrome/SegRow";
import { BottomNav } from "../chrome/BottomNav";
import { MeSettings } from "./MeSettings";
import { MeFaceIdDialog, MeMenu, MeMessages, MeNotifications, MePasskeyAsk, MessagesButton, MeWelcome, OfflineBar, useMePush } from "./MeParts";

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
const dayText = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

/* The bar along the bottom (Glenn, 1 Jan 2027: "the size of /me here is not the same as /me on Studio. There's also no
   nav bar for the /me here?"; "4 tabs"): Studio's /me wears its staff app's frame and bar, so this page wears Coach's.
   Messages stays a button at the top, as Studio's Chat does. */
const ME_TABS = [
  /* Today, a short summary; Programs, their programs and then their sessions (Glenn, 1 Jan 2027: "lets create a
     Programs tab, move the full list of the current program and list other programs on your account underneath it,
     then put the Sessions under that again. Leave today with just a short summary"). The trainer's bar's icons. */
  { id: "today", label: "Today", icon: Home },
  /* Progress before Programs (Glenn: "Also switch order of progress and programs on nav bar"). */
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "programs", label: "Programs", icon: ClipboardList },
  { id: "food", label: "Food", icon: Apple },
];
const ME_TAB_KEY = "coach-me-tab";
/* To the top of the page: the window on a phone, the app's own column in the frame from a small tablet up. */
export const toTop = () => { document.querySelector(".cx-app-scroll")?.scrollTo?.({ top: 0 }); window.scrollTo?.({ top: 0 }); };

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
          <div className="flex flex-col items-center mb-6"><CoachLockup style={{ height: 52, width: "auto" }} /></div>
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

  const [again, setAgain] = useState(false);
  async function send(channel) {
    setBusy(true); setProblem(""); setAgain(false);
    try { await apiRequest("POST", "/me/code", { email: email.trim(), channel }); setAgain(!!sentBy && sentBy !== "have"); setSentBy(channel); setCode(""); }
    catch (err) { setProblem(err.message); }
    finally { setBusy(false); }
  }
  async function verify(e) {
    e?.preventDefault();
    setBusy(true); setProblem("");
    try {
      const out = await apiRequest("POST", "/me/verify", { email: email.trim(), code });
      try { if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname); } catch { /* left as it was */ }
      offerAfterCode();
      onIn(out);
    } catch (err) {
      setProblem(err.message);
      if (err.code === "code_attempts" || err.code === "code_expired") setCode("");
    } finally { setBusy(false); }
  }
  /* Face ID set up on this device: offered before any address is typed (Studio's sign-in; review phase 6). */
  const [face, setFace] = useState(false);
  useEffect(() => { let live = true; if (mePasskeyHere()) canPasskey().then(v => { if (live) setFace(v); }); return () => { live = false; }; }, []);
  async function withFace() {
    setBusy(true); setProblem("");
    try { onIn(await signInMeWithPasskey()); }
    catch (err) { if (err.code !== "passkey_closed") setProblem(err.message); if (err.code === "passkey_unknown") setFace(false); }
    finally { setBusy(false); }
  }
  /* Studio's Field: the label above the box (review phase 6, Glenn: "Labels above boxes"). */
  const emailBox = (extra = {}) => (
    <label className="block">
      <span className="block text-sm font-medium mb-1" style={{ color: "var(--ink-soft)" }}>Your email</span>
      <input type="email" className="cx-input" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email"
        placeholder="The email your trainer has for you" {...extra} />
    </label>
  );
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
        {emailBox()}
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
        {again && <p className="text-sm text-center" role="status" style={{ color: "var(--accent)" }}>Another code is on its way. Only the newest one works.</p>}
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
      {face && (
        <button type="button" className="cx-btn-primary w-full py-2.5 text-base inline-flex items-center justify-center gap-2" disabled={busy} onClick={withFace} data-me-face="">
          <ScanFace size={18} aria-hidden="true" /> Use Face ID or fingerprint
        </button>
      )}
      {emailBox({ autoFocus: !face, onKeyDown: e => { if (e.key === "Enter" && ready) send("email"); } })}
      <Problem>{problem}</Problem>
      {/* One above the other where two side by side would wrap (a 320px phone; review phase 6). */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
        <button type="button" className={`${face ? "cx-btn-quiet" : "cx-btn-primary"} py-2.5 text-base`} disabled={!ready || busy} onClick={() => send("email")}>Email me a code</button>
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
  const [busy, setBusy] = useState(null);
  const pick = async (id) => {
    if (busy) return;
    setBusy(id);
    try { onIn(await apiRequest("POST", "/me/choose", { clientId: id })); } catch (err) { setProblem(err.message); } finally { setBusy(null); }
  };
  return (
    <div className="space-y-3">
      <h1 className="cx-display text-2xl text-center">Which one are you?</h1>
      <p className="text-sm text-center" style={muted}>More than one of our clients uses this email.</p>
      {/* With their trainer's name: two trainers may keep the same person (review phase 6). */}
      {choices.map(c => (
        <button key={c.id} type="button" className="w-full text-left rounded-lg p-3 text-base" style={{ background: "var(--ghost-fill)" }} onClick={() => pick(c.id)}
          disabled={!!busy} aria-busy={busy === c.id} data-choose={c.id}>
          <span className="block font-medium">{c.firstName} {c.lastName}</span>
          {(c.trainerName || c.self) && <span className="block text-sm" style={muted}>{busy === c.id ? "Opening…" : c.self ? "Your training page" : `With ${c.trainerName}`}</span>}
        </button>
      ))}
      <Problem>{problem}</Problem>
      <button type="button" className="cx-quiet w-full text-sm" onClick={onOut}>Sign out</button>
    </div>
  );
}

/* One exercise as the client reads it: what to do, and how it went last time. */
function Exercise({ e, label, units, trainerFirst }) {
  const [how, setHow] = useState(false);
  const dose = [clientLoad(e, units), e.effort, e.tempo ? `tempo ${e.tempo}` : "",
    e.restText ? `rest ${e.restText}` : "", e.technique ? techniqueText(e) : ""].filter(Boolean).join(" · ");
  return (
    <li className="flex gap-3 py-2.5" style={{ borderTop: "1px solid var(--iron-line)" }}>
      <span className="w-7 shrink-0 font-semibold text-sm" style={{ color: "var(--accent)" }}>{label}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{e.name}</span>
        {(dose || e.sets || e.reps) && <span className="block text-sm"><SetsReps sets={e.sets} reps={e.reps} />{(e.sets || e.reps) && dose ? " · " : ""}{dose}</span>}
        {e.note && <span className="block text-xs cx-wrap" style={muted}>{e.note}</span>}
        {e.howTo && <HowToLink onOpen={() => setHow(true)} />}
        {how && <HowToSheet e={e} dose={dose} trainerFirst={trainerFirst} onClose={() => setHow(false)} />}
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

/* A day's sets in all, from each exercise's ("3", or a range "3–4"): "17–22 sets"; those with none written aren't
   counted. */
function setsOf(list) {
  let lo = 0, hi = 0, any = false;
  for (const e of list) {
    const m = /^\s*(\d+)\s*(?:[–—-]\s*(\d+))?\s*$/.exec(String(e.sets || ""));
    if (!m) continue;
    any = true; lo += Number(m[1]); hi += Number(m[2] || m[1]);
  }
  if (!any) return null;
  return lo === hi ? `${lo} ${lo === 1 ? "set" : "sets"}` : `${lo}–${hi} sets`;
}

function Program({ p, units, onLog, trainerFirst, mini = false, full = false }) {
  const days = p.days.filter(d => d.exercises.length > 0);
  const [at, setAt] = useState(0);
  /* An accordion (Glenn, 1 Jan 2027: "Can we make this card an accordion and just show the info i highlighted when
     closed?"): closed, the heading, Log this session, the notes, the day band and the day's minutes and sets; the
     day's line opens it (Studio's FoldCard, its InsightsFold.jsx: one chevron on the right, down while closed, up while
     open). Closed at first, the current one too (Glenn, 1 Jan 2027: "Yes current program starts closed"); kept for the
     visit per program, so coming back from logging finds it as it was. `mini`, the programs under the current one
     ("they should be closed to but showing only the name of the program"): closed, just the name and its kind, with the
     chevron beside them; open, the whole card. */
  /* `full`: opened on its own from Other programs, so shown whole. */
  const [open, setOpen] = useState(() => { if (full) return true; try { return sessionStorage.getItem(`coach-me-open-${p.id}`) === "1"; } catch { return false; } });
  const toggle = () => setOpen(o => { try { sessionStorage.setItem(`coach-me-open-${p.id}`, o ? "0" : "1"); } catch { /* private mode */ } return !o; });
  const d = days[Math.min(at, days.length - 1)];
  if (!d) return null;
  const labels = labelsFor(d.exercises);
  const facts = [d.minutes ? `${d.minutes} min` : null, setsOf(d.exercises)].filter(Boolean);
  return (
    <section className="cx-card p-4 sm:p-5 grid gap-3" data-me-program={p.id} style={{ scrollMarginTop: "calc(76px + env(safe-area-inset-top))" }}>
      {/* Log this session at the card's top right, for the day picked below (Glenn, 1 Jan 2027: "let's move the log
          button to the top right of this card"). An earlier program is to look at, not to log on (Glenn, 30 Dec 2026). */}
      <div className="flex items-start justify-between gap-3">
        {mini ? (
          <button type="button" className="min-w-0 flex-1 flex items-center justify-between gap-2 text-left" onClick={toggle}
            aria-expanded={open} aria-controls={`me-program-body-${p.id}`} data-me-fold="" data-me-program-head="">
            <span className="min-w-0">
              <span className="cx-display text-xl block">{p.name}</span>
              <span className="text-sm block" style={muted}>{[p.goalLabel, p.kindLabel].filter(Boolean).join(" · ")}</span>
            </span>
            {!open && <ChevronDown size={18} aria-hidden="true" className="flex-none" style={{ color: "var(--iron)" }} />}
          </button>
        ) : (
        <div className="min-w-0">
          <h2 className="cx-display text-xl">{p.name}{p.current && <span className="cx-mark cx-mark-on ml-2 align-middle" data-me-current="">Current</span>}</h2>
          <p className="text-sm" style={muted}>{[p.goalLabel, p.kindLabel].filter(Boolean).join(" · ")}</p>
        </div>
        )}
        {!p.earlier && (!mini || open) && (
          <button type="button" className="cx-btn-primary px-3 py-2 text-sm flex items-center gap-1.5 shrink-0" onClick={() => onLog(p, d)} data-me-log="">
            <NotebookPen size={15} aria-hidden="true" /> Log this session
          </button>
        )}
      </div>
      {(!mini || open) && <>
      {p.notes && <p className="text-sm -mt-2 cx-wrap">{p.notes}</p>}
      {/* The days on a band of tabs, as the trainer's program page (Studio's SegRow; Glenn, 30 Dec 2026: "Let's keep
          the days here in a tab band instead"), in the grey second look (Studio's `pills`, a row inside another: Glenn,
          1 Jan 2027: "Do we have a secondary color for this tab band? I think on Studio we use a grey color?"), so it
          is told apart from the page's own bar. */}
      {days.length > 1 && (
        <div className="overflow-x-auto" data-me-day-tabs="">
          <SegRow fit className="min-w-max" label={`${p.name}: days`} value={d.id} onPick={(k) => setAt(days.findIndex(x => x.id === k))}
            panelId={`me-day-${p.id}`} idOf={(key) => `me-day-tab-${key}`} items={days.map(x => ({ key: x.id, label: x.name }))} />
        </div>
      )}
      <div id={`me-day-${p.id}`} role="tabpanel" aria-labelledby={`me-day-tab-${d.id}`}>
        {/* The day's name only when there is no band to say it; then its length and its sets (Glenn, 30 Dec 2026:
            "Probably don't need the day name here since it's repeats from the band. Can we maybe have the set count
            here as well?"). */}
        <h3 className="text-base font-medium">
          <button type="button" className="w-full flex items-center justify-between gap-2 text-left" onClick={toggle}
            aria-expanded={open} aria-controls={`me-day-body-${p.id}`} data-me-day-line="" data-me-fold="">
            <span className="min-w-0">{days.length > 1 ? (facts.join(" · ") || `${d.exercises.length} exercises`) : <>{d.name}{facts.length > 0 && <span className="text-sm font-normal" style={muted}> · {facts.join(" · ")}</span>}</>}</span>
            <ChevronDown size={18} aria-hidden="true" className="flex-none" style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : "none", transition: "transform 160ms ease" }} />
          </button>
        </h3>
        <div id={`me-day-body-${p.id}`} hidden={!open}>
        {d.notes && <p className="text-sm cx-wrap mt-1" style={muted}>{d.notes}</p>}
        {d.warmup?.length > 0 && <p className="text-sm mt-2"><span className="font-medium">Warm-up: </span>{partLine(d.warmup)}</p>}
        <ul className="mt-2">{d.exercises.map((e, i) => <Exercise key={e.id} e={e} label={labels[i].label} units={units} trainerFirst={trainerFirst} />)}</ul>
        {d.cooldown?.length > 0 && <p className="text-sm mt-2"><span className="font-medium">Cool-down: </span>{partLine(d.cooldown)}</p>}
        {labels.some(l => l.inPair) && <p className="text-xs mt-2" style={muted}>Exercises sharing a number (3a, 3b) are done together, one after the other, before resting.</p>}
        </div>
      </div>
      </>}
    </section>
  );
}

/* A tab's title, as the trainer's Programs page writes its own (ProgramsTab.jsx: the heading in the display face at
   text-2xl, a muted line under it), on every tab but Today (Glenn, 1 Jan 2027: "lets make sure the title is displayed
   like the second screenshot. Do this for all tabs except for the home tab"). */
function TabHead({ title, line, ...rest }) {
  return (
    <div {...rest}>
      <h1 className="cx-display text-2xl">{title}</h1>
      {line && <p className="text-sm mt-1" style={muted}>{line}</p>}
    </div>
  );
}

const SESSIONS_FIRST = 30;
function Sessions({ sessions, trainerName, onDelete, programs = [], units = "imperial", self = false, empty = null }) {
  const [asking, setAsking] = useState(null);
  /* The session whose summary is open (Glenn, 31 Dec 2026: "Let's have this summary accessible on the completed session
     when we click it. Let's put a chevron on that card"). */
  const [seeing, setSeeing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  /* The delete's error here, beside the list, not at the top of the page (review phase 6). */
  const [problem, setProblem] = useState("");
  if (!sessions.length) return empty;
  return (
    <section className="cx-card p-4 sm:p-5" data-me-sessions="">
      <Problem>{problem}</Problem>
      <ul>
        {(all ? sessions : sessions.slice(0, SESSIONS_FIRST)).map((log, i) => {
          return (
            <li key={log.id} className={`flex items-center gap-3 ${i ? "py-2.5" : "pb-2.5"}`} style={i ? { borderTop: "1px solid var(--iron-line)" } : undefined}>
              <button type="button" className="min-w-0 flex-1 flex items-center gap-2 text-left" onClick={() => setSeeing(log)} data-me-session={log.id}
                aria-label={`The summary of ${dayText(log.doneOn)}, ${log.dayName}`}>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{dayText(log.doneOn)}</span>
                  <span className="block text-xs" style={muted}>
                    {log.programName}, {log.dayName} · {doneLine(log)}{log.details?.effort ? ` · effort ${log.details.effort}/10` : ""}
                    {log.entries.some(e => e.pain) ? " · pain" : ""} · logged by {log.byClient || self ? "you" : (log.loggedBy || trainerName)}
                  </span>
                </span>
                <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
              </button>
              {/* Their own record (a trainer's own training): the ones logged from Coach are theirs too (Glenn, 2 Jan 2027). */}
              {(log.byClient || self) && (
                <button type="button" className="cx-icon-btn" aria-label={`Delete the session on ${dayText(log.doneOn)}`} title="Delete" onClick={() => setAsking(log)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {/* The newest 30, then the rest (review phase 6), as Studio's Show older. */}
      {!all && sessions.length > SESSIONS_FIRST && (
        <button type="button" className="cx-btn-quiet w-full py-2 text-sm mt-2" onClick={() => setAll(true)}>Show all {sessions.length}</button>
      )}
      {seeing && (
        <SessionSummary log={seeing} self units={units} logs={sessions} onClose={() => setSeeing(null)}
          day={programs.find(p => p.id === seeing.programId)?.days?.find(d => d.id === seeing.dayId) || null} />
      )}
      {asking && (
        <ConfirmDialog title="Delete this session?" yes="Delete" no="Keep it" busy={busy} onNo={() => setAsking(null)}
          onYes={async () => { setBusy(true); setProblem(await onDelete(asking) || ""); setBusy(false); setAsking(null); }}>
          {dayText(asking.doneOn)}, {asking.dayName}. Your trainer will no longer see it.
        </ConfirmDialog>
      )}
    </section>
  );
}

/* The day to log next on a program: the one after the day last logged on it, round to the first; the first when none. */
function nextDayOf(p, sessions) {
  const days = p.days.filter(d => d.exercises.length > 0);
  if (!days.length) return null;
  const last = sessions.find(s => s.programId === p.id);
  const at = last ? days.findIndex(d => d.id === last.dayId) : -1;
  return days[at >= 0 ? (at + 1) % days.length : 0];
}

/*
 * Today, a short summary (Glenn, 1 Jan 2027: "Leave today with just a short summary of what was last session, and what
 * should be logged next. Another card that should be shown is their next session (if they have a trainer)"): their next
 * session with their trainer (Studio's schedule, GET /me/next-session, only when one is booked), the last session logged
 * (tap it for its summary, as on Programs), and the day to log next on the current program, with Log this session.
 */
function TodayCards({ me, onLog, onFood, onProgress, onSignedOut }) {
  const [next, setNext] = useState(null);
  const [food, setFood] = useState(null);
  const [seeing, setSeeing] = useState(null);
  useEffect(() => {
    if (me.self || !me.trainerName) return undefined;
    let live = true;
    const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    apiRequest("GET", `/me/next-session?today=${today}`).then(r => { if (live) setNext(r.next || null); })
      .catch(err => { if (err.status === 401) onSignedOut(); });
    return () => { live = false; };
  }, [me.client.id]);  // eslint-disable-line react-hooks/exhaustive-deps
  /* Their food today, for its card (Glenn, 1 Jan 2027: "Today tab should have a card each with a summary of nutrition
     and progress too"): the same answer the Food tab reads. */
  useEffect(() => {
    let live = true;
    const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    apiRequest("GET", `/me/nutrition?today=${today}`).then(r => { if (live) setFood(r); }).catch(err => { if (err.status === 401) onSignedOut(); });
    return () => { live = false; };
  }, [me.client.id]);  // eslint-disable-line react-hooks/exhaustive-deps
  const current = me.programs.find(p => p.current && !p.earlier) || me.programs.find(p => !p.earlier);
  const day = current ? nextDayOf(current, me.sessions) : null;
  const last = me.sessions[0] || null;
  const trainerFirst = me.trainerName ? me.trainerName.split(" ")[0] : "";
  const label = "text-xs font-semibold uppercase tracking-wide";
  const facts = day ? [day.minutes ? `${day.minutes} min` : null, setsOf(day.exercises)].filter(Boolean).join(" · ") : "";
  return (
    <>
      {/* Progress, in a line or two: what they lifted in the last six months and their best month, or what they are
          working towards. Only once there is something; tap for the Progress tab. First on Today (Glenn, 1 Jan 2027: "Let's put
          this on top"). */}
      {(me.lifting || me.progress) && (
        <button type="button" className="cx-card p-4 sm:p-5 text-left flex items-center gap-3" onClick={onProgress} data-me-progress-summary="">
          <ChartLine size={24} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
          <span className="min-w-0 flex-1">
            <span className={`${label} block`} style={muted}>Progress</span>
            <span className="font-medium block">{me.lifting
              ? `${amount(me.lifting.totalKg, me.units).toLocaleString("en-US")} ${me.units === "metric" ? "kg" : "lb"} lifted in 6 months`
              : `Towards ${me.progress.goalLabel.toLowerCase()}`}</span>
            <span className="text-sm block" style={muted}>{me.lifting
              ? [me.lifting.best ? `Best month: ${me.lifting.best.name}` : null, me.progress ? `towards ${me.progress.goalLabel.toLowerCase()}` : null].filter(Boolean).join(" · ")
              : "From your logged sessions"}</span>
          </span>
          <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
        </button>
      )}
      {next && (
        <section className="cx-card p-4 sm:p-5 flex items-center gap-3" data-me-next-session="">
          <CalendarClock size={24} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
          <div className="min-w-0">
            <div className={label} style={muted}>Your next session</div>
            <div className="font-medium">{new Date(`${next.date}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}{next.start != null ? `, ${timeWords(next.start)}` : ""}</div>
            <div className="text-sm" style={muted}>With {trainerFirst}</div>
          </div>
        </section>
      )}
      {/* The whole card, a chevron at its end (Glenn, 1 Jan 2027: "Let's just change the button into a chevron and just go
          there when the card is clicked"), opens the log for that day, at Start workout ("I think "log next" should go
          directly to the "start workout" dialog when clicked rather than going to the programs tab"). */}
      {day && (
        <button type="button" className="cx-card p-4 sm:p-5 text-left flex items-center gap-3" data-me-next-up=""
          onClick={() => onLog(current, day)}>
          <span className="min-w-0 flex-1">
            <span className={`${label} block`} style={muted}>Log next</span>
            <span className="font-medium block">{current.name}: {day.name}</span>
            {facts && <span className="text-sm block" style={muted}>{facts}</span>}
          </span>
          <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
        </button>
      )}
      <section className="cx-card p-4 sm:p-5" data-me-last-session="">
        <div className={label} style={muted}>Last session</div>
        {last ? (
          <button type="button" className="w-full flex items-center gap-2 text-left" onClick={() => setSeeing(last)} aria-label={`The summary of ${dayText(last.doneOn)}, ${last.dayName}`}>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{dayText(last.doneOn)} · {last.dayName}</span>
              <span className="block text-sm" style={muted}>{last.programName} · {doneLine(last)}{last.details?.effort ? ` · effort ${last.details.effort}/10` : ""}</span>
            </span>
            <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
          </button>
        ) : <p className="text-sm" style={muted}>Nothing logged yet. Your last session shows here once you log one.</p>}
      </section>
      {/* Food, in a line or two: today's habits ticked, the best streak, and the main daily targets. Only when there are
          habits or targets; tap for the Food tab. */}
      {food && (food.targets || food.habits?.length > 0) && (() => {
        const due = food.habits.filter(h => h.dueToday);
        const kept = due.filter(h => h.week?.find(w => w.day === food.today)?.kept).length;
        const best = Math.max(0, ...food.habits.map(h => h.streak || 0));
        const t = food.targets;
        const aims = t ? [t.mode === "full" && t.kcal != null ? `${Number(t.kcal).toLocaleString("en-US")} kcal` : null, t.protein != null ? `${t.protein} g protein` : null].filter(Boolean) : [];
        return (
          <button type="button" className="cx-card p-4 sm:p-5 text-left flex items-center gap-3" onClick={onFood} data-me-food-summary="">
            <Apple size={24} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
            <span className="min-w-0 flex-1">
              <span className={`${label} block`} style={muted}>Food</span>
              <span className="font-medium block">{due.length ? `${kept} of ${due.length} ${due.length === 1 ? "habit" : "habits"} done today` : aims.length ? `Daily targets: ${aims.join(" · ")}` : "Your habits and daily targets"}</span>
              {(best > 1 || (due.length > 0 && aims.length > 0)) && (
                <span className="text-sm block" style={muted}>{[best > 1 ? `Best streak ${best} days` : null, due.length && aims.length ? aims.join(" · ") : null].filter(Boolean).join(" · ")}</span>
              )}
            </span>
            <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
          </button>
        );
      })()}
      {seeing && (
        <SessionSummary log={seeing} self units={me.units} logs={me.sessions} onClose={() => setSeeing(null)}
          day={me.programs.find(p => p.id === seeing.programId)?.days?.find(d => d.id === seeing.dayId) || null} />
      )}
    </>
  );
}

export function MePage() {
  const [me, setMe] = useState(undefined); // undefined loading, null signed out
  const [down, setDown] = useState(false);  // the server couldn't be reached: not the same as signed out (review phase 6)
  const [logging, setLogging] = useState(null);
  const [loggedCount, setLoggedCount] = useState(0);
  const [toast, setToast] = useState(null);
  const [view, setView] = useState(() => (/^#messages$/.test(window.location.hash) || /[?&]open=messages\b/.test(window.location.search) ? "messages" : "page"));
  const [welcomeGone, setWelcomeGone] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [faceId, setFaceId] = useState(false);
  const [canFace, setCanFace] = useState(false);
  const [looking, setLooking] = useState(false);
  /* Handed over from Studio's member page (/me/studio): on to their program once it's drawn, and taken off the address. */
  const [fromStudio] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const yes = q.get("from") === "studio";
    if (yes) { try { window.history.replaceState(null, "", "/me"); } catch { /* kept */ } }
    /* Studio's habits card lands on their habits; Open your program on their program. */
    return yes ? (q.get("to") === "nutrition" ? "habits" : "program") : null;
  });
  /* Back from the tracker's page (server/oura.js, tracker-core.js): said once on its card, and taken off the address. */
  const [[ouraBack, ouraSaid, ouraKind]] = useState(() => {
    const q = new URLSearchParams(window.location.search), v = q.get("oura");
    if (v) { try { window.history.replaceState(null, "", "/me"); } catch { /* kept */ } }
    return [v, q.get("said") || "", q.get("kind") || "oura"];
  });
  /* The tab on screen, kept for this browser tab; a link back from Studio or a tracker opens its own. */
  const [earlierOpen, setEarlierOpen] = useState(false);
  const [seeingProgram, setSeeingProgram] = useState(null);
  const [tab, setTab] = useState(() => {
    if (fromStudio === "habits") return "food";
    if (fromStudio === "program") return "programs";
    if (ouraBack) return "progress";
    try { const t = sessionStorage.getItem(ME_TAB_KEY); return t === "sessions" ? "programs" : ME_TABS.some(x => x.id === t) ? t : "today"; } catch { return "today"; }
  });
  useEffect(() => { try { sessionStorage.setItem(ME_TAB_KEY, tab); } catch { /* not kept */ } }, [tab]);
  const scheme = useScheme({ black: true });
  const ask = () => apiRequest("GET", `/me?today=${todayIso()}`).then(d => { setDown(false); setMe(d); })
    .catch(err => { if (err.status === 401 || err.status === 409) setMe(null); else { setDown(true); setMe(m => (m === undefined ? undefined : m)); } });
  useEffect(() => {
    document.title = "My page · Trainability Coach";
    /* Their page's own Home Screen app, opening at /me rather than the trainer's sign-in (review phase 6). */
    const link = document.querySelector('link[rel="manifest"]');
    if (link) link.setAttribute("href", "/me.webmanifest?v=1");
    canPasskey().then(setCanFace);
    ask();
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  /* A notification tapped while the page is open (public/push-sw.js). */
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const on = (e) => { if (e.data?.type === "push-open" && /open=messages/.test(e.data.url || "")) setView("messages"); };
    navigator.serviceWorker.addEventListener("message", on);
    return () => navigator.serviceWorker.removeEventListener("message", on);
  }, []);
  const { push, state: pushState, setState: setPushState } = useMePush(me?.client?.id || null);
  /* Their own look (Accessibility; a Studio member's copied from Studio once): on the page, and kept on this browser. */
  const lookKey = JSON.stringify(me?.look || null);
  useEffect(() => {
    if (!me?.look) return;
    const l = lookOf({ ...DEFAULT_LOOK, ...me.look });
    applyLook(l); rememberLook(l);
  }, [lookKey]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fromStudio !== "program" || !me?.programs?.length) return;
    requestAnimationFrame(() => document.querySelector("[data-me-program]")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }, [fromStudio, !!me?.programs?.length]);  // eslint-disable-line react-hooks/exhaustive-deps
  /* The habits card is drawn once its own answer is in (MeNutrition), so wait for it, a few seconds at most. */
  useEffect(() => {
    if (fromStudio !== "habits" || !me?.client) return undefined;
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.querySelector("[data-me-habits]");
      if (el) el.scrollIntoView({ block: "start", behavior: "smooth" });
      if (el || ++tries > 25) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [fromStudio, !!me?.client]);  // eslint-disable-line react-hooks/exhaustive-deps
  /* A workout to log, from Studio's Coach card (/training?log=<day id>, me/OwnPageGo.jsx): opened at Start the workout?
     once the page is in, on the program /me shows it on, and taken off the address. */
  const [logFirst, setLogFirst] = useState(() => {
    const d = new URLSearchParams(window.location.search).get("log");
    if (d) { try { window.history.replaceState(null, "", "/me"); } catch { /* kept */ } }
    return d;
  });
  useEffect(() => {
    if (!logFirst || !me?.programs) return;
    const p = me.programs.find(x => !x.earlier && x.days.some(d => d.id === logFirst));
    const d = p?.days.find(x => x.id === logFirst);
    if (p && d) { setTab("today"); setLogging({ program: { ...p, clientName: `${me.client.firstName} ${me.client.lastName}` }, day: d }); }
    setLogFirst(null);
  }, [logFirst, me]);
  const signedOut = () => { setLogging(null); setMe(null); };
  const signOut = async () => {
    /* A session saved with no signal goes first, if it can; one that can't stays for them (lib/log-outbox.js). */
    try { await sendWaiting(ownerOf(true), apiRequest); } catch { /* kept */ }
    try { await apiRequest("POST", "/me/logout"); } catch { /* signed out here anyway */ }
    dropDrafts(); clearLive();
    if (me?.look) { applyLook(null); rememberLook(null); }
    signedOut();
  };
  const chooseLook = async (key, value) => {
    const out = await apiRequest("POST", "/me/look", { key, value });
    setMe(m => (m ? { ...m, look: out.look } : m));
  };

  if (down && !me) {
    return (
      <Frame>
        <div className="space-y-3 text-center" data-me-down="">
          <h1 className="cx-display text-2xl">Can&apos;t reach Coach</h1>
          <p className="text-sm" style={muted}>Check your connection, then try again. You&apos;re still signed in.</p>
          <button type="button" className="cx-btn-primary w-full py-2.5 text-base" onClick={ask}>Try again</button>
        </div>
      </Frame>
    );
  }
  /* A program got from the store: their page again, with it on, and a short word (step 5). */
  const [storeGot, setStoreGot] = useState(0);
  const gotFromStore = async (title) => {
    try { setMe(await apiRequest("GET", `/me?today=${todayIso()}`)); } catch (err) { if (err.status === 401) return signedOut(); }
    setView("page"); setTab("programs"); setStoreGot(n => n + 1); toTop();
    if (title) setToast({ message: `${title} added`, id: Date.now() });
  };
  /* Back from the bank's own check (3-D Secure) on a card payment: finished here. */
  useEffect(() => {
    const sale = new URLSearchParams(window.location.search).get("store");
    if (!sale || !me) return;
    window.history.replaceState(null, "", window.location.pathname);
    apiRequest("POST", `/me/store/sales/${encodeURIComponent(sale)}/finish`)
      .then(d => (d.got ? gotFromStore("Your program") : setToast({ message: "Your payment is still going through", id: Date.now() })))
      .catch(() => {});
  }, [!!me]);
  if (me === undefined) return <div className="min-h-dvh" style={{ background: "var(--ground)" }} />;
  if (!me) return <Frame><CodeSignIn onIn={setMe} /></Frame>;
  if (me.choose) return <Frame><Choose choices={me.choose} onIn={setMe} onOut={signOut} /></Frame>;

  const program = (p) => ({ ...p, clientName: `${me.client.firstName} ${me.client.lastName}` });
  const switchTo = async (id) => { try { setView("page"); setMe(await apiRequest("POST", "/me/choose", { clientId: id })); } catch (err) { if (err.status === 401) signedOut(); else setToast({ message: err.message, id: Date.now() }); } };
  const welcoming = !me.welcomed && !welcomeGone;
  const trainerFirst = me.trainerName ? me.trainerName.split(" ")[0] : "your trainer";
  return (
    <div className="cx-root cx-me-app" style={{ color: "var(--ink)" }}>
      {/* Coach's app frame, the trainer's (Shell.jsx, .cx-app-shell), as Studio's /me wears its staff app's: from a small
          tablet up one rounded card on the sign-in field, the page scrolling inside it and the bar at its foot. */}
      <div className="cx-app-backdrop" aria-hidden="true" style={{ background: "var(--ground)" }}><HexBackdrop /></div>
      <div className="cx-app-shell">
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}><DriftingHexes bodyShare={0.75} /></div>
      <div className="cx-app-scroll">
      {/* The app's header bar (chrome/Header.jsx): the mark, then Messages and their account menu (Studio's /me). */}
      <header className="cx-headbar">
        <div className="flex items-center gap-2 max-w-3xl mx-auto" style={{ minHeight: 36 }}>
          {/* Under Black, the header's silver badge (Glenn, 29 Dec 2026: "the logo and wordmark is not following the black theme here"). */}
          <img src={scheme === "black" ? badgeMarkBlack : scheme === "dark" ? badgeMarkDark : badgeMark} alt="" style={{ width: 36, height: 36, display: "block" }} />
          {/* On a trainer's own page, "COACH • Training", as Studio's member page writes "Studio 3 • Member" (its
              Header.jsx: the app's name after the lockup in the wordmark's face, in ink, a soft dot between; Glenn, 1 Jan
              2027: "can we show Training after the coach wordmark like we have here on Studio"). */}
          <span className="cx-wordmark text-lg sm:text-xl min-w-0 flex items-baseline whitespace-nowrap" data-me-wordmark="">
            <span className="flex-shrink-0" style={{ color: "var(--wordmark)" }}><CoachWordmark className="h-[15px] sm:h-[17px] w-auto" /></span>
            {me.self && <>
              <span aria-hidden="true" className="mx-1.5 sm:mx-2 flex-shrink-0" style={{ color: "var(--iron-soft, var(--iron))" }}>•</span>
              <span className="truncate min-w-0" style={{ color: "var(--ink)" }} data-me-training-tag="">Training</span>
            </>}
          </span>
          <span className="flex-1" />
          {/* A trainer's own page (Glenn, 28 Dec 2026): back to Coach, and no trainer to write to. */}
          {/* Handed over from Studio's member page (Studio's Coach prompt 8): back there, in this window. */}
          {!me.self && <MessagesButton unread={view === "messages" ? 0 : me.unread} on={view === "messages"} onClick={() => setView(v => (v === "messages" ? "page" : "messages"))} />}
          <MeMenu me={me} onSwitch={switchTo} onOut={signOut} push={push} onNotifications={() => setNotifying(true)} onSettings={() => { setView("settings"); toTop(); }} />
        </div>
      </header>
      <OfflineBar />
      {/* Room at the end for the bar floating over it. */}
      <main className="max-w-3xl mx-auto px-4 pt-4 pb-32 grid gap-4 relative z-[1]">
        {view === "settings" ? (
          <MeSettings me={me} push={push} pushState={pushState} canFace={canFace} onOut={signOut}
            onNotifications={() => setNotifying(true)} onFaceId={() => setFaceId(true)} onLook={() => setLooking(true)} />
        ) : view === "program" && me.programs.some(p => p.id === seeingProgram) ? (
          /* One of the other programs, in full, with the way back to Programs. */
          <>
            <button type="button" className="cx-link text-sm flex items-center gap-1 justify-self-start" onClick={() => { setView("page"); toTop(); }} data-me-program-back="">
              <ChevronLeft size={16} aria-hidden="true" /> Programs
            </button>
            <Program key={seeingProgram} p={me.programs.find(p => p.id === seeingProgram)} units={me.units} full trainerFirst={null} onLog={() => {}} />
          </>
        ) : view === "first" && me.firstQuestions ? (
          /* Their first questions (MeFirstQuestions.jsx; ideas scout, 2 Jan 2027, idea 4). */
          <FirstQuestions trainerName={me.firstQuestions.trainerName} onBack={() => setView("page")} onSignedOut={signedOut}
            onSent={(out) => { setMe(out); setView("page"); toTop(); setToast({ message: `Sent to ${(me.firstQuestions.trainerName || "your trainer").split(/\s+/)[0]}.`, id: Date.now() }); }} />
        ) : view === "messages" ? (
          <MeMessages me={me} onBack={() => setView("page")} onSignedOut={signedOut} onRead={() => setMe(m => (m ? { ...m, unread: 0 } : m))} />
        ) : view === "store" && me.store ? (
          /* The Program Store (step 4), only while it is open. */
          <StoreBrowse base="/me/store" onBack={() => setView("page")} backLabel="Your page" onSignedOut={signedOut} buy
            onGot={async ({ title }) => { await gotFromStore(title); }} />
        ) : tab === "progress" ? (
          <>
            <TabHead title="Progress" line="From the sessions you log." data-me-tab-head="progress" />
            {/* Their goal with a date, at the top (Studio's prompt of 1 Jan 2027, Goal.jsx): they may change its words. */}
            <MeGoal onSignedOut={signedOut} />
            {/* What they lifted in the last six months (Lifting.jsx; Glenn, 30 Dec 2026: "as part of their glance"). */}
            {me.lifting && <Lifting self lifting={me.lifting} units={me.units} />}
            {/* Their progress, as their trainer sees it (Glenn, 26 Dec 2026: "On the client's /me"). */}
            {me.progress && <Progress self progress={me.progress} units={me.units} />}
            {!me.lifting && !me.progress && (
              <div className="cx-card p-4 sm:p-5" data-me-progress-empty="">
                <p className="text-sm" style={muted}>What you lift and your measurements show here once you&apos;ve logged a few sessions.</p>
              </div>
            )}
            {/* Their Oura ring (Glenn, 28 Dec 2026: "From their /me page"). */}
            {/* Log it as a session: a tracker's workout logged on their current program, with its day and times
                (Glenn, 2 Jan 2027); the day of the program is asked first. */}
            <MeOura me={me} onSignedOut={signedOut} back={ouraBack} said={ouraSaid} backKind={ouraKind} logged={loggedCount}
              onLogIt={(() => { const cur = me.programs.find(p => p.current && !p.earlier) || me.programs.find(p => !p.earlier); return cur ? (w) => setLogging({ program: program(cur), day: null, date: w.day, start: localMinutes(w.start), duration: w.minutes, past: true }) : null; })()} />
          </>
        ) : tab === "food" ? (
          /* Their habits and daily targets (MeNutrition.jsx; 29 Dec 2026), when their trainer has set any. */
          <>
          <TabHead title="Food" line="Your habits and daily targets." data-me-tab-head="food" />
          <MeNutrition trainerName={me.self ? null : me.trainerName} onSignedOut={signedOut}
            empty={(
              <div className="cx-card p-4 sm:p-5" data-me-food-empty="">
                <p className="text-sm" style={muted}>{me.self ? "You haven't set yourself any habits or daily targets yet. In Coach, open My client record on At a glance, then Nutrition."
                  : `${me.trainerName || "Your trainer"} hasn't set you any habits or daily targets yet.`}</p>
              </div>
            )} />
          </>
        ) : tab === "programs" ? (
          <>
            <TabHead title="Programs" data-me-tab-head="programs"
              /* How many logged is a link down to Logged sessions (Glenn, 1 Jan 2027: "We should make this a link so that it
                 can scroll down to the sessions at the bottom"). */
              line={me.programs.length ? <>{me.programs.length} {me.programs.length === 1 ? "program" : "programs"} · {me.sessions.length
                ? <button type="button" className="cx-link" data-me-to-sessions=""
                    onClick={() => document.querySelector("[data-me-sessions-head]")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                    {me.sessions.length} {me.sessions.length === 1 ? "session" : "sessions"} logged</button>
                : "nothing logged yet"}</> : "No program yet"} />
            {!me.programs.length && (
              <div className="cx-card p-4 sm:p-5" data-me-programs-empty="">
                <p className="text-sm" style={muted}>{me.self ? "You haven't given yourself a program yet. In Coach, tap New program and choose You." : `${me.trainerName || "Your trainer"} hasn't given you a program here yet.`}</p>
              </div>
            )}
            {/* The current program in full, open at first; every one when none is current; the others under Earlier
                programs (Glenn, 30 Dec 2026: "The client should be able to see past programs, unless the trainer decides
                to hide it"). */}
            {me.programs.filter(p => !p.earlier).map(p => <Program key={p.id} p={p} units={me.units} mini={!p.current && me.programs.filter(x => !x.earlier).length > 1} trainerFirst={me.self ? null : me.trainerName ? me.trainerName.split(" ")[0] : "your trainer"} onLog={(pp, d) => setLogging({ program: program(pp), day: d })} />)}
            {me.programs.some(p => p.earlier) && (
              /* One card, not a fold in a card (Glenn, 1 Jan 2027: "We probably don't need two cards to hold these?"), the
                 programs inside it as rows ("Why are these outside the other programs card then?"). */
              <section className="cx-card px-4 sm:px-5" data-me-others="">
                <button type="button" className="w-full py-4 sm:py-5 text-left flex items-center gap-3" data-me-earlier=""
                  aria-expanded={earlierOpen} onClick={() => setEarlierOpen(o => !o)}>
                  <span className="font-medium flex-1">Other programs</span>
                  <span className="text-sm" style={muted}>{me.programs.filter(p => p.earlier).length}</span>
                  <ChevronDown size={18} aria-hidden="true" className="flex-none" style={{ color: "var(--iron)", transform: earlierOpen ? "rotate(180deg)" : "none", transition: "transform 160ms ease" }} />
                </button>
                {/* Each a row, its name and kind and a › (Glenn, 1 Jan 2027: "Just show this with a chevron to open the
                    program and see it in full instead of showing the info inside this card"): it opens on its own. */}
                {earlierOpen && (
                  <ul className="pb-1">
                    {me.programs.filter(p => p.earlier).map(p => (
                      <li key={p.id} style={{ borderTop: "1px solid var(--iron-line)" }}>
                        <button type="button" className="w-full py-3 text-left flex items-center gap-3" data-me-other={p.id}
                          onClick={() => { setSeeingProgram(p.id); setView("program"); toTop(); }}>
                          <span className="min-w-0 flex-1">
                            <span className="cx-display text-lg block">{p.name}</span>
                            <span className="text-sm block" style={muted}>{[p.goalLabel, p.kindLabel].filter(Boolean).join(" · ")}</span>
                          </span>
                          <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            {/* What they got from the store, theirs whoever trains them (step 5; Get it again). */}
            <YourStorePrograms onSignedOut={signedOut} refresh={storeGot} />
            {/* The Program Store (step 4; Glenn, 31 Dec 2026): only while the Primary Master has it open. */}
            {me.store && (
              <button type="button" className="cx-card p-4 sm:p-5 text-left flex items-center gap-3" onClick={() => { setView("store"); toTop(); }} data-me-store="">
                <Store size={24} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
                <span className="min-w-0 flex-1">
                  <span className="font-medium block">Program Store</span>
                  <span className="text-sm" style={muted}>Programs written by Trainability coaches, to follow on your own.</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" style={muted} />
              </button>
            )}
            {/* Their sessions, under their programs (Glenn, 1 Jan 2027: "then put the Sessions under that again"). */}
            {/* "Logged sessions" (Glenn, 1 Jan 2027: "let's call it "Logged sessions" instead"). */}
            <h2 className="cx-display text-xl mt-2" data-me-sessions-head="" style={{ scrollMarginTop: "calc(76px + env(safe-area-inset-top))" }}>Logged sessions</h2>
            <Sessions sessions={me.sessions} self={!!me.self} trainerName={me.trainerName} programs={me.programs} units={me.units}
              empty={(
                <div className="cx-card p-4 sm:p-5" data-me-sessions-empty="">
                  <p className="text-sm" style={muted}>Nothing logged yet. Tap Log this session on a program when you train.</p>
                </div>
              )}
              onDelete={async (log) => {
                try { setMe(await apiRequest("DELETE", `/me/sessions/${log.id}`)); return ""; }
                catch (err) { if (err.status === 401) { signedOut(); return ""; } return err.message; }
              }} />
          </>
        ) : (
          <>
            {/* Studio's At a glance heading (its TodayTab; Coach's HomeTab), no card round it (Glenn, 1 Jan 2027: "Can we
                copy the design on this top part like studio?"): the day in the accent, the greeting by name under it. The
                line about the page stays only while there's no program, as the cards say the rest. */}
            <div data-me-hello="">
              <div className="text-sm font-medium" style={muted}>
                At a glance<span> · </span><span style={{ color: "var(--accent)" }}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</span>
              </div>
              <h1 className="cx-display text-2xl mt-1">{greeting()}, {me.client.firstName}</h1>
              {!me.programs.length && (
                <p className="text-sm mt-1" style={muted}>
                  {me.self ? `You haven't given yourself a program yet. In Coach, tap New program and choose You.`
                    : `${me.trainerName || "Your trainer"} hasn't given you a program here yet.`}
                </p>
              )}
            </div>
            {/* This week's check-in (MeCheckin.jsx; ideas scout, 2 Jan 2027, idea 3). */}
            {me.checkin && <MeCheckin key={me.checkin.weekOf} checkin={me.checkin} programs={me.programs} onSignedOut={signedOut}
              onLog={(pp, d) => setLogging({ program: program(pp), day: d })}
              onDone={(out, how) => { setMe(out); setToast({ message: how === "stop" ? "Weekly check-ins stopped." : how === "skip" ? "Skipped this week." : `Sent to ${(me.checkin.trainerName || "your trainer").split(/\s+/)[0]}.`, id: Date.now() }); }} />}
            {me.firstQuestions && <FirstQuestionsCard trainerName={me.firstQuestions.trainerName} onOpen={() => { setView("first"); toTop(); }} />}
            <TodayCards me={me} onSignedOut={signedOut} onLog={(pp, d) => setLogging({ program: program(pp), day: d })} onFood={() => { setTab("food"); toTop(); }} onProgress={() => { setTab("progress"); toTop(); }} />
          </>
        )}
      </main>
      </div>
      {/* Tapped from Messages or the store, a tab brings the page back. */}
      <BottomNav tabs={ME_TABS} activeTab={view === "page" || view === "program" ? tab : null} onChange={(t) => { setView("page"); setTab(t); toTop(); }} />
      {logging && (
        <LogSession self program={logging.program} day={logging.day} date={logging.date || null} start={logging.start ?? null} duration={logging.duration || null} past={!!logging.past}
          units={me.units} onClose={() => setLogging(null)} onSignedOut={signedOut}
          onSaved={(out, d) => { setMe(out); setLogging(null); setLoggedCount(n => n + 1); setToast({ message: `${(d || logging.day)?.name || "Session"} logged.`, id: Date.now() }); }} />
      )}
      {/* Their workout on-going, back from anywhere on the page (Glenn, 30 Dec 2026). */}
      <LiveWorkout self units={me.units} onSignedOut={signedOut} owner={me.client.id} bottom="calc(max(10px, calc(env(safe-area-inset-bottom, 0px) - 14px)) + 72px)"
        load={async (l) => {
          const pp = me.programs.find(x => x.id === l.programId);
          if (!pp) throw Object.assign(new Error("That program isn't on your page any more."), { status: 404 });
          return program(pp);
        }}
        onSaved={(out) => setMe(out)} />
      </div>
      {welcoming && <MeWelcome me={me} onClose={() => { setWelcomeGone(true); apiRequest("POST", "/me/welcomed").catch(() => {}); }} />}
      <MePasskeyAsk clientId={me.client.id} ready={!welcoming && !logging && !notifying && !faceId} />
      {notifying && push && <MeNotifications push={push} state={pushState} setState={setPushState} onClose={() => setNotifying(false)} />}
      {faceId && <MeFaceIdDialog me={me} onClose={() => setFaceId(false)} />}
      {looking && <AccessibilityDialog user={{ ...DEFAULT_LOOK, ...(me.look || {}) }} chooseLook={chooseLook} onClose={() => setLooking(false)} />}
      <Toast toast={toast} onGone={() => setToast(null)} />
    </div>
  );
}
