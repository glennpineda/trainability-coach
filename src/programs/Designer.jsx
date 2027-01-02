import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ProgramHistory } from "./ProgramHistory";
import { WhyBox } from "./WhyBox";
import { createPortal } from "react-dom";
import { BackRow } from "../chrome/BackRow";
import { BodyMap, scaleOf } from "./BodyMap";
import { loadLine, percentOf } from "../lib/one-rm";
import { techniqueText, groupSizes, groupName } from "../lib/techniques";
import {
  ArrowUpDown, Check, ChartLine, ChevronDown, ChevronLeft, ClipboardCheck, Clock, History, Link2, OctagonAlert, Pencil, Plus, Printer, Repeat, Send, Sparkles, Trash2, TriangleAlert, Info, Unlink2, X,
  Copy, Eye, EyeOff, Star, BookCopy,
  Lock, LockOpen, History as HistoryIcon } from "lucide-react";
import { ProgramMarks } from "./ProgramMarks";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { apiRequest } from "../lib/api";
import { useMySettings, useUnits } from "../hooks/useUnits";
import { fmtDay } from "../lib/date";
import { ExerciseDialog } from "./ExerciseDialog";
import { ConfirmDialog, DiscardDialog } from "../chrome/ConfirmDialog";
import { DialogShell } from "../chrome/DialogShell";
import { DragList } from "../chrome/DragList";
import { aOrAn, kindsWords, plural } from "../lib/words";
import { LoadingLine } from "../chrome/LoadingLine";
import { LogSession } from "./LogSession";
import { PrintDialog } from "./PrintProgram";
import { entryText, changeText, painText } from "../lib/workout-log";
import { NextTime } from "./NextTime";
import { NextHelper } from "./NextHelper";
import { Toast } from "../chrome/Toast";
import { minutesWords } from "../lib/session-time";
import { runsWords } from "../lib/program-end";
import { SegRow } from "../chrome/SegRow";
import { PersonPicker } from "../chrome/PersonPicker";
import { CopyProgram } from "./CopyProgram";
import { SaveTemplate, TemplateChanges, TemplateHistory, TemplateLink, TemplateUses } from "./Templates";
import { MoreMenu } from "../chrome/MoreMenu";
import { StoreListingSection, StoreListingDialog, StorePreview } from "./StoreListing";
import { StoreProfileDialog } from "./StoreProfile";
import { clientInitials, personOptions } from "../clients/format";
import { Select } from "../chrome/Picker";

/**
 * The program designer (Glenn, 17 Oct 2026: "Go"): one program, day by day,
 * exercise by exercise, with Coach IQ beside it at every step (server/
 * programs.js). Under each day, what could come next, already fitted to the
 * place, the client's level and limitations, with a starting dose to take or
 * leave; under each exercise, what Coach IQ's check says about it, naming the
 * principle or rule it comes from; Swap for alternatives; and Billy, asked
 * about the program or a day, in his panel. Only the exercise is needed: the
 * rest is the trainer's to fill in or not.
 */

const muted = { color: "var(--iron)" };
const line = { borderColor: "var(--iron-line)" };
const LEVEL_ICON = { stop: OctagonAlert, warn: TriangleAlert, note: Info };
const LEVEL_COLOR = { stop: "var(--ember)", warn: "#B7791F", note: "var(--iron)" };
const FROM = {
  equipment: "The place's equipment", limitations: "The client's limitations", library: "Coach IQ's library",
  reps: "Principles: Reps", sets: "Principles: Sets", rest: "Principles: Rest", tempo: "Principles: Tempo",
  "starting-out": "Principles: Starting out", "frequency-and-variety": "Principles: How often",
  progression: "The client's earlier programs", "one-rm": "The client's 1RM", technique: "Advanced sets",
  "warm-up-sets": "Principles: Warm-up sets", "session-time": "The session's length",
};

/* "3 × 8–12 · 45 lb · RPE 7 · 3-1-1-0 · rest 75 s": what is filled in, in the reader's units. */
const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(String(iso).slice(0, 4) !== String(new Date().getFullYear()) ? { year: "numeric" } : {}) }); /* the year when not this one (old Studio 2 sessions) */

export function doseLine(e, units) {
  const parts = [];
  if (e.sets && e.reps) parts.push(`${e.sets} × ${e.reps}`);
  else if (e.sets) parts.push(`${e.sets} sets`);
  else if (e.reps) parts.push(/[a-z]/i.test(e.reps) ? e.reps : plural(e.reps, "rep"));
  if (e.load) parts.push(loadLine(e, units));
  if (e.effort) parts.push(e.effort);
  if (e.tempo) parts.push(`tempo ${e.tempo}`);
  if (e.restText) parts.push(`rest ${e.restText}`);
  if (techniqueText(e)) parts.push(techniqueText(e));
  return parts.join(" · ");
}

/* The same line on screen, with a small circled s after the sets and r after the reps, so which number is which can't
   be mistaken (Glenn, 29 Dec 2026, with a screenshot of "3–5 × 3–6 · rest 2 min": "Can we mark what numbers are sets
   and reps? I was thinking a circle with r and circle with s after the number"). A time (30 s, 1 min) says what it is
   already, so it has no r. Read aloud as "3–5 sets × 3–6 reps". */
const isTime = (v) => /\d\s*(s|sec|secs|seconds?|min|mins|minutes?)\b/i.test(String(v || ""));
export function DoseMark({ of }) {
  return <span className="cx-dose-mark" aria-hidden="true">{of}</span>;
}

/* The number and its mark in words, for the tap (Glenn, 29 Dec 2026: "Make them clickable that shows it in the like
   'range of 8 to 12 repetitions'"). "3–4" → "A range of 3 to 4 sets"; "12, 10, 8" → "12, 10, then 8 repetitions, one
   set each"; "8 each side" → "8 repetitions each side". */
export function doseWords(value, of) {
  const v = String(value || "").trim(), one = of === "s" ? "set" : "repetition", many = `${one}s`;
  const range = v.match(/^(\d+)\s*[–-]\s*(\d+)(.*)$/);
  if (range) return `A range of ${range[1]} to ${range[2]} ${many}${range[3] ? ` ${range[3].trim()}` : ""}`;
  const list = v.split(/\s*,\s*/);
  if (list.length > 1 && list.every(x => /^\d+$/.test(x))) return `${list.slice(0, -1).join(", ")}, then ${list.at(-1)} ${many}, one set each`;
  const n = v.match(/^(\d+)(.*)$/);
  if (n) return `${n[1]} ${n[1] === "1" ? one : many}${n[2] ? ` ${n[2].trim()}` : ""}`;
  return v; /* Words already, such as AMRAP. */
}

/* A number with its mark; tapped, it says itself in words under it. `still` where it sits inside another button. */
function Marked({ value, of, still }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener("pointerdown", away); window.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [open]);
  const words = doseWords(value, of);
  if (still) return <span aria-label={words}>{value}<DoseMark of={of} /></span>;
  return (
    <span ref={ref} className="relative inline-block">
      <button type="button" className="cx-dose-tap" aria-label={words} aria-expanded={open} data-dose={of}
        onClick={(e) => { e.stopPropagation(); setOpen(v => !v); }}>{value}<DoseMark of={of} /></button>
      {open && <span className="cx-dose-tip" role="status">{words}</span>}
    </span>
  );
}

export function SetsReps({ sets, reps, still }) {
  const r = reps && (isTime(reps) ? reps : <Marked value={reps} of="r" still={still} />);
  if (sets && reps) return <><Marked value={sets} of="s" still={still} /> × {r}</>;
  if (sets) return <Marked value={sets} of="s" still={still} />;
  return reps ? r : null;
}
export function DoseLine({ e, units, still }) {
  if (!doseLine(e, units)) return null;
  const rest = doseLine({ ...e, sets: "", reps: "" }, units);
  const head = e.sets || e.reps;
  return <>{head && <SetsReps sets={e.sets} reps={e.reps} still={still} />}{head && rest ? " · " : ""}{rest}</>;
}

/* 1, 2, 3a, 3b, 4: a superset shares a number, each with its letter. */
export function labelsFor(exercises) {
  const out = [];
  let n = 0, letter = 0;
  exercises.forEach((e, i) => {
    if (!e.superset) { n++; letter = 0; } else letter++;
    const inPair = !!e.superset || !!exercises[i + 1]?.superset;
    out.push({ label: inPair ? `${n}${String.fromCharCode(97 + letter)}` : `${n}`, inPair });
  });
  return out;
}

function Point({ p }) {
  const Icon = LEVEL_ICON[p.level];
  return (
    <li className="flex gap-2 text-sm">
      <Icon size={15} className="flex-none mt-0.5" style={{ color: LEVEL_COLOR[p.level] }} aria-label={p.level === "stop" ? "Stop" : p.level === "warn" ? "Take care" : "Note"} />
      <span className="min-w-0">{p.text} <span className="text-xs" style={muted}>({FROM[p.from] || p.from})</span></span>
    </li>
  );
}

/* An exercise's points, the most serious first; past the first, folded
   behind "N more" (Run 1, U-13; Glenn, 19 Oct 2026: "Fold extras"): one
   squat could carry five lines. */
const RANK = { stop: 0, warn: 1, note: 2 };
function Points({ list }) {
  const [all, setAll] = useState(false);
  const sorted = [...list].sort((a, b) => RANK[a.level] - RANK[b.level]);
  const shown = all ? sorted : sorted.slice(0, 1);
  return (
    <div className="mt-1">
      <ul className="grid gap-1">{shown.map((c, j) => <Point key={j} p={c} />)}</ul>
      {sorted.length > 1 && (
        <button type="button" className="cx-link text-xs mt-0.5" aria-expanded={all} onClick={() => setAll(v => !v)}>
          {all ? "Show fewer" : `${sorted.length - 1} more`}
        </button>
      )}
    </div>
  );
}

/* Equipment nobody has said a place has, in the dialog's own words (Run 1, U-13). */
const checkWords = (placeName, list) => `Check ${placeName ? `“${placeName}”` : "the place"} has ${kindsWords(list)}.`;

/* Alternatives for one exercise, fitted to this program. */
/* The swap choices float over the list, under the exercise's buttons, as the app's dropdowns do (Glenn, 30 Dec 2026:
   "Let's make the swap options pop up as a submenu layer instead so it doesn't push down the list"). A tap on a choice
   uses it; a tap outside, the ×, or Escape closes it. */
function Swaps({ peId, onPick, onCancel, busy, placeName }) {
  const [out, setOut] = useState(null);
  const panel = useRef(null);
  const anchor = useMemo(() => ({ get current() { return document.querySelector(`[data-swap-row="${peId}"]`); } }), [peId]);
  /* Placed as the app's dropdowns are, but kept clear of the bottom bar: down if there's room above the bar, else up. */
  const [box, setBox] = useState(null);
  useEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (!r) return;
      const bar = document.querySelector(".cx-navslot")?.getBoundingClientRect();
      const floor = bar && bar.top > window.innerHeight / 2 ? bar.top - 8 : window.innerHeight - 8;
      const below = floor - r.bottom - 4, above = r.top - 8 - (document.querySelector("header")?.getBoundingClientRect().bottom || 0);
      const up = below < 280 && above > below;
      setBox({ position: "fixed", zIndex: 80, maxHeight: Math.max(160, Math.min(420, up ? above : below)),
        ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [anchor]);
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/program-exercises/${peId}/swaps`).then(o => alive && setOut(o)).catch(() => alive && setOut({ alternatives: [] }));
    return () => { alive = false; };
  }, [peId]);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onCancel(); };
    const away = (e) => { if (!panel.current?.contains(e.target) && !e.target.closest?.(`[data-swap-row="${peId}"]`)) onCancel(); };
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", away, true);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("pointerdown", away, true); };
  }, [onCancel, peId]);
  if (!box) return null;
  /* As wide as the exercise's buttons, at least 320px (a warm-up's are a narrow pair), and never off the screen. */
  const r = anchor.current?.getBoundingClientRect();
  const w = Math.min(Math.max(r?.width || 0, 320), window.innerWidth - 16);
  const left = Math.max(8, Math.min(r?.left ?? 8, window.innerWidth - w - 8));
  return createPortal(
    <div ref={panel} role="dialog" aria-label="Swap for" className="cx-picker-list overflow-y-auto" data-swap-menu=""
      style={{ ...box, left, width: w, minWidth: 0, maxWidth: "calc(100vw - 16px)" }}>
      <div className="flex items-center justify-between gap-2 pl-3 pr-1.5 py-1.5 sticky top-0" style={{ background: "var(--chalk)", borderBottom: "1px solid var(--iron-line)" }}>
        <span className="text-sm font-medium">Swap for</span>
        <button type="button" className="cx-icon-btn" onClick={onCancel} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
      </div>
      {!out ? <p className="text-sm px-3 py-2.5" style={muted}>Looking…</p> : out.alternatives.length === 0 ? (
        <p className="text-sm px-3 py-2.5" style={muted}>{out.note || "Nothing in the library passes the place, the level and the limitations for this one."}</p>
      ) : (
        <div role="listbox" aria-label="Swap for">
          {out.alternatives.map(a => (
            <button key={a.id} type="button" role="option" aria-selected="false" disabled={busy} onClick={() => onPick(a)}
              className="w-full text-left px-3 py-2.5 flex items-center gap-2 cx-swap-option">
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{a.name}</span> <span className="text-xs" style={muted}>· {a.level} · {a.why}</span>
                {a.askFirst && <span className="block text-xs" style={muted}>{checkWords(placeName, a.askFirst)}</span>}
                {a.modifyFor && <span className="block text-xs" style={{ color: "#B7791F" }}>Make easier for: {a.modifyFor.join(", ")}</span>}
              </span>
              <Repeat size={15} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>, document.body);
}

/* What could come next on a day. */
/* A day's warm-up or cool-down (Glenn, 20 Oct 2026, asked how they should
   show: "Own parts of the day"): apart from the session's numbered
   exercises, each with its dose, Coach IQ's points and the same changes. */
const PART_WORDS = { warmup: "Warm-up", cooldown: "Cool-down" };
function PartList({ part, day, list, points, busy, frozen, units, onOpen, onCall, onTake, swapOpen, onSwap, placeName }) {
  if (!list.length && frozen) return null;
  return (
    /* Studio's inner box: 10px, the faint edge, white (calm look). */
    <div className="mt-3 rounded-[10px] border p-3" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>{PART_WORDS[part]}</span>
        {!frozen && (
          <button type="button" className="text-xs cx-link" onClick={() => onOpen({ day, part })}>
            <Plus size={13} aria-hidden="true" /> Add to the {PART_WORDS[part].toLowerCase()}
          </button>
        )}
      </div>
      {list.length === 0 ? <p className="text-xs mt-1" style={muted}>None. Add one, or leave it out.</p> : (
        <DragList as="ul" className="mt-1" items={list} disabled={frozen || busy} label={(e) => e.name}
          onMove={(id, to) => onCall("PATCH", `/program-exercises/${id}`, { to }, true)}
          renderItem={(e, i) => {
            const mine = points(c => c.exercise === e.id);
            return (
              <div id={`ex-${e.id}`} className={`py-1.5${i > 0 ? " border-t" : ""}`} style={line}>
                <div className="flex items-start gap-2">
                  <button type="button" className="text-left min-w-0 flex-1" onClick={() => onOpen({ day, part, editing: e })}>
                    <span className="block text-sm font-medium">{e.name}{e.own && <span className="text-xs font-normal" style={muted}> · your own</span>}</span>
                    {e.master && e.master.toLowerCase() !== e.name.toLowerCase() && <span className="block text-xs" style={muted}>{e.master}</span>}
                    {doseLine(e, units) && <span className="block text-xs" style={muted}><DoseLine e={e} units={units} still /></span>}
                    {e.note && <span className="block text-xs cx-wrap" style={muted}>{e.note}</span>}
                  </button>
                  {!frozen && (
                    <span className="flex items-center flex-none" data-swap-row={e.id}>
                      <button type="button" className="text-sm cx-link mr-1" onClick={() => onSwap(e.id)}><Repeat size={15} aria-hidden="true" /> Swap</button>
                      <button type="button" className="cx-icon-btn" disabled={busy} onClick={() => onTake({ day, exercise: e })} aria-label={`Take ${e.name} out`} title="Take it out"><Trash2 size={15} aria-hidden="true" /></button>
                    </span>
                  )}
                </div>
                {mine.length > 0 && <Points list={mine} />}
                {swapOpen === e.id && <Swaps peId={e.id} busy={busy} placeName={placeName} onCancel={() => onSwap(null)} onPick={(a) => onCall("PATCH", `/program-exercises/${e.id}`, { exerciseId: a.id })} />}
              </div>
            );
          }} />
      )}
    </div>
  );
}

const firstOf = (name) => String(name || "").split(" ")[0] || "the client";
/* What to see to before a program goes to the client: days with nothing on
   them, and Coach IQ's stop points. */
function sendIssues(p) {
  const empty = p.days.filter(d => !d.exercises.length).map(d => d.name);
  const stops = p.check.filter(c => c.level === "stop").length;
  return [
    empty.length && `${empty.join(", ")} ${empty.length === 1 ? "has" : "have"} no exercises.`,
    stops && `Coach IQ has ${stops === 1 ? "one point" : `${stops} points`} to stop at.`,
  ].filter(Boolean);
}

/* A note put by for this session (NextTime's way): the same note comes back only once something new is logged. */
const putBy = (key) => { try { return sessionStorage.getItem(key) === "1"; } catch { return false; } };
const putAside = (key) => { try { sessionStorage.setItem(key, "1"); } catch { /* not kept: shown again */ } };

export function Designer({ id, onBack, onSignedOut, billy, goals, vocab, onSend, onOpen, notice, clients, startEditing = false, personal = false }) {
  /* Use for another client (CopyProgram.jsx; Ideas scout idea 1, 29 Dec 2026). */
  const [copying, setCopying] = useState(false);
  /* Program Templates (Templates.jsx): Save as a template, and the template's changes being looked at. */
  const [saving, setSaving] = useState(false);
  const [seeing, setSeeing] = useState(false);
  const [p, setP] = useState(null);
  const [{ programEvery }] = useMySettings();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);     // { kind: "swap", id }
  /* The details or a day being changed, in a dialog (review phase 4, as Edit
     client): { kind: "details" } or { kind: "day", day }. */
  const [editing, setEditing] = useState(null);
  /* The order of the days, dragged in a dialog of its own. */
  const [ordering, setOrdering] = useState(false);
  /* Printing for the client, in a dialog that is the page (Studio's way). */
  const [printing, setPrinting] = useState(false);
  const [history, setHistory] = useState(false);
  /* The day tabs stay at the top as a long day scrolls (Studio's
     StickyTabHead), frosted once they have something under them. */
  const tabsRef = useRef(null);
  const [tabsStuck, setTabsStuck] = useState(false);
  useEffect(() => {
    const el = tabsRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const o = new IntersectionObserver(([e]) => setTabsStuck(e.intersectionRatio < 1), { threshold: [1], rootMargin: "-62px 0px 0px 0px" });
    o.observe(el);
    return () => o.disconnect();
  }, [p?.days?.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  /* The add-and-edit dialog: { day, editing?, suggested? } (ExerciseDialog.jsx). */
  const [dialog, setDialog] = useState(null);
  /* A day being logged (Run 1, I-14), and the line said once it is. */
  const [logging, setLogging] = useState(null);
  /* The day opens as a clean view, with Log this session clear; Edit brings back the buttons and Coach IQ's
     suggestions (Glenn, 29 Dec 2026: "click an 'edit' button before showing all the + buttons and recommendations
     at the bottom. So the log button comes out clear"). A day with no exercises opens editing, and so does a program
     just made, on its first day (startEditing; Glenn, 29 Dec 2026: "After first creating a program, go directly to day 1
     on edit page rather than the overview of day 1"). */
  const [editMode, setEditMode] = useState(!!startEditing);
  const [mapOpen, setMapOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [blockAsk, setBlockAsk] = useState(false);
  /* Said once, when this program was just made from another (the next block). */
  useEffect(() => { if (notice) setToast({ message: notice, id: Date.now() }); }, [notice]);
  const [, setAside] = useState(0);
  const toastGone = useCallback(() => setToast(null), []);
  const [dialogError, setDialogError] = useState("");
  const openDialog = (d) => { setDialogError(""); setDialog(d); };
  /* Coach IQ's answers in the add dialog, kept for this program on this
     device so the next exercise opens with them. */
  const askKey = `cx-iq-ask:${id}`;
  const [lastAsk, setLastAsk] = useState(() => { try { return JSON.parse(localStorage.getItem(askKey) || "null"); } catch { return null; } });
  const rememberAsk = (v) => { setLastAsk(v); try { localStorage.setItem(askKey, JSON.stringify(v)); } catch { /* not kept: asked afresh */ } };
  const [version, setVersion] = useState(0);
  const [units] = useUnits();
  /* The day shown (Glenn, 20 Oct 2026: "Can we list each day of the workout
     program in a tab band so the page is not that long?"), kept for this
     program while the tab is open. */
  const dayKey = `cx-day:${id}`;
  const [dayId, setDayId] = useState(() => { if (startEditing) return null; try { return sessionStorage.getItem(dayKey); } catch { return null; } });
  useEffect(() => { try { if (dayId) sessionStorage.setItem(dayKey, dayId); } catch { /* not kept */ } }, [dayKey, dayId]);

  const fail = useCallback((err) => {
    if (err.status === 401) onSignedOut?.();
    else setError(err.message);
  }, [onSignedOut]);

  /* The client's gym in Studio, when it isn't where this program is: asked
     on opening, and gone once the place is changed. */
  const [gym, setGym] = useState(null);
  useEffect(() => { apiRequest("GET", `/programs/${id}`).then(o => { setP(o); setGym(o.gym || null); }).catch(fail); }, [id, fail]);
  /* A program just made lands on its first day, the day's tabs at the top (startEditing). */
  const landed = useRef(false);
  useEffect(() => {
    if (!startEditing || !p || landed.current) return;
    landed.current = true;
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ block: "start" }));
  }, [startEditing, p]);

  /* The Store listing's editor or its preview (StoreListing.jsx). */
  const [storeOpen, setStoreOpen] = useState(null);
  const call = async (method, path, body, keepOpen = false) => {
    setBusy(true); setError("");
    try {
      const out = await apiRequest(method, path, body);
      setP(out); setVersion(v => v + 1);
      if (!keepOpen) setOpen(null);
      return out;
    } catch (err) { fail(err); return false; } finally { setBusy(false); }
  };
  const is = (kind, key) => open?.kind === kind && open?.id === key;
  /* A limitation from pain Coach IQ flagged (NextTime.jsx), then the program again, its check now knowing it. */
  const addLimit = async (body) => {
    setBusy(true); setError("");
    try {
      await apiRequest("POST", `/clients/${p.clientId}/limitations`, body);
      setP(await apiRequest("GET", `/programs/${p.id}`)); setVersion(v => v + 1);
      setToast({ message: "Limitation added.", id: Date.now() });
    } catch (err) { fail(err); } finally { setBusy(false); }
  };
  /* Saved from the dialog: a new exercise on the day, or one changed. It
     stays open with the server's words if the save is refused. */
  const saveDialog = async (body) => {
    const { day, editing, part } = dialog;
    const { exerciseId, ...dose } = body;
    setBusy(true); setDialogError("");
    try {
      const out = editing
        ? await apiRequest("PATCH", `/program-exercises/${editing.id}`, { ...dose, ...(exerciseId !== editing.exerciseId ? { exerciseId } : {}) })
        : await apiRequest("POST", `/program-days/${day.id}/exercises`, { exerciseId, ...dose, ...(part ? { part } : {}) });
      /* A new one is shown where it went (Run 1, U-14): the one on that day
         that wasn't there before. */
      if (!editing) {
        const all = (d) => [...d.exercises, ...(d.warmup || []), ...(d.cooldown || [])];
        const before = new Set(all(day).map(e => e.id));
        const now = out.days.find(d => d.id === day.id);
        setFlash((now && all(now).find(e => !before.has(e.id))?.id) || null);
      }
      setP(out); setVersion(v => v + 1); setDialog(null);
    } catch (err) {
      if (err.status === 401) onSignedOut?.(); else setDialogError(err.message);
    } finally { setBusy(false); }
  };
  const askBilly = (words) => { billy?.setOpen(true); billy?.ask(words); };
  /* Sending with something to see to first (Run 1, U-8): its question open. */
  const [sending, setSending] = useState(false);
  /* Taking an exercise or a day out asks first, in Coach's own question
     rather than the browser's (Run 1, U-7): { day, exercise? }. */
  const [taking, setTaking] = useState(null);
  /* The exercise just added: scrolled to and lit for a moment. */
  const [flash, setFlash] = useState(null);
  useEffect(() => {
    if (!flash) return undefined;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(`ex-${flash}`)?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    const t = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(t);
  }, [flash]);

  if (!p) return error ? <p className="text-sm" style={{ color: "var(--ember)" }}>{error}</p> : <LoadingLine />;
  const points = (filter) => p.check.filter(filter);
  const top = points(c => !c.day && !c.exercise);
  /* The day on its tab: the one picked, else the first (a day taken out falls back to it). */
  const shown = p.days.find(d => d.id === dayId) || p.days[0];
  const count = (lvl) => p.check.filter(c => c.level === lvl).length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <BackRow to={p.template ? "Templates" : "Programs"} label={p.template ? "All templates" : "All programs"} onBack={onBack} />
      {/* Its client no longer on the trainer's list (Run 1, B-2; Glenn: "Freeze them"). */}
      {p.frozen && (
        <p className="cx-note text-sm p-3 flex items-start gap-2">
          <Info size={16} className="flex-none mt-0.5" style={{ color: "var(--iron)" }} aria-hidden="true" />
          {p.clientName} is no longer on your list, so this program can be read and printed but not changed. Their newest 1RMs and limitations aren't read into it.
        </p>
      )}

      <section className="cx-card p-4">
        {(
          <>
            {/* Edit and ⋯ at the top right, as the day's card has Edit (Glenn, 31 Dec 2026: "can we have the edit the details
                and the more button on the top right corner of that card like we do for the workout day card below? rename
                edit the details to just "edit""); the rest under ⋯ in two groups (the same day: "put some of these links in
                a ... button"). */}
            {(() => {
              const own = (clients || []).some(c => c.self && c.id === p.clientId);
              const who = own ? "you" : firstOf(p.clientName);
              const forClient = !p.frozen && !p.template;
              const head = (words) => <div className="px-3 pt-2 pb-1 text-xs font-semibold" style={{ color: "var(--iron)" }} role="presentation">{words}</div>;
              return (
                <div className="flex items-start justify-between gap-3 mb-2" data-program-head="">
                  {/* The marks (Current, Hidden) after the name, and below it when the line has no room left beside the
                      buttons (Glenn, 31 Dec 2026: "move the current badge after the name of the program, unless theres no
                      room there (with the buttons) then move it below the name"): one wrapping line. */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0" data-program-title="">
                    <h2 className="cx-display text-2xl min-w-0">{p.name}</h2>
                    <ProgramMarks p={p} who={who} />
                  </div>
                  <div className="flex items-center gap-1.5 flex-none">
                    {!p.frozen && <button type="button" className="cx-btn-row min-h-[40px]" onClick={() => setEditing({ kind: "details" })} data-program-edit=""><Pencil size={14} aria-hidden="true" /> Edit</button>}
                    <MoreMenu id={`program-${p.id}`} label={p.template ? "More for this template" : "More for this program"} align="right">
                    {head(p.template ? "Print" : forClient ? `For ${own ? "you" : firstOf(p.clientName)}` : "Print")}
                    {/* Straight to the client's conversation with it attached (Run 1, U-8; Glenn: "Send button + check"); a client
                        kept in Coach reads it on /me (review phase 6). In the menu since 31 Dec 2026 (Glenn: "move the send to
                        avery link inside the more button"). */}
                    {onSend && forClient && (
                      <button type="button" className="cx-btn-row" data-send-program="" onClick={() => (sendIssues(p).length ? setSending(true) : onSend(p.clientId, p))}>
                        <Send size={15} aria-hidden="true" /> Send to {firstOf(p.clientName)}
                      </button>
                    )}
                    <button type="button" className="cx-btn-row" onClick={() => setPrinting(true)}><Printer size={15} aria-hidden="true" /> {p.template ? "Print" : "Print for the client"}</button>
                    {/* The client's current program, and whether they see it (Glenn, 30 Dec 2026: "the trainer has to be able
                        to assign the client their "current" program", "unless the trainer decides to hide it"). */}
                    {forClient && (
                      <button type="button" className="cx-btn-row" disabled={busy} data-make-current="" onClick={() => call("POST", `/programs/${p.id}/current`, { on: !p.current }, true)}>
                        <Star size={15} aria-hidden="true" /> {p.current ? "Not current any more" : "Make it current"}
                      </button>
                    )}
                    {forClient && !own && (
                      <button type="button" className="cx-btn-row" disabled={busy} data-hide-program="" onClick={() => call("POST", `/programs/${p.id}/hidden`, { on: !p.hidden }, true)}>
                        {p.hidden ? <><Eye size={15} aria-hidden="true" /> Show to {who}</> : <><EyeOff size={15} aria-hidden="true" /> Hide from {who}</>}
                      </button>
                    )}
                    {/* Every change kept, with why (ProgramHistory.jsx; Glenn, 1 Jan 2027). */}
                    <button type="button" className="cx-btn-row" data-program-history-open="" onClick={() => setHistory(true)}><HistoryIcon size={15} aria-hidden="true" /> History</button>
                    {/* Not for a personal account, which has no clients or templates (Glenn, 2 Jan 2027). */}
                    {!personal && head("Copies")}
                    {clients && !personal && <button type="button" className="cx-btn-row" data-copy-program="" onClick={() => setCopying(true)}><Copy size={15} aria-hidden="true" /> {p.template ? "Use for a client" : "Use for another client"}</button>}
                    {/* Any program kept as a template; a template copied to a new one (Glenn, 30-31 Dec 2026). */}
                    {!personal && <button type="button" className="cx-btn-row" data-save-as-template="" onClick={() => setSaving(true)}><BookCopy size={15} aria-hidden="true" /> {p.template ? "Save as a new template" : "Save as a template"}</button>}
                  </MoreMenu>
                  </div>
                </div>
              );
            })()}
            {p.template && <TemplateHistory p={p} />}
            <div className="text-sm" style={muted}>
              {p.template ? null : <>For {p.clientName} · </>}{p.goalLabel} · {p.level} · {p.placeName ? `at “${p.placeName}”` : "no place chosen"}
            </div>
            <div className="text-sm" style={muted}>
              {[p.kindLabel, p.minutes ? `${p.minutes}-minute sessions` : null, p.template ? (p.weeks ? `runs ${p.weeks === 1 ? "1 week" : `${p.weeks} weeks`}` : null) : runsWords(p, programEvery), p.focusLabels.length ? `focus: ${p.focusLabels.join(", ").toLowerCase()}` : null].filter(Boolean).join(" · ")}
            </div>
            {/* Moved here from the Programs list, whose row now says when it was last logged (Glenn, 29 Dec 2026). */}
            <div className="text-sm" style={muted} data-program-changed="">
              Changed {fmtDay(p.updatedAt)}
              {p.template ? "" : p.lastLogged ? ` · last logged ${shortDay(p.lastLogged.doneOn)}` : " · not logged yet"}
            </div>
            {p.fromTemplate && (
              <TemplateLink p={p} busy={busy} onSync={(on) => call("POST", `/programs/${p.id}/sync`, { on }, true)} onSee={() => setSeeing(true)}
                onOpenTemplate={(tid) => onOpen?.(tid, "", { template: true })} />
            )}
            {/* Changes the client asked for in their own log (Glenn, 31 Dec 2026: "a tick box that says it's a permanent change,
                that sends it to the trainer for approval (or any changes the trainer decides)"; "On the program"): each with
                Approve (put on the program), Change it (the exercise's Swap, to make it their own way) and Dismiss. */}
            {!p.template && p.asks?.length > 0 && (
              <section className="cx-needs mt-3" aria-label="Changes asked for" data-program-asks="">
                <div className="text-sm font-semibold flex items-center gap-1.5 pb-1" style={{ color: "var(--amber)" }}>
                  <Repeat size={14} aria-hidden="true" /> {(p.clientName || "The client").split(" ")[0]} asks to change the program
                </div>
                {p.asks.map(a => {
                  const d = p.days.find(x => [...x.exercises, ...(x.warmup || []), ...(x.cooldown || [])].some(e => e.id === a.peId));
                  return (
                    <div key={`${a.logId}-${a.peId}`} className="py-2 border-t first:border-t-0" style={{ borderColor: "var(--iron-line)" }} data-program-ask="">
                      <p className="text-sm"><strong className="font-medium">{a.name}</strong>{d ? <span style={muted}> · {d.name}</span> : null}</p>
                      <p className="text-sm">{changeText(a)}</p>
                      <p className="text-xs" style={muted}>In their log of {new Date(`${a.doneOn}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
                      {!p.frozen && (
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <button type="button" className="cx-btn-primary px-4 py-2 text-sm" disabled={busy} data-ask-approve=""
                            onClick={() => call("POST", `/programs/${p.id}/asks`, { logId: a.logId, peId: a.peId, answer: "approve" }, true)}>Approve</button>
                          {d && (
                            <button type="button" className="cx-btn-row px-3 text-sm" disabled={busy} data-ask-change=""
                              onClick={async () => {
                                if (!await call("POST", `/programs/${p.id}/asks`, { logId: a.logId, peId: a.peId, answer: "change" }, true)) return;
                                setDayId(d.id); setEditMode(true); setOpen({ kind: "swap", id: a.peId });
                                requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`ex-${a.peId}`)?.scrollIntoView({ block: "center", behavior: "smooth" })));
                              }}>Change it</button>
                          )}
                          <button type="button" className="cx-quiet px-3 py-2 text-sm" disabled={busy} data-ask-dismiss=""
                            onClick={() => call("POST", `/programs/${p.id}/asks`, { logId: a.logId, peId: a.peId, answer: "dismiss" }, true)}>Dismiss</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
            {/* Progress towards the goal (workout logging, phase 2's rest; Glenn, 26 Dec 2026: "Line in the designer"). */}
            {p.progressLine && (
              <p className="text-sm mt-1" data-progress-line="">
                <ChartLine size={14} className="inline mr-1.5 align-[-2px]" style={{ color: "var(--accent)" }} aria-hidden="true" />{p.progressLine}
              </p>
            )}
            {p.notes && <p className="text-sm mt-2 whitespace-pre-wrap cx-wrap">{p.notes}</p>}
            {gym && !p.frozen && p.placeId !== gym.placeId && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-sm">
                <span className="inline-flex items-start gap-1.5"><Info size={15} className="flex-none mt-0.5" style={{ color: "var(--iron)" }} aria-hidden="true" />{gym.text}</span>
                <button type="button" className="cx-link" disabled={busy} onClick={() => call("PATCH", `/programs/${p.id}`, { placeId: gym.placeId })}>Use {gym.name}</button>
              </div>
            )}
            {/* Ask Billy, under the details; Edit and ⋯ are at the card's top right (programHead). */}
            {billy?.available && !p.frozen && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3" data-program-actions="">
                <button type="button" className="text-sm cx-link" onClick={() => askBilly(p.template ? `Look over my template “${p.name}” (${p.id}). What would you change or add next?` : `Look over my program “${p.name}” for ${p.clientName} (${p.id}). What would you change or add next?`)}>
                  <Sparkles size={15} aria-hidden="true" /> Ask Billy about it
                </button>
              </div>
            )}
            {p.template && <TemplateUses p={p} onOpen={(pid) => onOpen?.(pid, "", { template: false })} />}
            {p.template && <StoreListingSection p={p} onEdit={() => setStoreOpen("edit")} onPreview={() => setStoreOpen("preview")} onProfile={() => setStoreOpen("profile")} onSignedOut={onSignedOut} onChanged={(out) => { setP(out); setVersion(v => v + 1); }} />}
            {storeOpen === "edit" && p.storeListing && <StoreListingDialog p={p} onClose={() => setStoreOpen(null)} onSignedOut={onSignedOut} onChanged={(out) => { setP(out); setVersion(v => v + 1); }} />}
            {storeOpen === "preview" && p.storeListing && <StorePreview p={p} onClose={() => setStoreOpen(null)} />}
            {storeOpen === "profile" && <StoreProfileDialog onClose={() => setStoreOpen(null)} onSignedOut={onSignedOut} onSaved={() => { setStoreOpen(null); apiRequest("GET", `/programs/${p.id}`).then(o => { setP(o); setVersion(v => v + 1); }).catch(() => {}); }} />}
            {/* A load the client can't use on paper: a share of a 1RM with no
                weight worked out prints as the bare percentage (Run 1, B-11). */}
            {(() => {
              const bare = p.days.flatMap(d => d.exercises).filter(e => percentOf(e.load) != null && !e.loadKg).length;
              return bare > 0 && !p.template && (
                <p className="text-xs mt-2 flex items-start gap-1" style={muted}>
                  <TriangleAlert size={13} className="flex-none mt-px" style={{ color: LEVEL_COLOR.warn }} aria-label="Take care" />
                  {bare === 1 ? "One load is" : `${bare} loads are`} a share of a 1RM {p.clientName} hasn't got, so {bare === 1 ? "it prints" : "they print"} as a bare percentage. Write the weight, or add the 1RM in their Fitness tests.
                </p>
              );
            })()}
          </>
        )}
        <div className="mt-3 pt-3 border-t text-sm" style={line}>
          <span className="font-medium">Coach IQ's check: </span>
          {p.check.length === 0 ? <span style={muted}>nothing to point out.</span> : (
            <span style={muted}>
              {[count("stop") && `${count("stop")} to stop`, count("warn") && `${count("warn")} to take care with`, count("note") && `${count("note")} to note`].filter(Boolean).join(", ")}, shown where they apply.
            </span>
          )}
          {top.length > 0 && <ul className="grid gap-1 mt-2">{top.map((c, i) => <Point key={i} p={c} />)}</ul>}
        </div>
      </section>

      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}

      {/* A lighter week, when the client looks worn down (next-time.js lighterWeek). */}
      {p.lighterWeek && !p.frozen && (
        <p className="cx-note cx-note-amber text-sm px-3 py-2.5">
          <CoachIQIcon size={14} className="inline mr-1.5 align-[-2px]" style={{ color: "#B7791F" }} aria-hidden="true" />
          <strong>Coach IQ: </strong>{p.lighterWeek.why}
        </p>
      )}
      {/* Most main lifts stalled: the next block (Glenn, 26 Dec 2026: "Note + Next block"). */}
      {p.nextBlock && !p.frozen && !putBy(`cx-block:${p.id}:${p.nextBlock.stalled.join("|")}`) && (
        <div className="cx-note cx-note-amber text-sm px-3 py-2.5" data-next-block="">
          <CoachIQIcon size={14} className="inline mr-1.5 align-[-2px]" style={{ color: "#B7791F" }} aria-hidden="true" />
          <strong>Coach IQ: </strong>{p.nextBlock.why}
          <span className="flex flex-wrap items-center gap-3 mt-2">
            <button type="button" className="cx-btn-row" disabled={busy} onClick={() => setBlockAsk(true)}>Start the next block</button>
            <button type="button" className="cx-quiet text-xs" onClick={() => { putAside(`cx-block:${p.id}:${p.nextBlock.stalled.join("|")}`); setAside(n => n + 1); }}>Not now</button>
          </span>
        </div>
      )}
      {saving && (
        <SaveTemplate program={p} onSignedOut={onSignedOut} onClose={() => setSaving(false)}
          onMade={(next, words) => { setSaving(false); onOpen?.(next, words, { template: true }); }} />
      )}
      {seeing && (
        <TemplateChanges p={p} onSignedOut={onSignedOut} onClose={() => setSeeing(false)}
          onDone={(out, words) => { setSeeing(false); setP(out); setVersion(v => v + 1); setToast({ message: words, id: Date.now() }); }} />
      )}
      {copying && (
        <CopyProgram program={p} clients={clients} places={p.places} onSignedOut={onSignedOut} onClose={() => setCopying(false)}
          onMade={(next, words) => { setCopying(false); onOpen?.(next, words, { template: false }); }} />
      )}
      {blockAsk && p.nextBlock && (
        <ConfirmDialog title="Start the next block?" yes="Make it" no="Cancel" danger={false} busy={busy} onNo={() => setBlockAsk(false)}
          onYes={async () => {
            setBusy(true); setError("");
            try {
              const out = await apiRequest("POST", `/programs/${p.id}/next-block`);
              setBlockAsk(false);
              onOpen?.(out.id, `${p.nextBlock.name} made.`);
            } catch (err) { setBlockAsk(false); fail(err); } finally { setBusy(false); }
          }}>
          {p.nextBlock.plan}
        </ConfirmDialog>
      )}

      <fieldset disabled={!!p.frozen} className="contents">
      {/* One day at a time, picked on a band of tabs (Studio's SegRow, as
          Review's sections: sized by their words, sideways on a phone). */}
      {p.days.length > 1 && (
        <div ref={tabsRef} className={`cx-day-tabs${tabsStuck ? " cx-glance-stuck" : ""}`} data-day-tabs="">
          {tabsStuck && <div className="text-xs font-semibold truncate mb-1 px-1" style={{ color: "var(--ink)" }}>{p.name}</div>}
          <div className="overflow-x-auto">
            {/* Grey, as the client's own day band on /me (Glenn, 1 Jan 2027: the secondary color for tab bands). */}
            <SegRow fit className="min-w-max" label="Days" value={shown?.id} onPick={(k) => { setDayId(k); if (tabsStuck) tabsRef.current?.scrollIntoView?.({ block: "start" }); }} panelId="day-panel" idOf={(key) => `day-tab-${key}`}
              /* Only the day's name: its warnings stay inside it (Glenn, 30 Dec 2026: "Let's remove it from the tab band and
                 just keep it inside its tab instead"). */
              items={p.days.map(d => ({ key: d.id, label: d.name }))} />
          </div>
        </div>
      )}
      {p.days.map((d, di, days) => {
        if (d.id !== shown?.id) return null;
        const bodyScale = scaleOf(days);
        const dayPoints = points(c => c.day === d.id && !c.exercise);
        const labels = labelsFor(d.exercises);
        const editing = !p.frozen && (editMode || d.exercises.length === 0);
        const fixed = !editing;
        return (
          <div key={d.id} className={editing ? "cx-day-and-iq" : undefined}>
          <section id="day-panel" role={p.days.length > 1 ? "tabpanel" : undefined} aria-labelledby={p.days.length > 1 ? `day-tab-${d.id}` : undefined} className="cx-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2" data-day-head="">
              <h3 className="font-semibold text-lg">{d.name}{d.kindLabel && !d.name.toLowerCase().startsWith(d.kindLabel.split(" ")[0].toLowerCase()) && <span className="text-xs font-normal ml-2" style={muted}>{d.kindLabel}</span>}</h3>
              <div className="flex items-center gap-1">
                {editing && p.days.length > 1 && <button type="button" className="cx-icon-btn" disabled={busy} onClick={() => setOrdering(true)} aria-label="Change the order of the days" title="Order of the days"><ArrowUpDown size={16} aria-hidden="true" /></button>}
                {editing && <button type="button" className="cx-icon-btn" onClick={() => setEditing({ kind: "day", day: d })} aria-label={`Edit ${d.name}`} title="Edit the day"><Pencil size={16} aria-hidden="true" /></button>}
                {editing && <button type="button" className="cx-icon-btn" disabled={busy}
                  onClick={() => (d.exercises.length + (d.warmup?.length || 0) + (d.cooldown?.length || 0) === 0 ? call("DELETE", `/program-days/${d.id}`) : setTaking({ day: d }))}
                  aria-label={`Take ${d.name} out`} title="Take the day out"><Trash2 size={16} aria-hidden="true" /></button>}
                {!p.frozen && d.exercises.length > 0 && (
                  <button type="button" className="cx-btn-row min-h-[40px]" onClick={() => { setEditMode(m => !m); setOpen(null); }} aria-pressed={editMode} data-day-edit="">
                    {editMode ? <><Check size={15} aria-hidden="true" /> Done</> : <><Pencil size={14} aria-hidden="true" /> Edit</>}
                  </button>
                )}
                {/* Log this session, at the top, to the right of Edit (Glenn, 30 Dec 2026: "Let's move the log button to the
                    left of the edit button on top instead"; 31 Dec 2026: "let's put the "log" button to the right and the edit
                    button to the left"); not while the day is being edited ("I think the log session button should
                    be hidden when we are on edit mode"). */}
                {!p.frozen && !editing && d.exercises.length > 0 && p.clientId && (
                  <button type="button" className="cx-btn-primary min-h-[40px] ml-1 inline-flex items-center gap-1.5 px-3.5 text-sm" onClick={() => setLogging(d)} data-log-day="" aria-label="Log this session">
                    {/* Just "Log" where there is little room (Glenn, 31 Dec 2026: "when theres little room, rename the "log
                        this session" to just "log""). */}
                    <ClipboardCheck size={15} aria-hidden="true" /> <span className="sm:hidden">Log</span><span className="hidden sm:inline">Log this session</span>
                  </button>
                )}
              </div>
            </div>
            {(d.minutes || p.minutes || d.plannedSeconds > 0 || d.muscleLabels?.length > 0) && (
              <p className="text-xs mt-0.5" style={muted}>
                {[(d.minutes ?? p.minutes) ? `${d.minutes ?? p.minutes}-minute session` : null,
                  d.plannedSeconds > 0 ? `${minutesWords(d.plannedSeconds)} planned` : null,
                  d.muscleLabels?.length ? `more work for ${d.muscleLabels.join(", ").toLowerCase()}` : null].filter(Boolean).join(" · ")}
              </p>
            )}
            {d.notes && <p className="text-sm mt-1 cx-wrap" style={muted}>{d.notes}</p>}
            {/* The day keeps running long or short (Glenn, 26 Dec 2026: "Note + use real time"). */}
            {d.realTime && !p.frozen && !putBy(`cx-time:${d.id}:${d.realTime.since}`) && (
              <div className="text-xs mt-1.5" style={{ color: "var(--accent)" }} data-real-time="">
                <Clock size={12} className="inline mr-1 align-[-1px]" aria-hidden="true" />
                <strong>Coach IQ: </strong>{d.realTime.why}
                <span className="inline-flex gap-3 ml-2 align-middle">
                  {d.realTime.use && (
                    <button type="button" className="cx-btn-row" disabled={busy}
                      onClick={async () => { if (await call("PATCH", `/program-days/${d.id}`, { minutes: d.realTime.use, source: "coach-iq", why: d.realTime.why })) setToast({ message: `${d.name}: ${d.realTime.use}-minute session.`, id: Date.now() }); }}>
                      Use {d.realTime.use} min
                    </button>
                  )}
                  <button type="button" className="cx-quiet text-xs" onClick={() => { putAside(`cx-time:${d.id}:${d.realTime.since}`); setAside(n => n + 1); }}>Not now</button>
                </span>
              </div>
            )}
            {dayPoints.length > 0 && <ul className="grid gap-1 mt-2">{dayPoints.map((c, i) => <Point key={i} p={c} />)}</ul>}
            {/* What the day works (Glenn, 19 Oct 2026), shaded by its exercises. */}
            {/* Shown while editing (a muscle tapped adds an exercise for it); folded in the clean view. */}
            {d.exercises.length > 0 && (editing ? (
              <BodyMap exercises={d.exercises} top={bodyScale} onPickMuscle={(m) => openDialog({ day: d, first: d.exercises.length === 0, muscle: m })} />
            ) : (
              <>
                <button type="button" className="cx-link text-sm mt-2 inline-flex items-center gap-1" aria-expanded={mapOpen} onClick={() => setMapOpen(o => !o)} data-day-map="">
                  <ChevronDown size={15} className={`transition-transform${mapOpen ? " rotate-180" : ""}`} aria-hidden="true" /> What {d.name} works
                </button>
                {mapOpen && <BodyMap exercises={d.exercises} top={bodyScale} />}
              </>
            ))}

            {(d.warmup?.length > 0 || d.cooldown?.length > 0) && (
              <PartList part="warmup" day={d} list={d.warmup} points={points} busy={busy} frozen={fixed} units={units} placeName={p.placeName}
                onOpen={openDialog} onCall={call} onTake={setTaking} swapOpen={open?.kind === "swap" ? open.id : null}
                onSwap={(id) => setOpen(id ? { kind: "swap", id } : null)} />
            )}
            {d.exercises.length === 0 && <p className="text-sm mt-2" style={muted}>No exercises yet. Add one, or take one of Coach IQ's suggestions below.</p>}
            <DragList as="ol" className="mt-2" items={d.exercises} disabled={fixed || busy} label={(e) => e.name}
              onMove={(id, to) => call("PATCH", `/program-exercises/${id}`, { to }, true)}
              renderItem={(e, i) => {
                const { label, inPair } = labels[i];
                /* A superset or a giant set named above its first exercise. */
                const size = groupSizes(d.exercises)[i];
                const starts = size > 1 && !e.superset;
                const mine = points(c => c.exercise === e.id);
                return (
                  <div id={`ex-${e.id}`} className={`relative py-2.5 rounded-lg transition-colors duration-700${i > 0 ? " border-t" : ""}`} style={{ ...line, ...(flash === e.id ? { background: "var(--accent-soft)" } : {}) }}>
                    {/* Link it with the one above in one tap, on the line between them (Glenn, 31 Dec 2026: "It would be nice
                        if we have an icon here as a short cut to linking these two exercises as a superset"): a superset,
                        or a giant set when either is in one already. Unlink stays beside the bin. */}
                    {editing && i > 0 && !e.superset && (
                      <button type="button" className="cx-icon-btn absolute left-1/2 -translate-x-1/2 -top-[18px] !w-9 !h-9 !rounded-full z-[1]" style={{ background: "var(--chalk)" }}
                        disabled={busy} data-link-above={e.id} aria-label={`Do ${d.exercises[i - 1].name} and ${e.name} together`} title="Link: do these together"
                        onClick={async () => { if (await call("PATCH", `/program-exercises/${e.id}`, { superset: true })) setToast({ message: `${d.exercises[i - 1].name} and ${e.name}: done together.`, id: Date.now() }); }}>
                        {/* An open padlock: not locked together yet (Glenn, 31 Dec 2026: "the linking icons I think would
                            look better with a locked and unlocked padlock, it doesnt really look linked that icon"). */}
                        <LockOpen size={15} aria-hidden="true" />
                      </button>
                    )}
                    {/* And the other way: linked, the line has an unlink button that splits the set there (Glenn, 31 Dec 2026:
                        "and the other way as well, an unlink button if they are linked"). A superset becomes two single
                        exercises; a giant set, the ones above the line and the ones below. In the accent colour, as the
                        set's number, so a linked line reads as linked. */}
                    {editing && i > 0 && e.superset && (
                      <button type="button" className="cx-icon-btn absolute left-1/2 -translate-x-1/2 -top-[18px] !w-9 !h-9 !rounded-full z-[1]" style={{ background: "var(--chalk)", color: "var(--accent)" }}
                        disabled={busy} data-unlink-above={e.id} aria-label={`Stop doing ${d.exercises[i - 1].name} and ${e.name} together`} title="Unlink: do these separately"
                        onClick={async () => { if (await call("PATCH", `/program-exercises/${e.id}`, { superset: false })) setToast({ message: `${d.exercises[i - 1].name} and ${e.name}: no longer together.`, id: Date.now() }); }}>
                        <Lock size={15} aria-hidden="true" />
                      </button>
                    )}
                    {starts && <div className="text-sm font-semibold mb-1 ml-9" style={{ color: "var(--accent)" }}>{groupName(size)} · {size} together, little rest between</div>}
                    <div className="flex items-start gap-2">
                      <span className="text-xs font-semibold w-7 flex-none pt-0.5" style={{ color: inPair ? "var(--accent)" : "var(--iron)" }}>
                        {e.superset && <Link2 size={11} className="inline mr-0.5" aria-label="With the one above" />}{label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <button type="button" className="text-left" onClick={() => openDialog({ day: d, editing: e, first: i === 0 })}>
                          <span className="block text-sm font-medium">{e.name}{e.own && <span className="text-xs font-normal" style={muted}> · your own</span>}</span>
                          {/* The proper name under the program's own (Glenn, 30 Dec 2026), when they differ. */}
                          {e.master && e.master.toLowerCase() !== e.name.toLowerCase() && <span className="block text-xs" style={muted} data-master="">{e.master}</span>}
                        </button>
                        {doseLine(e, units) ? <div className="text-sm"><DoseLine e={e} units={units} /></div> : <div className="text-xs" style={muted}>No sets or reps yet.</div>}
                        {e.note && <div className="text-xs cx-wrap" style={muted}>{e.note}</div>}
                        {/* What was done last time, from the client's logged
                            sessions, and Coach IQ's next load when every set
                            was done (Run 1, I-14). */}
                        {e.lastTime && (
                          <div className="text-xs mt-0.5" style={muted}>
                            <History size={12} className="inline mr-1 align-[-1px]" aria-hidden="true" />
                            Last time ({shortDay(e.lastTime.doneOn)}{e.lastTime.byClient ? `, logged by ${firstOf(p.clientName)}` : e.lastTime.fromSessions ? ", from sessions" : ""}): {entryText(e.lastTime.entry, units)}
                            {e.lastTime.entry.done && e.lastTime.entry.change && <span style={{ color: "#B7791F" }}> · {changeText(e.lastTime.entry)}</span>}
                            {e.lastTime.entry.pain && <span style={{ color: "var(--ember)" }}> · {painText(e.lastTime.entry)}</span>}
                          </div>
                        )}
                        {/* Coach IQ's next time, for the trainer to take or
                            leave (workout logging, phase 2; NextTime.jsx). */}
                        {!p.frozen && (
                          <NextTime e={e} units={units} busy={busy} first={(p.clientName || "").split(" ")[0] || "The client"}
                            onUse={async (body) => { if (await call("PATCH", `/program-exercises/${e.id}`, { ...body, source: "coach-iq", why: body.why || `Coach IQ's next time for ${e.name}, from the sessions logged.` })) setToast({ message: `${e.name}: changed for next time.`, id: Date.now() }); }}
                            onLimit={addLimit} />
                        )}
                        {mine.length > 0 && <Points list={mine} />}
                        {is("swap", e.id) && <Swaps peId={e.id} busy={busy} placeName={p.placeName} onCancel={() => setOpen(null)} onPick={(a) => call("PATCH", `/program-exercises/${e.id}`, { exerciseId: a.id })} />}
                        {editing && <div className="flex flex-wrap items-center gap-1 mt-1.5" data-swap-row={e.id}>
                            <button type="button" className="cx-btn-row" onClick={() => openDialog({ day: d, editing: e, first: i === 0 })}><Pencil size={14} aria-hidden="true" /> Details</button>
                            <button type="button" className="text-sm cx-link ml-2" onClick={() => setOpen(is("swap", e.id) ? null : { kind: "swap", id: e.id })}><Repeat size={15} aria-hidden="true" /> Swap</button>
                            <span className="flex-1" />
                            {/* Out of its superset or giant set in one tap (Glenn, 30 Dec 2026); the rest stay together. It saves at once,
                                so not a link (Swap only opens the choices, so it is one); words beside Details and Swap don't fit a phone's
                                row, so it is an icon button, Studio's level for an action with no words, beside the bin. */}
                            {size > 1 && (
                              <button type="button" className="cx-icon-btn" disabled={busy} data-unlink=""
                                aria-label={`Take ${e.name} out of the ${groupName(size).toLowerCase()}`} title={`Unlink: take it out of the ${groupName(size).toLowerCase()}`}
                                onClick={async () => { if (await call("PATCH", `/program-exercises/${e.id}`, { unlink: true })) setToast({ message: `${e.name}: out of the ${groupName(size).toLowerCase()}.`, id: Date.now() }); }}>
                                <Unlink2 size={15} aria-hidden="true" />
                              </button>
                            )}
                            <button type="button" className="cx-icon-btn" disabled={busy} onClick={() => setTaking({ day: d, exercise: e })} aria-label={`Take ${e.name} out`} title="Take it out"><Trash2 size={15} aria-hidden="true" /></button>
                        </div>}
                      </div>
                    </div>
                  </div>
                );
              }} />
            {(d.warmup?.length > 0 || d.cooldown?.length > 0) && (
              <PartList part="cooldown" day={d} list={d.cooldown} points={points} busy={busy} frozen={fixed} units={units} placeName={p.placeName}
                onOpen={openDialog} onCall={call} onTake={setTaking} swapOpen={open?.kind === "swap" ? open.id : null}
                onSwap={(id) => setOpen(id ? { kind: "swap", id } : null)} />
            )}

            {/* The next step of editing, under a line (Glenn, 30 Dec 2026: "let's make the add an exercise button as a main
                button during edit and maybe put a line above that row of buttons to make it visible that it's the next step
                of the edit"). */}
            {editing && <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--iron-line)" }} data-add-row="">
                {/* Full names (Glenn, 30 Dec 2026: "Actually lets out that back to add full names, keep add an exercise in its
                    own row and the other two on the row below"). On a phone Add an exercise is full width and the two below
                    share the width; wider, all of them on one row when they fit (Glenn, 30 Dec 2026: "Can you do a full width
                    of the button of add an exercise for phones? And share the width between the two buttons below. But always
                    have one row when possible"). */}
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
                  <button type="button" className="cx-btn-primary w-full sm:w-auto px-5 py-2 text-sm inline-flex items-center justify-center gap-2" onClick={() => openDialog({ day: d, first: d.exercises.length === 0 })}><Plus size={15} aria-hidden="true" /> Add an exercise</button>
                  {/* They add, so they are row buttons with a hairline edge, not links (CONTRIBUTING's levels, index.css
                      "buttons"; Glenn, 30 Dec 2026: "Can you double check the designing on the warm-up and cool-down button?
                      Doesn't look right"). */}
                  {!d.warmup?.length && !d.cooldown?.length && (
                    <div className="cx-btn-share sm:flex-nowrap" data-add-parts="">
                      <button type="button" className="cx-btn-row flex-1 sm:flex-none" onClick={() => openDialog({ day: d, part: "warmup" })}><Plus size={15} aria-hidden="true" /> Add a warm-up</button>
                      <button type="button" className="cx-btn-row flex-1 sm:flex-none" onClick={() => openDialog({ day: d, part: "cooldown" })}><Plus size={15} aria-hidden="true" /> Add a cool-down</button>
                    </div>
                  )}
                  {billy?.available && (
                    <button type="button" className="text-sm cx-link justify-center sm:justify-start" onClick={() => askBilly(`In my program “${p.name}” for ${p.clientName} (${p.id}), what should come next on ${d.name}?`)}>
                      <Sparkles size={15} aria-hidden="true" /> Ask Billy about {d.name}
                    </button>
                  )}
                </div>
            </div>}
          </section>
          {/* Coach IQ's Next exercise helper: beside the day on a wide screen, under it on a phone (NextHelper.jsx). */}
          {editing && <NextHelper day={d} version={version} units={units} placeName={p.placeName} busy={busy}
            onError={(err) => (err.status === 401 ? onSignedOut?.() : setError(err.message))}
            onPick={(s, { superset }) => { setDialogError(""); setDialog({ day: d, suggested: { ...s, superset } }); }} />}
          </div>
        );
      })}

      {!p.frozen && (editMode || !p.days.some(x => x.exercises.length)) && (
        <button type="button" className="cx-btn-quiet w-full py-2 text-sm" disabled={busy}
          onClick={async () => { const out = await call("POST", `/programs/${p.id}/days`, {}); if (out?.days?.length) setDayId(out.days[out.days.length - 1].id); }}>
          <Plus size={15} className="inline" aria-hidden="true" /> Add a day
        </button>
      )}
      </fieldset>
      {sending && (
        <ConfirmDialog title={`Send “${p.name}” as it is?`} yes="Send it" no="Not yet" danger={false}
          onNo={() => setSending(false)} onYes={() => { setSending(false); onSend(p.clientId, p); }}>
          {sendIssues(p).join(" ")}
        </ConfirmDialog>
      )}
      {taking && (
        <ConfirmDialog busy={busy} no="Keep it"
          title={taking.exercise ? `Take ${taking.exercise.name} out of ${taking.day.name}?` : `Take ${taking.day.name} out of the program?`}
          yes="Take it out"
          onNo={() => setTaking(null)}
          onYes={async () => { if (await call("DELETE", taking.exercise ? `/program-exercises/${taking.exercise.id}` : `/program-days/${taking.day.id}`)) setTaking(null); }}>
          {taking.exercise
            ? "Its sets, reps, load and note go with it."
            : ((n) => `${n === 1 ? "Its one exercise goes" : `Its ${n} exercises go`} with it.`)(taking.day.exercises.length + (taking.day.warmup?.length || 0) + (taking.day.cooldown?.length || 0))}
        </ConfirmDialog>
      )}
      {editing?.kind === "details" && (
        <EditDialog title="Edit the details" formId="program-details" busy={busy} onClose={() => setEditing(null)}>
          {(onDirty) => (
            <DetailsForm formId="program-details" onDirty={onDirty} initial={p} goals={goals} vocab={vocab} places={p.places} busy={busy}
              onSave={async (body) => { if (await call("PATCH", `/programs/${p.id}`, body)) setEditing(null); }} />
          )}
        </EditDialog>
      )}
      {editing?.kind === "day" && (
        <EditDialog title={`Edit ${editing.day.name}`} formId="program-day" busy={busy} onClose={() => setEditing(null)}>
          {(onDirty) => (
            <DayForm formId="program-day" onDirty={onDirty} day={editing.day} dayKinds={vocab?.dayKinds} minutes={vocab?.minutes} muscleGroups={vocab?.muscleGroups} busy={busy}
              onSave={async (body) => { if (await call("PATCH", `/program-days/${editing.day.id}`, body)) setEditing(null); }} />
          )}
        </EditDialog>
      )}
      {history && <ProgramHistory programId={p.id} name={p.name} onClose={() => setHistory(false)} onSignedOut={onSignedOut} />}
      {printing && (
        <PrintDialog id={p.id} onClose={() => setPrinting(false)}
          onSend={onSend && !p.frozen && !/^cli/.test(p.clientId) ? () => { setPrinting(false); if (sendIssues(p).length) setSending(true); else onSend(p.clientId, p); } : null} />
      )}
      {ordering && (
        <DialogShell title="Order of the days" onClose={() => setOrdering(false)}
          footer={<div className="cx-btn-share"><button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={() => setOrdering(false)}>Done</button></div>}>
          <p className="text-sm mb-3" style={muted}>Drag a day by its grip to move it. Each change is saved as you make it.</p>
          <DragList items={p.days} disabled={busy} label={(d) => d.name} className="rounded-xl border px-3" 
            onMove={(id, to) => call("PATCH", `/program-days/${id}`, { to }, true)}
            renderItem={(d, i) => (
              <div className={`py-3${i > 0 ? " border-t" : ""}`} style={line}>
                <span className="block text-sm font-medium">{d.name}</span>
                <span className="block text-xs" style={muted}>{[d.kindLabel, plural(d.exercises.length, "exercise")].filter(Boolean).join(" · ")}</span>
              </div>
            )} />
        </DialogShell>
      )}
      <Toast toast={toast} onGone={toastGone} />
      {logging && (
        <LogSession program={p} day={logging} units={units} onSignedOut={onSignedOut} onClose={() => setLogging(null)}
          onSaved={() => {
            setLogging(null);
            setToast({ message: `${logging.name} logged.`, id: Date.now() });
            apiRequest("GET", `/programs/${p.id}`).then(o => { setP(o); setVersion(v => v + 1); }).catch(() => {});
          }} />
      )}
      {dialog && (
        <ExerciseDialog dayId={dialog.day.id} part={dialog.part || ""} dayName={dialog.part ? `${dialog.day.name}'s ${PART_WORDS[dialog.part].toLowerCase()}` : dialog.day.name} first={dialog.first || !!dialog.part} editing={dialog.editing} suggested={dialog.suggested} muscle={dialog.muscle} vocab={vocab}
          remembered={lastAsk} onRemember={rememberAsk} oneRms={p.oneRms} oldOneRms={p.oldOneRms} units={units} clientName={p.clientName ? p.clientName.split(" ")[0] : ""}
          onAskBilly={billy?.available ? (words) => askBilly(`In my program “${p.name}” for ${p.clientName} (${p.id}): ${words}`) : null}
          busy={busy} error={dialogError} onSave={saveDialog} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

/* A changed form's dialog: the form's own Save and Cancel in Studio's footer,
   and closing with something changed asks first (Studio's DiscardDialog). */
function EditDialog({ title, formId, busy, onClose, children }) {
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const tryClose = () => { if (asking) return; if (dirty) setAsking(true); else onClose(); };
  return (
    <>
      <DialogShell title={title} onClose={tryClose}
        footer={(
          <div className="cx-btn-share">
            <button type="submit" form={formId} className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy}>{busy ? "Saving…" : "Save changes"}</button>
            <button type="button" className="cx-quiet py-2.5 text-sm" onClick={tryClose}>Cancel</button>
          </div>
        )}>
        {children(setDirty)}
      </DialogShell>
      {asking && <DiscardDialog onDiscard={() => { setAsking(false); onClose(); }} onKeep={() => setAsking(false)} />}
    </>
  );
}

/* Whether a form's fields are other than they opened with. */
function useDirty(f, onDirty) {
  const [opened] = useState(() => JSON.stringify(f));
  useEffect(() => { onDirty?.(JSON.stringify(f) !== opened); }, [f, opened, onDirty]);
}

function DayForm({ day, dayKinds, minutes, muscleGroups, busy, onSave, onCancel, formId, onDirty }) {
  const [f, setF] = useState({ name: day.name, notes: day.notes || "", kind: day.kind || "full", minutes: day.minutes ?? null, muscles: day.muscles || [] });
  const [why, setWhy] = useState("");
  useDirty(f, onDirty);
  return (
    <form id={formId} className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, ...(why.trim() ? { why: why.trim() } : {}) }); }}>
      <label className="grid gap-1 text-xs" style={muted}>Name
        <input className="cx-input" value={f.name} maxLength={80} required onChange={e => setF(d => ({ ...d, name: e.target.value }))} style={{ color: "var(--ink)" }} />
      </label>
      {dayKinds && (
        <label className="grid gap-1 text-xs" style={muted}>What this day trains (Coach IQ suggests from it)
          <Select className="cx-input" value={f.kind} onChange={e => setF(d => ({ ...d, kind: e.target.value }))} style={{ color: "var(--ink)" }}>
            {/* Not specified first: the day left open (Glenn, 30 Dec 2026). */}
            {[...dayKinds.filter(k => k.designOnly), ...dayKinds.filter(k => !k.designOnly)].map(k => <option key={k.key} value={k.key}>{k.label}</option>)}
          </Select>
        </label>
      )}
      {minutes && (
        <div className="grid gap-1 text-xs" style={muted}>How long is this session?
          <Choices label="Session length" options={[[null, "As the program"], ...minutes.map(m => [m, `${m} min`])]} value={f.minutes} onChange={(m) => setF(d => ({ ...d, minutes: m }))} />
        </div>
      )}
      {muscleGroups && (
        <div className="grid gap-1 text-xs" style={muted}>More work for (optional)
          <Choices many label="More work for" options={muscleGroups.map(g => [g.key, g.label])} value={f.muscles} onChange={(v) => setF(d => ({ ...d, muscles: v }))} />
        </div>
      )}
      <label className="grid gap-1 text-xs" style={muted}>A note for the day (optional)
        <input className="cx-input text-sm" value={f.notes} maxLength={1000} onChange={e => setF(d => ({ ...d, notes: e.target.value }))} style={{ color: "var(--ink)" }} />
      </label>
      <WhyBox value={why} onChange={setWhy} />
      {!formId && (
        <div className="flex items-center gap-2">
          <button type="submit" className="cx-btn-row" disabled={busy}>Save</button>
          <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onCancel}>Cancel</button>
        </div>
      )}
    </form>
  );
}

/* A row of choices, one or several. */
function Choices({ options, value, onChange, many = false, label }) {
  const on = (k) => (many ? value.includes(k) : value === k);
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map(([k, words]) => (
        <button key={k} type="button" aria-pressed={on(k)}
          onClick={() => onChange(many ? (on(k) ? value.filter(v => v !== k) : [...value, k]) : k)}
          className="px-3 py-1.5 rounded-full text-sm"
          style={on(k) ? { background: "var(--fill-cerulean)", color: "#fff" } : { background: "var(--ghost-fill)", color: "var(--ink)" }}>
          {words}
        </button>
      ))}
    </div>
  );
}

/**
 * The first step of a new program (Glenn, 17 Oct 2026: "Before creating a new
 * program, ask what kind of program they are think of creating so we can help
 * recommend exercises better"): what kind, how many days a week, anything to
 * focus on, and how long a session is. Its days are made from the answers,
 * and Coach IQ suggests for each day from what that day trains.
 */
export function KindForm({ vocab, initial, onNext, onCancel }) {
  const [f, setF] = useState(() => initial || { kind: "", daysPerWeek: null, focus: [], minutes: 60 });
  const kind = vocab.kinds.find(k => k.key === f.kind);
  const lab = (name, el) => <div className="grid gap-1.5"><div className="text-sm font-medium">{name}</div>{el}</div>;
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (kind) onNext({ ...f, daysPerWeek: f.daysPerWeek || kind.days }); }}>
      <div className="grid gap-1.5">
        <div className="text-sm font-medium">What kind of program are you thinking of?</div>
        <div className="grid sm:grid-cols-2 gap-2" role="radiogroup" aria-label="What kind of program">
          {vocab.kinds.map(k => (
            <button key={k.key} type="button" role="radio" aria-checked={f.kind === k.key}
              onClick={() => setF(d => ({ ...d, kind: k.key, daysPerWeek: d.kind === k.key ? d.daysPerWeek : k.days }))}
              className="text-left rounded-xl p-3 border"
              style={f.kind === k.key ? { borderColor: "var(--cerulean)", background: "var(--accent-soft)" } : { borderColor: "var(--iron-line)" }}>
              <span className="block font-medium text-sm">{k.label}</span>
              <span className="block text-xs" style={muted}>{k.about}</span>
            </button>
          ))}
        </div>
      </div>
      {kind && (
        <>
          {lab("Days a week", <Choices label="Days a week" options={[1, 2, 3, 4, 5, 6].map(n => [n, String(n)])} value={f.daysPerWeek || kind.days} onChange={(n) => setF(d => ({ ...d, daysPerWeek: n }))} />)}
          {lab(<>Anything to focus on? <span className="font-normal" style={muted}>(optional, any number)</span></>, <Choices many label="Focus" options={vocab.focus.map(x => [x.key, x.label])} value={f.focus} onChange={(v) => setF(d => ({ ...d, focus: v }))} />)}
          {lab("How long is a session?", <Choices label="Session length" options={vocab.minutes.map(m => [m, `${m} min`])} value={f.minutes} onChange={(m) => setF(d => ({ ...d, minutes: m }))} />)}
        </>
      )}
      <div className="flex items-center gap-2">
        <button type="submit" className="cx-btn-primary px-5 py-2 text-sm" disabled={!kind}>Next</button>
        <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

/** A program's details: its name, what it is for, the client's level, where, and notes; editing, its focus and session length too. */
export function DetailsForm({ initial = {}, goals, vocab, places, clients, busy, onSave, onCancel, onBack, word = "Save", formId, onDirty }) {
  const [f, setF] = useState({
    name: initial.name || "", goal: initial.goal || "general", level: initial.level || (clients ? "" : "beginner"),
    placeId: initial.placeId ?? places?.[0]?.id ?? "", notes: initial.notes || "", clientId: initial.clientId || "",
    focus: initial.focus || [], minutes: initial.minutes ?? null, weeks: initial.weeks ?? null,
  });
  const [{ programEvery }] = useMySettings();
  const [why, setWhy] = useState("");
  const set = (k) => (e) => setF(d => ({ ...d, [k]: e.target.value }));
  useDirty(f, onDirty);
  /* Saved with no client chosen: the picker can't stop it as a select's
     `required` did, so it says so under it. */
  const [needClient, setNeedClient] = useState(false);
  /* A new program starts at the first place, once the places have come. */
  useEffect(() => {
    if (initial.placeId === undefined && places?.length) setF(d => (d.placeId ? d : { ...d, placeId: places[0].id }));
  }, [places, initial.placeId]);
  /* A new program's level starts from what the trainer's earlier programs
     for the client say; with none, the trainer is asked. */
  const [known, setKnown] = useState(null);
  useEffect(() => {
    if (!clients || !f.clientId) { setKnown(null); return; }
    let live = true;
    apiRequest("GET", `/clients/${f.clientId}/level`).then(o => {
      if (!live) return;
      setKnown(o);
      /* With no programs to go by, their lifts (Run 1, U-15). */
      setF(d => ({ ...d, level: o.level || o.fromTests?.level || "" }));
    }).catch(() => { if (live) setKnown(null); });
    return () => { live = false; };
  }, [clients, f.clientId]);
  /* And where they train starts at their gym in Studio, if they have one,
     made one of the trainer's places the first time. */
  const [gym, setGym] = useState(null);
  useEffect(() => {
    if (!clients || !f.clientId) { setGym(null); return; }
    let live = true;
    apiRequest("GET", `/clients/${f.clientId}/place`).then(o => {
      if (!live) return;
      setGym(o.place);
      /* With no gym in Studio, back to the trainer's first place. */
      setF(d => ({ ...d, placeId: o.place ? o.place.id : places?.[0]?.id ?? "" }));
    }).catch(() => { if (live) setGym(null); });
    return () => { live = false; };
  }, [clients, f.clientId]);
  const placeList = gym && !(places || []).some(p => p.id === gym.id) ? [...(places || []), gym] : (places || []);
  const firstName = clients?.find(c => c.id === f.clientId)?.firstName;
  const lab = (name, el) => <label className="grid gap-1 text-xs" style={muted}>{name}{el}</label>;
  return (
    <form id={formId} className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (clients && !f.clientId) { setNeedClient(true); return; } onSave(clients ? { name: f.name, goal: f.goal, level: f.level, placeId: f.placeId, notes: f.notes, clientId: f.clientId, weeks: f.weeks }
      : { name: f.name, goal: f.goal, level: f.level, placeId: f.placeId, notes: f.notes, weeks: f.weeks, ...(vocab ? { focus: f.focus, minutes: f.minutes } : {}), ...(initial.id && why.trim() ? { why: why.trim() } : {}) }); }}>
      {onBack && <button type="button" className="text-sm cx-link justify-self-start" onClick={onBack}><ChevronLeft size={15} aria-hidden="true" /> Back to the kind of program</button>}
      {/* Picking a client: Studio's searchable dropdown (PersonPicker; its rule,
          "a searchable drop down for people searching should be standard"). */}
      {clients && (
        <div className="grid gap-1 text-xs" style={muted}>
          <span id="program-client-label">Client</span>
          <PersonPicker label="Client" placeholder="Choose a client…" valueId={f.clientId} invalid={needClient && !f.clientId}
            emptyText="You have no clients yet."
            options={personOptions(clients)}
            onChange={(id) => {
              const c = clients.find(x => x.id === id);
              /* The name follows the client while it is still the one made up for the last. */
              const was = clients.find(x => x.id === f.clientId);
              setF(d => ({ ...d, clientId: id, name: (!d.name || (was && d.name === `${was.firstName}'s program`)) && c ? `${c.firstName}'s program` : d.name }));
            }} />
          {needClient && !f.clientId && <span role="alert" style={{ color: "var(--ember)" }}>Choose a client.</span>}
        </div>
      )}
      {lab("Name", <input className="cx-input" value={f.name} maxLength={120} required onChange={set("name")} style={{ color: "var(--ink)" }} />)}
      <div className="grid sm:grid-cols-3 gap-3">
        {lab("What it's for", <Select className="cx-input" value={f.goal} onChange={set("goal")} style={{ color: "var(--ink)" }}>{goals.map(g => <option key={g.key} value={g.key}>{g.label}</option>)}</Select>)}
        {lab("Fitness level", <Select className="cx-input" value={f.level} required onChange={set("level")} style={{ color: "var(--ink)" }}>
          {!f.level && <option value="">Choose…</option>}
          {["beginner", "intermediate", "advanced"].map(l => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}
        </Select>)}
        {clients && f.clientId && known && (
          <p className="text-xs sm:col-span-3 sm:order-last" style={muted}>
            {known.level ? <>Coach IQ: {known.why}</> : known.fromTests ? null : <>No programs for {firstName || "them"} yet. What's their fitness level?</>}
            {known.fromTests && <>{known.level ? " " : "Coach IQ: "}{known.fromTests.why}</>}
          </p>
        )}
        {lab("Where they train", (
          <Select className="cx-input" value={f.placeId} onChange={set("placeId")} style={{ color: "var(--ink)" }}>
            <option value="">Not chosen</option>
            {placeList.map(pl => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
          </Select>
        ))}
        {clients && gym && f.placeId === gym.id && (
          <p className="text-xs sm:col-span-3 sm:order-last" style={muted}>{firstName ? `${firstName}'s` : "Their"} gym in Studio.</p>
        )}
      </div>
      {!clients && vocab && (
        <>
          <div className="grid gap-1 text-xs" style={muted}>Focus<Choices many label="Focus" options={vocab.focus.map(x => [x.key, x.label])} value={f.focus} onChange={(v) => setF(d => ({ ...d, focus: v }))} /></div>
          <div className="grid gap-1 text-xs" style={muted}>How long is a session?<Choices label="Session length" options={vocab.minutes.map(m => [m, `${m} min`])} value={f.minutes} onChange={(m) => setF(d => ({ ...d, minutes: m }))} /></div>
        </>
      )}
      {/* How long it runs (Glenn, 27 Dec 2026, "Program length, as you recommended"): the trainer's New program every
          unless chosen; At a glance says a new one is needed once it has run that long. */}
      {lab("Runs for", (
        <Select className="cx-input text-sm" style={{ color: "var(--ink)" }} aria-label="Runs for"
          value={f.weeks ?? ""} onChange={e => setF(d => ({ ...d, weeks: e.target.value === "" ? null : Number(e.target.value) }))}>
          <option value="">{programEvery ? `Your setting (${programEvery === 1 ? "1 week" : `${programEvery} weeks`})` : "Your setting (no end)"}</option>
          {Array.from({ length: 16 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? "1 week" : `${n} weeks`}</option>)}
        </Select>
      ))}
      {lab("Notes (optional)", <textarea className="cx-input text-sm" rows={2} maxLength={2000} value={f.notes} onChange={set("notes")} style={{ color: "var(--ink)" }} />)}
      {!clients && initial.id && <WhyBox value={why} onChange={setWhy} />}
      {!formId && (
        <div className="flex items-center gap-2">
          <button type="submit" className="cx-btn-primary px-5 py-2 text-sm" disabled={busy}>{word}</button>
          <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onCancel}>Cancel</button>
        </div>
      )}
    </form>
  );
}
