import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, ChevronDown, Film, Loader2, Trash2, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { PersonPicker } from "../chrome/PersonPicker";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { personOptions } from "../clients/format";
import { FilmingGuide, guideHidden } from "./FilmingGuide";
import { LIFTS, LIFT_KEYS, LIFT_OF_PATTERN, VIEWS, FILMING, measureSet } from "../lib/lift-measure";

/**
 * Billy checks a lift (Glenn, 10 Dec 2026: "It's about using Claude in particular to analyze an exercise movement
 * that the person uploaded", "This should be trainer only at first"; built 28 Dec 2026: "Only stills and numbers",
 * "Billy, and the session log"). Studio has nothing like it.
 *
 * One dialog for both ways in: Check a lift in Billy (who and what are chosen here) and Check with Billy on an
 * exercise in Log a session (both known). The trainer says how it was filmed and chooses the video; the phone tracks
 * and measures it (src/lib/lift-video.js, lift-measure.js), the stills and numbers go to Billy, and his notes come
 * back, kept with the client (server/lift-checks.js). The video itself never leaves the phone.
 */

const muted = { color: "var(--iron)" };
const onStyle = { background: "var(--fill-cerulean)", color: "#fff" };
const offStyle = { background: "var(--chalk)", color: "var(--ink)", boxShadow: "inset 0 0 0 1px var(--iron-line)" };
const repsWords = (reps) => (reps.length === 1 ? `rep ${reps[0]}` : `reps ${reps.slice(0, -1).join(", ")} and ${reps[reps.length - 1]}`);

function Chips({ options, value, onChange, label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map(([k, words]) => (
        <button key={k} type="button" aria-pressed={value === k} className="px-3 py-1.5 rounded-full text-xs" style={value === k ? onStyle : offStyle}
          onClick={() => onChange(k)}>{words}</button>
      ))}
    </div>
  );
}

/* A still, big, over everything; tap anywhere or Escape to close. */
function StillBig({ still, onClose }) {
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={still.label} className="fixed inset-0 flex items-center justify-center p-3" style={{ zIndex: 60, background: "rgba(0,0,0,0.85)" }} onClick={onClose}>
      <img src={still.url || still.dataUrl} alt={still.label} className="max-w-full max-h-full rounded-lg" />
      <button type="button" className="cx-icon-btn absolute top-3 right-3" style={{ color: "#fff" }} aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>,
    document.body,
  );
}

/* The numbers, per rep, folded: what the phone measured, for the trainer who wants them. */
const COLUMNS = [
  ["down", "Down", "s"], ["up", "Up", "s"], ["pull", "Pull", "s"], ["lower", "Lower", "s"],
  ["depth", "Depth", ""], ["kneeAngle", "Knee", "°"], ["hipAngle", "Hip", "°"], ["trunkLean", "Lean", "°"], ["elbowAngle", "Elbow", "°"],
  ["bodyLine", "Body line", "°"], ["heelLift", "Heel", ""], ["handsDrift", "Hands drift", ""], ["kneesIn", "Knees in", "%"], ["hipShift", "Hip shift", ""],
  ["handsUneven", "Hands", ""], ["kneeLeft", "Knee L", "°"], ["kneeRight", "Knee R", "°"], ["elbowLeft", "Elbow L", "°"], ["elbowRight", "Elbow R", "°"],
];
function cell(k, v) {
  if (v == null) return "";
  if (k === "kneesIn") return `${Math.round(v * 100)}%`;
  if (k === "depth") return v > 0.05 ? "Below parallel" : v < -0.05 ? "Above parallel" : "Parallel";
  /* Sideways, in hip or shoulder widths: said as a share of that width and which side (the client's). */
  if (k === "hipShift") return Math.abs(v) < 0.03 ? "Centred" : `${Math.round(Math.abs(v) * 100)}% to their ${v > 0 ? "left" : "right"}`;
  if (k === "handsUneven") return Math.abs(v) < 0.03 ? "Level" : `${v > 0 ? "Left" : "Right"} lower`;
  return String(v);
}
function NumbersTable({ numbers }) {
  const [open, setOpen] = useState(false);
  const reps = numbers?.reps || [];
  const cols = COLUMNS.filter(([k]) => reps.some(r => r[k] != null));
  if (!reps.length) return null;
  return (
    <div>
      <button type="button" className="cx-link text-xs inline-flex items-center gap-1" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        The numbers <ChevronDown size={13} style={{ transform: open ? "rotate(180deg)" : undefined }} aria-hidden="true" />
      </button>
      {open && (
        <div className="overflow-x-auto mt-1.5">
          <table className="text-xs tabular-nums" style={{ borderCollapse: "collapse" }}>
            <thead><tr>{[["n", "Rep"], ...cols].map(([k, label]) => <th key={k} className="text-left font-medium px-1.5 py-1 whitespace-nowrap" style={muted}>{label}</th>)}</tr></thead>
            <tbody>
              {reps.map(r => (
                <tr key={r.n} style={r.n === numbers.worst ? { background: "rgba(183,121,31,0.10)" } : undefined}>
                  <td className="px-1.5 py-1">{r.n}{r.short ? " (short)" : ""}</td>
                  {cols.map(([k, , unit]) => <td key={k} className="px-1.5 py-1 whitespace-nowrap">{cell(k, r[k])}{r[k] != null && unit && k !== "kneesIn" ? unit : ""}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs mt-1" style={muted}>Measured by the phone from the video, {numbers.side ? `from their ${numbers.side} side, ` : ""}so a guide rather than exact.{numbers.worst ? ` Rep ${numbers.worst} strayed most.` : ""}</p>
          {(numbers.notes || []).map((n, i) => <p key={i} className="text-xs" style={muted}>{n}</p>)}
        </div>
      )}
    </div>
  );
}

/** Billy's notes on one check, with its stills: in the dialog, in his conversation and on the client's Timeline. */
export function LiftCheckAnswer({ check, compact = false }) {
  const [big, setBig] = useState(null);
  const a = check.answer || {};
  return (
    <div className="grid gap-2 text-sm" data-lift-answer="">
      {a.summary && <p>{a.summary}</p>}
      {a.canTell === false && <p style={{ color: "#B7791F" }}>Billy couldn&apos;t judge this one properly.</p>}
      {a.good?.length > 0 && (
        <div>
          <div className="font-medium">Good</div>
          <ul className="list-disc pl-5">{a.good.map((g, i) => <li key={i}>{g}</li>)}</ul>
        </div>
      )}
      {a.fixes?.length > 0 ? (
        <div>
          <div className="font-medium">{a.fixes.length === 1 ? "To fix" : "To fix, most important first"}</div>
          <ol className="list-decimal pl-5 grid gap-1">
            {a.fixes.map((f, i) => (
              <li key={i}>
                {f.what}{f.reps?.length ? <span style={muted}> ({repsWords(f.reps)})</span> : null}
                {f.cue && <div className="text-xs">Cue: <strong>&ldquo;{f.cue}&rdquo;</strong></div>}
              </li>
            ))}
          </ol>
        </div>
      ) : a.canTell !== false && <p style={muted}>Nothing to fix.</p>}
      {a.easier && <p><span className="font-medium">Easier for now: </span>{a.easier}</p>}
      {a.formBroke?.length > 0 && <p className="text-xs" style={{ color: "#B7791F" }}><AlertTriangle size={13} className="inline -mt-0.5 mr-1" aria-hidden="true" />The form broke down on {repsWords(a.formBroke)}.</p>}
      {a.filming && <p className="text-xs" style={muted}><Film size={13} className="inline -mt-0.5 mr-1" aria-hidden="true" />Next time: {a.filming}</p>}
      {check.stills?.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Stills">
          {check.stills.map((s, i) => (
            <button key={i} type="button" className="flex-none rounded-md overflow-hidden border" style={{ borderColor: "var(--iron-line)" }} onClick={() => setBig(s)} aria-label={`Open the still: ${s.label}`}>
              <img src={s.url || s.dataUrl} alt="" className={`${compact ? "h-20" : "h-28"} w-auto block`} />
            </button>
          ))}
        </div>
      )}
      {!compact && <NumbersTable numbers={check.numbers} />}
      {big && <StillBig still={big} onClose={() => setBig(null)} />}
    </div>
  );
}

/** The words of a check, for Billy's conversation, so a follow-up question knows what he said. */
export function checkWords(check) {
  const a = check.answer || {};
  return [
    a.summary,
    a.good?.length ? `Good:\n${a.good.map(g => `- ${g}`).join("\n")}` : "",
    a.fixes?.length ? `To fix:\n${a.fixes.map(f => `- ${f.what}${f.reps?.length ? ` (${repsWords(f.reps)})` : ""}. Cue: "${f.cue}"`).join("\n")}` : "Nothing to fix.",
    a.easier ? `Easier for now: ${a.easier}` : "",
    a.formBroke?.length ? `The form broke down on ${repsWords(a.formBroke)}.` : "",
    a.filming ? `Next time: ${a.filming}` : "",
  ].filter(Boolean).join("\n\n");
}

/* The exercise's kind of lift, from Coach IQ's movement pattern. */
async function patternOf(exerciseId, name) {
  if (!name) return null;
  try {
    const { found = [] } = await apiRequest("GET", `/programs-find?q=${encodeURIComponent(name)}`);
    const hit = found.find(x => x.id === exerciseId) || (exerciseId ? null : found[0]);
    return hit?.pattern || null;
  } catch { return null; }
}

/* Finding the exercise, when Billy's Check a lift starts with none. */
function FindExercise({ value, onPick }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  useEffect(() => {
    let alive = true;
    if (q.trim().length < 2) { setFound([]); return undefined; }
    const t = setTimeout(() => {
      apiRequest("GET", `/programs-find?q=${encodeURIComponent(q.trim())}`).then(o => alive && setFound((o.found || []).slice(0, 6))).catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  if (value) {
    return (
      <p className="text-sm flex flex-wrap items-center gap-x-2">
        <strong>{value.name}</strong>
        <button type="button" className="cx-link text-xs" onClick={() => onPick(null)}>Choose another</button>
      </p>
    );
  }
  return (
    <div className="grid gap-1.5">
      <input className="cx-input text-sm" value={q} maxLength={120} onChange={e => setQ(e.target.value)} placeholder="Find the exercise: goblet squat, deadlift…" aria-label="Find the exercise" />
      {found.length > 0 && (
        <div className="grid gap-1">
          {found.map(x => (
            <button key={x.id} type="button" className="text-left text-sm rounded-md px-2 py-1.5" style={offStyle}
              onClick={() => { onPick({ id: x.id, name: x.theirName || x.name, pattern: x.pattern || null }); setQ(""); }}>
              {x.theirName || x.name}{x.family ? <span className="text-xs" style={muted}> · {x.family}</span> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The check, start to finish.
 *   clients      the trainer's clients (to choose from when `clientId` isn't given)
 *   clientId     who it is, when known (the session log)
 *   exercise     `{ id, name }`, when known
 *   sets         the session log's set labels (Set 1 …), to say which set it was
 *   onDone       `(check)` once Billy has answered
 *   onMarkForm   `(setLabel)`: the log's "form broke down" on that set
 *   onNote       `(text)`: added to the exercise's note in the log
 */
export function LiftCheckDialog({ clients = [], clientId: fixedClient = null, exercise: fixedExercise = null, sets = [], onDone, onMarkForm, onNote, onClose, onSignedOut }) {
  const [clientId, setClientId] = useState(fixedClient || "");
  const [exercise, setExercise] = useState(fixedExercise);
  const [lift, setLift] = useState(null);
  const [view, setView] = useState(null);
  const [setLabel, setSetLabel] = useState(null);
  const [question, setQuestion] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [stage, setStage] = useState(null); // null | "opening" | "watching" | "drawing" | "asking"
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");
  const [check, setCheck] = useState(null);
  const [marked, setMarked] = useState(false);
  const [noted, setNoted] = useState(false);
  /* How to film it first (Glenn, 28 Dec 2026), until "Don't show this again"; "How to film it" opens it again. */
  const [guide, setGuide] = useState(() => (guideHidden() ? false : "first"));
  const stopped = useRef(false);
  const pick = useRef(null);
  const client = clients.find(c => c.id === clientId) || null;
  const self = !!client?.self;
  const first = self ? "You" : (client?.firstName || "They");

  /* The kind of lift from the exercise's movement, as soon as the exercise is known. */
  useEffect(() => {
    let alive = true;
    if (!exercise) { setLift(null); return undefined; }
    (exercise.pattern !== undefined ? Promise.resolve(exercise.pattern) : patternOf(exercise.id, exercise.name)).then(p => {
      if (!alive) return;
      const k = LIFT_OF_PATTERN[p] || null;
      setLift(k);
      setView(k ? LIFTS[k].views[0] : null);
    });
    return () => { alive = false; };
  }, [exercise]);
  useEffect(() => () => { stopped.current = true; }, []);

  const busy = !!stage;
  const ready = clientId && exercise && lift && view && (agreed || self);
  const tryClose = () => { if (busy) { stopped.current = true; } onClose(); };

  async function run(file) {
    setError(""); stopped.current = false;
    let clip = null;
    try {
      const video = await import("../lib/lift-video");
      setStage("opening");
      clip = await video.openClip(file);
      setStage("watching"); setPct(0);
      const frames = await video.trackClip(clip, { onProgress: setPct, isStopped: () => stopped.current });
      if (!frames) return;
      const measured = measureSet({ frames, width: clip.width, height: clip.height, lift, view });
      if (measured.error) throw new Error(measured.error);
      if (!measured.reps.length) throw new Error("Billy couldn't find any reps in that clip. Film the whole set, the whole body in the frame, from the side or the front as chosen.");
      setStage("drawing");
      const stills = await video.drawStills(clip, frames, measured);
      video.closeClip(clip); clip = null;
      if (stopped.current) return;
      setStage("asking");
      const { stills: _, ...numbers } = measured;
      const out = await apiRequest("POST", `/clients/${encodeURIComponent(clientId)}/lift-checks`, {
        lift, view, exerciseId: exercise.id || "", exerciseName: exercise.name, setLabel: setLabel || "", question, agreed: agreed || self,
        numbers, stills: stills.map(s => ({ label: s.label, dataUrl: s.dataUrl })),
      });
      if (stopped.current) return;
      setCheck(out.check);
      onDone?.(out.check);
    } catch (err) {
      if (err.status === 401) { onSignedOut?.(); return; }
      setError(err.message || "That didn't work. Try again.");
    } finally {
      if (clip) (await import("../lib/lift-video")).closeClip(clip);
      setStage(null);
    }
  }

  if (check) {
    const broke = check.answer?.formBroke?.length > 0;
    return (
      <DialogShell title={`${exercise.name}: Billy's check`} onClose={onClose} footer={
        <div className="cx-btn-share"><button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={onClose}>Done</button></div>
      }>
        <div className="grid gap-3">
          <LiftCheckAnswer check={check} />
          {(onMarkForm || onNote) && (
            <div className="grid gap-1.5 border-t pt-3" style={{ borderColor: "var(--iron-line)" }}>
              {onMarkForm && broke && setLabel && (marked
                ? <p className="text-xs inline-flex items-center gap-1" style={muted}><Check size={13} aria-hidden="true" />Marked: the form broke down on {setLabel.toLowerCase()}.</p>
                : <button type="button" className="cx-btn-row text-sm" onClick={() => { onMarkForm(setLabel); setMarked(true); }}>
                    <AlertTriangle size={15} aria-hidden="true" /> Mark: the form broke down on {setLabel.toLowerCase()}
                  </button>)}
              {onNote && (noted
                ? <p className="text-xs inline-flex items-center gap-1" style={muted}><Check size={13} aria-hidden="true" />Added to the exercise&apos;s note.</p>
                : <button type="button" className="cx-btn-row text-sm" onClick={() => {
                    const fix = check.answer?.fixes?.[0];
                    onNote(fix ? `Billy: ${fix.what}. Cue: "${fix.cue}"` : `Billy: ${check.answer?.summary || "nothing to fix"}`);
                    setNoted(true);
                  }}>Add Billy&apos;s main point to the note</button>)}
            </div>
          )}
          <p className="text-xs" style={muted}>Kept on {self ? "your" : client?.firstName ? `${client.firstName}'s` : "their"} Timeline with the stills. The video stayed on this phone.</p>
        </div>
      </DialogShell>
    );
  }

  const L = lift ? LIFTS[lift] : null;
  if (guide) return <FilmingGuide view={view || "side"} views={L ? L.views : ["side", "front"]} onGo={() => setGuide(false)} onClose={guide === "first" ? onClose : () => setGuide(false)} />;
  return (
    <DialogShell title="Check a lift" onClose={tryClose} footer={
      <div className="grid gap-2">
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        <input ref={pick} type="file" accept="video/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run(f); }} />
        <div className="cx-btn-share">
          <button type="button" className="cx-btn-primary py-2.5 text-sm inline-flex items-center justify-center gap-1.5" disabled={!ready || busy} aria-busy={busy}
            onClick={() => pick.current?.click()} data-lift-video="">
            {busy ? <><Loader2 size={15} className="animate-spin" aria-hidden="true" />{stage === "watching" ? `Watching the set… ${Math.round(pct * 100)}%` : stage === "drawing" ? "Making the stills…" : stage === "asking" ? "Billy is looking…" : "Opening the video…"}</>
              : <><Film size={15} aria-hidden="true" />Film or choose the set</>}
          </button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={tryClose}>Cancel</button>
        </div>
      </div>
    }>
      <div className="grid gap-3 text-sm">
        <p style={muted}>Film one set and Billy checks the form: reps, timing, depth and angles measured on this phone, then what was good and what to fix. The video stays on this phone; the stills and Billy&apos;s notes are kept with the client.</p>
        {!fixedClient && (
          <div className="grid gap-1">
            <span className="text-xs" style={muted}>Who</span>
            <PersonPicker label="Client" placeholder="Choose a client…" valueId={clientId} onChange={setClientId} options={personOptions(clients.filter(c => !c.archived))} />
          </div>
        )}
        <div className="grid gap-1">
          <span className="text-xs" style={muted}>The exercise</span>
          {fixedExercise ? <strong>{fixedExercise.name}</strong> : <FindExercise value={exercise} onPick={setExercise} />}
        </div>
        {exercise && (
          <div className="grid gap-1">
            <span className="text-xs" style={muted}>Checked as</span>
            <Chips label="The kind of lift" options={LIFT_KEYS.map(k => [k, LIFTS[k].label])} value={lift} onChange={(k) => { setLift(k); setView(LIFTS[k].views[0]); }} />
            {!lift && <span className="text-xs" style={muted}>Billy checks squats, lunges, hinges, pushes, presses, rows and pull-ups. Choose the nearest, if it is one of those.</span>}
          </div>
        )}
        {L && (
          <div className="grid gap-1">
            <span className="text-xs" style={muted}>Filmed</span>
            <Chips label="How it was filmed" options={L.views.map(v => [v, VIEWS[v]])} value={view} onChange={setView} />
            {view && <span className="text-xs" style={muted}>{FILMING[view]}{L.views.length > 1 && view === L.views[0] ? ` ${view === "side" ? "Front on shows knees or hips going sideways." : "Side on shows depth and lean."}` : ""}{" "}
              <button type="button" className="cx-link" data-lift-guide-open="" onClick={() => setGuide("again")}>How to film it</button></span>}
          </div>
        )}
        {sets.length > 0 && L && (
          <div className="grid gap-1">
            <span className="text-xs" style={muted}>Which set (optional)</span>
            <Chips label="Which set" options={sets.map(s => [s, s])} value={setLabel} onChange={(s) => setSetLabel(setLabel === s ? null : s)} />
          </div>
        )}
        {L && (
          <label className="grid gap-1 text-xs" style={muted}>Anything to look for? (optional)
            <input className="cx-input text-sm" style={{ color: "var(--ink)" }} maxLength={300} value={question} onChange={e => setQuestion(e.target.value)} placeholder="Such as: her left knee" />
          </label>
        )}
        {L && clientId && !self && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
            <span>{first} agreed to this set being filmed, and to its stills being kept with their record.</span>
          </label>
        )}
        {busy && stage === "watching" && (
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--iron-line)" }} aria-hidden="true">
            <div className="h-full" style={{ width: `${Math.round(pct * 100)}%`, background: "var(--fill-cerulean)" }} />
          </div>
        )}
      </div>
    </DialogShell>
  );
}

/** A check kept with the client, opened from their Timeline: Billy's notes, the stills, and Delete for its maker. */
export function LiftCheckView({ check, onClose, onDeleted, onSignedOut }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const when = new Date(check.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return (
    <DialogShell title={`${check.exerciseName}: Billy's check`} onClose={onClose} footer={
      <div className="cx-btn-share"><button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={onClose}>Done</button></div>
    }>
      <div className="grid gap-3">
        <p className="text-xs" style={muted}>{when} · {LIFTS[check.lift]?.label || check.lift}, {VIEWS[check.view]?.toLowerCase()}{check.setLabel ? ` · ${check.setLabel}` : ""}{check.mine ? "" : ` · by ${check.by}`}</p>
        {check.question && <p className="text-xs" style={muted}>Asked: {check.question}</p>}
        <LiftCheckAnswer check={check} />
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        {check.mine && (
          <button type="button" className="cx-quiet text-sm inline-flex items-center gap-1.5 justify-self-start" onClick={() => setAsking(true)}>
            <Trash2 size={14} aria-hidden="true" /> Delete this check
          </button>
        )}
      </div>
      {asking && (
        <ConfirmDialog title="Delete this check?" yes="Delete" busy={busy} onNo={() => setAsking(false)} onYes={async () => {
          setBusy(true); setError("");
          try { await apiRequest("DELETE", `/lift-checks/${encodeURIComponent(check.id)}`); onDeleted?.(); }
          catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't delete. Try again."); setAsking(false); }
          finally { setBusy(false); }
        }}>Billy&apos;s notes and the stills go for good.</ConfirmDialog>
      )}
    </DialogShell>
  );
}
