import React, { useCallback, useEffect, useRef, useState } from "react";
import { SetPad, clockOf } from "./SetPad";
import { createPortal } from "react-dom";
import { AlertTriangle, ArrowDown, ArrowUp, Check, ChevronDown, ChevronRight, ChevronUp, CloudOff, Film, Info, Plus, Share2, Target, X } from "lucide-react";
import { ShareWorkout } from "./ShareWorkout";
import { apiRequest } from "../lib/api";
import { todayIso } from "../lib/date";
import { ConfirmDialog, DiscardDialog } from "../chrome/ConfirmDialog";
import { BusyWords } from "../chrome/BusyWords";
import {
  plannedOf, setsToFill, kgFrom, shownWeight, entryText, changeText, painText, minutesBetween, MAX_SETS,
  CHANGES, CHANGE_CHOICES, CHANGED_TO, FEELS, feelMark, feelWord, feelNext, REASONS, PAIN_JOINTS, jointWords, READINESS, EFFORT, FELT, tickOf, plannedSetCount, doneExerciseId,
} from "../lib/workout-log";
import { SegRow } from "../chrome/SegRow";
import { MoreMenu } from "../chrome/MoreMenu";
import { readLive, startLive, patchLive, clearLive, askToOpen, elapsedText, clockText, hhmmOf, msOf } from "../lib/live-workout";
import { sessionSeconds, partSeconds } from "../lib/session-time";
import { LiftCheckDialog } from "../billy/LiftCheck";
import { labelsFor } from "./Designer";
import { Plates } from "./Plates";
import { RestBar } from "./RestBar";
import { trackerOf } from "../lib/trackers";
import { sleepWords } from "../lib/oura";
import { toneOf } from "../oura/OuraParts";
import { exerciseChange, earlierThan } from "../lib/compare";
import { draftKey, readDraft, writeDraft, dropDraft, dropDrafts, draftSummary, sinceWords } from "../lib/log-drafts";
import { keep as keepToSend, newMark, isNoSignal, ownerOf } from "../lib/log-outbox";
import { kgText as goalKg } from "../lib/goals";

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
 * Logged as it happens (Glenn, 30 Dec 2026, shown the mock-up, then "Build it"): "all exercises need to start empty,
 * as in no sets. The user adds the sets as they go"; each ticks itself, green with every planned set in, orange with
 * some, red when it was done as another exercise; Log asks Start the workout? first (it starts now, and should end
 * about the plan's minutes later), with Mark it done (Glenn: "an option to just 'log' that we've done the workout
 * without setting any values") and It was on another day; the workout's clock sits with the rest timer at the foot,
 * folding to the clock alone; End workout saves it with the time it ended. Put away with the ⌄, it goes on, with a
 * card on every page to come back (LiveWorkout.jsx, lib/live-workout.js). A past day, or a session being changed,
 * has no clock: both times are typed, and Save the session.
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
  if (day) {
    /* One workout at a time: another on-going asks to go back to it first. */
    const live = props.existing ? null : readLive();
    const mine = draftKey({ programId: program.id, dayId: day.id, existingId: null, self: !!props.self });
    if (live && live.key !== mine) {
      return (
        <ConfirmDialog title="A workout is on-going" yes="Resume workout" no="Close" danger={false}
          onYes={() => { onClose(); askToOpen(); }} /* Glenn, 30 Dec 2026: "rename the get back to it button to "resume workout"" */ onNo={onClose}>
          {live.dayName}{live.clientName && !live.self ? ` · ${live.clientName.split(" ")[0]}` : ""} started at {clockText(live.since)}. End it, or cancel it, before starting another.
        </ConfirmDialog>
      );
    }
    return <LogForm {...props} day={day} />;
  }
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

/* A set just added: every box empty, the plan (or last time) shown faintly in them. */
const EMPTY_SET = { reps: "", weight: "", seconds: "", distance: "", warmup: false, form: false, bw: false, feel: "" };
/* What the plan says for one box of a set, shown faintly: "8–12", "45", "400". */
const planHint = (r, key) => {
  if (key === "reps") return r.planned.measure === "reps" && r.planned.reps ? String(r.planned.reps) : undefined;
  const v = setsToFill(r.planned)[0]?.[key];
  return v == null ? undefined : String(v);
};

const hhmm = (mins) => (mins == null ? "" : `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`);
const muted = { color: "var(--iron)" };
const onStyle = { background: "var(--fill-cerulean)", color: "#fff" };
const offStyle = { background: "var(--chalk)", color: "var(--ink)", boxShadow: "inset 0 0 0 1px var(--iron-line)" };

/* The exercise done in place of the planned one (Swapped for another, Made easier, Made harder, with one picked), or
   "". Its sets count for it (doneExerciseId), so the card and the pad say so: the planned name struck through, the one
   done after it (Glenn, 2 Jan 2027: "i swapped the 3a exercise, but when i input values it still says the original
   exercise, can we strike thay out and have the replaced exercise?"). Different tempo or range keep the exercise
   (and Different equipment, on older logs), so its name stays. */
const swappedTo = (r) => (CHANGED_TO.has(r.change?.kind) && r.change?.exerciseId && r.change?.exerciseName ? r.change.exerciseName : "");
function DoneName({ r }) {
  const to = swappedTo(r);
  if (!to) return r.e.name;
  return <><s className="font-normal" style={{ color: "var(--iron)" }} data-log-was="">{r.e.name}</s> <span data-log-now="">{to}</span></>;
}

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

/**
 * Start the workout? (Glenn, 30 Dec 2026: "when we click the log button, lets have a 'start workout' version of this
 * dialog as well. Show the expected end time based on what we think the workout should take"): it starts now and
 * should end about the plan's minutes later. Mark it done saves it as done with nothing written (Glenn: "an option to
 * just 'log' that we've done the workout without setting any values for the exercises"); It was on another day opens
 * the log for a day gone, without a clock.
 */
/* Before the workout (Glenn, 30 Dec 2026: "When we click Start Workout here can we then, close this dialog, dim the
   screen, show the an intro animation like growing rings but have a countdown from 3 to 1 then as the rings grows show
   the log dialog?"): the page dimmed, rings growing out from the middle, 3, 2, 1 a second each; then one ring opens
   wide as the log grows in under it. A tap skips to the end. Without motion (reduced motion, or Still), the numbers
   only. The workout starts when the log opens. */
function Countdown({ onGo }) {
  const [n, setN] = useState(3);
  const [go, setGo] = useState(false);
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true; setGo(true); onGo();
  }, [onGo]);
  useEffect(() => {
    if (go) return undefined;
    navigator.vibrate?.(12);
    const t = setTimeout(() => (n > 1 ? setN(n - 1) : finish()), 1000);
    return () => clearTimeout(t);
  }, [n, go, finish]);
  const [gone, setGone] = useState(false);
  useEffect(() => { if (!go) return undefined; const t = setTimeout(() => setGone(true), 700); return () => clearTimeout(t); }, [go]);
  if (gone) return null;
  return createPortal(
    <div className="cx-countdown" data-go={go ? "" : undefined} data-log-countdown="" role="timer" aria-live="assertive" onClick={finish}>
      <span className="cx-cd-ring" /><span className="cx-cd-ring" /><span className="cx-cd-ring" />
      {!go && <span key={n} className="cx-cd-num">{n}</span>}
    </div>, document.body);
}

/* This morning's from their tracker, on Start the workout? (Glenn, 30 Dec 2026: "If connected to a device (such as
   Oura), let's show relevant info before you start the exercise?"): the score in its colour, then HRV, resting heart
   rate, the night's sleep and what was low. A Fitbit has no score, only the rest. */
/*
 * The workout's summary, once it has ended (Glenn, 31 Dec 2026: "when you end a workout, it would be nice to have a
 * summary of the workout (including data from the connected device if possible) before you go back to the training
 * page"). Shown in the log's place after End workout has saved it: how long, how much was done, each exercise in a
 * line, how it went, and, with a tracker connected, the heart rate over it from the ring or watch (trackers.around,
 * as Studio's session readout): average, peak, minutes hard and, for WHOOP, strain, and the recovery after; only what
 * is about this workout, not that morning's readiness (Glenn, 31 Dec 2026: "just show the data from the connected device
 * that is related to the workout they just did. If the readiness was from this morning then we don't need to show that"). The
 * ring sends when the phone syncs, so it may not be in yet: it says so, and it is on the session later. Done goes
 * back to where the workout was started from.
 */
/* A day in a column's head: "Dec 23". */
const colDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
/* An exercise's change since last time in a few characters: "+5 lb", "−1 set", "+2 reps", "Same". */
function changeWords(c, units) {
  if (!c) return "";
  if (c.kind === "same") return "Same";
  const sign = c.dir > 0 ? "+" : "−";
  if (c.kind === "weight") return `${sign}${units === "metric" ? Math.round(c.by * 2) / 2 : Math.round(c.by * 2.20462)} ${units === "metric" ? "kg" : "lb"}`;
  if (c.kind === "seconds") return `${sign}${c.by} s`;
  return `${sign}${c.by} ${c.kind === "sets" ? (c.by === 1 ? "set" : "sets") : c.by === 1 ? "rep" : "reps"}`;
}
const upColor = (dir, neutral = false) => (neutral || !dir ? "var(--iron)" : dir > 0 ? "var(--accent)" : "#B7791F");

/*
 * This session beside the same workout's earlier ones (Glenn, 31 Dec 2026: "once we have multiple sessions of the
 * same workouts or exercises, it would be good to compare them there on the summary as well"): up to three earlier
 * dates, oldest first, then this one in bold with its change from the last. More is in the accent colour, less in
 * amber; time in grey, as longer is neither better nor worse.
 */
function CompareCard({ s, mins, vol }) {
  const lb = s.units !== "metric";
  const cols = [...s.before].reverse();
  const volOf = (kg) => Math.round(lb ? kg * 2.20462 : kg);
  const rows = [
    ["Time", "min", cols.map(c => c.minutes), mins, true],
    ["Sets", "", cols.map(c => c.sets), s.sets],
    ["Reps", "", cols.map(c => c.reps), s.reps],
    ["Lifted", lb ? "lb" : "kg", cols.map(c => volOf(c.volumeKg)), vol],
  ].filter(([, , was, now]) => now || was.some(Boolean));
  const n = (v) => (v == null || v === 0 ? "–" : v.toLocaleString("en-US"));
  return (
    <section className="rounded-[10px] border p-3 grid gap-2" style={{ borderColor: "var(--iron-line)" }} data-summary-compare="">
      <p className="text-sm font-medium">Against {cols.length === 1 ? "last time" : `the last ${cols.length} times`}</p>
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs" style={muted}>
            <th className="text-left font-normal" />
            {cols.map(c => <th key={c.id || c.doneOn} className="text-right font-normal px-1">{colDay(c.doneOn)}</th>)}
            <th className="text-right font-medium pl-1" style={{ color: "var(--ink)" }}>{s.compareWord || "Today"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, unit, was, now, neutral]) => {
            const prev = was[was.length - 1];
            const d = now != null && prev != null && now !== 0 && prev !== 0 ? now - prev : null;
            return (
              <tr key={label} className="border-t" style={{ borderColor: "var(--iron-line)" }} data-compare-row={label}>
                <td className="py-1 text-xs" style={muted}>{label}{unit ? ` (${unit})` : ""}</td>
                {was.map((v, k) => <td key={k} className="py-1 text-right px-1" style={muted}>{n(v)}</td>)}
                <td className="py-1 text-right pl-1 font-medium">
                  {n(now)}
                  {d ? <span className="block text-[11px] leading-3" style={{ color: upColor(Math.sign(d), neutral) }}>{d > 0 ? "+" : "−"}{Math.abs(d).toLocaleString("en-US")}</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/*
 * The workout's time against its plan (Glenn, 1 Jan 2027: "The summary should look into how long the workout was, and if
 * we've done this workout 3 times, compare the total time taken and suggest if we need to decrease sets to meet the
 * planned time (or increase planned time based on the average total time calculated)"). From the third timed session of
 * the day, 10 minutes or more off on average: Plan N min, or, when it runs long, Take off N sets, the sets named. Either
 * is put on the program with its reason, which History keeps (server/program-history.js, source "summary").
 */
function TimeCheck({ at, dayName }) {
  const [c, setC] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/program-days/${at.dayId}/time-check`).then(o => alive && setC(o)).catch(() => alive && setC(null));
    return () => { alive = false; };
  }, [at.dayId]);
  if (!c?.off) return null;
  const long = c.average > c.planned;
  const why = `The last ${c.last.length} sessions took ${c.last.join(", ")} minutes, about ${c.average} on average, against ${c.planned} planned.`;
  const cut = c.cut?.sets || [];
  const sets = cut.reduce((n, x) => n + (Number(String(x.from).match(/\d+\s*$/)?.[0]) - Number(x.to) || 1), 0);
  const apply = async (kind) => {
    setBusy(true); setError("");
    try {
      if (kind === "minutes") {
        await apiRequest("PATCH", `/program-days/${at.dayId}`, { minutes: c.useMinutes, source: "summary", why });
        setDone(`${dayName} is now planned at ${c.useMinutes} minutes. History keeps why.`);
      } else {
        for (const x of cut) await apiRequest("PATCH", `/program-exercises/${x.id}`, { sets: x.to, source: "summary", why: `${why} Sets taken off to fit ${c.planned} minutes.` });
        setDone(`${sets === 1 ? "1 set" : `${sets} sets`} taken off ${dayName}. History keeps why.`);
      }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <section className="rounded-[10px] border p-3 grid gap-2" style={{ borderColor: "var(--iron-line)" }} data-summary-time-check={long ? "long" : "short"}>
      <p className="text-sm font-medium">Time against the plan</p>
      <p className="text-sm">
        The last {c.last.length} sessions of {dayName} took about <strong>{c.average} min</strong> on average ({c.last.join(", ")}), {Math.abs(c.average - c.planned)} minutes {long ? "over" : "under"} the {c.planned} planned.
      </p>
      {done ? <p className="text-sm" role="status" style={{ color: "var(--accent)" }} data-time-check-done="">{done}</p> : (
        <>
          {long && cut.length > 0 && (
            <ul className="text-sm grid gap-0.5" style={muted} data-time-check-sets="">
              {cut.map(x => <li key={x.id}>{x.name}: {x.from} → {x.to} sets</li>)}
              {!c.cut.fits && <li>Still about {c.cut.minutes} min: every exercise is down to 2 sets.</li>}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {c.useMinutes && <button type="button" className="cx-btn-row" disabled={busy} onClick={() => apply("minutes")} data-time-check-plan="">Plan {c.useMinutes} min</button>}
            {long && cut.length > 0 && <button type="button" className="cx-btn-row" disabled={busy} onClick={() => apply("sets")} data-time-check-cut="">Take off {sets === 1 ? "1 set" : `${sets} sets`}</button>}
          </div>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </>
      )}
    </section>
  );
}

/* Kept on the phone, to go by itself (Glenn, 2 Jan 2027, of the mock-up: "Only the saving"). */
function QueuedNote({ self, who }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5" style={{ borderColor: "var(--iron-line)" }} data-summary-queued="">
      <CloudOff size={20} className="flex-none mt-0.5" style={{ color: "var(--iron)" }} aria-hidden="true" />
      <p className="text-sm">
        <span className="block font-medium">Saved on this phone</span>
        <span className="block text-xs mt-0.5" style={muted}>
          There&apos;s no connection, so it sends by itself when {self ? "you're" : "this phone is"} back online{!self && who ? `, to ${who.split(" ")[0]}'s sessions` : ""}. Keep Coach open, or come back to it later.
        </span>
      </p>
    </div>
  );
}

/* A session saved with Save the session or Mark it done while there's no signal: the same note, then closed. */
function QueuedDialog({ dayName, self, who, onDone }) {
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape" || e.key === "Enter") onDone(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onDone]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="cx-queued-title" className="cx-card w-full sm:max-w-md p-4 grid gap-3" style={{ color: "var(--ink)" }} data-log-queued="">
      <h2 id="cx-queued-title" className="cx-display text-lg">{dayName}</h2>
      <QueuedNote self={self} who={who} />
      <button type="button" autoFocus className="cx-btn-primary w-full py-2.5 text-sm" onClick={onDone}>OK</button>
    </div>
  );
}

function WorkoutSummary({ s, onDone }) {
  const [sharing, setSharing] = useState(false);
  const [dev, setDev] = useState(s.trackerPath ? "loading" : null);
  useEffect(() => {
    if (!s.trackerPath) return undefined;
    let alive = true;
    apiRequest("GET", s.trackerPath).then(o => alive && setDev(o)).catch(() => alive && setDev(null));
    return () => { alive = false; };
  }, [s.trackerPath]);
  useEffect(() => {
    if (sharing) return undefined;
    const key = (e) => { if (e.key === "Escape" || e.key === "Enter") onDone(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onDone, sharing]);
  const timed = !!(s.startMs && s.endMs);
  const mins = timed ? Math.max(1, Math.round((s.endMs - s.startMs) / 60000)) : null;
  const lb = s.units !== "metric";
  const vol = Math.round(lb ? s.volumeKg * 2.20462 : s.volumeKg);
  const tile = (label, big, small, key) => (
    <div key={key} className="rounded-[10px] border px-3 py-2 min-w-0" style={{ borderColor: "var(--iron-line)" }} data-summary-tile={key}>
      <span className="block text-xs" style={muted}>{label}</span>
      <span className="block text-xl font-medium tabular-nums truncate">{big}</span>
      {small && <span className="block text-xs truncate" style={muted}>{small}</span>}
    </div>
  );
  const t = dev && dev !== "loading" && dev.connected ? trackerOf(dev.tracker) : null;
  const heart = t ? dev.after?.heart : null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="cx-summary-title" className="cx-card w-full sm:max-w-lg flex flex-col" style={{ maxHeight: "92dvh", color: "var(--ink)" }} data-log-summary="">
      {/* Workout done, big and in the middle (Glenn, 31 Dec 2026: "Make the workout done text much bigger and centered"). */}
      <div className="px-4 pt-5 pb-4 border-b flex-none text-center" style={{ borderColor: "var(--iron-line)" }}>
        <p className="cx-display text-3xl flex items-center justify-center gap-2" style={{ color: "var(--accent)" }} data-summary-head="">
          <Check size={30} strokeWidth={2.5} aria-hidden="true" /> Workout done
        </p>
        <h2 id="cx-summary-title" className="cx-display text-xl mt-1">{s.dayName}</h2>
        <p className="text-sm" style={muted}>{[s.who, new Date(s.startMs || `${s.doneOn}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }), timed ? `${clockText(s.startMs)} to ${clockText(s.endMs)}` : ""].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4 grid gap-3 content-start">
        <div className="grid grid-cols-2 gap-2">
          {/* Done against planned (Glenn, 31 Dec 2026: "Let's have 10 of 10 exercises done, 20 of 24 sets completed. Etc as well"). */}
          {timed ? tile("Time", `${mins} of ${s.plannedMins || mins} min`, s.plannedMins ? "minutes, of the plan" : "minutes", "time")
            : tile("Time", "Not kept", "no start or end", "time")}
          {tile("Exercises", `${s.done} of ${s.total}`, "exercises done", "exercises")}
          {tile("Sets", `${s.sets} of ${s.plannedSets}`, `sets completed${s.reps ? ` · ${s.reps.toLocaleString("en-US")} reps` : ""}`, "sets")}
          {vol > 0 ? tile("Lifted", `${vol.toLocaleString("en-US")} ${lb ? "lb" : "kg"}`, "reps × weight, working sets", "volume")
            : tile("Effort", s.effort ? `${s.effort} / 10` : "Not said", s.effort ? EFFORT[s.effort] : "on How it went", "effort")}
        </div>

        {/* Saved with no signal (lib/log-outbox.js; Ideas scout, 2 Jan 2027, idea 6). */}
        {s.queued && <QueuedNote self={s.self} who={s.who} />}

        {s.before?.length > 0 && <CompareCard s={s} mins={mins} vol={vol} />}

        {s.timeCheck && <TimeCheck at={s.timeCheck} dayName={s.dayName} />}

        {dev === "loading" && <p className="text-sm" style={muted} data-summary-device="loading"><BusyWords>Asking the tracker…</BusyWords></p>}
        {t && (
          <section className="rounded-[10px] border p-3 grid gap-2" style={{ borderColor: "var(--iron-line)" }} data-summary-device={dev.tracker}>
            <p className="text-sm font-medium">From {t.by === "the ring" ? "the Oura ring" : t.by}</p>
            {heart ? (
              <div className={`grid gap-2 ${heart.strain != null || heart.hardMinutes != null ? "grid-cols-3" : "grid-cols-2"}`}>
                {tile("Average", `${heart.avg}`, "bpm", "avg")}
                {tile("Peak", `${heart.peak}`, "bpm", "peak")}
                {/* Minutes hard need a maximum heart rate, from their date of birth; without one, left out. */}
                {heart.strain != null ? tile("Strain", `${Math.round(heart.strain * 10) / 10}`, "WHOOP, of 21", "strain")
                  : heart.hardMinutes != null ? tile("Hard", `${heart.hardMinutes} min`, "at 80% of max", "hard") : null}
              </div>
            ) : (
              <p className="text-sm" style={muted} data-summary-waiting="">
                {dev.after?.waiting
                  ? `The heart rate isn't in yet: ${dev.tracker === "whoop" ? "WHOOP scores a workout a little after it ends" : `it comes when ${s.self ? "your" : "their"} phone syncs with the ${t.name} app`}. It shows on the session later.`
                  : "No heart rate came for this workout."}
              </p>
            )}
            {dev.after?.recovery && <p className="text-xs" style={muted}>Down to {dev.after.recovery.bpm} bpm within {dev.after.recovery.minutes} minutes, {dev.after.recovery.drop} under the peak.</p>}
          </section>
        )}

        <section className="grid gap-1" data-summary-exercises="">
          <p className="text-sm font-medium">Exercises</p>
          {s.items.map((x, k) => (
            <div key={k} className="flex gap-2 text-sm py-1 border-t first:border-t-0" style={{ borderColor: "var(--iron-line)" }}>
              <span className="w-7 flex-none text-xs font-semibold pt-0.5" style={{ color: x.color }}>{x.label}</span>
              <div className="min-w-0 flex-1">
                <span className="block font-medium">{x.name}</span>
                <span className="block text-xs" style={x.text ? muted : { color: "var(--ember)" }}>{x.text || "Not done"}</span>
                {/* Its last time, and what moved since (Glenn, 31 Dec 2026). */}
                {x.was && <span className="block text-xs" style={muted} data-summary-was="">{colDay(x.was.doneOn)}: {x.was.text}</span>}
                {/* How each set felt (How was set 1?), for the trainer: Set 1 ✓ · Set 2 ↑. */}
                {(x.work || []).some(w => w.feel) && (
                  <span className="block text-xs" style={muted} data-summary-felt=""
                    aria-label={`How the sets felt: ${x.work.map((w, n) => (w.feel ? `set ${n + 1} ${feelWord(w.feel).toLowerCase()}` : null)).filter(Boolean).join(", ")}`}>
                    Felt: {x.work.map((w, n) => (w.feel ? `Set ${n + 1} ${feelMark(w.feel)}` : null)).filter(Boolean).join(" · ")}
                  </span>
                )}
                {x.change && <span className="block text-xs" style={{ color: "#B7791F" }}>{x.change}</span>}
                {x.pain && <span className="block text-xs" style={{ color: "var(--ember)" }}>{x.pain}</span>}
              </div>
              {x.delta && (
                <span className="flex-none self-start text-xs font-medium tabular-nums rounded-full px-2 py-0.5 mt-0.5"
                  style={{ color: upColor(x.delta.dir), background: "var(--chalk)", boxShadow: "inset 0 0 0 1px var(--iron-line)" }} data-summary-delta={x.delta.kind}>
                  {changeWords(x.delta, s.units)}
                </span>
              )}
            </div>
          ))}
        </section>
        {(s.effort || s.felt) && vol > 0 && (
          <p className="text-sm" data-summary-went=""><span style={muted}>How it went: </span>{[s.effort ? `${s.effort} out of 10, ${EFFORT[s.effort].toLowerCase()}` : "", s.felt].filter(Boolean).join(" · ")}</p>
        )}
      </div>
      <div className="p-4 border-t flex-none" style={{ borderColor: "var(--iron-line)" }}>
        {/* Share my workout (ShareWorkout.jsx; Glenn, 2 Jan 2027): on the person's own page, for a workout with something done. */}
        {s.self && s.done > 0 && (
          <button type="button" className="cx-btn-quiet w-full py-2.5 text-sm mb-2 flex items-center justify-center gap-2" onClick={() => setSharing(true)} data-summary-share="">
            <Share2 size={16} aria-hidden="true" />Share my workout
          </button>
        )}
        <button type="button" autoFocus className="cx-btn-primary w-full py-2.5 text-sm" onClick={onDone} data-summary-done="">{s.closeWord || "Done"}</button>
      </div>
      {sharing && <ShareWorkout s={s} onClose={() => setSharing(false)} />}
    </div>
  );
}

/* An exercise's last time on the summary, and its change since: { was: { doneOn, text }, delta } or nothing. */
function wasOf(now, before, units) {
  if (!before?.entry?.done) return {};
  const c = now ? exerciseChange(now, before.entry) : null;
  return { was: { doneOn: before.doneOn, text: entryText(before.entry, units) }, ...(c ? { delta: c } : {}) };
}

/*
 * A logged session's summary, opened from its row (Glenn, 31 Dec 2026: "Let's have this summary accessible on the
 * completed session when we click it. Let's put a chevron on that card"): the same screen, built from what was kept,
 * the log's entries and its start and end; the tracker asked again over those times. `day` (from the program, if it
 * is still there) gives the exercises' numbers and the planned minutes.
 */
export function SessionSummary({ log, day = null, units = "imperial", self = false, who = "", clientId = "", logs = [], onClose }) {
  const s = (() => {
    const marked = !!log.details?.marked;
    const startMs = msOf(log.doneOn, log.details?.start), endMs = msOf(log.doneOn, log.details?.end);
    const timed = startMs != null && endMs != null && endMs > startMs;
    const labels = day ? labelsFor(day.exercises) : [];
    const at = new Map((day?.exercises || []).map((e, i) => [e.id, labels[i]?.label]));
    const work = log.entries.map(e => (e.sets || []).filter(x => !x.warmup));
    /* The same workout's earlier sessions and each exercise's last time, from the sessions list (Glenn, 31 Dec 2026). */
    const earlier = marked ? { sessions: [], byExercise: new Map() } : earlierThan(logs, log);
    return {
      before: earlier.sessions, compareWord: "This one",
      dayName: log.dayName, who, self, units, doneOn: log.doneOn, closeWord: "Close", logId: log.id,
      plannedMins: day ? (day.minutes || Math.round((sessionSeconds(day.exercises) + partSeconds(day.warmup) + partSeconds(day.cooldown)) / 60)) : null,
      startMs: timed ? startMs : null, endMs: timed ? endMs : null,
      total: log.entries.length, done: marked ? log.entries.length : log.entries.filter(e => e.done).length,
      sets: work.reduce((t, w) => t + w.length, 0),
      plannedSets: log.entries.reduce((t, e) => t + plannedSetCount(e.planned), 0),
      reps: work.reduce((t, w) => t + w.reduce((u, x) => u + (x.reps || 0), 0), 0),
      volumeKg: work.reduce((t, w) => t + w.reduce((u, x) => u + (!x.bodyweight && x.reps && x.weightKg ? x.reps * x.weightKg : 0), 0), 0),
      effort: log.details?.effort || null, felt: (FELT.find(([k]) => k === log.details?.felt) || [])[1] || "",
      items: log.entries.map((e, i) => ({
        ...wasOf(e.done && !marked ? e : null, earlier.byExercise.get(e.done ? doneExerciseId(e) : null), units),
        label: at.get(e.peId) || String(i + 1), color: "var(--accent)", name: e.name,
        ex: e.done ? doneExerciseId(e) : "", work: e.done && !marked ? (e.sets || []).filter(x => !x.warmup) : [],
        text: marked ? "As planned" : e.done ? (e.sets?.length ? entryText(e, units) : "Done") : "",
        change: e.done && e.change ? changeText(e) : "", pain: e.pain ? painText(e) : "",
      })),
      trackerPath: timed ? `${self ? "/me" : `/clients/${encodeURIComponent(clientId)}`}/tracker/session?start=${startMs}&end=${endMs}` : null,
    };
  })();
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <WorkoutSummary s={s} onDone={onClose} />
    </div>,
    document.body,
  );
}

function MorningCard({ m }) {
  const t = trackerOf(m.tracker);
  const bits = [m.hrv != null ? `HRV ${m.hrv}` : "", m.restingHr != null ? `resting ${m.restingHr} bpm` : "", m.sleepSeconds ? `slept ${sleepWords(m.sleepSeconds)}` : ""].filter(Boolean);
  return (
    <div className="rounded-[10px] border px-3 py-2" style={{ borderColor: "var(--iron-line)" }} data-log-morning={m.tracker || "oura"}>
      <span className="block text-xs" style={muted}>This morning, from {m.tracker === "oura" || !m.tracker ? "the Oura ring" : t.by}</span>
      {m.score != null && (
        <span className="block text-lg font-medium tabular-nums" style={{ color: toneOf(m.label) }}>
          {t.score} {m.score}{t.unit}{m.label ? <span className="text-sm font-normal"> · {m.label}</span> : null}
        </span>
      )}
      {bits.length > 0 && <span className={`block ${m.score != null ? "text-xs" : "text-sm font-medium"}`} style={m.score != null ? muted : undefined}>{bits.join(" · ")}</span>}
      {m.low?.length > 0 && <span className="block text-xs" style={muted}>Low: {m.low.slice(0, 3).join(", ")}</span>}
    </div>
  );
}

/* Change something, as a dialog (Glenn, 31 Dec 2026: "rename this to "change something". Can we have something was
   changed content into a dialog instead so we don't need to scroll? On that dialog, have a tick box that says it's a
   permanent change, that sends it to the trainer for approval (or any changes the trainer decides)"). What was
   changed, the exercise it was changed to, why, and the tick; Save keeps it on the exercise, Take the change off
   drops it. One already put on the program, or answered, shows that instead of the tick. */
/* How was set 1? (Glenn, 2 Jan 2027: "When adding another set, after the first set, lets have a dialog pop up with a
   quick 'how was last set?' (or something similar), and have three one tap buttons 'need to go down', 'just enough',
   'can go up' ... This will help the trainer, and coach iq recommended the next set weight/rep etc"). Before Add a
   set, for each exercise whose set before has something in it: one row of three for each (exercises done together
   are asked in one). It answers when each is answered; Skip adds the set as before; ✕ or Escape adds nothing.
     asks    [{ j, label, color, name, words }]; setNo, the set asked about */
function FeelSheet({ asks, setNo, onAnswer, onSkip, onClose }) {
  const [got, setGot] = useState({});
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  const pick = (j, f) => {
    const next = { ...got, [j]: f };
    setGot(next);
    if (asks.every(a => next[a.j])) onAnswer(next);
  };
  const look = { down: { color: "var(--tick-part)", Icon: ArrowDown }, right: { color: "var(--accent)", Icon: Check }, up: { color: "var(--tick-done)", Icon: ArrowUp } };
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center" style={{ zIndex: 50 }}>
      <button type="button" className="absolute inset-0 w-full h-full cursor-default" style={{ background: "rgba(0,0,0,0.55)" }} aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="cx-feel-title" className="cx-card relative w-full sm:max-w-md rounded-b-none sm:rounded-2xl"
        style={{ color: "var(--ink)", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }} data-log-feel="">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
          <h2 id="cx-feel-title" className="cx-display text-lg">How was set {setNo}?</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="px-4 grid gap-3">
          {asks.map(a => (
            <div key={a.j} className="grid gap-1.5" role="group" aria-label={`${a.label ? `${a.label} ` : ""}${a.name}, set ${setNo}`}>
              <div className="flex items-baseline gap-2 rounded-xl pl-3 pr-2 py-1.5 text-sm"
                style={{ background: `color-mix(in srgb, ${a.color || "var(--accent)"} 16%, var(--paper))`, boxShadow: `inset 4px 0 0 ${a.color || "var(--accent)"}` }}>
                <span className="font-medium min-w-0 truncate">{a.label && <span className="font-bold mr-1.5" style={{ color: a.color }}>{a.label}</span>}{a.name}</span>
                <span className="ml-auto flex-none tabular-nums text-xs" style={{ color: "var(--iron)" }}>{a.words}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {FEELS.map(([k, words]) => {
                  const { color, Icon } = look[k];
                  const on = got[a.j] === k;
                  return (
                    <button key={k} type="button" aria-pressed={on} data-feel={k} onClick={() => pick(a.j, k)}
                      className="min-h-[72px] rounded-xl border flex flex-col items-center justify-center gap-1 text-sm font-medium"
                      style={on ? { borderColor: color, background: `color-mix(in srgb, ${color} 22%, var(--paper))`, color: "var(--ink)" }
                        : { borderColor: "var(--iron-line)", background: "var(--chalk)", color: "var(--ink)" }}>
                      <Icon size={22} strokeWidth={2.5} style={{ color }} aria-hidden="true" />{words}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <button type="button" className="cx-link text-sm justify-self-center py-2" onClick={onSkip} data-feel-skip="">Skip</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ChangeDialog({ r, label, base, self, who, onSave, onClose }) {
  const [c, setC] = useState(() => (r.change ? { ...r.change } : null));
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const settled = r.change?.permanent && r.change.answer && r.change.answer !== "open";
  const needsTo = c && CHANGED_TO.has(c.kind) && !c.exerciseId;
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="cx-change-title" className="cx-card w-full sm:max-w-md max-h-[92vh] flex flex-col" style={{ color: "var(--ink)" }} data-log-change-dialog="">
        <div className="p-4 grid gap-1.5 text-xs overflow-y-auto" style={muted}>
          <div className="mb-1">
            <h2 id="cx-change-title" className="cx-display text-lg" style={{ color: "var(--ink)" }}>Change something</h2>
            <p className="text-sm">{label} {r.e.name}</p>
          </div>
          <span className="font-medium" style={{ color: "var(--ink)" }}>What was changed?</span>
          <Chips label={`${r.e.name}: what was changed`} options={c?.kind === "equipment" ? CHANGES : CHANGE_CHOICES} value={c?.kind || null}
            onChange={(kind) => setC(kind ? { kind, reason: c?.reason || "", ...(c?.permanent ? { permanent: true } : {}) } : null)} />
          {c && CHANGED_TO.has(c.kind) && (
            <PickExercise base={base} kind={c.kind} exerciseId={r.e.exerciseId}
              value={c.exerciseId ? { id: c.exerciseId, name: c.exerciseName } : null}
              onPick={(x) => setC({ ...c, exerciseId: x?.id || "", exerciseName: x?.name || "" })} />
          )}
          {c && (
            <>
              <span className="font-medium mt-1" style={{ color: "var(--ink)" }}>Why?</span>
              <Chips label={`${r.e.name}: why it was changed`} options={REASONS} value={c.reason || null}
                onChange={(reason) => setC({ ...c, reason: reason || "" })} />
              {settled ? (
                <p className="mt-2 text-sm flex items-center gap-1.5" style={{ color: "var(--ink)" }} data-log-change-settled="">
                  <Check size={15} aria-hidden="true" /> {r.change.answer === "applied" || r.change.answer === "approved" ? "Put on the program" : r.change.answer === "changed" ? "The trainer changed the program their way" : "The trainer kept the program as it was"}
                </p>
              ) : (
                <label className="mt-2 flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: "var(--ink)" }}>
                  <input type="checkbox" className="mt-0.5 w-5 h-5 flex-none" style={{ accentColor: "var(--accent)" }} checked={!!c.permanent}
                    onChange={(e) => setC({ ...c, permanent: e.target.checked })} data-log-permanent="" />
                  <span>
                    <span className="block font-medium">Make this a permanent change</span>
                    <span className="block text-xs" style={muted}>
                      {self ? "Asks your trainer to change your program to this from now on. They approve it, or change it their own way."
                        : `Changes ${who}'s program to this from now on, when you save the log.`}
                    </span>
                  </span>
                </label>
              )}
            </>
          )}
        </div>
        <div className="p-4 border-t cx-btn-share" style={{ borderColor: "var(--iron-line)" }}>
          <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={!c || needsTo}
            onClick={() => onSave(c)}>Save</button>
          {r.change && !settled
            ? <button type="button" className="cx-quiet py-2.5 text-sm" onClick={() => onSave(null)}>Take the change off</button>
            : <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function StartAsk({ day, who, plannedMins, sets, busy, error, morning, readiness, weighing = null, onReady, onStart, onMark, onPast, onCancel }) {
  const [at] = useState(() => Date.now());
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onCancel]);
  const box = { borderColor: "var(--iron-line)" };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="cx-start-title" className="cx-card w-full sm:max-w-sm" style={{ color: "var(--ink)" }} data-log-start="">
      <div className="p-4 grid gap-3">
        <div>
          <h2 id="cx-start-title" className="cx-display text-lg">Start the workout?</h2>
          <p className="text-sm" style={muted}>{day.name}{who ? ` · ${who}` : ""}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[10px] border px-3 py-2" style={box}>
            <span className="block text-xs" style={muted}>Starts</span>
            <span className="block text-lg font-medium tabular-nums">{clockText(at)}</span>
            <span className="block text-xs" style={muted}>now</span>
          </div>
          {plannedMins > 0 && (
            <div className="rounded-[10px] border px-3 py-2" style={box} data-log-ends="">
              <span className="block text-xs" style={muted}>Should end about</span>
              <span className="block text-lg font-medium tabular-nums">{clockText(at + plannedMins * 60000)}</span>
              <span className="block text-xs" style={muted}>about {plannedMins} min</span>
            </div>
          )}
        </div>
        <p className="text-sm" style={muted}>{day.exercises.length} {day.exercises.length === 1 ? "exercise" : "exercises"}, {sets} {sets === 1 ? "set" : "sets"}, with the rests the plan gives.</p>
        {morning && <MorningCard m={morning} />}
        {/* How they came in, smaller, to answer before starting if they like (Glenn, 30 Dec 2026: "Let's also have them
            answer (optionally) the how you came in questions on the same dialog. Let's make a smaller version of that in
            there"). The same answers as the log's own How you came in. */}
        <div className="grid gap-1" role="group" aria-label={who ? `How ${who} came in, optional` : "How you came in, optional"} data-log-start-ready="">
          <span className="text-sm font-medium">{who ? `How ${who} came in` : "How you came in"} <span className="text-xs font-normal" style={muted}>· optional</span></span>
          {READINESS.map(([k, label, lo, hi]) => (
            <div key={k} className="grid grid-cols-[4.75rem_1fr] items-center gap-2">
              <span className="text-xs" style={muted} title={`1 ${lo.toLowerCase()} · 5 ${hi.toLowerCase()}`}>{label}</span>
              <div className="flex gap-1.5" role="group" aria-label={`${label}, 1 ${lo.toLowerCase()} to 5 ${hi.toLowerCase()}`}>
                {[1, 2, 3, 4, 5].map(v => (
                  <button key={v} type="button" aria-pressed={readiness[k] === v}
                    className="w-8 h-8 rounded-full text-xs font-medium flex items-center justify-center" style={readiness[k] === v ? onStyle : offStyle}
                    onClick={() => onReady(k, readiness[k] === v ? null : v)}>{v}</button>
                ))}
                <span className="self-center text-[11px] ml-1 truncate" style={muted}>{readiness[k] ? (readiness[k] <= 2 ? lo : readiness[k] >= 4 ? hi : "") : ""}</span>
              </div>
            </div>
          ))}
        </div>
        {weighing && (() => {
          /* No weight in their Measurements, or none in the last week: weigh them now, if you like. */
          const u = weighing.units === "metric" ? "kg" : "lb";
          const days = weighing.on ? Math.round((Date.now() - new Date(`${weighing.on}T00:00:00`).getTime()) / 86400000) : null;
          const when = weighing.on ? new Date(`${weighing.on}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
          return (
            <div className="rounded-[10px] border px-3 py-2.5 grid gap-1.5" style={{ borderColor: "color-mix(in srgb, var(--accent) 45%, transparent)", background: "var(--accent-soft)" }} data-log-weigh="">
              <span className="text-sm font-medium">{who ? `Weigh ${who}?` : "Weigh yourself?"} <span className="text-xs font-normal" style={muted}>· optional</span></span>
              <span className="text-xs" style={muted}>
                {weighing.on ? `Last weighed ${when}: ${shownWeight(weighing.kg, weighing.units)} ${u}, ${days} days ago.` : "No weight in their Measurements yet."} It goes into Measurements, and with any set done at body weight.
              </span>
              <label className="relative">
                <input type="text" inputMode="decimal" className="cx-input text-[15px] w-full min-h-[44px]" style={{ color: "var(--ink)", paddingRight: "2.2rem" }}
                  value={weighing.value} placeholder={weighing.kg ? shownWeight(weighing.kg, weighing.units) : ""}
                  onChange={(e) => weighing.set(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6))}
                  aria-label={`${who ? `${who}'s` : "Your"} weight today, in ${u}`} data-log-weigh-input="" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm" style={muted} aria-hidden="true">{u}</span>
              </label>
            </div>
          );
        })()}
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        <div className="cx-btn-share">
          <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} onClick={onStart} data-log-begin="">Start workout</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onCancel}>Cancel</button>
        </div>
        <div className="grid gap-1 pt-1 border-t" style={box}>
          <button type="button" className="cx-btn-row w-full mt-2" disabled={busy} aria-busy={busy} onClick={onMark} data-log-mark="">
            <Check size={15} aria-hidden="true" /> {busy ? <BusyWords>Saving…</BusyWords> : "Mark it done"}
          </button>
          <p className="text-xs" style={muted}>Saves it as done today, with nothing written about the exercises.</p>
          <button type="button" className="cx-link text-sm justify-self-start mt-1" onClick={onPast} data-log-past="">It was on another day</button>
        </div>
      </div>
    </div>
  );
}

/* A small heading inside the form. */
/* Studio's GroupHead: sentence case, 15px semibold, in ink. */

function LogForm({ program, day, existing = null, units = "imperial", appointmentId = null, date = null, start = null, duration = null, past = false, self = false, onClose, onSaved, onSignedOut }) {
  const first = (program.clientName || "").split(" ")[0] || "the client";
  /* The client logging their own session on /me (phase 3): the same form, said to them, through /me's routes. */
  const base = self ? "/me" : "";
  const was = new Map((existing?.entries || []).map(e => [e.peId, e]));
  const keyOf = draftKey({ programId: program.id, dayId: day.id, existingId: existing?.id, self });
  /* "start" asks Start the workout?; "live" is the workout going on now, with its clock; "past" is a day gone, or a
     session being changed: no clock, both times typed. Coming back to the one on-going opens straight into it. */
  const [resumed] = useState(() => {
    const live = existing ? null : readLive();
    const kept = live?.key === keyOf ? readDraft(keyOf) : null;
    return live?.key === keyOf ? { live, data: kept?.data || null } : null;
  });
  /* `past`: a workout already done, as one a tracker recorded (Log it as a session; 2 Jan 2027): its times, no clock. */
  const [mode, setMode] = useState(existing ? "past" : resumed ? "live" : past || (date && date !== todayIso()) ? "past" : "start");
  const [since, setSince] = useState(resumed?.live.since || null);
  const k0 = resumed?.data || null;
  const [doneOn, setDoneOn] = useState(k0?.doneOn || existing?.doneOn || date || todayIso());
  const [note, setNote] = useState(k0?.note ?? existing?.note ?? "");
  const old = existing?.details || {};
  const [details, setDetails] = useState(k0?.details ? { readiness: {}, ...k0.details } : {
    readiness: { ...(old.readiness || {}) }, effort: old.effort ?? null, felt: old.felt || null,
    start: old.start || (existing ? "" : hhmm(start)), end: old.end || (existing ? "" : start != null && duration ? hhmm(start + duration) : ""),
  });
  const setDetail = (patch) => setDetails(d => ({ ...d, ...patch }));
  const setReadiness = (k, v) => setDetails(d => ({ ...d, readiness: { ...d.readiness, [k]: v } }));
  /* This morning's from their tracker, for Start the workout?: asked once, quietly; nothing shows without one. */
  const [morning, setMorning] = useState(null);
  useEffect(() => {
    if (existing || !program.clientId && !self) return undefined;
    let alive = true;
    let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* the server's */ }
    const q = `tz=${encodeURIComponent(tz)}`;
    (self ? apiRequest("GET", `/me/tracker/today?${q}`).then(o => o.morning)
      : apiRequest("GET", `/trackers/today?clients=${encodeURIComponent(program.clientId)}&${q}`).then(o => o.readiness?.[program.clientId] || null))
      .then(m => { if (alive && m && (m.score != null || m.hrv != null)) setMorning(m); }).catch(() => {});
    return () => { alive = false; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const toBox = (s) => ({
    reps: s.reps == null ? "" : String(s.reps), weight: shownWeight(s.weightKg, units),
    seconds: s.seconds == null ? "" : String(s.seconds), distance: s.distance == null ? "" : String(s.distance),
    warmup: !!s.warmup, form: !!s.form, bw: !!s.bodyweight, bodyKg: s.bodyweight ? s.bodyKg ?? null : null, feel: s.feel || "",
  });
  /* Each exercise starts with no sets (Glenn, 30 Dec 2026: "all exercises need to start empty"), the first opened. A
     session being changed shows its sets; one logged as done as planned (before 1.0.271) shows the plan's. */
  const keptRows = new Map((k0?.rows || []).map(({ peId, ...r }) => [peId, r]));
  const [rows, setRows] = useState(() => day.exercises.map((e, i) => {
    const o = was.get(e.id);
    const planned = o?.planned?.measure ? o.planned : { ...plannedOf(e), ...(o?.planned || {}), measure: plannedOf(e).measure, unit: plannedOf(e).unit };
    const fresh = {
      e, planned, note: o?.note || "", noting: !!o?.note,
      /* The first exercise opens, with the rest of its superset or giant set. */
      open: existing ? false : day.exercises.slice(1, i + 1).every(x => x.superset),
      sets: (o?.sets?.length ? o.sets : o?.done && !existing?.details?.marked ? setsToFill(planned) : []).map(toBox),
      change: o?.change || null, changing: !!o?.change,
      pain: o?.pain || null, paining: !!o?.pain,
    };
    return keptRows.has(e.id) ? { ...fresh, ...keptRows.get(e.id), e } : fresh;
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /* Pairs as /me numbers them (3a, 3b), the set last written in (for the rest bar) and the set Plates is open for. */
  const labels = labelsFor(day.exercises);
  const [touched, setTouched] = useState(null);
  /* One set open at a time in each card, the rest folded to a line (Glenn, 31 Dec 2026: "Just like exercises when we go
     from to another, it closes and opens accordion, lets do the same with the sets, once we add another set close the
     other sets in an accordion and have the set info in one row closed instead. Show them like now when opened"). Kept
     by the card's first row: a set's index in a single card, the set's number in a group (-1 the warm-ups). Not kept:
     the last set is open, so a new set opens and the one before folds. */
  const [openSet, setOpenSet] = useState({});
  const openSetAt = (a, n) => setOpenSet(o => ({ ...o, [a]: n }));
  const lastSetOpen = (a) => setOpenSet(o => { const c = { ...o }; delete c[a]; return c; });
  const [plating, setPlating] = useState(null);
  /* The summary shown once End workout has saved it. */
  const [summary, setSummary] = useState(null);
  /* The exercise Change something is open for. */
  const [changingAt, setChangingAt] = useState(null);
  /* The client's latest body weight (Measurements), shown in Plates beside BW; the trainer's view only (/me can't
     read a client's measurements this way). */
  const [bodyKg, setBodyKg] = useState(null);
  /* When it was taken ("2026-12-20"), and today's weight typed on Start workout (Glenn, 31 Dec 2026: "let's have a
     reminder on the "start workout" dialog to weigh themselves (and input it there) if we dont have a measurement or
     the last one was more than a week ago"). `weigh` is null until the trainer's side has asked. */
  const [bodyOn, setBodyOn] = useState(null);
  const [weigh, setWeigh] = useState(null);
  useEffect(() => {
    if (self || !program.clientId) return undefined;
    let alive = true;
    apiRequest("GET", `/clients/${program.clientId}/tests`).then(d => {
      if (!alive) return;
      setBodyKg(d.latestWeightKg ?? null); setBodyOn(d.latestWeightOn ?? null); setWeigh("");
    }).catch(() => {});
    return () => { alive = false; };
  }, [self, program.clientId]);
  /* The log's own number pad (SetPad; Glenn, 31 Dec 2026: "i don't like that the os keyboard keeps pushing up
     everything ... a numeric pad we just tap"), in place of the phone's keyboard and the reps' quick picks: `{ i, k, f }`,
     the set and its box ("amount" or "weight") being filled, or null. */
  const [pad, setPad] = useState(null);
  /* The set's boxes flash once the pad is put away, so the eye goes back to what was just typed (Glenn, 2 Jan 2027:
     "When we press done here (or close this numeric pad), can you flash and glow the fields we just inputted in so our
     eyes goes back to that area"): brought into view if the pad covered them, then cx-pad-flash's glow (index.css). */
  const flashSet = (i, k) => requestAnimationFrame(() => {
    const boxes = [...document.querySelectorAll(`[data-pad-box^="${i}:${k}:"]`)];
    if (!boxes.length) return;
    boxes[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
    for (const b of boxes) { b.classList.remove("cx-pad-flash"); void b.offsetWidth; b.classList.add("cx-pad-flash"); }
    setTimeout(() => boxes.forEach(b => b.classList.remove("cx-pad-flash")), 1700);
  });
  const padDone = () => { const p = pad; setPad(null); if (p) flashSet(p.i, p.k); };
  /* Where the log scrolls to when the pad opens (Glenn, 2 Jan 2027: "If there is room, scroll up the top of the
     exercise ... otherwise just have enough scroll so you at least see the input field at the bottom with a little bit
     of room below it as well"): the exercise's card to the top of the log when its set still shows above the pad;
     if not, only as far as puts the set just above the pad, 16 px clear. The log gets room at its foot the pad's
     height while it is open, so the last exercise's set can come up above it too. */
  useEffect(() => {
    if (!pad) return undefined;
    const body = bodyRef.current;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.querySelector(`[data-pad-box="${pad.i}:${pad.k}:${pad.f}"]`);
      const row = el?.closest("[data-log-set-row]") || el;
      if (!row || !body) return;
      const panel = document.querySelector("[data-set-pad] [role=dialog]");
      const padTop = panel ? panel.getBoundingClientRect().top : window.innerHeight;
      body.style.paddingBottom = panel ? `${Math.max(0, body.getBoundingClientRect().bottom - padTop) + 16}px` : "";
      const b = body.getBoundingClientRect(), r = row.getBoundingClientRect();
      const card = row.closest("[data-log-card-at]")?.getBoundingClientRect() || r;
      const seen = Math.min(b.bottom, padTop) - 16;
      const toCard = card.top - (b.top + 8);
      const by = r.bottom - toCard <= seen ? toCard
        : r.bottom > seen ? Math.min(r.bottom - seen, r.top - (b.top + 8))
        : r.top < b.top + 8 ? r.top - (b.top + 8) : 0;
      if (Math.abs(by) > 1) body.scrollBy({ top: by, behavior: "smooth" });
    }));
    return () => { body.style.paddingBottom = ""; };
  }, [pad]);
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
  /* The client's goal with a date (clients/Goal.jsx; Studio's prompt of 1 Jan 2027, its step 4): logging the goal's lift,
     one line above the next set, "Towards 185 by Mar 30: try 175 × 1 today", with Use it, which fills that set. Only a
     suggestion, never filled by itself; none when their trainer switched it off, on a day with pain written in, or
     once the target is reached (the server's nudgeOf). Coach programs have no deload weeks to skip. */
  const [goal, setGoal] = useState(null);
  useEffect(() => {
    if (existing || (!self && !program.clientId)) return undefined;
    let alive = true;
    apiRequest("GET", self ? "/me/goal" : `/clients/${program.clientId}/goal`).then(a => { if (alive && a.goal?.nudgeSet) setGoal(a.goal); }).catch(() => {});
    return () => { alive = false; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const set = (i, patch) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const setSet = (i, k, patch) => { setTouched({ i, k }); writeSet(i, k, patch); };
  const writeSet = (i, k, patch) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, sets: r.sets.map((s, n) => (n === k ? { ...s, ...patch } : s)) } : r)));
  const unit = units === "metric" ? "kg" : "lb";
  const took = minutesBetween(details.start, details.end);
  const plannedMins = day.minutes || Math.round((sessionSeconds(day.exercises) + partSeconds(day.warmup) + partSeconds(day.cooldown)) / 60);
  const live = mode === "live";

  /* A set counts once its reps, time or distance is written; the others are left out when it is saved. */
  const amountKey = (r) => (r.planned.measure === "time" ? "seconds" : r.planned.measure === "distance" ? "distance" : "reps");
  const filled = (r) => r.sets.filter(x => String(x[amountKey(r)] ?? "").trim() !== "");
  const n = (v) => (v === "" || v == null ? null : Number(v));
  const asSets = (r) => filled(r).map(x => ({
    reps: n(x.reps), weightKg: kgFrom(x.weight, units),
    ...(r.planned.measure === "time" ? { seconds: n(x.seconds) } : r.planned.measure === "distance" ? { distance: n(String(x.distance).replace(",", ".")) } : {}),
    ...(x.warmup ? { warmup: true } : {}), ...(x.form ? { form: true } : {}), ...(x.bw ? { bodyweight: true } : {}),
    ...(x.feel && !x.warmup ? { feel: x.feel } : {}),
    /* With it, their body weight then (Glenn, 31 Dec 2026: "When we save BW, and we have had a measurement, can we
       save the current weight (last weight measurement) that we have. It will be good for reference"): the one the
       set already kept, if it was saved before, or their latest from Measurements. */
    ...(x.bw && (x.bodyKg ?? bodyKg) ? { bodyKg: x.bodyKg ?? bodyKg } : {}),
  }));
  const tick = (r) => tickOf({ planned: r.planned, working: filled(r).filter(x => !x.warmup).length, change: r.change });
  const ticks = rows.map(tick);
  /* On the Exercises tab: how many are done, once one is. */
  const doneCount = ticks.filter(t => t === "done" || t === "swapped").length;

  /* The clock: from when it started (Started moves it), every second while the workout goes on. */
  const [clockNow, setClockNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return undefined;
    const id = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [live]);
  const startedMs = since ?? msOf(doneOn, details.start);
  const endsAbout = startedMs && plannedMins ? startedMs + plannedMins * 60000 : null;
  const [folded, setFolded] = useState(() => { try { return localStorage.getItem("coach-clock-folded") === "on"; } catch { return false; } });
  const fold = (on) => { setFolded(on); try { localStorage.setItem("coach-clock-folded", on ? "on" : "off"); } catch { /* not kept */ } };

  /* Closing with something changed asks first (Studio's DiscardDialog), the
     ×, Cancel and Escape alike (review phase 4). */
  const now = JSON.stringify({ doneOn, note, details, rows: rows.map(({ e, ...r }) => r) });
  const [opened] = useState(now);
  const [asking, setAsking] = useState(false);
  const tryClose = () => { if (busy || asking) return; if (now !== opened || mode === "live") setAsking(true); else onClose(); };

  /* Kept on the phone as it is typed (lib/log-drafts.js; Glenn, 29 Dec 2026: a day, "Build it"): reopening a log that
     wasn't saved offers it back. While the offer is up nothing is written over it. */
  const snapshot = () => ({ doneOn, note, details, rows: rows.map(({ e, ...r }) => ({ ...r, peId: e.id })) });
  const [offer, setOffer] = useState(() => {
    dropDrafts({ oldOnly: true });
    if (resumed) return null;
    const kept = readDraft(keyOf);
    if (!kept) return null;
    const fresh = snapshot();
    if (JSON.stringify(kept.data) === JSON.stringify(fresh)) { dropDraft(keyOf); return null; }
    return { ...kept, summary: draftSummary(kept.data, fresh) };
  });
  useEffect(() => {
    if (offer) return;
    if (live) writeDraft(keyOf, snapshot());
    else if (now === opened) dropDraft(keyOf); else writeDraft(keyOf, snapshot());
  }, [now, offer, live]);  // eslint-disable-line react-hooks/exhaustive-deps
  /* The card on other pages: how far along, and whether the log is on screen. */
  useEffect(() => {
    if (live) patchLive({ done: ticks.filter(t => t === "done" || t === "swapped").length, total: rows.length }, keyOf);
  }, [live, ticks.join()]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!live) return undefined;
    patchLive({ open: true }, keyOf);
    return () => patchLive({ open: false }, keyOf);
  }, [live]);  // eslint-disable-line react-hooks/exhaustive-deps

  /* Which part is open: a workout started opens on its exercises; a session written afterwards, on its day and times. */
  const [tab, setTab] = useState(() => (mode === "live" || mode === "start" ? "exercises" : "session"));
  const bodyRef = useRef(null);
  const pickTab = (k) => { setTab(k); if (bodyRef.current) bodyRef.current.scrollTop = 0; };
  /* The how-to under the title, opened by its (i). */
  const [about, setAbout] = useState(false);
  /* Shown once the countdown ends: the log grows in behind the rings. */
  const [revealed, setRevealed] = useState(false);
  /* Start the workout? (Glenn, 30 Dec 2026): it starts now, after the countdown. */
  function begin() {
    const t = Date.now();
    setSince(t); setDoneOn(todayIso()); setDetail({ start: hhmmOf(t), end: "" });
    startLive({ key: keyOf, programId: program.id, dayId: day.id, dayName: day.name, clientName: program.clientName || "", clientId: program.clientId, self, since: t, plannedMins, done: 0, total: rows.length });
    setMode("live");
  }
  /* Started changed while it goes on: the clock counts from there. */
  const moveStart = (v) => {
    setDetail({ start: v });
    const ms = msOf(doneOn, v);
    if (live && ms) { setSince(ms); patchLive({ since: ms }, keyOf); }
  };
  /* Put away (the ⌄): it goes on, with the card on every page to come back. */
  const putAway = () => { patchLive({ open: false }, keyOf); onClose(); };
  const carryOn = () => {
    const k = offer.data, byId = new Map(k.rows.map(({ peId, ...r }) => [peId, r]));
    setDoneOn(k.doneOn || doneOn); setNote(k.note || ""); setDetails(d => ({ ...d, ...(k.details || {}) }));
    setRows(rs => rs.map(r => (byId.has(r.e.id) ? { ...r, ...byId.get(r.e.id), e: r.e } : r)));
    setOffer(null);
  };
  const startAgain = () => { dropDraft(keyOf); setOffer(null); };
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape" && plating == null && !pad && !ending && mode !== "start") { if (live) putAway(); else tryClose(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  /* `extra` adds to the details: the time it ended (End workout), or marked (Mark it done). */
  /* This log's own mark, sent with it (lib/log-outbox.js): a send repeated after a lost answer is the same log. */
  const mark = useRef(null);
  if (!mark.current) mark.current = newMark();
  const [queued, setQueued] = useState(false);
  async function save(e, extra = {}) {
    e?.preventDefault?.();
    if (live && !extra.end) return;   // Enter in a box doesn't end the workout
    setBusy(true); setError("");
    const marked = !!extra.marked;
    const entries = rows.map(r => {
      const sets = marked ? [] : asSets(r);
      const done = sets.length > 0 || !!r.change?.kind;
      return {
        peId: r.e.id, done, note: marked ? "" : r.note, sets: sets.length ? sets : null,
        ...(!marked && done && r.change?.kind ? { change: r.change } : {}),
        ...(!marked && r.pain && (r.pain.joints?.length || r.pain.level) ? { pain: r.pain } : {}),
      };
    });
    const body = { programId: program.id, dayId: day.id, doneOn, note: marked ? "" : note, units, entries,
      details: marked ? { marked: true } : { ...details, ...extra }, ...(appointmentId ? { appointmentId } : {}), ...(existing ? {} : { mark: mark.current }) };
    const [method, path] = self ? ["POST", "/me/sessions"] : existing ? ["PUT", `/sessions/${existing.id}`] : ["POST", `/clients/${program.clientId}/sessions`];
    let out = null, isQueued = false;
    try {
      try { out = await apiRequest(method, path, body); } catch (err) {
        /* No signal: kept on the phone to go by itself (Ideas scout, 2 Jan 2027, idea 6). A change to a saved log isn't:
           it waits for the connection, as before. */
        const owner = ownerOf(self);
        if (!isNoSignal(err) || existing || !owner) throw err;
        if (!keepToSend({ owner, self, method, path, body, dayName: day.name, who: self ? "" : program.clientName || "" })) throw err;
        isQueued = true;
      }
      dropDraft(keyOf);
      clearLive(keyOf);
      if (extra.end && !marked) {
        const endMs = msOf(doneOn, extra.end) ?? Date.now();
        const work = rows.map(r => asSets(r).filter(x => !x.warmup));
        const startMs = startedMs ?? endMs - 60000;
        /* The same workout before, without this one when it is an edit (Glenn, 31 Dec 2026). */
        const before = (day.lastSessions || []).filter(x => x.id !== existing?.id && x.doneOn <= doneOn);
        const lastOfRow = (r) => (r.e.recent || []).find(x => x.doneOn < doneOn || (!existing && x.doneOn === doneOn)) || null;
        setSummary({
          before, queued: isQueued,
          out, dayName: day.name, who: self ? "" : program.clientName || "", self, units, plannedMins, doneOn, logId: "",
          /* The time check is the trainer's: they change the program (TimeCheck). */
          timeCheck: self || existing || isQueued ? null : { dayId: day.id, programId: program.id },
          startMs, endMs: Math.max(endMs, startMs + 60000),
          total: rows.length, done: entries.filter(x => x.done).length,
          sets: work.reduce((t, w) => t + w.length, 0),
          plannedSets: rows.reduce((t, r) => t + plannedSetCount(r.planned), 0),
          reps: work.reduce((t, w) => t + w.reduce((u, x) => u + (x.reps || 0), 0), 0),
          volumeKg: work.reduce((t, w) => t + w.reduce((u, x) => u + (!x.bodyweight && x.reps && x.weightKg ? x.reps * x.weightKg : 0), 0), 0),
          effort: details.effort || null, felt: (FELT.find(([k]) => k === details.felt) || [])[1] || "",
          items: rows.map((r, i) => {
            const got = asSets(r);
            /* A swap for another exercise isn't compared with the planned one's last time. */
            return { ...(r.change?.exerciseId ? {} : wasOf(got.length ? { done: true, sets: got } : null, lastOfRow(r), units)),
              label: labels[i]?.label, color: groupColor[i], name: r.e.name,
              ex: got.length ? r.change?.exerciseId || r.e.exerciseId : "", work: got.filter(x => !x.warmup),
              text: got.length ? entryText({ done: true, planned: r.planned, sets: got }, units) : r.change?.kind ? "Done" : "",
              change: r.change?.kind ? changeText({ ...r, done: true }) : "", pain: r.pain && (r.pain.joints?.length || r.pain.level) ? painText(r) : "" };
          }),
          trackerPath: existing || isQueued ? null : `${self ? "/me" : `/clients/${encodeURIComponent(program.clientId)}`}/tracker/session?start=${startMs}&end=${Math.max(endMs, startMs + 60000)}`,
        });
      } else if (isQueued) setQueued(true);
      else onSaved?.(out, day);
    } catch (err) {
      if (err.status === 401 && onSignedOut) onSignedOut();
      else setError(err.message || "That didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }
  /* End workout: it ends now. With exercises short of their plan, it asks first. */
  const [ending, setEnding] = useState(null);
  const endWorkout = () => {
    const short = ticks.filter(t => t === "part").length, none = ticks.filter(t => t === "none").length;
    const at = Date.now();
    if (short || none) setEnding({ at, short, none }); else save(null, { end: hhmmOf(at) });
  };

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
  /* Each exercise, or each superset or giant set, has a colour of its own down its side and on its number (Glenn,
     30 Dec 2026: "have each exercise or superset/giant set group get its own (random) color (but each exercise or
     group is unique with its color) so we can see it clearly that it's a separate exercise"). Eight colours
     (--grp-0 … --grp-7, src/index.css), in an order shuffled from the day's id, so a day keeps its colours from one
     workout to the next and no two of its first eight groups share one. */
  const groupColor = (() => {
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    let h = 0;
    for (const ch of String(day.id || day.name || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    for (let k = order.length - 1; k > 0; k--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (k + 1); [order[k], order[j]] = [order[j], order[k]]; }
    const of = [];
    let g = -1;
    day.exercises.forEach((x, i) => { if (i === 0 || !x.superset) g++; of.push(`var(--grp-${order[g % order.length]})`); });
    return of;
  })();
  /* Add a set: in a superset or giant set, the others in the group get one too, so the round is laid out (Glenn,
     30 Dec 2026: "When we add a set to one exercise, and it's in a group, lets add a set to other exercise(s) as
     well"). Only up to the same number of working sets, so one already ahead isn't pushed further; a set left empty
     is left out when it is saved. */
  /* With `feels` (How was set 1?, by row): the answer kept on the set before, and the new set from it (feelNext):
     Just right, the same, with no pad, the new boxes glowing; Too heavy or Could do more, a step less or more, the pad
     open on it with why. Without, as before: the pad on the new set. */
  const addSet = (i, feels = null) => {
    const [a, b] = groupOf(i);
    const working = (r) => r.sets.filter(x => !x.warmup).length;
    const want = working(rows[i]) + 1;
    const adds = [];
    for (let j = a; j <= b; j++) {
      const r = rows[j];
      if (r.sets.length >= MAX_SETS || (j !== i && working(r) >= want)) continue;
      const feel = feels?.[j] || "";
      const lastAt = r.sets.map((x, k) => (!x.warmup ? k : -1)).filter(k => k >= 0).pop() ?? -1;
      const base = nextSet(r);
      const to = feel ? feelNext({ set: base, feel, measure: r.planned.measure, units, setNo: working(r) }) : { patch: {}, field: null, why: "" };
      adds.push({ j, k: r.sets.length, feel, lastAt, set: { ...base, ...to.patch, ...(to.why ? { iq: to.why } : {}) }, field: to.field });
    }
    setRows(rs => rs.map((r, j) => {
      const add = adds.find(x => x.j === j);
      if (!add) return r;
      const sets = add.feel && add.lastAt >= 0 ? r.sets.map((x, k) => (k === add.lastAt ? { ...x, feel: add.feel } : x)) : r.sets;
      return { ...r, sets: [...sets, add.set] };
    }));
    const moved = adds.find(x => x.field);
    if (feels && adds.length && adds.every(x => x.feel === "right")) { setPad(null); adds.forEach(x => flashSet(x.j, x.k)); }
    else if (moved) setPad({ i: moved.j, k: moved.k, f: moved.field });
    else setPad({ i, k: rows[i].sets.length, f: "amount" });
  };
  /* Add a set, asking How was set 1? first when a set before it has something in it (not a warm-up). */
  const [feelAsk, setFeelAsk] = useState(null);
  const askThenAdd = (i) => {
    const [a, b] = groupOf(i);
    const working = (r) => r.sets.filter(x => !x.warmup).length;
    const want = working(rows[i]) + 1;
    const asks = [];
    for (let j = a; j <= b; j++) {
      const r = rows[j];
      if (r.sets.length >= MAX_SETS || (j !== i && working(r) >= want)) continue;
      const last = [...r.sets].reverse().find(x => !x.warmup);
      if (!last || String(last[amountKey(r)] ?? "").trim() === "") continue;
      asks.push({ j, label: labels[j]?.label || "", color: groupColor[j], name: swappedTo(r) || r.e.name, words: setWords(r, last), setNo: working(r) });
    }
    if (!asks.length) { addSet(i); return; }
    setFeelAsk({ i, asks, setNo: Math.max(...asks.map(x => x.setNo)) });
  };
  /* A new set starts as the last one written (Glenn, 31 Dec 2026: "When you already have a set in, and create a new
     set, copy the values from the last set and use that as the starting values for the new set"): its reps, time,
     distance and weight, from the last working set with anything in it; a warm-up's are not a working set's, so with
     only a warm-up in, it starts empty, with the plan's faint hint. Never its form flag. */
  const nextSet = (r) => {
    const last = [...r.sets].reverse().find(x => !x.warmup && ["reps", "weight", "seconds", "distance"].some(k => String(x[k] ?? "").trim() !== ""));
    if (last) return { ...EMPTY_SET, reps: last.reps ?? "", weight: last.weight ?? "", seconds: last.seconds ?? "", distance: last.distance ?? "", bw: !!last.bw };
    /* The first set takes the program's reps, time or distance when it is one number (Glenn, 31 Dec 2026: "When you
       create the first set, reps and time is empty, enter what is on the program, in this case 10 should've been
       automatically added to reps on pull ups"). A range (8–12) stays the grey hint: there is no one number to put. */
    const one = (key) => { if (/[–—-]|\bto\b/.test(String(r.planned.reps || ""))) return ""; const v = planHint(r, key); return v && /^\d+(\.\d+)?$/.test(v.trim()) ? v.trim() : ""; };
    const m = r.planned.measure;
    /* With earlier sessions, it starts where they point (Glenn, 31 Dec 2026: "incorporate those values from older
       sessions to determine the better reps/load/time for the exercises ... during the next time we log a session";
       next-time.js startSet, from the server): up after every set reached the top, the same after a miss. */
    const st = r.e.start;
    if (st) {
      return { ...EMPTY_SET, bw: !!st.bw, ...(st.weightKg ? { weight: shownWeight(st.weightKg, units) } : {}),
        ...(m === "time" ? { seconds: st.seconds != null ? String(st.seconds) : one("seconds") } : { reps: st.reps != null ? String(st.reps) : one("reps") }) };
    }
    /* Done at body weight last time, it starts at body weight again. */
    return { ...EMPTY_SET, bw: !!lastSets(r)[0]?.bodyweight, ...(m === "time" ? { seconds: one("seconds") } : m === "distance" ? { distance: one("distance") } : { reps: one("reps") }) };
  };
  /* One exercise open at a time, or one superset or giant set (Glenn, 30 Dec 2026: "lets just have one exercise or
     supersets/giant sets open at a time, collapsing all other exercises"): opening one closes the rest. */
  /* Opening or closing one focuses no box, so the phone's keyboard doesn't come up (Glenn, 31 Dec 2026: "When we open
     an accordion of exercises or groups, let's not focus on a field"): a box is focused only by Add a set, once. */
  const openOnly = (i) => { const [a, b] = groupOf(i); setRows(rs => rs.map((r, j) => ({ ...r, open: j >= a && j <= b }))); };
  /* Next (Glenn, 31 Dec 2026: "when we've reached the amount of sets that the program asks for for that
     exercise/group, then let's show a next link on the bottom right of that card that when clicked, it closes the
     current accordion and opens the next one (make sure we scroll to the top of that accordion)"): shown once every
     exercise in the card has its planned working sets in (the first number of "3–4"), and only if another card comes
     after it. */
  const planMet = (a, b) => rows.slice(a, b + 1).every(r => filled(r).filter(x => !x.warmup).length >= plannedSetCount(r.planned));
  const goNext = (b) => {
    const next = b + 1;
    if (next >= rows.length) return;
    openOnly(next);
    /* After the cards have redrawn: the next card's top at the top of what scrolls. */
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelector(`[data-log-card-at="${next}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    }));
  };
  const nextLink = (a, b) => (b + 1 < rows.length && planMet(a, b) ? (
    <div className="flex justify-end">
      <button type="button" className="cx-link text-sm inline-flex items-center gap-1" onClick={() => goNext(b)} data-log-next="">
        {(() => {
          /* "Next: 2 Arnold press", or for a group its numbers, "Next: 3a and 3b". */
          const [na, nb] = groupOf(b + 1);
          const ls = rows.slice(na, nb + 1).map((_, j) => labels[na + j]?.label);
          return nb > na ? `Next: ${ls.join(nb - na === 1 ? " and " : ", ")}` : `Next: ${ls[0]} ${rows[na].e.name}`;
        })()} <ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
  ) : null);
  const toggle = (i) => {
    if (!rows[i].open) return openOnly(i);
    const [a, b] = groupOf(i);
    setRows(rs => rs.map((r, j) => (j >= a && j <= b ? { ...r, open: false } : r)));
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
  const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(String(iso).slice(0, 4) !== String(new Date().getFullYear()) ? { year: "numeric" } : {}) }); /* the year when not this one (old Studio 2 sessions) */

  /* The boxes of one set: reps, a time or a distance, as the exercise is written, and the weight. Each is a button now:
     it opens the log's number pad (SetPad) for that box, so the phone's keyboard never comes up. What it shows is as
     before: the value, or last time's or the plan's in grey, and its unit. */
  const kindOf = (r) => (r.planned.measure === "time" ? "time" : r.planned.measure === "distance" ? "distance" : "reps");
  const keyOfKind = (kind) => (kind === "time" ? "seconds" : kind === "distance" ? "distance" : "reps");
  const amountHint = (r, k, s) => { const key = keyOfKind(kindOf(r)); return lastOf(r, k)?.[key] != null ? String(lastOf(r, k)[key]) : s.warmup ? undefined : planHint(r, key); };
  const weightHint = (r, k, s) => { const was = lastOf(r, k); return was?.weightKg != null ? shownWeight(was.weightKg, units) : s.warmup ? undefined : shownWeight(r.planned.weightKg, units) || undefined; };
  const boxStyle = (on, flagged) => ({ color: "var(--ink)", ...(on ? { borderColor: "var(--accent)", boxShadow: "0 0 0 1px var(--accent)" } : flagged ? { borderColor: "#B7791F" } : {}) });
  const amountBox = (r, i, s, k, label, flag = false) => {
    const kind = kindOf(r);
    const key = keyOfKind(kind);
    const tail = kind === "time" ? "" : kind === "distance" ? (r.planned.unit || "") : "reps";
    const words = kind === "time" ? "time" : kind === "distance" ? `distance in ${r.planned.unit || "units"}` : "reps";
    const v = String(s[key] ?? "");
    const hint = amountHint(r, k, s);
    const on = pad?.i === i && pad?.k === k && pad?.f === "amount";
    const shown = v ? (kind === "time" ? clockOf(v) : v) : hint ? (kind === "time" ? clockOf(hint) : hint) : "";
    return (
      <button type="button" className="cx-input text-[15px] w-full min-w-0 min-h-[44px] flex items-center justify-between gap-1 text-left tabular-nums"
        style={boxStyle(on, s.form && flag)} onClick={() => setPad({ i, k, f: "amount" })} data-pad-box={`${i}:${k}:amount`} aria-label={`${r.e.name}, ${label}, ${words}: ${v ? shown : "empty"}`}>
        <span className={`min-w-0 truncate whitespace-nowrap${!v && shown.length > 3 ? " text-[12px]" : ""}`} style={v ? undefined : { color: "var(--iron)", opacity: 0.6 }}>{shown}</span>
        {tail && <span className="text-[11px] flex-none" style={{ color: "var(--iron)" }} aria-hidden="true">{tail}</span>}
      </button>
    );
  };

  /* What an exercise's head says: its tick, the line under its name and last time. */
  const infoOf = (i) => {
    const r = rows[i];
    const t = ticks[i];
    const got = asSets(r);
    const planWords = entryText({ done: true, planned: r.planned, sets: null }, units).replace(/^As planned: /, "");
    const working = got.filter(x => !x.warmup).length;
    const summary = t === "swapped" ? [changeText({ ...r, done: true }), got.length ? `${got.length} ${got.length === 1 ? "set" : "sets"}` : ""].filter(Boolean).join(" · ")
      : t === "none" ? `Plan: ${planWords}`
      : `${working} of ${plannedSetCount(r.planned)} sets · ${entryText({ done: true, planned: r.planned, sets: got }, units)}`;
    const tickWords = { none: "no sets yet", part: "some of its sets done", done: "every planned set done", swapped: "done as another exercise" }[t];
    return { r, t, summary, tickWords, last: r.e.lastTime };
  };
  const groupStarts = rows.map((_, i) => i).filter(i => i === 0 || !rows[i].e.superset);
  /* The most sets its plan allows ("3–4" is 4): a set past it is drawn faded in a group, "not planned". */
  const planMax = (r) => Math.max(plannedSetCount(r.planned), ...(String(r.planned?.sets || "").match(/\d+/g) || []).map(Number).filter(x => x <= MAX_SETS));
  /* A warm-up set at the top: 8–10 easy reps at about half the working weight (the warm-up sets principle). */
  const warmupOf = (r) => {
    const w = r.sets.find(x => !x.warmup) || { ...EMPTY_SET, weight: shownWeight(r.planned.weightKg, units) };
    const kg = kgFrom(w.weight, units);
    return { ...w, reps: r.planned.measure === "reps" ? "10" : w.reps, weight: kg ? shownWeight(kg / 2, units) : w.weight, warmup: true, form: false };
  };
  const addWarmup = (a, b) => setRows(rs => rs.map((r, j) => (j < a || j > b || r.sets.some(x => x.warmup) || r.sets.length >= MAX_SETS ? r : { ...r, sets: [warmupOf(r), ...r.sets] })));
  /* The weight box of a set, with its unit; BW+ when done at body weight. Plates is on the number pad now. */
  const weightBox = (r, i, s, k, label) => {
    const v = String(s.weight ?? "");
    const hint = weightHint(r, k, s);
    const on = pad?.i === i && pad?.k === k && pad?.f === "weight";
    return (
      <button type="button" className="cx-input text-[15px] w-full min-w-0 min-h-[44px] flex items-center justify-between gap-1 text-left tabular-nums"
        style={boxStyle(on, s.form)} onClick={() => setPad({ i, k, f: "weight" })} data-pad-box={`${i}:${k}:weight`}
        aria-label={`${r.e.name}, ${label}, ${s.bw ? `body weight plus, in ${unit}` : `weight in ${unit}`}: ${v || "empty"}`}>
        <span className="min-w-0 truncate">
          {s.bw && <span className="text-[11px] font-semibold mr-1" style={{ color: "var(--accent)" }}>BW+</span>}
          <span style={v ? undefined : { color: "var(--iron)", opacity: 0.6 }}>{v || hint || ""}</span>
        </span>
        <span className="text-[11px] flex-none" style={{ color: "var(--iron)" }} aria-hidden="true">{unit}</span>
      </button>
    );
  };
  /* A timed or distance exercise with no weight in its plan and none typed has no weight box in a group. */
  const weighed = (r) => r.planned.measure === "reps" || r.planned.weightKg != null || r.sets.some(x => String(x.weight || "").trim() !== "");
  /* An exercise's ⋯: its note, what was changed, pain and Check with Billy (Studio's MoreMenu). */
  const moreMenu = (r, i) => (
    <MoreMenu id={`log-more-${r.e.id}`} label={`More for ${r.e.name}`}>
      {r.noting
        ? <button type="button" className="cx-btn-row" onClick={() => set(i, { noting: false, note: "" })}>Take the note off</button>
        : <button type="button" className="cx-btn-row" onClick={() => { set(i, { noting: true }); openOnly(i); }}>Add a note</button>}
      <button type="button" className="cx-btn-row" onClick={() => setChangingAt(i)} data-log-change-open="">{r.change ? "Change what was changed" : "Change something"}</button>
      {r.paining
        ? <button type="button" className="cx-btn-row" onClick={() => set(i, { paining: false, pain: null })}>No pain</button>
        : <button type="button" className="cx-btn-row" onClick={() => { set(i, { paining: true }); openOnly(i); }}>{r.pain ? "Change the pain" : "Pain"}</button>}
      {canCheck && (
        <button type="button" className="cx-btn-row" onClick={() => setChecking(i)} data-check-with-billy="">
          <Film size={15} aria-hidden="true" /> Check with Billy
        </button>
      )}
    </MoreMenu>
  );
  /* What was changed, pain and the note, under the exercise (or, in a group, under the group with its number). */
  const extrasOf = (i, named = false) => {
    const r = rows[i];
    const any = r.paining || r.noting || r.change || r.pain;
    if (!any) return null;
    return (
      <div key={r.e.id} data-log-extras={labels[i]?.label}>
        {named && <p className="text-xs font-semibold mt-2" style={{ color: groupColor[i] }}>{labels[i]?.label} <DoneName r={r} /></p>}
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
                  {r.change?.kind && (
                    <button type="button" className="block text-left text-xs mt-1" style={{ color: "#B7791F" }} onClick={() => setChangingAt(i)} data-log-change-line="">
                      {changeText({ ...r, done: true })}{r.change.permanent ? (r.change.answer && r.change.answer !== "open" ? " · on the program" : self ? " · asking to keep it" : " · permanent") : ""}
                    </button>
                  )}
                  {r.pain && !r.paining && (
                    <p className="text-xs mt-1" style={{ color: "#B7791F" }}>{painText(r)}</p>
                  )}
      </div>
    );
  };
  /* A folded set in a line: 12 × 125 lb, 45 s, BW + 10 lb; Not in yet while empty. */
  const setWords = (r, x) => {
    const m = r.planned.measure;
    const amt = String((m === "time" ? x.seconds : m === "distance" ? x.distance : x.reps) ?? "").trim();
    const w = String(x.weight ?? "").trim();
    const amount = amt ? (m === "time" ? `${amt} s` : m === "distance" ? `${amt} ${r.planned.unit || ""}`.trim() : amt) : "";
    const load = x.bw ? (w ? `BW + ${w} ${unit}` : "BW") : w ? `${w} ${unit}` : "";
    const said = [amount, load].filter(Boolean).join(" × ") || "Not in yet";
    return x.feel && !x.warmup ? `${said} ${feelMark(x.feel)}` : said;
  };
  const foldRow = (key, label, words, flagged, onOpen, warm) => (
    <button key={key} type="button" className="w-full min-h-[44px] rounded-lg border px-2.5 flex items-center gap-2 text-left text-sm" data-log-set-folded={label}
      style={{ borderColor: "var(--iron-line)" }} onClick={onOpen} aria-expanded="false" aria-label={`${label}: ${words}. Open it`}>
      <span className="text-xs flex-none w-14" style={{ ...muted, ...(warm ? { fontStyle: "italic" } : {}) }}>{label}</span>
      <span className="flex-1 min-w-0 truncate tabular-nums">{words}</span>
      {flagged && <AlertTriangle size={13} className="flex-none" style={{ color: "#B7791F" }} aria-label="form broke down" />}
      <ChevronDown size={15} className="flex-none" style={muted} aria-hidden="true" />
    </button>
  );
  /* An exercise on its own: its card as before. */
  /* Add a set, and beside it the warm-up set as a button of its own (Glenn, 31 Dec 2026: "Can we move + add warmup set
     as a button next to + add a set. If there's no room just write + warm-up and + set. Just make sure the set button
     is wider"): the set's button takes two thirds. Short words on a phone, the full ones where there is room. */
  const addRow = (warm, onWarm, onSet) => (
    <div className={warm ? "grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-1.5 mt-0.5" : "mt-0.5"}>
      {warm && (
        <button type="button" className="cx-btn-row w-full px-2" onClick={onWarm} data-log-add-warmup="" aria-label="Add a warm-up set">
          <Plus size={15} aria-hidden="true" /> <span className="sm:hidden">Warm-up</span><span className="hidden sm:inline">A warm-up set</span>
        </button>
      )}
      <button type="button" className="cx-btn-row w-full px-2" data-log-add-set="" onClick={onSet} aria-label="Add a set">
        <Plus size={15} aria-hidden="true" /> Add a set
      </button>
    </div>
  );
  /* The goal's nudge (above): Use it fills the last working set while it is empty, else adds a set with it. */
  const goalLine = (r, i) => {
    if (!goal?.nudgeSet || r.e.exerciseId !== goal.exerciseId || rows.some(x => x.pain || x.paining)) return null;
    const w = shownWeight(goal.nudgeSet.kg, units), reps = String(goal.nudgeSet.reps);
    const use = () => {
      const k = r.sets.length - 1, lastSet = r.sets[k];
      if (lastSet && !lastSet.warmup && String(lastSet.reps ?? "").trim() === "" && String(lastSet.weight ?? "").trim() === "") setSet(i, k, { reps, weight: w, bw: false });
      else if (r.sets.length < MAX_SETS) { lastSetOpen(i); setRows(rs => rs.map((x, j) => (j === i ? { ...x, sets: [...x.sets, { ...EMPTY_SET, reps, weight: w }] } : x))); setTouched({ i, k: r.sets.length }); }
    };
    return (
      <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs" style={{ background: "var(--accent-soft)", color: "var(--ink)" }} data-log-goal-nudge="">
        <Target size={15} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />
        <span className="flex-1 min-w-0">Towards {goalKg(goal.targetKg, units, false)} by {goal.text.by}: try <strong className="font-semibold">{w} × {reps}</strong> today</span>
        <button type="button" className="cx-link text-xs flex-none" style={{ minHeight: 32 }} onClick={use} data-log-goal-use="">Use it</button>
      </div>
    );
  };
  const singleCard = (i) => {
    const { r, t, summary, tickWords, last } = infoOf(i);
    let num = 0;
    const setLabels = r.sets.map(s => (s.warmup ? "Warm-up" : `Set ${++num}`));
    return (
                <div className="rounded-[10px] border p-2.5" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }} data-log-exercise={labels[i]?.label}>
                  {/* Tapping anywhere on its row opens it (Glenn, 30 Dec 2026: "Simply tapping anywhere on the exercise row
                      opens the accordion"); the button inside is for a keyboard and a screen reader. */}
                  <div className="flex items-start gap-1.5 cursor-pointer" onClick={() => toggle(i)} data-log-head="">
                    {/* The tick colours itself from the sets (Glenn, 30 Dec 2026); it isn't tapped. */}
                    {/* The tick as tall as the two lines beside it: the number and name, and the line under them (Glenn, 30 Dec
                        2026: "resize it to fit a height of two rows of text. Have the exercise number and exercise name on row
                        one and the description on the row under it"). */}
                    <span className={`cx-tick cx-tick-tall${t === "none" ? "" : ` cx-tick-${t}`}`} role="img" aria-label={`${r.e.name}: ${tickWords}`} data-log-tick={t}>
                      {t !== "none" && <Check size={18} strokeWidth={3} aria-hidden="true" />}
                    </span>
                    <button type="button" className="flex-1 min-w-0 text-left" aria-expanded={r.open}>
                      <span className="block text-sm font-medium leading-5"><span className="font-semibold mr-1.5" style={{ color: groupColor[i] }} aria-hidden="true">{labels[i]?.label}</span><DoneName r={r} /></span>
                      <span className={`block text-xs leading-4${t === "none" ? "" : ` cx-tick-word-${t}`}`} style={t === "none" ? muted : undefined} data-log-summary="">{summary}</span>
                      {last && <span className="block text-xs" style={muted} data-log-last="">Last time, {shortDay(last.doneOn)}: {entryText(last.entry, units)}</span>}
                      {r.open && r.e.start?.why && <span className="block text-xs" style={{ color: "var(--accent)" }} data-log-start="">Start: {r.e.start.why}</span>}
                    </button>
                    {/* Its note, what was changed, pain and Check with Billy, under a ⋯ (Studio's MoreMenu). */}
                    <div className="flex-none" onClick={e => e.stopPropagation()} data-log-more="">
                      {moreMenu(r, i)}
                    </div>
                    <ChevronDown size={16} className="flex-none mt-2.5" style={{ ...muted, transform: r.open ? "rotate(180deg)" : undefined }} aria-hidden="true" />
                  </div>
                  {r.open && (
                    <div className="mt-2 grid gap-1.5">
                      {r.sets.map((s, k) => {
                        const was = lastOf(r, k);
                        const shown = openSet[i] != null && openSet[i] < r.sets.length ? openSet[i] : r.sets.length - 1;
                        if (k !== shown) return foldRow(k, setLabels[k], setWords(r, s), s.form, () => openSetAt(i, k), s.warmup);
                        return (
                        <div key={k} className={`grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1.3fr)_44px_44px] items-center gap-1 text-xs`} style={muted}>
                          {/* Just the set's number, bold and big in the exercise's colour, to give the boxes the room (Glenn,
                              31 Dec 2026: "Let's just shorten this to the number in bold, larger and maybe in a different
                              color. To make room for the fields"); a warm-up is a W. */}
                          <span className="text-center text-lg font-bold tabular-nums" title={setLabels[k]} aria-hidden="true"
                            style={s.warmup ? { ...muted, fontStyle: "italic" } : { color: groupColor[i] }} data-log-set-no="">{s.warmup ? "W" : setLabels[k].replace("Set ", "")}</span>
                          {amountBox(r, i, s, k, setLabels[k].toLowerCase())}
                          {weightBox(r, i, s, k, setLabels[k].toLowerCase())}
                          <button type="button" className="cx-icon-btn !w-11 !h-11" aria-pressed={s.form} aria-label={`${r.e.name}, ${setLabels[k].toLowerCase()}: form broke down`} title="Form broke down"
                            style={s.form ? { color: "#B7791F", background: "rgba(183,121,31,0.14)" } : undefined}
                            onClick={() => setSet(i, k, { form: !s.form })}><AlertTriangle size={16} aria-hidden="true" /></button>
                          <button type="button" className="cx-icon-btn !w-11 !h-11" aria-label={`Take off ${setLabels[k].toLowerCase()}`} title="Take off"
                            onClick={() => { lastSetOpen(i); set(i, { sets: r.sets.filter((_, x) => x !== k) }); }}><X size={16} aria-hidden="true" /></button>
                        </div>
                        );
                      })}
                      {goalLine(r, i)}
                      {r.sets.length < MAX_SETS && addRow(!r.sets.some(x => x.warmup), () => {
                        const w = r.sets.find(x => !x.warmup) || { ...EMPTY_SET, weight: shownWeight(r.planned.weightKg, units) };
                        const kg = kgFrom(w.weight, units);
                        /* The warm-up sets principle: 8–10 easy reps at about half the working weight. */
                        openSetAt(i, 0);
                        set(i, { sets: [{ ...w, reps: r.planned.measure === "reps" ? "10" : w.reps, weight: kg ? shownWeight(kg / 2, units) : w.weight, warmup: true, form: false }, ...r.sets] });
                      }, () => { lastSetOpen(i); askThenAdd(i); })}
                      {nextLink(i, i)}
                    </div>
                  )}
                  {extrasOf(i)}
                </div>
    );
  };
  /* A superset or giant set as one card (Glenn, 30 Dec 2026: "keep the grouped exercises side by side with columns
     instead of below each other ... we can enter the values for the specific sets easier without scrolling"; then
     "Columns for pairs, blocks for bigger groups"; then "Maybe we should just design them all as the 3 or more block.
     It looks cleaner than the columns"). The heads of its exercises at the top, one under another, then a block per
     set with a line for each exercise. Set n is each one's
     n-th working set; a warm-up row first when any has one. */
  const groupCard = (a, b) => {
    const idx = Array.from({ length: b - a + 1 }, (_, j) => a + j);
    const open = rows[a].open;
    const workOf = (r) => r.sets.map((s, k) => [s, k]).filter(([s]) => !s.warmup);
    const rounds = Math.max(0, ...idx.map(i => workOf(rows[i]).length));
    const hasWarm = idx.some(i => rows[i].sets.some(x => x.warmup));
    const at = (i, n) => (n < 0 ? rows[i].sets.map((s, k) => [s, k]).find(([s]) => s.warmup) : workOf(rows[i])[n]) || null;
    /* Take set n off each exercise of the group (n -1: the warm-ups). */
    const takeOff = (n) => { lastSetOpen(a); setRows(rs => rs.map((r, j) => {
      if (j < a || j > b) return r;
      const hit = n < 0 ? r.sets.findIndex(x => x.warmup) : workOf(r)[n]?.[1];
      return hit == null || hit < 0 ? r : { ...r, sets: r.sets.filter((_, x) => x !== hit) };
    })); };
    const addOne = (i) => { lastSetOpen(a); setPad({ i, k: rows[i].sets.length, f: "amount" }); set(i, { sets: [...rows[i].sets, nextSet(rows[i])] }); };
    /* One exercise's boxes in one set: a line with its number. */
    const cell = (i, n, label) => {
      const r = rows[i];
      const hit = at(i, n);
      if (!hit) {
        if (n < 0) return null;
        return (
          <button key={i} type="button" className="min-h-[44px] rounded-lg border border-dashed text-xs flex items-center justify-center gap-1" data-log-cell-add={labels[i]?.label}
            style={{ borderColor: "var(--iron-line)", color: "var(--iron)" }} onClick={() => addOne(i)} aria-label={`Add ${label.toLowerCase()} to ${r.e.name}`}>
            <Plus size={13} aria-hidden="true" />{`Add ${labels[i]?.label}'s set`}
          </button>
        );
      }
      const [s, k] = hit;
      const faded = n >= planMax(r);
      const boxes = (
        <div className={`grid ${weighed(r) ? "grid-cols-2" : "grid-cols-1"} gap-1 min-w-0`} style={faded ? { opacity: 0.6 } : undefined}
          title={faded ? "Not planned" : undefined} data-log-cell={`${labels[i]?.label}:${n < 0 ? "w" : n + 1}`}>
          {amountBox(r, i, s, k, label.toLowerCase(), true)}
          {weighed(r) && weightBox(r, i, s, k, label.toLowerCase())}
        </div>
      );
      return (
        <div key={i} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-1">
          <span className="text-xs font-semibold" style={{ color: groupColor[i] }} aria-hidden="true">{labels[i]?.label}</span>
          {boxes}
        </div>
      );
    };
    /* A set's ⋯: Form broke down for each exercise, and Take this set off. */
    const setMenu = (n, label) => (
      <MoreMenu id={`log-set-${rows[a].e.id}-${n}`} label={`More for ${label.toLowerCase()}`} title="More">
        {idx.map(i => {
          const hit = at(i, n);
          if (!hit) return null;
          const [s, k] = hit;
          return (
            <React.Fragment key={i}>
              <button type="button" className="cx-btn-row" aria-pressed={s.form} onClick={() => setSet(i, k, { form: !s.form })}>
                <AlertTriangle size={15} aria-hidden="true" style={s.form ? { color: "#B7791F" } : undefined} />
                {s.form ? `${labels[i]?.label}: form was fine` : `${labels[i]?.label}: form broke down`}
              </button>
            </React.Fragment>
          );
        })}
        <button type="button" className="cx-btn-row" onClick={() => takeOff(n)}><X size={15} aria-hidden="true" /> Take this set off</button>
      </MoreMenu>
    );
    const lastN = rounds > 0 ? rounds - 1 : -1;
    const shownN = openSet[a] != null && openSet[a] <= lastN && (openSet[a] >= 0 || hasWarm) ? openSet[a] : lastN;
    const setRow = (n) => {
      const label = n < 0 ? "Warm-up" : `Set ${n + 1}`;
      const flagged = idx.some(i => at(i, n)?.[0].form);
      if (n !== shownN) {
        const words = idx.map(i => { const h = at(i, n); return h ? `${labels[i]?.label} ${setWords(rows[i], h[0])}` : null; }).filter(Boolean).join(" · ");
        return foldRow(n, label, words, flagged, () => openSetAt(a, n), n < 0);
      }
      return (
        <div key={n} className="rounded-lg border p-1.5 grid gap-1" style={{ borderColor: "var(--iron-line)" }} data-log-set-row={label}>
          <div className="flex items-center justify-between text-xs" style={muted}>
            <span style={n < 0 ? { fontStyle: "italic" } : undefined}>{label}{flagged && <AlertTriangle size={11} className="inline ml-1 -mt-0.5" style={{ color: "#B7791F" }} aria-label="form broke down" />}</span>
            {setMenu(n, label)}
          </div>
          {idx.map(i => cell(i, n, label))}
        </div>
      );
    };
    return (
      <div className="rounded-[10px] border p-2.5" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }} data-log-group={labels[a]?.label} data-log-layout="blocks">
        {/* The heads: tapping any opens the group. */}
        <div className="flex items-start gap-1 cursor-pointer" onClick={() => toggle(a)}>
          <div className="flex-1 min-w-0 grid gap-2">
            {idx.map(i => {
              const { r, t, summary, tickWords, last } = infoOf(i);
              return (
                <div key={i} className="min-w-0" data-log-exercise={labels[i]?.label} data-log-head="">
                  <div className="flex items-start gap-1.5">
                    <span className={`cx-tick cx-tick-tall${t === "none" ? "" : ` cx-tick-${t}`}`} role="img" aria-label={`${r.e.name}: ${tickWords}`} data-log-tick={t}>
                      {t !== "none" && <Check size={18} strokeWidth={3} aria-hidden="true" />}
                    </span>
                    <button type="button" className="flex-1 min-w-0 text-left" aria-expanded={open}>
                      <span className="block text-sm font-medium leading-5"><span className="font-semibold mr-1.5" style={{ color: groupColor[i] }} aria-hidden="true">{labels[i]?.label}</span><DoneName r={r} /></span>
                      <span className={`block text-xs leading-4${t === "none" ? "" : ` cx-tick-word-${t}`}`} style={t === "none" ? muted : undefined} data-log-summary="">{summary}</span>
                      {last && <span className="block text-xs" style={muted} data-log-last="">Last time, {shortDay(last.doneOn)}: {entryText(last.entry, units)}</span>}
                      {open && r.e.start?.why && <span className="block text-xs" style={{ color: "var(--accent)" }} data-log-start="">Start: {r.e.start.why}</span>}
                    </button>
                    <div className="flex-none" onClick={e => e.stopPropagation()} data-log-more="">{moreMenu(r, i)}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <ChevronDown size={16} className="flex-none mt-2" style={{ ...muted, transform: open ? "rotate(180deg)" : undefined }} aria-hidden="true" />
        </div>
        {open && (
          <div className="mt-2 grid gap-1.5" data-log-sets="">
            {hasWarm && setRow(-1)}
            {Array.from({ length: rounds }, (_, n) => setRow(n))}
            {idx.some(i => rows[i].sets.length < MAX_SETS) && addRow(!idx.every(i => rows[i].sets.some(x => x.warmup)), () => { openSetAt(a, -1); addWarmup(a, b); }, () => { lastSetOpen(a); askThenAdd(a); })}
            {nextLink(a, b)}
          </div>
        )}
        {idx.map(i => extrasOf(i, true))}
      </div>
    );
  };

  /* Sent to the page's body, as every other dialog is (ExerciseDialog). */
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      {summary && <WorkoutSummary s={summary} onDone={() => (summary.queued ? onClose?.() : onSaved?.(summary.out, day))} />}
      {queued && !summary && <QueuedDialog dayName={day.name} self={self} who={self ? "" : program.clientName || ""} onDone={() => onClose?.()} />}
      <form role="dialog" aria-modal="true" aria-label={`Log ${day.name}`} onSubmit={save} hidden={mode === "start" || mode === "count" || !!summary || queued}
        className={`cx-card w-full sm:max-w-lg flex flex-col${revealed ? " cx-log-reveal" : ""}`} style={{ height: "92dvh", maxHeight: "92dvh", color: "var(--ink)", ...(mode === "start" || mode === "count" || summary || queued ? { display: "none" } : {}) }}>
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center justify-between gap-3 p-4 border-b flex-none" style={{ borderColor: "var(--iron-line)" }}>
          {/* Its how-to behind an (i) beside the title, Studio's Intro (its primitives.jsx; Glenn, 30 Dec 2026: "Let's put
              all of these in an (i) next to the title"). */}
          <div className="flex items-center gap-1 min-w-0">
            <h2 className="cx-display text-xl min-w-0 truncate">{existing ? "Change the session" : `Log ${day.name}`}</h2>
            <button type="button" className="inline-flex items-center justify-center rounded-full p-1 flex-none" data-log-info=""
              onClick={() => setAbout(o => !o)} aria-expanded={about} aria-label={about ? "Hide what this is" : "What this is"} title="What this is"
              style={{ color: about ? "var(--accent)" : "var(--iron)" }}><Info size={16} aria-hidden="true" /></button>
          </div>
          {live
            ? <button type="button" className="cx-icon-btn" onClick={putAway} aria-label="Put it away; the workout keeps going" title="Put it away; the workout keeps going" data-log-away=""><ChevronDown size={18} aria-hidden="true" /></button>
            : <button type="button" className="cx-icon-btn" onClick={tryClose} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>}
        </div>
        {/* Three parts on a band of tabs under the title (Glenn, 30 Dec 2026: "Let's create a tab band ... Where we split
            the current dialog into 3. (1) All the stuff above the exercises, (2) the exercises, and (3) how it went. When we
            start a workout. Let's default to going to the exercises right away"): Studio's SegRow, as the program's days. */}
        <div className="px-4 pt-3 flex-none" data-log-tabs="">
          <SegRow fit label="Parts of the log" value={tab} onPick={pickTab} panelId="log-part" idOf={(k) => `log-tab-${k}`}
            items={[{ key: "session", label: "Session" }, { key: "exercises", label: "Exercises", figure: doneCount ? `${doneCount}/${rows.length}` : null }, { key: "went", label: "How it went" }]} />
        </div>
        <div ref={bodyRef} id="log-part" role="tabpanel" aria-labelledby={`log-tab-${tab}`} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 grid gap-3 min-w-0 content-start">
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
          <div hidden={tab !== "session"} className="grid gap-3 min-w-0" data-log-part="session">
          {about && <p className="text-sm" style={muted} data-log-about="">
            {program.name}{self ? "" : ` · ${first}`}. {live ? "Add each set as it's done." : "Add the sets that were done."} An exercise ticks itself when its sets are in. Everything else is optional.
          </p>}
          <label className="grid gap-1 text-xs" style={muted}>Day of the session
            <input type="date" className="cx-input" style={{ color: "var(--ink)" }} max={todayIso()} value={doneOn} onChange={e => setDoneOn(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-xs min-w-0" style={muted}>Started
              <input type="time" className="cx-input min-w-0 w-full" style={{ color: "var(--ink)" }} value={details.start} onChange={e => moveStart(e.target.value)} />
            </label>
            {live ? (
              <div className="grid gap-1 text-xs min-w-0" style={muted}>Finished
                <div className="cx-input min-w-0 w-full flex items-center" style={{ color: "var(--iron)" }} data-log-finished="">When you end it</div>
              </div>
            ) : (
              <label className="grid gap-1 text-xs min-w-0" style={muted}>Finished
                <input type="time" className="cx-input min-w-0 w-full" style={{ color: "var(--ink)" }} value={details.end} onChange={e => setDetail({ end: e.target.value })} />
              </label>
            )}
          </div>
          {!live && (took || plannedMins > 0) && (
            <p className="text-xs -mt-1" style={muted}>
              {took ? `Took ${took} min` : "Add the times to see how long it took"}{plannedMins > 0 ? ` · the plan is about ${plannedMins} min` : ""}
            </p>
          )}

          {/* Open, with no fold, now the log is in three tabs (Glenn, 30 Dec 2026: "on the session tab, lets just remove the
              accordion on this since we've split it up into 3 tabs already"). */}
          <div className="grid gap-2" role="group" aria-labelledby="cx-came-in" data-log-came-in="">
            <h3 id="cx-came-in" className="text-[15px] font-semibold">{self ? "How you came in" : `How ${first} came in`}</h3>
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
          </div>
          </div>

          <ul hidden={tab !== "exercises"} className="grid gap-2" data-log-part="exercises">
            {groupStarts.map((ga) => {
              const [, gb] = groupOf(ga);
              const together = gb > ga;
              const restWords = rows[gb].e.restText ? `, then ${rows[gb].e.restText} rest` : "";
              return (
                <React.Fragment key={rows[ga].e.id}>
                  {together && (
                    <li className="text-xs pl-3 -mb-1 border-l-[3px]" style={{ ...muted, borderColor: groupColor[ga] }} data-log-together="">
                      {rows.slice(ga, gb + 1).map((_, j) => labels[ga + j].label).join(gb - ga === 1 ? " and " : ", ")}: done together, one after the other{restWords}
                    </li>
                  )}
                  <li className="pl-3 border-l-[3px] scroll-mt-2" style={{ borderColor: groupColor[ga] }} data-log-group-color={groupColor[ga]} data-log-card-at={ga}>
                    {together ? groupCard(ga, gb) : singleCard(ga)}
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
          {/* Room under the last card while the number pad is up, so the box being filled can sit above it. */}
          {pad && <div style={{ height: "62vh" }} aria-hidden="true" data-pad-room="" />}

          <div hidden={tab !== "went"} className="grid gap-3 min-w-0" data-log-part="went">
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
        </div>
        {/* The workout's clock with the rest between sets (Ideas scout idea 8), always in sight; folded, the clock alone,
            smaller (Glenn, 30 Dec 2026: "Have this time with the rest timer panel so it's always visible, have that panel
            to be collapsible to a smaller version that only shows the timer with smaller font"). The rest timer stays
            running, and chimes, while folded. */}
        {live && (
          <div className="border-t flex-none" style={{ borderColor: "var(--iron-line)" }} data-live-panel={folded ? "folded" : "open"}>
            <div className={`flex items-center gap-2.5 px-4 ${folded ? "py-2" : "pt-2.5 pb-1"}`}>
              <span className="cx-live-dot" aria-hidden="true" />
              <span className={`${folded ? "text-[17px]" : "text-[28px] leading-tight"} font-medium tabular-nums`} role="timer" aria-live="off"
                aria-label={`Worked out for ${elapsedText(clockNow - (startedMs || clockNow))}`} data-live-clock="">{elapsedText(clockNow - (startedMs || clockNow))}</span>
              <span className={`min-w-0 text-xs leading-snug${folded ? " hidden sm:block" : ""}`}>
                <span className="block cx-tick-word-done">On-going</span>
                {!folded && endsAbout && <span className="block" style={muted}>should end about {clockText(endsAbout)}</span>}
              </span>
              {/* Folded: the rest's buttons beside the clock, smaller (RestBar compact). */}
              {folded && <div className="flex-1 min-w-0 flex justify-end"><RestBar compact planned={restInfo.planned} next={restInfo.next} kept={readLive()} onKeep={(patch) => patchLive(patch, keyOf)} /></div>}
              <button type="button" className={`cx-icon-btn${folded ? "" : " ml-auto"}`} onClick={() => fold(!folded)} aria-expanded={!folded}
                aria-label={folded ? "Show the rest timer" : "Make it smaller"} title={folded ? "Show the rest timer" : "Make it smaller"} data-live-fold="">
                {folded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
              </button>
            </div>
            {!folded && <RestBar planned={restInfo.planned} next={restInfo.next} kept={readLive()} onKeep={(patch) => patchLive(patch, keyOf)} />}
          </div>
        )}
        <div className="p-4 grid gap-2 flex-none border-t" style={{ borderColor: "var(--iron-line)" }}>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
          <p className="text-xs" style={muted}>{live ? "Kept on this phone as you type, until you end it." : "Kept on this phone as you type, until you save it. Not saved within a day, it's forgotten."}</p>
          {/* The action first, then its way out, sharing one row (Studio's footer). */}
          <div className="cx-btn-share">
            {live
              ? <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} onClick={endWorkout} data-log-end="">{busy ? <BusyWords>Saving…</BusyWords> : "End workout"}</button>
              : <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy}>{busy ? <BusyWords>Saving…</BusyWords> : "Save the session"}</button>}
            <button type="button" className="cx-quiet py-2.5 text-sm" onClick={tryClose}>Cancel</button>
          </div>
        </div>
      </form>
      {mode === "start" && (
        <StartAsk day={day} who={self ? "" : first} plannedMins={plannedMins} sets={rows.reduce((t, r) => t + plannedSetCount(r.planned), 0)} busy={busy} error={error}
          morning={morning} readiness={details.readiness} onReady={setReadiness}
          weighing={weigh != null && (!bodyOn || (Date.now() - new Date(`${bodyOn}T00:00:00`).getTime()) / 86400000 > 7)
            ? { kg: bodyKg, on: bodyOn, units, value: weigh, set: setWeigh } : null}
          onStart={async () => {
            /* Today's weight, if typed, goes into their Measurements first, so it is the one the sets keep. */
            const w = String(weigh || "").trim();
            if (w) {
              setBusy(true); setError("");
              try {
                const t = new Date(); const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
                await apiRequest("POST", `/clients/${program.clientId}/measurements`, { units, takenOn: today, values: { weight: w } });
                setBodyKg(kgFrom(w, units)); setBodyOn(today); setWeigh("");
              } catch (err) {
                setBusy(false);
                if (err.status === 401) { onSignedOut?.(); return; }
                setError(err.status ? err.message : "Couldn't reach Coach. Check your connection and try again.");
                return;
              }
              setBusy(false);
            }
            setMode("count");
          }} onMark={() => save(null, { marked: true })} onPast={() => { setError(""); setMode("past"); setTab("session"); }} onCancel={onClose} />
      )}
      {mode === "count" && <Countdown onGo={() => { begin(); setRevealed(true); }} />}
      {ending && (
        <ConfirmDialog title="End the workout?" yes="End workout" no="Keep going" danger={false} busy={busy}
          onYes={() => { const at = ending.at; setEnding(null); save(null, { end: hhmmOf(at) }); }} onNo={() => setEnding(null)}>
          It finishes at {clockText(ending.at)}{startedMs ? ` (${Math.max(0, Math.round((ending.at - startedMs) / 60000))} min)` : ""}.{" "}
          {[ending.short ? `${ending.short} ${ending.short === 1 ? "exercise has" : "exercises have"} fewer sets than planned` : "",
            ending.none ? `${ending.none} ${ending.none === 1 ? "has" : "have"} none` : ""].filter(Boolean).join(" and ")}: {ending.short + ending.none === 1 ? "it's" : "they're"} kept as {ending.short + ending.none === 1 ? "it is" : "they are"}.
        </ConfirmDialog>
      )}
      {changingAt != null && rows[changingAt] && (
        <ChangeDialog r={rows[changingAt]} label={labels[changingAt]?.label} base={base} self={self} who={first}
          onSave={(c) => { set(changingAt, { change: c, changing: !!c }); setChangingAt(null); }} onClose={() => setChangingAt(null)} />
      )}
      {feelAsk && (
        <FeelSheet asks={feelAsk.asks} setNo={feelAsk.setNo}
          onAnswer={(f) => { const at = feelAsk.i; setFeelAsk(null); addSet(at, f); }}
          onSkip={() => { const at = feelAsk.i; setFeelAsk(null); addSet(at); }}
          onClose={() => setFeelAsk(null)} />
      )}
      {pad && rows[pad.i]?.sets[pad.k] && (() => {
        /* The log's number pad (SetPad), for the box tapped: this exercise's boxes in this set as tabs, Next through
           them and on to the same set of the next exercise in its group (2a reps, 2a weight, 2b reps...). */
        const { i, k, f } = pad;
        const r = rows[i];
        const s = r.sets[k];
        const [a, b] = groupOf(i);
        const inGroup = b > a;
        const hasWeight = (x) => !inGroup || weighed(x);
        const kind = kindOf(r);
        const key = keyOfKind(kind);
        const nameOf = (j) => (labels[j]?.inPair ? labels[j].label : rows[j].e.name);
        const boxWord = (x) => ({ time: "time", distance: "distance" }[kindOf(x)] || "reps");
        let n = 0;
        const setName = r.sets.map(x => (x.warmup ? "Warm-up" : `Set ${++n}`))[k];
        const working = r.sets.slice(0, k + 1).filter(x => !x.warmup).length;
        const amountWords = { reps: "Reps", time: "Time", distance: "Distance" }[kind];
        const fields = [{ key: "amount", label: amountWords, shown: s[key] ? (kind === "time" ? clockOf(s[key]) : `${s[key]}${kind === "distance" ? ` ${r.planned.unit || ""}` : ""}`) : "" }];
        if (hasWeight(r)) fields.push({ key: "weight", label: "Weight", shown: s.weight ? `${s.bw ? "BW+" : ""}${s.weight} ${unit}` : s.bw ? "BW" : "" });
        /* Next: this set's weight, then the next exercise in the group at the same set. */
        let next = null;
        if (f === "amount" && hasWeight(r)) next = { label: inGroup ? `${labels[i]?.label || ""} weight`.trim() : "Weight", to: { i, k, f: "weight" } };
        else if (!s.warmup) {
          for (let j = i + 1; j <= b && !next; j++) {
            let c = 0;
            const at = rows[j].sets.findIndex(x => !x.warmup && ++c === working);
            if (at >= 0) next = { label: `${nameOf(j)} ${boxWord(rows[j])}`, to: { i: j, k: at, f: "amount" } };
          }
        }
        /* What is known about this set: last time (the same set), the best working set before today, Coach IQ's
           start for today, the set before it today, and the plan when there is nothing else. */
        const was = lastOf(r, k);
        const plan = entryText({ done: true, planned: r.planned, sets: null }, units).replace(/^As planned: /, "");
        const amountOf = (x) => (x?.[key] != null && x[key] !== "" ? String(x[key]) : null);
        const amountText = (v) => (v == null ? "" : kind === "time" ? clockOf(v) : kind === "distance" ? `${v} ${r.planned.unit || ""}`.trim() : `${v}`);
        const setText = (amt, kg, bw) => {
          const w = kg != null && kg !== "" ? `${bw ? "BW+" : ""}${shownWeight(kg, units)} ${unit}` : bw ? "BW" : "";
          return amt != null && w ? `${amountText(amt)} × ${w}` : amountText(amt) || w;
        };
        const useOf = (amt, kg, bw) => ({ amount: amt, weight: kg != null && kg !== "" ? shownWeight(kg, units) : null, bw: !!bw });
        const facts = [];
        if (was && !s.warmup) facts.push({ label: `Last time${r.e.lastTime?.doneOn ? `, ${shortDay(r.e.lastTime.doneOn)}` : ""}`, text: setText(amountOf(was), was.weightKg, was.bodyweight), use: useOf(amountOf(was), was.weightKg, was.bodyweight) });
        const past = [...(r.e.recent || []), ...(r.e.lastTime ? [r.e.lastTime] : [])];
        let best = null;
        for (const h of past) for (const x of (h.entry?.sets || [])) {
          if (x.warmup) continue;
          const score = x.weightKg != null ? [Number(x.weightKg), Number(x[key]) || 0] : [-1, Number(x[key]) || 0];
          if (!best || score[0] > best.score[0] || (score[0] === best.score[0] && score[1] > best.score[1])) best = { x, on: h.doneOn, score };
        }
        const sameAsLast = best && was && Number(best.x.weightKg ?? -1) === Number(was.weightKg ?? -1) && Number(best.x[key] || 0) === Number(was[key] || 0);
        if (best && past.length > 1 && !s.warmup && !sameAsLast) facts.push({ label: `Best${best.on ? `, ${shortDay(best.on)}` : ""}`, text: setText(amountOf(best.x), best.x.weightKg, best.x.bodyweight), use: useOf(amountOf(best.x), best.x.weightKg, best.x.bodyweight) });
        const st = r.e.start;
        const stAmt = st ? (kind === "time" ? (st.seconds != null ? String(st.seconds) : null) : st.reps != null ? String(st.reps) : null) : null;
        if (st && !s.warmup && (stAmt != null || st.weightKg)) facts.push({ label: "Coach IQ", text: setText(stAmt, st.weightKg, st.bw), use: useOf(stAmt, st.weightKg, st.bw), accent: true });
        const before = r.sets.slice(0, k).filter(x => !x.warmup && (String(x[key] ?? "").trim() !== "" || String(x.weight ?? "").trim() !== "")).pop();
        if (before) facts.push({ label: "Earlier today", text: setText(amountOf(before), before.weight ? kgFrom(before.weight, units) : null, before.bw), use: { amount: amountOf(before), weight: before.weight || null, bw: !!before.bw } });
        if (plan && facts.length < 4 && (!was || facts.length % 2)) facts.push({ label: s.warmup ? "Warm-up" : "Plan", text: plan, use: null });
        const why = s.iq && !s.warmup ? `Coach IQ: ${s.iq}` : st?.why && !s.warmup ? `Coach IQ: ${st.why}` : "";
        const field = f === "weight"
          ? { key: "weight", kind: "weight", value: s.weight ?? "", unit, bw: !!s.bw, base: weightHint(r, k, s) || "" }
          : { key: "amount", kind, value: s[key] ?? "", unit: kind === "distance" ? (r.planned.unit || "") : "", base: amountHint(r, k, s) || "" };
        return (
          <SetPad key={`${i}:${k}:${f}`} who={{ label: labels[i]?.label || "", color: groupColor[i], name: swappedTo(r) || r.e.name, was: swappedTo(r) ? r.e.name : "", set: setName }}
            fields={fields} field={field} facts={facts.slice(0, 4)} why={why}
            onUse={(u) => u && setSet(i, k, { ...(u.amount != null ? { [key]: u.amount } : {}), ...(u.weight != null && hasWeight(r) ? { weight: u.weight } : {}), bw: !!u.bw })}
            picks={f === "amount" ? (kind === "reps" ? ["5", "6", "8", "10", "12", "15", "20"] : kind === "time" ? ["15", "20", "30", "45", "60", "90", "120"] : null) : null}
            onValue={(v) => setSet(i, k, f === "weight" ? { weight: v } : { [key]: v })}
            onBw={(on) => setSet(i, k, { bw: on })}
            onPlates={() => { setPad(null); setPlating({ i, k }); }}
            onField={(to) => setPad({ i, k, f: to })}
            next={next} onNext={() => next && setPad(next.to)} onDone={padDone} />
        );
      })()}
      {plating && rows[plating.i] && (
        <Plates units={units} start={rows[plating.i].sets[plating.k]?.weight || ""}
          label={`${rows[plating.i].e.name} · ${(() => { let m = 0; return rows[plating.i].sets.map(x => (x.warmup ? "warm-up" : `set ${++m}`))[plating.k]; })()}`}
          bw={!!rows[plating.i].sets[plating.k]?.bw} barbell={!!rows[plating.i].e.barbell} bodyKg={bodyKg} who={(program.clientName || "").split(" ")[0]}
          onUse={(w, bw) => { setSet(plating.i, plating.k, { weight: w, bw: !!bw }); setPlating(null); flashSet(plating.i, plating.k); }} onClose={() => setPlating(null)} />
      )}
      {asking && (live
        ? <ConfirmDialog title="Cancel the workout?" yes="Cancel the workout" no="Keep going" onYes={() => { dropDraft(keyOf); clearLive(keyOf); setAsking(false); onClose(); }} onNo={() => setAsking(false)}>
            Nothing of it is saved, and the clock stops.
          </ConfirmDialog>
        : <DiscardDialog onDiscard={() => { dropDraft(keyOf); setAsking(false); onClose(); }} onKeep={() => setAsking(false)} />)}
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
              openOnly(checking);
              set(checking, { sets: r.sets.map(s => (!s.warmup && ++seen === n ? { ...s, form: true } : s)) });
            }}
            onNote={(text) => set(checking, { noting: true, note: (r.note ? `${r.note} · ${text}` : text).slice(0, 300) })} />
        );
      })()}
    </div>,
    document.body,
  );
}
