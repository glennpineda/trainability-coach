import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, ChevronDown, Disc, Film, Plus, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { todayIso } from "../lib/date";
import { DiscardDialog } from "../chrome/ConfirmDialog";
import { Fold } from "../chrome/Fold";
import { BusyWords } from "../chrome/BusyWords";
import {
  plannedOf, setsToFill, kgFrom, shownWeight, entryText, changeText, painText, minutesBetween, MAX_SETS,
  CHANGES, CHANGED_TO, REASONS, PAIN_JOINTS, jointWords, READINESS, EFFORT, FELT,
} from "../lib/workout-log";
import { sessionSeconds, partSeconds } from "../lib/session-time";
import { LiftCheckDialog } from "../billy/LiftCheck";
import { labelsFor } from "./Designer";
import { Plates } from "./Plates";
import { RestBar } from "./RestBar";
import { draftKey, readDraft, writeDraft, dropDraft, dropDrafts, draftSummary, sinceWords } from "../lib/log-drafts";

/**
 * Logging a session (Run 1, I-14; Glenn, 19 Oct 2026: "Tick, open for
 * sets"): one day of a program as it was done. Each exercise starts as one
 * ticked line, done as planned; untick it if it wasn't done, or open it to
 * write each set as it went (filled in from the plan). A note on any
 * exercise and on the session. Every trainer of the client sees it.
 *
 *   program        the program, as the designer has it (programs.full)
 *   day            one of its days, or null to ask which (from Today)
 *   existing       a logged session being changed, or null for a new one
 *   appointmentId  the Studio session it was opened from on Today, and
 *   date           that session's day (Glenn, 19 Oct 2026: "Log from Today"),
 *   start          its start, minutes after midnight, and
 *   duration       its length in minutes, to fill in the times
 *
 * The fuller log (phase 1; Glenn, 3 Dec 2026), every part of it optional:
 * how they came in, each set's reps, time or distance with warm-up sets and
 * the form, what was changed and why, pain, how hard the whole session was
 * and how it went, and when it started and ended (src/lib/workout-log.js).
 */
export function LogSession(props) {
  const { program, onClose } = props;
  const days = program.days.filter(d => d.exercises.length > 0);
  const [day, setDay] = useState(props.day || (days.length === 1 ? days[0] : null));
  /* Escape closes the day picker, as the × does (review phase 4). */
  useEffect(() => {
    if (day) return undefined;
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [day, onClose]);
  if (day) return <LogForm {...props} day={day} />;
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <div role="dialog" aria-modal="true" aria-label="Which day was it?" className="cx-card w-full sm:max-w-lg flex flex-col" style={{ maxHeight: "92dvh", color: "var(--ink)" }}>
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center justify-between gap-3 p-4 border-b flex-none" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl min-w-0">Which day was it?</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="overflow-y-auto p-4 grid gap-2">
          <p className="text-sm" style={{ color: "var(--iron)" }}>{program.name}: choose the day of the program you trained.</p>
          {days.length === 0 ? <p className="text-sm" style={{ color: "var(--iron)" }}>This program has no exercises yet.</p>
            : days.map(d => (
              <button key={d.id} type="button" className="w-full text-left rounded-[10px] border p-3" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }} onClick={() => setDay(d)}>
                <span className="block text-sm font-medium">{d.name}</span>
                <span className="block text-xs" style={{ color: "var(--iron)" }}>{d.exercises.map(e => e.name).join(", ")}</span>
              </button>
            ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

const hhmm = (mins) => (mins == null ? "" : `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`);
const muted = { color: "var(--iron)" };
const onStyle = { background: "var(--fill-cerulean)", color: "#fff" };
const offStyle = { background: "var(--chalk)", color: "var(--ink)", boxShadow: "inset 0 0 0 1px var(--iron-line)" };

/* A row of words to pick one (or several) of, as the new program's steps (ProgramSteps), smaller.
   Tapping the picked one again takes it off. */
function Chips({ options, value, onChange, label, many = false }) {
  const on = (k) => (many ? (value || []).includes(k) : value === k);
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map(([k, words]) => (
        <button key={k} type="button" aria-pressed={on(k)} className="min-h-[44px] px-4 rounded-full text-sm" style={on(k) ? onStyle : offStyle}
          onClick={() => onChange(many ? (on(k) ? value.filter(v => v !== k) : [...(value || []), k]) : (on(k) ? null : k))}>
          {words}
        </button>
      ))}
    </div>
  );
}

/* 1 to n as round buttons, the picked one filled; tapped again, taken off. 44 px, the touch size Coach gives its links
   (Ideas scout idea 8: they were 28 px, 3 px apart); 1 to 10 in two rows of five. */
function Scale({ n, value, onChange, label, words = null }) {
  return (
    <div className={n > 5 ? "grid grid-cols-[repeat(5,44px)] gap-2" : "flex gap-1"} role="group" aria-label={label}>
      {Array.from({ length: n }, (_, i) => i + 1).map(v => (
        <button key={v} type="button" aria-pressed={value === v} aria-label={words ? `${v}, ${words(v)}` : String(v)}
          className="w-11 h-11 rounded-full text-sm font-medium flex items-center justify-center" style={value === v ? onStyle : offStyle}
          onClick={() => onChange(value === v ? null : v)}>{v}</button>
      ))}
    </div>
  );
}

/* The exercise it was changed to: the library's easier or harder versions
   for those, and a search of the library and the trainer's own for any. */
function PickExercise({ kind, exerciseId, value, onPick, base = "" }) {
  const [steps, setSteps] = useState(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  useEffect(() => {
    let alive = true;
    if (kind === "swapped" || !exerciseId) { setSteps({ easier: [], harder: [] }); return undefined; }
    apiRequest("GET", `${base}/exercises/${encodeURIComponent(exerciseId)}/steps`).then(o => alive && setSteps(o)).catch(() => alive && setSteps({ easier: [], harder: [] }));
    return () => { alive = false; };
  }, [kind, exerciseId, base]);
  useEffect(() => {
    let alive = true;
    if (q.trim().length < 2) { setFound([]); return undefined; }
    const t = setTimeout(() => {
      apiRequest("GET", `${base}/programs-find?q=${encodeURIComponent(q.trim())}`).then(o => alive && setFound((o.found || []).filter(x => x.id !== exerciseId).slice(0, 6))).catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, exerciseId, base]);
  if (value) {
    return (
      <p className="text-xs flex flex-wrap items-center gap-x-2">
        <span>Done instead: <strong style={{ color: "var(--ink)" }}>{value.name}</strong></span>
        <button type="button" className="cx-link text-xs" onClick={() => onPick(null)}>Choose another</button>
      </p>
    );
  }
  const offer = kind === "easier" ? steps?.easier : kind === "harder" ? steps?.harder : [];
  return (
    <div className="grid gap-1.5">
      {offer?.length > 0 && <Chips label={kind === "easier" ? "Easier versions" : "Harder versions"} options={offer.map(x => [x.id, x.name])} value={null}
        onChange={(id) => { const x = offer.find(o => o.id === id); if (x) onPick(x); }} />}
      <input className="cx-input text-sm" style={{ color: "var(--ink)" }} value={q} maxLength={120} onChange={e => setQ(e.target.value)}
        placeholder={offer?.length ? "Or find another exercise" : "Find the exercise that was done"} aria-label="Find the exercise that was done" />
      {found.length > 0 && (
        <div className="grid gap-1">
          {found.map(x => (
            <button key={x.id} type="button" className="text-left text-sm rounded-md px-2 py-1.5" style={offStyle} onClick={() => { onPick({ id: x.id, name: x.theirName || x.name }); setQ(""); }}>
              {x.theirName || x.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* A small heading inside the form. */
/* Studio's GroupHead: sentence case, 15px semibold, in ink. */
const Part = ({ children }) => <h3 className="text-[15px] font-semibold mt-1" style={{ color: "var(--ink)" }}>{children}</h3>;

function LogForm({ program, day, existing = null, units = "imperial", appointmentId = null, date = null, start = null, duration = null, self = false, onClose, onSaved, onSignedOut }) {
  const first = (program.clientName || "").split(" ")[0] || "the client";
  /* The client logging their own session on /me (phase 3): the same form, said to them, through /me's routes. */
  const base = self ? "/me" : "";
  const was = new Map((existing?.entries || []).map(e => [e.peId, e]));
  const [doneOn, setDoneOn] = useState(existing?.doneOn || date || todayIso());
  const [note, setNote] = useState(existing?.note || "");
  const old = existing?.details || {};
  const [details, setDetails] = useState({
    readiness: { ...(old.readiness || {}) }, effort: old.effort ?? null, felt: old.felt || null,
    start: old.start || (existing ? "" : hhmm(start)), end: old.end || (existing ? "" : start != null && duration ? hhmm(start + duration) : ""),
  });
  const setDetail = (patch) => setDetails(d => ({ ...d, ...patch }));
  const setReadiness = (k, v) => setDetails(d => ({ ...d, readiness: { ...d.readiness, [k]: v } }));
  const toBox = (s) => ({
    reps: s.reps == null ? "" : String(s.reps), weight: shownWeight(s.weightKg, units),
    seconds: s.seconds == null ? "" : String(s.seconds), distance: s.distance == null ? "" : String(s.distance),
    warmup: !!s.warmup, form: !!s.form,
  });
  const [rows, setRows] = useState(() => day.exercises.map(e => {
    const o = was.get(e.id);
    const planned = o?.planned?.measure ? o.planned : { ...plannedOf(e), ...(o?.planned || {}), measure: plannedOf(e).measure, unit: plannedOf(e).unit };
    return {
      e, planned, done: o ? o.done : true, note: o?.note || "", noting: !!o?.note,
      open: !!o?.sets?.length,
      sets: (o?.sets?.length ? o.sets : setsToFill(planned)).map(toBox),
      change: o?.change || null, changing: !!o?.change,
      pain: o?.pain || null, paining: !!o?.pain,
    };
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /* Pairs as /me numbers them (3a, 3b), the set last written in (for the rest bar) and the set Plates is open for. */
  const labels = labelsFor(day.exercises);
  const [touched, setTouched] = useState(null);
  const [plating, setPlating] = useState(null);
  /* Check with Billy (billy/LiftCheck.jsx; Glenn, 28 Dec 2026: "Billy, and the session log"): trainers only, where
     Billy is set up. `checking` the row being checked. */
  const [canCheck, setCanCheck] = useState(false);
  const [checking, setChecking] = useState(null);
  useEffect(() => {
    if (self) return undefined;
    let alive = true;
    apiRequest("GET", "/assistant").then(o => alive && setCanCheck(!!o.available)).catch(() => {});
    return () => { alive = false; };
  }, [self]);
  const set = (i, patch) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const setSet = (i, k, patch) => { setTouched({ i, k }); writeSet(i, k, patch); };
  const writeSet = (i, k, patch) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, sets: r.sets.map((s, n) => (n === k ? { ...s, ...patch } : s)) } : r)));
  const unit = units === "metric" ? "kg" : "lb";
  const took = minutesBetween(details.start, details.end);
  const plannedMins = day.minutes || Math.round((sessionSeconds(day.exercises) + partSeconds(day.warmup) + partSeconds(day.cooldown)) / 60);

  /* Closing with something changed asks first (Studio's DiscardDialog), the
     ×, Cancel and Escape alike (review phase 4). */
  const now = JSON.stringify({ doneOn, note, details, rows: rows.map(({ e, ...r }) => r) });
  const [opened] = useState(now);
  const [asking, setAsking] = useState(false);
  const tryClose = () => { if (busy || asking) return; if (now !== opened) setAsking(true); else onClose(); };

  /* Kept on the phone as it is typed (lib/log-drafts.js; Glenn, 29 Dec 2026: a day, "Build it"): reopening a log that
     wasn't saved offers it back. While the offer is up nothing is written over it. */
  const keyOf = draftKey({ programId: program.id, dayId: day.id, existingId: existing?.id, self });
  const snapshot = () => ({ doneOn, note, details, rows: rows.map(({ e, ...r }) => ({ ...r, peId: e.id })) });
  const [offer, setOffer] = useState(() => {
    dropDrafts({ oldOnly: true });
    const kept = readDraft(keyOf);
    if (!kept) return null;
    const fresh = snapshot();
    if (JSON.stringify(kept.data) === JSON.stringify(fresh)) { dropDraft(keyOf); return null; }
    return { ...kept, summary: draftSummary(kept.data, fresh) };
  });
  useEffect(() => {
    if (offer) return;
    if (now === opened) dropDraft(keyOf); else writeDraft(keyOf, snapshot());
  }, [now, offer]);  // eslint-disable-line react-hooks/exhaustive-deps
  const carryOn = () => {
    const k = offer.data, byId = new Map(k.rows.map(({ peId, ...r }) => [peId, r]));
    setDoneOn(k.doneOn || doneOn); setNote(k.note || ""); setDetails(d => ({ ...d, ...(k.details || {}) }));
    setRows(rs => rs.map(r => (byId.has(r.e.id) ? { ...r, ...byId.get(r.e.id), e: r.e } : r)));
    setOffer(null);
  };
  const startAgain = () => { dropDraft(keyOf); setOffer(null); };
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape" && plating == null) tryClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const n = (v) => (v === "" ? null : Number(v));
  async function save(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const entries = rows.map(r => ({
      peId: r.e.id, done: r.done, note: r.note,
      sets: r.done && r.open ? r.sets.map(s => ({
        reps: n(s.reps), weightKg: kgFrom(s.weight, units),
        ...(r.planned.measure === "time" ? { seconds: n(s.seconds) } : r.planned.measure === "distance" ? { distance: n(String(s.distance).replace(",", ".")) } : {}),
        ...(s.warmup ? { warmup: true } : {}), ...(s.form ? { form: true } : {}),
      })) : null,
      ...(r.done && r.change?.kind ? { change: r.change } : {}),
      ...(r.pain && (r.pain.joints?.length || r.pain.level) ? { pain: r.pain } : {}),
    }));
    try {
      const body = { programId: program.id, dayId: day.id, doneOn, note, units, entries, details, ...(appointmentId ? { appointmentId } : {}) };
      const out = self ? await apiRequest("POST", "/me/sessions", body)
        : existing ? await apiRequest("PUT", `/sessions/${existing.id}`, body) : await apiRequest("POST", `/clients/${program.clientId}/sessions`, body);
      dropDraft(keyOf);
      onSaved?.(out, day);
    } catch (err) {
      if (err.status === 401 && onSignedOut) onSignedOut();
      else setError(err.message || "That didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  /* Last time, from the program (Ideas scout idea 8): its working sets, to show greyed in the boxes left empty. */
  const lastSets = (r) => (r.e.lastTime?.entry?.sets || []).filter(x => !x.warmup);
  const lastOf = (r, k) => {
    const working = r.sets.slice(0, k + 1).filter(x => !x.warmup).length;
    return r.sets[k]?.warmup ? null : lastSets(r)[working - 1] || null;
  };
  /* The exercises done together with row i: its first and last (a pair or giant set rests after the last). */
  const groupOf = (i) => {
    let a = i, b = i;
    while (a > 0 && rows[a].e.superset) a--;
    while (b + 1 < rows.length && rows[b + 1].e.superset) b++;
    return [a, b];
  };
  /* The rest bar: the program's rest after the set last written in, and what comes next. */
  const restInfo = (() => {
    const at = touched || { i: 0, k: -1 };
    const [a, b] = groupOf(at.i);
    const planned = rows[b]?.e.rest ?? null;
    const working = (r, k) => r.sets.slice(0, k + 1).filter(x => !x.warmup).length;
    const setNo = at.k < 0 ? 0 : working(rows[at.i], at.k);
    /* Another round of the group, or the next exercise. */
    const more = rows.slice(a, b + 1).find(r => r.done && r.sets.filter(x => !x.warmup).length > setNo);
    const nextRow = more || rows.slice(b + 1).find(r => r.done);
    const label = (r) => { const j = rows.indexOf(r); return labels[j]?.inPair ? labels[j].label : r.e.name; };
    const next = !touched ? "" : more ? `${label(more)}, set ${setNo + 1}` : nextRow ? `${label(nextRow)}, set 1` : "";
    return { planned, next };
  })();
  const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

  /* The boxes of one set: reps, a time or a distance, as the exercise is written, and the weight. */
  const amountBox = (r, i, s, k, label) => {
    const m = r.planned.measure;
    const key = m === "time" ? "seconds" : m === "distance" ? "distance" : "reps";
    const tail = m === "time" ? "s" : m === "distance" ? (r.planned.unit || "") : "reps";
    const words = m === "time" ? "seconds" : m === "distance" ? `distance in ${r.planned.unit || "units"}` : "reps";
    return (
      <label className="relative min-w-0">
        <input type="text" inputMode={m === "distance" ? "decimal" : "numeric"} className="cx-input text-[15px] w-full min-w-0 min-h-[44px]" style={{ color: "var(--ink)", paddingRight: "2.6rem" }}
          value={s[key]} placeholder={lastOf(r, k)?.[key] != null ? String(lastOf(r, k)[key]) : undefined} onChange={e => setSet(i, k, { [key]: (m === "distance" ? e.target.value.replace(/[^\d.,]/g, "") : e.target.value.replace(/\D/g, "")).slice(0, m === "reps" ? 3 : 6) })}
          aria-label={`${r.e.name}, ${label}, ${words}`} />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">{tail}</span>
      </label>
    );
  };

  /* Sent to the page's body, as every other dialog is (ExerciseDialog). */
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <form role="dialog" aria-modal="true" aria-label={`Log ${day.name}`} onSubmit={save}
        className="cx-card w-full sm:max-w-lg flex flex-col" style={{ maxHeight: "92dvh", color: "var(--ink)" }}>
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center justify-between gap-3 p-4 border-b flex-none" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl min-w-0">{existing ? "Change the session" : `Log ${day.name}`}</h2>
          <button type="button" className="cx-icon-btn" onClick={tryClose} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="overflow-y-auto overflow-x-hidden p-4 grid gap-3 min-w-0">
          {offer && (
            <div className="cx-note p-3 grid gap-2" data-log-kept="">
              <p className="text-sm font-semibold">{self ? "You were logging" : `You were logging ${first}'s`} {day.name}</p>
              <p className="text-sm" style={muted}>Started {sinceWords(offer.since)} on this phone and not saved: {offer.summary}.</p>
              <div className="flex gap-2 flex-wrap">
                <button type="button" className="cx-btn-primary py-2 px-4 text-sm" onClick={carryOn}>Carry on with {day.name}</button>
                <button type="button" className="cx-btn-quiet py-2 px-4 text-sm" onClick={startAgain}>Start again</button>
              </div>
            </div>
          )}
          <p className="text-sm" style={muted}>
            {program.name}{self ? "" : ` · ${first}`}. Each exercise is ticked as done as planned; untick one that wasn&apos;t done, or tap it to write each set as it went. Everything else is optional.
          </p>
          <label className="grid gap-1 text-xs" style={muted}>Day of the session
            <input type="date" className="cx-input" style={{ color: "var(--ink)" }} max={todayIso()} value={doneOn} onChange={e => setDoneOn(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-xs min-w-0" style={muted}>Started
              <input type="time" className="cx-input min-w-0 w-full" style={{ color: "var(--ink)" }} value={details.start} onChange={e => setDetail({ start: e.target.value })} />
            </label>
            <label className="grid gap-1 text-xs min-w-0" style={muted}>Finished
              <input type="time" className="cx-input min-w-0 w-full" style={{ color: "var(--ink)" }} value={details.end} onChange={e => setDetail({ end: e.target.value })} />
            </label>
          </div>
          {(took || plannedMins > 0) && (
            <p className="text-xs -mt-1" style={muted}>
              {took ? `Took ${took} min` : "Add the times to see how long it took"}{plannedMins > 0 ? ` · the plan is about ${plannedMins} min` : ""}
            </p>
          )}

          {/* Folded, so the exercises come first (Studio's FoldGroup; review
              phase 4); its line says what was given. */}
          <Fold title={self ? "How you came in" : `How ${first} came in`}
            said={READINESS.filter(([k]) => details.readiness[k]).map(([k, label]) => `${label} ${details.readiness[k]}`).join(" · ") || "Sleep, energy, soreness, stress: not given"}>
            <div className="grid gap-2">
              {READINESS.map(([k, label, lo, hi]) => (
                <div key={k} className="grid grid-cols-[4.5rem_1fr] items-center gap-2">
                  <span className="text-xs" style={muted}>
                    <span className="block font-medium" style={{ color: "var(--ink)" }}>{label}</span>
                    {details.readiness[k] ? (details.readiness[k] <= 2 ? lo : details.readiness[k] >= 4 ? hi : "In between") : `1 ${lo.toLowerCase()} · 5 ${hi.toLowerCase()}`}
                  </span>
                  <Scale n={5} label={`${label}, 1 ${lo.toLowerCase()} to 5 ${hi.toLowerCase()}`} value={details.readiness[k] || null}
                    onChange={(v) => setReadiness(k, v)} />
                </div>
              ))}
            </div>
          </Fold>

          <Part>The exercises</Part>
          <ul className="grid gap-2">
            {rows.map((r, i) => {
              let num = 0;
              const setLabels = r.sets.map(s => (s.warmup ? "Warm-up" : `Set ${++num}`));
              const summary = !r.done ? "Not done" : r.open ? "Set by set" : entryText({ done: true, planned: r.planned, sets: null }, units);
              /* Done together (Ideas scout idea 8, as /me marks them): a line down their side, and a line before the first. */
              const [ga, gb] = groupOf(i);
              const together = gb > ga;
              const restWords = rows[gb].e.restText ? `, then ${rows[gb].e.restText} rest` : "";
              const last = r.e.lastTime;
              return (
                <React.Fragment key={r.e.id}>
                  {together && i === ga && (
                    <li className="text-xs pl-3 -mb-1 border-l-[3px]" style={{ ...muted, borderColor: "var(--accent)" }} data-log-together="">
                      {rows.slice(ga, gb + 1).map((_, j) => labels[ga + j].label).join(gb - ga === 1 ? " and " : ", ")}: done together, one after the other{restWords}
                    </li>
                  )}
                <li className={together ? "pl-3 border-l-[3px]" : undefined} style={together ? { borderColor: "var(--accent)" } : undefined}>
                <div className="rounded-[10px] border p-2.5" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }} data-log-exercise={labels[i]?.label}>
                  <div className="flex items-start gap-1.5">
                    <button type="button" role="checkbox" aria-checked={r.done} aria-label={`${r.e.name}: done`} onClick={() => set(i, { done: !r.done })}
                      className="flex-none -m-2 w-11 h-11 flex items-center justify-center">
                      <span className="w-7 h-7 rounded-md flex items-center justify-center border"
                        style={r.done ? { background: "var(--fill-cerulean)", borderColor: "var(--fill-cerulean)" } : { background: "var(--chalk)", borderColor: "var(--iron)" }}>
                        {r.done && <Check size={16} strokeWidth={3} style={{ color: "#fff" }} aria-hidden="true" />}
                      </span>
                    </button>
                    <span className="flex-none w-7 pt-1 text-xs font-semibold text-center" style={{ color: "var(--accent)" }} aria-hidden="true">{labels[i]?.label}</span>
                    <button type="button" className="flex-1 min-w-0 text-left min-h-[44px]" aria-expanded={r.open} disabled={!r.done}
                      onClick={() => set(i, { open: !r.open })}>
                      <span className="block text-sm font-medium" style={r.done ? undefined : { color: "var(--iron)", textDecoration: "line-through" }}>{r.e.name}</span>
                      <span className="block text-xs" style={muted}>{summary}</span>
                      {last && <span className="block text-xs" style={muted} data-log-last="">Last time, {shortDay(last.doneOn)}: {entryText(last.entry, units)}</span>}
                    </button>
                    {r.done && <ChevronDown size={16} className="flex-none mt-1" style={{ ...muted, transform: r.open ? "rotate(180deg)" : undefined }} aria-hidden="true" />}
                  </div>
                  {r.done && r.open && (
                    <div className="mt-2 grid gap-1.5">
                      {r.sets.map((s, k) => {
                        const was = lastOf(r, k);
                        return (
                        <div key={k} className={`grid ${r.e.barbell ? "grid-cols-[2.8rem_minmax(0,.8fr)_minmax(0,1.25fr)_44px_44px]" : "grid-cols-[3.2rem_minmax(0,1fr)_minmax(0,1fr)_44px_44px]"} items-center gap-1 text-xs`} style={muted}>
                          <span style={s.warmup ? { fontStyle: "italic" } : undefined}>{setLabels[k]}</span>
                          {amountBox(r, i, s, k, setLabels[k].toLowerCase())}
                          <label className="relative min-w-0">
                            <input type="text" inputMode="decimal" className="cx-input text-[15px] w-full min-w-0 min-h-[44px]" style={{ color: "var(--ink)", paddingRight: r.e.barbell ? "3.4rem" : "2rem" }}
                              value={s.weight} placeholder={was?.weightKg != null ? shownWeight(was.weightKg, units) : undefined}
                              onChange={e => setSet(i, k, { weight: e.target.value.slice(0, 6) })} aria-label={`${r.e.name}, ${setLabels[k].toLowerCase()}, weight in ${unit}`} />
                            {r.e.barbell ? (
                              /* Plates (Ideas scout idea 8): the unit, on a barbell, opens the plate calculator for this set. */
                              <button type="button" className="absolute right-1 top-1/2 -translate-y-1/2 h-9 px-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold"
                                style={{ background: "var(--accent-soft)", color: "var(--accent)" }} aria-label={`Plates for ${r.e.name}, ${setLabels[k].toLowerCase()}`} title="Plates"
                                onClick={() => setPlating({ i, k })} data-plates-open="">
                                <Disc size={13} aria-hidden="true" />{unit}
                              </button>
                            ) : <span className="absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">{unit}</span>}
                          </label>
                          <button type="button" className="cx-icon-btn !w-11 !h-11" aria-pressed={s.form} aria-label={`${r.e.name}, ${setLabels[k].toLowerCase()}: form broke down`} title="Form broke down"
                            style={s.form ? { color: "#B7791F", background: "rgba(183,121,31,0.14)" } : undefined}
                            onClick={() => setSet(i, k, { form: !s.form })}><AlertTriangle size={16} aria-hidden="true" /></button>
                          <button type="button" className="cx-icon-btn !w-11 !h-11" aria-label={`Take off ${setLabels[k].toLowerCase()}`} title="Take off" disabled={r.sets.filter(x => !x.warmup).length === 1 && !s.warmup}
                            onClick={() => set(i, { sets: r.sets.filter((_, x) => x !== k) })}><X size={16} aria-hidden="true" /></button>
                        </div>
                        );
                      })}
                      <div className="flex flex-wrap gap-x-4">
                        {r.sets.length < MAX_SETS && (
                          <button type="button" className="cx-link text-xs" onClick={() => set(i, { sets: [...r.sets, { ...r.sets[r.sets.length - 1], warmup: false, form: false }] })}>
                            <Plus size={13} aria-hidden="true" /> Another set
                          </button>
                        )}
                        {r.sets.length < MAX_SETS && !r.sets.some(x => x.warmup) && (
                          <button type="button" className="cx-link text-xs" onClick={() => {
                            const w = r.sets.find(x => !x.warmup) || {};
                            const kg = kgFrom(w.weight, units);
                            /* The warm-up sets principle: 8–10 easy reps at about half the working weight. */
                            set(i, { sets: [{ ...w, reps: r.planned.measure === "reps" ? "10" : w.reps, weight: kg ? shownWeight(kg / 2, units) : w.weight, warmup: true, form: false }, ...r.sets] });
                          }}>
                            <Plus size={13} aria-hidden="true" /> A warm-up set
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {r.done && r.changing && (
                    <div className="mt-2 grid gap-1.5 text-xs" style={muted}>
                      <span className="font-medium" style={{ color: "var(--ink)" }}>What was changed?</span>
                      <Chips label={`${r.e.name}: what was changed`} options={CHANGES} value={r.change?.kind || null}
                        onChange={(kind) => set(i, { change: kind ? { kind, reason: r.change?.reason || "" } : null })} />
                      {r.change && CHANGED_TO.has(r.change.kind) && (
                        <PickExercise base={base} kind={r.change.kind} exerciseId={r.e.exerciseId}
                          value={r.change.exerciseId ? { id: r.change.exerciseId, name: r.change.exerciseName } : null}
                          onPick={(x) => set(i, { change: { ...r.change, exerciseId: x?.id || "", exerciseName: x?.name || "" } })} />
                      )}
                      {r.change && (
                        <>
                          <span className="font-medium mt-1" style={{ color: "var(--ink)" }}>Why?</span>
                          <Chips label={`${r.e.name}: why it was changed`} options={REASONS} value={r.change.reason || null}
                            onChange={(reason) => set(i, { change: { ...r.change, reason: reason || "" } })} />
                        </>
                      )}
                    </div>
                  )}
                  {r.paining && (
                    <div className="mt-2 grid gap-1.5 text-xs" style={muted}>
                      <span className="font-medium" style={{ color: "var(--ink)" }}>Where did it hurt?</span>
                      <Chips many label={`${r.e.name}: where it hurt`} options={PAIN_JOINTS.map(j => [j, jointWords(j).replace(/^./, c => c.toUpperCase())])}
                        value={r.pain?.joints || []} onChange={(joints) => set(i, { pain: { ...(r.pain || {}), joints } })} />
                      <span className="font-medium mt-1" style={{ color: "var(--ink)" }}>How bad, 1 to 10?</span>
                      <Scale n={10} label={`${r.e.name}: how bad the pain was, 1 to 10`} value={r.pain?.level || null}
                        onChange={(level) => set(i, { pain: { ...(r.pain || {}), level } })} />
                    </div>
                  )}
                  {r.noting && (
                    <input className="cx-input text-sm mt-2" style={{ color: "var(--ink)" }} maxLength={300} value={r.note} placeholder="Such as: knee felt fine, go heavier"
                      onChange={e => set(i, { note: e.target.value })} aria-label={`${r.e.name}, note`} />
                  )}
                  {(r.change || r.pain) && !(r.changing || r.paining) && (
                    <p className="text-xs mt-1" style={{ color: "#B7791F" }}>{[r.done && changeText(r), painText(r)].filter(Boolean).join(" · ")}</p>
                  )}
                  <div className="flex flex-wrap gap-x-4 mt-1">
                    {!r.noting && <button type="button" className="cx-link text-xs" onClick={() => set(i, { noting: true })}>Add a note</button>}
                    {r.done && (r.changing
                      ? <button type="button" className="cx-link text-xs" onClick={() => set(i, { changing: false, change: null })}>Nothing was changed</button>
                      : <button type="button" className="cx-link text-xs" onClick={() => set(i, { changing: true })}>{r.change ? "Change what was changed" : "Something was changed"}</button>)}
                    {r.paining
                      ? <button type="button" className="cx-link text-xs" onClick={() => set(i, { paining: false, pain: null })}>No pain</button>
                      : <button type="button" className="cx-link text-xs" onClick={() => set(i, { paining: true })}>{r.pain ? "Change the pain" : "Pain"}</button>}
                    {canCheck && r.done && (
                      <button type="button" className="cx-link text-xs" onClick={() => setChecking(i)} data-check-with-billy="">
                        <Film size={13} aria-hidden="true" /> Check with Billy
                      </button>
                    )}
                  </div>
                </div>
                </li>
                </React.Fragment>
              );
            })}
          </ul>

          <Part>How it went</Part>
          <div className="grid gap-1.5 text-xs" style={muted}>
            <span><span className="font-medium" style={{ color: "var(--ink)" }}>How hard was the whole session?</span>{details.effort ? ` ${details.effort}: ${EFFORT[details.effort]}` : " 1 very easy · 10 as hard as it gets"}</span>
            <Scale n={10} label="How hard the whole session was, 1 to 10" value={details.effort} words={(v) => EFFORT[v]} onChange={(effort) => setDetail({ effort })} />
            <span className="font-medium mt-1" style={{ color: "var(--ink)" }}>{self ? "For you, the session was" : `For ${first}, the session was`}</span>
            <Chips label="How the session was for them" options={FELT} value={details.felt} onChange={(felt) => setDetail({ felt })} />
          </div>
          <label className="grid gap-1 text-xs" style={muted}>Note on the session (optional)
            <textarea className="cx-input text-sm" rows={2} maxLength={1000} style={{ color: "var(--ink)" }} value={note}
              placeholder="Such as: tired today, slept badly" onChange={e => setNote(e.target.value)} />
          </label>
        </div>
        {/* The rest between sets, while logging as it happens (Ideas scout idea 8); not when changing a past session. */}
        {!existing && <div className="border-t flex-none" style={{ borderColor: "var(--iron-line)" }}><RestBar planned={restInfo.planned} next={restInfo.next} /></div>}
        <div className={`p-4 grid gap-2 flex-none${existing ? " border-t" : ""}`} style={{ borderColor: "var(--iron-line)" }}>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
          <p className="text-xs" style={muted}>Kept on this phone as you type, until you save it. Not saved within a day, it&apos;s forgotten.</p>
          {/* The action first, then its way out, sharing one row (Studio's footer). */}
          <div className="cx-btn-share">
            <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy}>{busy ? <BusyWords>Saving…</BusyWords> : "Save the session"}</button>
            <button type="button" className="cx-quiet py-2.5 text-sm" onClick={tryClose}>Cancel</button>
          </div>
        </div>
      </form>
      {plating && rows[plating.i] && (
        <Plates units={units} start={rows[plating.i].sets[plating.k]?.weight || ""}
          label={`${rows[plating.i].e.name} · ${(() => { let m = 0; return rows[plating.i].sets.map(x => (x.warmup ? "warm-up" : `set ${++m}`))[plating.k]; })()}`}
          onUse={(w) => { setSet(plating.i, plating.k, { weight: w }); setPlating(null); }} onClose={() => setPlating(null)} />
      )}
      {asking && <DiscardDialog onDiscard={() => { dropDraft(keyOf); setAsking(false); onClose(); }} onKeep={() => setAsking(false)} />}
      {checking != null && rows[checking] && (() => {
        const r = rows[checking];
        let k = 0;
        const labels = r.sets.map(s => (s.warmup ? null : `Set ${++k}`)).filter(Boolean);
        return (
          <LiftCheckDialog clients={[{ id: program.clientId, firstName: first }]} clientId={program.clientId}
            exercise={{ id: r.e.exerciseId || "", name: r.e.name }} sets={labels} onSignedOut={onSignedOut} onClose={() => setChecking(null)}
            onMarkForm={(label) => {
              const n = Number(/\d+/.exec(label)?.[0]);
              let seen = 0;
              /* The set opened, so the mark shows: set by set, that set's "form broke down" on. */
              set(checking, { open: true, sets: r.sets.map(s => (!s.warmup && ++seen === n ? { ...s, form: true } : s)) });
            }}
            onNote={(text) => set(checking, { noting: true, note: (r.note ? `${r.note} · ${text}` : text).slice(0, 300) })} />
        );
      })()}
    </div>,
    document.body,
  );
}
