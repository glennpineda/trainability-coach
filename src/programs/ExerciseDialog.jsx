import React, { useEffect, useMemo, useRef, useState } from "react";
import { WhyBox } from "./WhyBox";
import { createPortal } from "react-dom";
import { Check, ChevronDown, ChevronLeft, Info, Tag, OctagonAlert, Plus, Search, Sparkles, TriangleAlert, X } from "lucide-react";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { apiRequest } from "../lib/api";
import { percentOf, kgAt, weightText, oneRmText, unreadPercent } from "../lib/one-rm";
import { awayWords } from "../lib/one-rm-now";
import { convertText } from "../lib/units";
import { TECHNIQUES, MAX_DROPS, isPyramid } from "../lib/techniques";
import { aOrAn } from "../lib/words";
import { LoadingLine } from "../chrome/LoadingLine";
import { DiscardDialog } from "../chrome/ConfirmDialog";
import { SearchBox } from "../chrome/ListParts";
import { Fold } from "../chrome/Fold";
import { Select, useFloatingList } from "../chrome/Picker";
import { OwnForm } from "../tabs/ExercisesTab";

/**
 * Adding an exercise to a day, or changing one, in a dialog of its own (Glenn,
 * 17 Oct 2026: "When adding a new exercise, have a dialog asking what
 * exercise, reps, sets, etc before adding it to program. Right now, the
 * exercise details is kind of hidden and not very helpful.").
 *
 *   1. Which exercise: found by any name the trainer uses, or picked from what
 *      Coach IQ suggests for the day.
 *   2. Its details: what it is (what it works, what it needs, its level),
 *      what Coach IQ says about it for this client and place before it goes
 *      in, and the sets, reps, load, effort, tempo, rest and note, started
 *      from Coach IQ's starting point; every one optional.
 *
 * `editing` is an exercise already on the day: the dialog opens at step 2
 * with what it has, and "Change exercise" swaps it.
 *
 * Step 1 asks, optionally, "What are we working on?": a kind of movement,
 * and muscles if wanted (Glenn, 18 Oct 2026), which narrow Coach IQ's
 * suggestions, and go with the question when Billy is asked.
 */

const muted = { color: "var(--iron)" };
const line = { borderColor: "var(--iron-line)" };
const ICON = { stop: OctagonAlert, warn: TriangleAlert, note: Info };
const COLOR = { stop: "var(--ember)", warn: "#B7791F", note: "var(--iron)" };

const blank = { displayName: "", sets: "", reps: "", load: "", effort: "", tempo: "", rest: "", note: "", superset: false, technique: "", drops: "" };

/* `part`: adding to the day's warm-up or cool-down, which Coach IQ suggests
   for and doses as its own (server/programs.js suggestPart, partDose). */
export function ExerciseDialog({ dayId, dayName, part = "", first, editing, suggested, muscle = null, onSave, onClose, busy, error, vocab, onAskBilly, remembered, onRemember, oneRms, oldOneRms = {}, units = "imperial", clientName }) {
  const [step, setStep] = useState(editing || suggested ? "details" : "pick");
  const [pick, setPick] = useState(editing ? { id: editing.exerciseId } : suggested ? { id: suggested.id } : null);
  const [info, setInfo] = useState(null);
  const [f, setF] = useState(() => (editing
    ? { displayName: editing.name || "", sets: editing.sets || "", reps: editing.reps || "", load: convertText(editing.load || "", units), effort: editing.effort || "", tempo: editing.tempo || "", rest: editing.restText || "", note: editing.note || "", superset: !!editing.superset, technique: editing.technique || "", drops: editing.drops ? String(editing.drops) : "" }
    : suggested ? { ...blank, displayName: suggested.theirName || suggested.name || "", sets: suggested.dose.sets || "", reps: suggested.dose.reps || "", rest: suggested.dose.restText || "", superset: !!suggested.superset } : blank));
  const [touched, setTouched] = useState(!!editing || !!suggested);
  /* Changed by the trainer: closing then asks first (Studio's DiscardDialog),
     Escape, the × and Cancel alike (review phase 4). */
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const [why, setWhy] = useState("");
  const tryClose = () => { if (dirty) setAsking(true); else onClose(); };
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || asking) return;
      if (document.querySelector("[data-picks-wrap] [aria-expanded='true']")) { e.preventDefault(); document.querySelector("[data-picks-wrap] [aria-expanded='true']").click(); return; }
      if (dirty) setAsking(true); else onClose();
    };
    /* On the window, as the question's own: a question opened by this
       Escape then doesn't hear the same key and close at once. */
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, dirty, asking]);

  /* What the chosen exercise is, and what Coach IQ says about it here. A new
     pick starts from Coach IQ's starting point unless the trainer has
     already typed something. */
  useEffect(() => {
    if (!pick) { setInfo(null); return undefined; }
    let alive = true;
    setInfo(null);
    apiRequest("GET", `/program-days/${dayId}/preview?exercise=${encodeURIComponent(pick.id)}${part ? `&part=${part}` : ""}`)
      .then(o => {
        if (!alive) return;
        setInfo(o);
        if (!touched) setF(d => ({ ...d, sets: o.dose.sets || "", reps: o.dose.reps || "", rest: o.dose.restText || "" }));
        /* Nothing typed toward it (picked from the body map, say): the name Coach would show anyway. */
        setF(d => (d.displayName ? d : { ...d, displayName: o.exercise?.name || "" }));
      })
      .catch(() => alive && setInfo({ failed: true }));
    return () => { alive = false; };
  }, [pick, dayId]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => { setTouched(true); setDirty(true); setF(d => ({ ...d, [k]: e.target.value })); };
  /* The name the program shows: the one typed toward in the search ("skull crush…" gives Skull crusher), else
     the trainer's own or the common name (Glenn, 30 Dec 2026). Kept when the same exercise is picked again. */
  const choose = (x) => {
    if (editing && x.id !== editing.exerciseId) setDirty(true);
    if (x.id !== pick?.id || x.matched) setF(d => ({ ...d, displayName: x.matched || x.theirName || x.name || "" }));
    setPick({ id: x.id }); setStep("details");
  };
  /* Not in the search: made one of their own here, without leaving the program (Glenn, 30 Dec 2026: "While designing a
     program, what if we can't find the exercise we want to add? Can we add on the fly?"). My exercises' own form, with
     Coach IQ's question when the library has one like it; saved, or the library's taken, it goes on to the details. */
  const [own, setOwn] = useState(null);       // { name, data, billy, busy, error }
  async function makeOwn(name) {
    setStep("own"); setOwn({ name, data: null, billy: false, busy: false, error: "" });
    try {
      const [data, assistant] = await Promise.all([apiRequest("GET", "/my-exercises"), apiRequest("GET", "/assistant").catch(() => ({}))]);
      setOwn(o => o && { ...o, data, billy: !!assistant.available });
    } catch (err) { setOwn(o => o && { ...o, error: err.status ? err.message : "Couldn't reach Coach. Check your connection and try again." }); }
  }
  async function ownCall(path, body) {
    setOwn(o => ({ ...o, busy: true, error: "" }));
    try {
      const out = await apiRequest("POST", path, body);
      setOwn(null); setDirty(true); choose({ id: out.added, name: body?.name || "" });
      return out;
    } catch (err) {
      if (err.status === 409 && err.code === "like") { setOwn(o => ({ ...o, busy: false })); return { like: err.data.like }; }
      setOwn(o => ({ ...o, busy: false, error: err.status ? err.message : "Couldn't reach Coach. Check your connection and try again." }));
      return null;
    }
  }
  /* The load is shown in the trainer's own units, as the day shows it ("45 lb"
     reads "20 kg" to a metric trainer; Run 1, B-7), and goes back as it was
     written unless they changed it, so saving rounds nothing. */
  const save = (e) => {
    e.preventDefault();
    const load = editing && f.load === convertText(editing.load || "", units) ? editing.load || "" : f.load;
    onSave({ exerciseId: pick.id, ...f, displayName: f.displayName.trim(), load, drops: f.technique === "drop" && f.drops ? Number(f.drops) : null, ...(editing && why.trim() ? { why: why.trim() } : {}) });
  };
  const startingPoint = () => { if (info?.dose) setDirty(true); if (info?.dose) setF(d => ({ ...d, sets: info.dose.sets || "", reps: info.dose.reps || "", rest: info.dose.restText || "" })); };

  /* Quick picks for sets and reps (Glenn, 29 Dec 2026: "For sets and reps, lets have a button with shortcuts to
     standard number or ranges of sets and same thing with reps. To make it quick to input rather than typing it. If we
     have a timed exercise lets have some standard time as well"): a button at the end of the box opens the common ones;
     one tap fills the box, which can still be typed in. Times where the exercise is held for time, or the box already
     says a time. */
  const [picking, setPicking] = useState("");
  /* Closed by a tap anywhere else. */
  useEffect(() => {
    if (!picking) return undefined;
    const away = (e) => { if (!e.target.closest?.("[data-picks-wrap]")) setPicking(""); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [picking]);
  const pickInto = (k, v) => { setTouched(true); setDirty(true); setF(d => ({ ...d, [k]: v })); setPicking(""); };
  const timed = !!info?.exercise?.timed || /\d\s*(s|sec|secs|seconds?|min|mins|minutes?)\b/i.test(f.reps || "");
  const PICKS = {
    sets: ["1", "2", "3", "4", "5", "2–3", "3–4", "3–5"],
    reps: timed ? ["15 s", "20 s", "30 s", "45 s", "1 min", "90 s", "2 min", "3 min", "5 min"]
      : ["5", "6", "8", "10", "12", "15", "20", "3–5", "6–8", "8–10", "8–12", "10–15", "12–15"],
  };
  const field = (k, label, placeholder, hint, max = 60) => (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">{label}</span>
      {PICKS[k] && !(k === "reps" && isPyramid(f.technique)) ? (
        <span className="relative block" data-picks-wrap="">
          <input className="cx-input w-full" style={{ paddingRight: "2.75rem" }} value={f[k]} maxLength={max} placeholder={placeholder} onChange={set(k)} />
          {/* A chevron inside the box, as a select's. */}
          <button type="button" className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-md"
            style={{ color: "var(--ink-soft)" }} aria-label={`Common ${label.toLowerCase()}`} aria-expanded={picking === k} data-picks={k}
            onClick={(e) => { e.preventDefault(); setPicking(p => (p === k ? "" : k)); }}>
            <ChevronDown size={18} aria-hidden="true" style={{ transform: picking === k ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
          </button>
        </span>
      ) : <input className="cx-input" value={f[k]} maxLength={max} placeholder={placeholder} onChange={set(k)} />}
      {hint && (typeof hint === "string" ? <span className="text-xs" style={muted}>{hint}</span>
        : hint.warn ? <span className="text-xs flex items-start gap-1" style={{ color: "var(--ink)" }}><TriangleAlert size={13} className="flex-none mt-px" style={{ color: COLOR.warn }} aria-label="Take care" />{hint.text}</span>
        : <span className="text-xs" style={muted}>{hint.text}</span>)}
    </label>
  );
  const x = info?.exercise;
  /* The client's latest 1RM for this exercise, if they have one (Fitness
     tests), so the load can be a percentage of it (Glenn, 19 Oct 2026). */
  const orm = pick && oneRms?.[pick.id];
  const pct = percentOf(f.load);
  /* A 1RM too old to go by (over a year without the lift), and the 1RM now in words: as recorded, or taken down by
     the time without it, or from their recent sets (src/lib/one-rm-now.js). */
  const old = pick && !orm ? oldOneRms?.[pick.id] : null;
  const nowText = (o) => o.fromRecent ? `about ${oneRmText(o.kg, units)} now, from their sets on ${whenTaken(o.recentOn)}`
    : o.share != null && o.share < 1 ? `about ${oneRmText(o.kg, units)} now (${oneRmText(o.recordKg, units)} on ${whenTaken(o.takenOn)}, less ${Math.round((1 - o.share) * 100)}% for ${awayWords(o.away)} without it)`
    : `${oneRmText(o.kg, units)} (${o.fromSessions ? "from sessions, " : ""}${whenTaken(o.takenOn)})`;
  const whenTaken = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
  /* What the Load box says under it. A percentage that can't come to a
     weight is said in orange as it is typed, not only later in Coach IQ's
     check (Run 1, U-12): no 1RM for it, one of the trainer's own exercises
     (which never has one), more than all of it, or one it can't read. */
  const who = clientName || "They";
  const loadHint = unreadPercent(f.load) ? { warn: true, text: "Write one share of their 1RM, such as 75%, or the weight." }
    : pct != null && x?.own ? { warn: true, text: "A 1RM is only kept for exercises from the library. Write the weight." }
    : pct != null && !orm && old ? { warn: true, text: `${clientName ? `${clientName}'s` : "Their"} 1RM for this exercise is from ${whenTaken(old.takenOn)}, with over a year without it since: too old to go by. Test it again in their Fitness tests, or write the weight.` }
    : pct != null && !orm ? { warn: true, text: `${who} ${clientName ? "has" : "have"} no 1RM for this exercise. Add one in their Fitness tests, or write the weight.` }
    : pct != null && pct > 100 ? { warn: true, text: `More than their 1RM, the most they can lift once: about ${weightText(kgAt(orm.kg, pct), units)}.` }
    : pct != null && pct < 10 ? { warn: true, text: `${pct}% of their 1RM is next to nothing. Check the load.` }
    : pct != null ? { text: `${pct}% of their 1RM is about ${weightText(kgAt(orm.kg, pct), units)}.` }
    : !orm ? { text: old ? `In your units. Their 1RM for it, from ${whenTaken(old.takenOn)}, is too old to go by.` : "In your units." }
    : { text: `Or a share of ${clientName || "their"}${clientName ? "'s" : ""} 1RM, ${nowText(orm)}, such as 75%.` };

  /* Sent to the page's body, as every other dialog is, so it covers the
     header and the tab bar instead of sitting under them (Run 1, U-1/D-1). */
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <div role="dialog" aria-modal="true" aria-label={editing ? "Change an exercise" : `Add an exercise to ${dayName}`}
        className="cx-card w-full sm:max-w-lg flex flex-col" style={{ maxHeight: "92dvh", color: "var(--ink)" }}>
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center justify-between gap-3 p-4 border-b flex-none" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl min-w-0">{editing ? "Change the exercise" : `Add an exercise to ${dayName}`}</h2>
          <button type="button" className="cx-icon-btn" onClick={tryClose} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
        </div>

        {step === "own" && own ? (
          <div className="overflow-y-auto p-4 grid gap-2" style={{ overscrollBehavior: "contain" }} data-own-here="">
            <p className="text-sm" style={{ color: "var(--iron)" }}>Your own exercise: only you see it. You can suggest it for everybody's library later, on My exercises.</p>
            {own.error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{own.error}</p>}
            {!own.data ? (!own.error && <LoadingLine />) : (
              <OwnForm initial={{ name: own.name }} data={own.data} busy={own.busy} billy={own.billy}
                saveLabel={`Save and add to ${dayName}`} cancelLabel="Back"
                onCancel={() => { setOwn(null); setStep("pick"); }}
                onSave={(f) => ownCall("/my-exercises/own", f)}
                onUseLibrary={(like, name) => ownCall("/my-exercises/use-library", { name, exerciseId: like.id })} />
            )}
          </div>
        ) : step === "pick" ? (
          <Pick dayId={dayId} dayName={dayName} part={part} vocab={vocab} muscle={muscle} remembered={remembered} onRemember={onRemember} onPick={choose} onBack={pick ? () => setStep("details") : null}
            onMakeOwn={makeOwn}
            onAskBilly={onAskBilly ? (words) => { onClose(); onAskBilly(words); } : null} />
        ) : (
          <form onSubmit={save} className="flex flex-col min-h-0">
            <div className="overflow-y-auto p-4 grid gap-4" style={{ overscrollBehavior: "contain" }}>
              {/* What it is. */}
              {/* Studio's inner box: 10px, the faint edge, white. */}
              <div className="rounded-[10px] border p-3" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }}>
                {!info ? <LoadingLine /> : info.failed ? <p className="text-sm" style={{ color: "var(--ember)" }}>That exercise couldn't be loaded.</p> : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold">{x.master || x.name}</div>
                        {x.master && <div className="text-xs" style={muted}>{[x.name, ...(x.also || [])].filter((n, i, a) => a.findIndex(m => m.toLowerCase() === n.toLowerCase()) === i).join(" · ")}</div>}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 flex-none">
                        <button type="button" className="text-sm cx-link" onClick={() => setStep("pick")}><Search size={15} aria-hidden="true" /> Change exercise</button>
                        <OtherNames names={[x.name, ...(x.also || []), x.master]} value={f.displayName}
                          onPick={(n) => { setDirty(true); setF(d => ({ ...d, displayName: n })); }} />
                      </div>
                    </div>
                    <div className="grid gap-0.5 text-sm mt-2">
                      {x.level && <div><span style={muted}>Level: </span>{x.level}</div>}
                      {x.primary?.length > 0 && <div><span style={muted}>Works: </span>{x.primary.join(", ")}{x.secondary?.length ? `; also ${x.secondary.join(", ")}` : ""}</div>}
                      <div><span style={muted}>Needs: </span>{[...(x.needs || []), ...(x.needsOneOf ? [x.needsOneOf.join(" or ")] : []), ...(x.piece ? [x.piece] : [])].join(", ") || "nothing"}</div>
                      {x.own && <div style={muted}>Your own exercise{x.note ? `: ${x.note}` : ""}</div>}
                    </div>
                    {info.points.length > 0 && (
                      <ul className="grid gap-1 mt-2 pt-2 border-t" style={line}>
                        {info.points.map((p, i) => {
                          const Icon = ICON[p.level];
                          return (
                            <li key={i} className="flex gap-2 text-sm">
                              <Icon size={15} className="flex-none mt-0.5" style={{ color: COLOR[p.level] }} aria-label={p.level === "stop" ? "Stop" : p.level === "warn" ? "Take care" : "Note"} />
                              <span>{p.text}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                )}
              </div>

              {/* What the program calls it: the exercise is kept by its id, so this is only words (Glenn, 30 Dec 2026). */}
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Name on the program</span>
                <input className="cx-input" data-display-name="" value={f.displayName} maxLength={120} placeholder={x?.name || ""}
                  onChange={e => { setDirty(true); setF(d => ({ ...d, displayName: e.target.value })); }} />
                <span className="text-xs" style={muted}>What you and {clientName || "the client"} see. The exercise stays the same.</span>
              </label>

              {/* How it is done. All optional (Glenn: "what exercise to do is the most important part"). */}
              <div className="grid gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-medium">How it's done <span className="font-normal" style={muted}>(all optional)</span></div>
                  {info?.dose && (info.dose.sets || info.dose.reps) && (
                    <button type="button" className="text-sm cx-link" onClick={startingPoint}>
                      <CoachIQIcon size={14} aria-hidden="true" /> Coach IQ's starting point
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {field("sets", "Sets", "3", "Or a range, such as 1–3.", 20)}
                  {field("reps", "Reps", isPyramid(f.technique) ? "12, 10, 8, 6" : "8–12, or 30 s", isPyramid(f.technique) ? "Each set's, in order." : "Or a time, or each side.", 40)}
                  {/* The open quick picks, across the row under Sets and Reps, so they are never squeezed or cut off. */}
                  {picking && PICKS[picking] && (
                    <div className="col-span-2 flex flex-wrap gap-1.5 p-2 rounded-lg border" role="group" aria-label={`Common ${picking}`} data-picks-wrap=""
                      style={{ background: "var(--chalk)", borderColor: "var(--iron-line)" }}>
                      {PICKS[picking].map(v => (
                        <button key={v} type="button" className="cx-btn-row min-h-[40px] px-3" aria-pressed={f[picking] === v} data-pick={v}
                          style={f[picking] === v ? { borderColor: "var(--accent)", color: "var(--accent)" } : undefined}
                          onClick={() => pickInto(picking, v)}>{v}</button>
                      ))}
                    </div>
                  )}
                  {field("load", "Load", orm ? "45 lb, or 75%" : "45 lb", loadHint)}
                </div>
                {/* Used now and then, folded (Studio's FoldGroup; review phase
                    4): its line says what is set, or that nothing is. */}
                <Fold title="More" defaultOpen={false}
                  said={[f.effort, f.tempo && `tempo ${f.tempo}`, f.technique && TECHNIQUES.find(t => t.key === f.technique)?.label].filter(Boolean).join(" · ") || "Effort, tempo, how the sets go: not given"}>
                  <div className="grid grid-cols-2 gap-3">
                    {field("effort", "Effort", "2 in reserve", "Or RPE 7.")}
                    {field("tempo", "Tempo", "3-1-1-0", "Down, pause, up, pause.", 20)}
                    {/* How the sets are done (src/lib/techniques.js; Glenn, 19 Oct 2026):
                        straight, a drop set (with its drops) or a pyramid. */}
                    <label className="grid gap-1 text-sm">
                      <span className="font-medium">How the sets go</span>
                      <Select className="cx-input" value={f.technique} onChange={e => { setTouched(true); setDirty(true); setF(d => ({ ...d, technique: e.target.value })); }}>
                        {TECHNIQUES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                      </Select>
                    </label>
                    {f.technique === "drop" && (
                      <label className="grid gap-1 text-sm">
                        <span className="font-medium">Drops</span>
                        <Select className="cx-input" value={f.drops} onChange={e => { setTouched(true); setDirty(true); setF(d => ({ ...d, drops: e.target.value })); }}>
                          <option value="">Not said</option>
                          {Array.from({ length: MAX_DROPS }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                        </Select>
                      </label>
                    )}
                    <span className="col-span-2 text-xs -mt-2" style={muted}>{TECHNIQUES.find(t => t.key === f.technique)?.how}</span>
                  </div>
                </Fold>
                {field("note", "Note", "Anything to remember, such as a cue", null, 300)}
                {!first && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={f.superset} onChange={e => { setTouched(true); setDirty(true); setF(d => ({ ...d, superset: e.target.checked })); }} />
                    Done together with the exercise above (a superset; three or more together are a giant set)
                  </label>
                )}
              </div>
              {editing && <WhyBox value={why} onChange={setWhy} />}
              {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
            </div>
            {/* The action first, then its way out, sharing one row (Studio's footer). */}
            <div className="p-4 border-t cx-btn-share flex-none" style={line}>
              <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy || !pick || !info || info.failed}>
                {editing ? "Save" : `Add to ${dayName}`}
              </button>
              <button type="button" className="cx-quiet py-2.5 text-sm" onClick={tryClose}>Cancel</button>
            </div>
          </form>
        )}
      </div>
      {asking && <DiscardDialog onDiscard={() => { setAsking(false); onClose(); }} onKeep={() => setAsking(false)} />}
    </div>,
    document.body,
  );
}

/* A row of chips: one (tap again to clear) or several. */
function Chips({ options, value, onChange, many = false, label, iq = false }) {
  const on = (k) => (many ? value.includes(k) : value === k);
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map(([k, words]) => (
        <button key={k} type="button" aria-pressed={on(k)}
          onClick={() => onChange(many ? (on(k) ? value.filter(v => v !== k) : [...value, k]) : (on(k) ? null : k))}
          className="px-2.5 py-1 rounded-full text-sm"
          style={on(k) ? { background: "var(--fill-cerulean)", color: "#fff" } : iq ? { background: "var(--iq-chip)", color: "var(--iq-ink)" } : { background: "var(--ghost-fill)", color: "var(--ink)" }}>
          {words}
        </button>
      ))}
    </div>
  );
}

/* Step 1: what we are working on (optional), then by name, or from what
   Coach IQ suggests, narrowed to it. */
/* "landmine rotation" as typed, written as a name: its first letter capital. */
/* Its other names for the program (Glenn, 30 Dec 2026: "Have a button or link here to change the name to the other
   alternative names for this exercise (just in case the user searches for one but wants to save another)"): a link
   that opens them as the app's dropdowns do, the one in use ticked; a tap puts it in Name on the program. */
function OtherNames({ names, value, onPick }) {
  const list = names.filter(Boolean).filter((n, i, a) => a.findIndex(m => m.toLowerCase() === n.toLowerCase()) === i);
  const [open, setOpen] = useState(false);
  const ref = useRef(null), listRef = useRef(null);
  const box = useFloatingList(open, ref, 260);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target) && !listRef.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [open]);
  if (list.length < 2) return null;
  const same = (n) => n.toLowerCase() === String(value || "").trim().toLowerCase();
  return (
    <div ref={ref}>
      <button type="button" className="text-sm cx-link" aria-haspopup="listbox" aria-expanded={open} data-other-names="" onClick={() => setOpen(v => !v)}>
        <Tag size={15} aria-hidden="true" /> Another name
      </button>
      {open && box && createPortal(
        <div ref={listRef} role="listbox" aria-label="Name on the program" className="cx-picker-list overflow-y-auto"
          style={{ ...box, left: undefined, right: Math.max(8, window.innerWidth - (ref.current?.getBoundingClientRect().right || 0)), minWidth: 220, maxWidth: "calc(100vw - 16px)" }}>
          {list.map(n => (
            <button key={n} type="button" role="option" aria-selected={same(n)} className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-sm cx-swap-option"
              style={same(n) ? { background: "var(--accent-soft)" } : undefined} onClick={() => { onPick(n); setOpen(false); }}>
              <span className="flex-1">{n}</span>
              {same(n) && <Check size={15} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />}
            </button>
          ))}
        </div>, document.body)}
    </div>
  );
}

const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

function Pick({ dayId, dayName, part = "", vocab, onPick, onBack, onAskBilly, remembered, onRemember, muscle = null, onMakeOwn }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const [next, setNext] = useState(null);
  /* Coach IQ's answers start as they were left last time in this program
     (Glenn, 18 Oct 2026: "Next exercise they add, remember this setting so
     it opens to the next add exercise with it"), and are kept as they change. */
  /* Opened from a muscle on the day's drawing (Run 1, I-10), it starts on
     that muscle alone, whatever was asked last time. */
  const fromMuscle = muscle ? vocab?.muscleGroups?.find(g => g.muscles.includes(muscle)) : null;
  const [workOn, setWorkOn] = useState(() => (fromMuscle ? null : vocab?.workOn?.some(w => w.key === remembered?.workOn) ? remembered.workOn : null));
  /* Muscle groups chosen, and within them any muscles picked to narrow: a
     group with none picked means all of its muscles. */
  const [groups, setGroups] = useState(() => (fromMuscle ? [fromMuscle.key] : (remembered?.groups || []).filter(k => vocab?.muscleGroups?.some(g => g.key === k))));
  const [picked, setPicked] = useState(() => (fromMuscle ? [muscle] : remembered?.picked || []));
  useEffect(() => { onRemember?.({ workOn, groups, picked }); }, [workOn, groups, picked]); // eslint-disable-line react-hooks/exhaustive-deps
  const muscles = useMemo(() => (vocab?.muscleGroups || []).filter(g => groups.includes(g.key))
    .flatMap(g => { const mine = g.muscles.filter(m => picked.includes(m)); return mine.length ? mine : g.muscles; }), [vocab, groups, picked]);
  const toggleGroup = (key) => {
    const g = vocab.muscleGroups.find(x => x.key === key);
    if (groups.includes(key)) { setGroups(groups.filter(k => k !== key)); setPicked(picked.filter(m => !g.muscles.includes(m))); }
    else setGroups([...groups, key]);
  };
  useEffect(() => {
    let alive = true;
    setNext(null);
    const query = part ? `part=${part}` : [workOn && `workOn=${workOn}`, muscles.length && `muscles=${encodeURIComponent(muscles.join(","))}`].filter(Boolean).join("&");
    apiRequest("GET", `/program-days/${dayId}/suggestions${query ? `?${query}` : ""}`).then(o => alive && setNext(o)).catch(() => alive && setNext({ suggestions: [] }));
    return () => { alive = false; };
  }, [dayId, part, workOn, muscles.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const narrowed = !!(workOn || muscles.length);
  const workOnLabel = vocab?.workOn?.find(w => w.key === workOn)?.label;
  /* In words for Billy: a whole group by its name, else the muscles picked in it. */
  const musclesWords = (vocab?.muscleGroups || []).filter(g => groups.includes(g.key))
    .map(g => { const mine = g.muscles.filter(m => picked.includes(m)); return mine.length ? mine.join(", ") : g.label.toLowerCase(); }).join(", ");
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      apiRequest("GET", `/programs-find?q=${encodeURIComponent(q.trim())}`)
        .then(({ found: list }) => { if (alive) setFound(list); })
        .catch(() => { if (alive) setFound([]); });
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  /* The proper name on top; under it the names people use, the one typed toward first (Glenn, 30 Dec 2026: "have the
     proper naming convention as the main name for it (having the nick names show up on a row below it with smaller
     letters)"). One of their own exercises has only its own name. */
  const nicknames = (x) => {
    const all = [x.theirName, x.matched, ...(x.also || [x.name])].filter(Boolean);
    return all.filter((n, i) => all.findIndex(m => m.toLowerCase() === n.toLowerCase()) === i && n.toLowerCase() !== String(x.master || "").toLowerCase());
  };
  const row = (x, sub) => (
    <li key={x.id} className="border-t first:border-t-0" style={line}>
      <button type="button" onClick={() => onPick(x)} className="w-full text-left px-3 py-2.5 hover:bg-(--ghost-fill)">
        <span className="block text-sm font-medium">{x.master || x.theirName || x.name}</span>
        {x.master && nicknames(x).length > 0 && <span className="block text-xs" data-nicknames="">{nicknames(x).join(" · ")}</span>}
        <span className="block text-xs" style={muted}>{sub}</span>
      </button>
    </li>
  );
  return (
    <div className="overflow-y-auto px-4 pb-4 grid gap-3" style={{ overscrollBehavior: "contain" }}>
      {/* Coach IQ's questions, in a card of its own (Glenn, 18 Oct 2026). */}
      {/* Not for a warm-up or a cool-down: what it is for is already said. */}
      {vocab?.workOn && !part && (
        <section className="grid gap-1.5 rounded-xl p-3 border" aria-label="Coach IQ" style={{ background: "var(--iq-card)", borderColor: "var(--iq-card-line)", color: "var(--iq-ink)" }}>
          <div className="text-sm font-semibold inline-flex items-center gap-1.5"><CoachIQIcon size={15} aria-hidden="true" /> Coach IQ</div>
          <div className="text-sm font-medium">What are we working on?</div>
          <Chips iq label="What are we working on" options={vocab.workOn.map(w => [w.key, w.label])} value={workOn} onChange={setWorkOn} />
          <div className="text-sm font-medium mt-1">Muscle groups</div>
          <Chips iq many label="Muscle groups" options={vocab.muscleGroups.map(g => [g.key, g.label])} value={groups} onChange={(next) => {
            const added = next.find(k => !groups.includes(k)); const gone = groups.find(k => !next.includes(k));
            toggleGroup(added || gone);
          }} />
          {/* A chosen group opens to its own muscles, to narrow further. */}
          {vocab.muscleGroups.filter(g => groups.includes(g.key) && g.muscles.length > 1).map(g => (
            <div key={g.key} className="grid gap-1 pl-3 border-l-2" style={{ borderColor: "var(--cerulean)" }}>
              <div className="text-xs" style={{ opacity: 0.8 }}>{g.label}: all of them, or tap to narrow</div>
              <Chips iq many label={`${g.label} muscles`} options={g.muscles.map(m => [m, m])} value={picked.filter(m => g.muscles.includes(m))}
                onChange={(mine) => setPicked([...picked.filter(m => !g.muscles.includes(m)), ...mine])} />
            </div>
          ))}
        </section>
      )}
      {onBack && <button type="button" className="text-sm cx-quiet justify-self-start inline-flex items-center gap-1" onClick={onBack}><ChevronLeft size={15} aria-hidden="true" /> Back</button>}
      <div className="grid gap-1 text-sm">
        <span className="font-medium" aria-hidden="true">Which exercise?</span>
        <SearchBox id="exercise-search" label="Which exercise?" className="" autoFocus value={q} maxLength={120} placeholder="Any name you use for it" onChange={setQ} />
      </div>
      {found ? (found.length === 0 ? (
        <div className="grid gap-1.5" data-make-own="">
          <p className="text-sm" style={muted}>Nothing by that name. Try another word, or make it one of your own.</p>
          {onMakeOwn && (
            <button type="button" className="cx-btn-row w-full" onClick={() => onMakeOwn(cap(q.trim()))}>
              <Plus size={15} aria-hidden="true" /> Make “{cap(q.trim())}” my own
            </button>
          )}
        </div>
      ) : (
        <ul className="rounded-lg overflow-hidden border" style={line}>
          {found.map(x => row(x, x.theirOwnExercise ? "Your own exercise" : x.level ? cap(x.level) : ""))}
        </ul>
      )) : !next ? <p className="text-xs" style={muted}>Coach IQ is looking…</p> : (
        <div className="grid gap-1.5">
          <div className="text-xs font-medium inline-flex items-center gap-1" style={{ color: "var(--accent)" }}>
            <CoachIQIcon size={13} aria-hidden="true" /> Coach IQ suggests{next.part ? ` for the ${next.part.toLowerCase()}` : narrowed ? `: ${[workOnLabel, musclesWords].filter(Boolean).join(" · ")}` : next.day ? ` for ${aOrAn(next.day)} ${next.day.toLowerCase()} day` : ""}
          </div>
          {next.suggestions.length > 0 ? (
            <ul className="rounded-lg overflow-hidden border" style={line}>
              {next.suggestions.map(s => row(s, `${s.level} · ${s.why}${s.modifyFor ? ` Make easier for: ${s.modifyFor.join(", ")}.` : ""}`))}
            </ul>
          ) : <p className="text-sm" style={muted}>{next.none || "Nothing more to suggest for this day."}</p>}
        </div>
      )}
      {onAskBilly && (
        <button type="button" className="text-sm cx-link justify-self-start"
          onClick={() => onAskBilly(narrowed
            ? `For ${dayName}, I'm working on ${[workOnLabel?.toLowerCase(), musclesWords || null].filter(Boolean).join(", for the ")}. What would you add?`
            : `What should I add next on ${dayName}?`)}>
          <Sparkles size={15} aria-hidden="true" /> Ask Billy for ideas
        </button>
      )}
    </div>
  );
}
