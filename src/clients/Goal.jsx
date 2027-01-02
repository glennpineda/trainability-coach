import React, { useEffect, useState } from "react";
import { Target, Loader2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { SearchBox } from "../chrome/ListParts";
import { KINDS, KIND_LABELS, WORDS_MAX, plusDays, dateText, shortText, kgText, lowerBetter, targetOf } from "../lib/goals";

/*
 * A client's goal with a date (Glenn, 1 Jan 2027; Studio's prompt and its mock, Studio's docs/goal-with-a-date-mock.html):
 * in the client's words, measured by the trainer. The card (the words, the target and the date, a bar from the start to
 * the target marked at now, "5 of 12 weeks" and On track or Behind) is the same for the trainer and the client; the
 * trainer's editor and the look-back are on the client's Programs tab; the client may change only the words (/me).
 * Coach's look tokens only, so every theme, dark, reduced colour and high contrast hold.
 */

const muted = { color: "var(--iron)" };
const LB = 2.20462262;

/** The goal, as both read it: `goal` is goals.view's shape. */
export function GoalCard({ goal, units, self = false, children }) {
  const g = goal;
  const measured = g.kind !== "words";
  const low = lowerBetter(g);
  const start = g.start?.value ?? null, target = targetOf(g);
  const at = g.share == null ? null : Math.round(g.share * 100);
  const state = g.reached ? { text: "Reached", color: "var(--moss)", bg: "var(--moss-soft)" }
    : g.onTrack === true ? { text: "On track", color: "var(--moss)", bg: "var(--moss-soft)" }
      : g.onTrack === false ? { text: "Behind", color: "var(--ember)", bg: "var(--ember-soft)" } : null;
  return (
    <section className="cx-card p-4 sm:p-5" data-goal-card="" aria-label={self ? "Your goal" : "Goal"}>
      <h3 className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1.5" style={muted}>
        <Target size={14} aria-hidden="true" /> {self ? "Your goal" : "Goal"}
      </h3>
      {g.words && <p className="text-base mt-1.5" style={{ color: "var(--ink)" }} data-goal-words="">&ldquo;{g.words}&rdquo;</p>}
      <p className="text-sm mt-1" style={muted} data-goal-target="">{measured ? `${g.text.target} · ` : ""}by {g.text.by}</p>
      {measured && (
        <div className="mt-3" data-goal-bar="">
          {start != null && target != null && start !== target ? (
            <>
              <div className="relative h-2.5 rounded-full" style={{ background: "var(--ghost-fill)" }} aria-hidden="true">
                {at != null && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${at}%`, background: "var(--accent)" }} />}
                {at != null && <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full" style={{ left: `${at}%`, background: "var(--chalk)", border: "3px solid var(--accent)" }} />}
              </div>
              <div className="flex justify-between text-xs mt-1.5 gap-2" style={muted}>
                <span>{shortText(g, start, units)} at the start</span>
                {g.now && !g.reached && <span style={{ color: "var(--ink)" }} className="font-medium">{shortText(g, g.now.value, units)} now</span>}
                <span>{shortText(g, target, units)}</span>
              </div>
              <p className="sr-only">{`From ${g.text.start} at the start${g.text.now ? ` to ${g.text.now} now` : ""}, towards ${g.text.target}${low ? ", lower is better" : ""}.`}</p>
            </>
          ) : (
            <p className="text-sm" style={muted}>{g.now ? `Now: ${g.text.now}.` : "Nothing logged for it yet."}</p>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 mt-3 flex-wrap">
        <span className="text-sm" style={muted}>{g.weeksIn} of {g.weeks} {g.weeks === 1 ? "week" : "weeks"}</span>
        {state && <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ color: state.color, background: state.bg }} data-goal-state="">{state.text}</span>}
      </div>
      {children}
    </section>
  );
}

/* Kilograms from what was typed in the reader's units. */
const kgFrom = (v, units) => (v === "" || v == null ? null : units === "metric" ? Number(v) : Number(v) / LB);
const shownKg = (kg, units) => (kg == null ? "" : kgText(kg, units, false));
/* "25:00" or "2:00" or "90": seconds. */
function secondsFrom(v) {
  const t = String(v || "").trim();
  if (!t) return null;
  const p = t.split(":").map(Number);
  if (p.some(n => !Number.isFinite(n) || n < 0)) return NaN;
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0];
}
const clock = (s) => (s == null ? "" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const M_PER = { metric: { unit: "km", m: 1000 }, imperial: { unit: "mi", m: 1609.344 } };

/** The trainer's editor (the mock's screen 1). `answer`: GET /clients/:id/goal. */
export function GoalEditor({ client, answer, startWords = "", onSaved, onCancel, onSignedOut }) {
  const units = answer.units;
  const g = answer.goal;
  const first = client.firstName || "their";
  const [words, setWords] = useState(startWords || g?.words || "");
  const [kind, setKind] = useState(g?.kind || "lift");
  const [exercise, setExercise] = useState(g?.exerciseId ? { id: g.exerciseId, name: g.exerciseName } : null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const [weight, setWeight] = useState(shownKg(g?.targetKg, units));
  const [reps, setReps] = useState(String(g?.targetReps || 1));
  const [distance, setDistance] = useState(g?.targetM ? String(Math.round((g.targetM / M_PER[units].m) * 100) / 100) : "");
  const [time, setTime] = useState(clock(g?.targetSeconds));
  const [sessions, setSessions] = useState(g?.targetSessions ? String(g.targetSessions) : "");
  const [lookBack, setLookBack] = useState(g?.lookBack || plusDays(answer.today, answer.lookBackWeeks * 7));
  const [nudge, setNudge] = useState(g ? g.nudge : true);
  const [today, setToday] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const needsExercise = kind === "lift" || kind === "timed";

  /* The library, as the Exercises page searches it. */
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => apiRequest("GET", `/coach-iq/exercises?q=${encodeURIComponent(q.trim())}${kind === "lift" ? "&for=lift" : ""}`)
      .then(({ exercises }) => { if (alive) setFound(exercises); })
      .catch(err => { if (alive) { if (err.status === 401) onSignedOut?.(); setFound([]); } }), 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, kind, onSignedOut]);
  /* Their best today for what is picked: "Today: best 155 lb × 1, from logged sessions." */
  const secs = secondsFrom(time);
  const metres = distance ? Number(distance) * M_PER[units].m : null;
  useEffect(() => {
    if (kind === "words" || (needsExercise && !exercise)) { setToday(""); return undefined; }
    let alive = true;
    const t = setTimeout(() => apiRequest("POST", `/clients/${client.id}/goal/preview`, { kind, exerciseId: exercise?.id, targetReps: Number(reps) || 1,
      targetM: kind === "timed" ? metres : null, targetSeconds: kind === "timed" && Number.isFinite(secs) ? secs : null })
      .then(r => { if (alive) setToday(r.text || "none yet"); }).catch(() => { if (alive) setToday(""); }), 300);
    return () => { alive = false; clearTimeout(t); };
  }, [kind, exercise?.id, reps, distance, time]);  // eslint-disable-line react-hooks/exhaustive-deps

  const weeks = Math.round((Date.parse(`${lookBack}T12:00:00Z`) - Date.parse(`${answer.today}T12:00:00Z`)) / (7 * 864e5));
  const save = async () => {
    setProblem("");
    if (needsExercise && !exercise) return setProblem("Choose the exercise from the list.");
    if (kind === "timed" && Number.isNaN(secs)) return setProblem("Write the time as minutes and seconds, such as 25:00.");
    setBusy(true);
    try {
      const out = await apiRequest("PUT", `/clients/${client.id}/goal`, {
        words, kind, exerciseId: exercise?.id || null, lookBack, nudge,
        targetKg: kind === "lift" || kind === "bodyweight" ? kgFrom(weight, units) : null, targetReps: kind === "lift" ? Number(reps) || 1 : null,
        targetSeconds: kind === "timed" ? secs : null, targetM: kind === "timed" ? metres : null, targetSessions: kind === "sessions" ? Number(sessions) : null,
      });
      onSaved(out);
    } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setProblem(err.message || "The goal couldn't be saved. Try again.");
    } finally { setBusy(false); }
  };
  const unit = units === "metric" ? "kg" : "lb";
  return (
    <section className="cx-card p-4 sm:p-5 grid gap-4" data-goal-editor="" aria-label="Goal">
      <h3 className="text-base font-medium flex items-center gap-1.5"><Target size={18} aria-hidden="true" style={{ color: "var(--accent)" }} /> Goal</h3>
      <label className="grid gap-1 text-sm">
        <span>In {first === "their" ? "their" : `${first}'s`} words</span>
        <textarea className="cx-input" rows={2} maxLength={WORDS_MAX} value={words} onChange={e => setWords(e.target.value)}
          placeholder="I want to deadlift 185 before my birthday" data-goal-words-box="" />
        <span className="text-xs" style={muted}>{first === "their" ? "They" : first} can change these words on their page.</span>
      </label>
      <div className="grid gap-1.5 text-sm">
        <span id="goal-kind">Measure it by</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="goal-kind">
          {KINDS.map(k => (
            <button key={k} type="button" className={`cx-nut-chip${kind === k ? " cx-nut-chip-on" : ""}`} aria-pressed={kind === k}
              onClick={() => { setKind(k); if (k !== kind && (k === "lift" || k === "timed")) setQ(""); }} data-goal-kind={k}>{KIND_LABELS[k]}</button>
          ))}
        </div>
      </div>
      {needsExercise && (
        <div className="grid gap-1.5 text-sm">
          <span>Exercise</span>
          {exercise ? (
            <div className="flex items-center justify-between gap-2 cx-input" data-goal-exercise="">
              <span className="truncate" style={{ color: "var(--ink)" }}>{exercise.name}</span>
              <button type="button" className="cx-link text-sm" onClick={() => { setExercise(null); setQ(""); }}>Change</button>
            </div>
          ) : (
            <>
              <SearchBox id="cx-goal-exercise" className="" value={q} onChange={setQ} maxLength={120} placeholder="Search the library, such as deadlift" label="Search the library" />
              {found && (found.length ? (
                <ul className="grid gap-1" data-goal-found="">
                  {found.slice(0, 6).map(x => (
                    <li key={x.id}><button type="button" className="w-full text-left text-sm px-3 py-2 rounded-lg" style={{ background: "var(--ghost-fill)", color: "var(--ink)", minHeight: 44 }}
                      onClick={() => { setExercise({ id: x.id, name: x.name }); setFound(null); }}>{x.name}</button></li>
                  ))}
                </ul>
              ) : <p className="text-xs" style={muted}>Nothing in the library by that name.</p>)}
            </>
          )}
        </div>
      )}
      {kind === "lift" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm">Target<span className="flex items-center gap-2"><input className="cx-input w-full" inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} data-goal-weight="" /><span style={muted}>{unit}</span></span></label>
          <label className="grid gap-1 text-sm">For<span className="flex items-center gap-2"><input className="cx-input w-full" inputMode="numeric" value={reps} onChange={e => setReps(e.target.value)} data-goal-reps="" /><span style={muted}>{Number(reps) === 1 ? "rep" : "reps"}</span></span></label>
        </div>
      )}
      {kind === "timed" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-sm">Distance<span className="flex items-center gap-2"><input className="cx-input w-full" inputMode="decimal" value={distance} onChange={e => setDistance(e.target.value)} placeholder="optional" /><span style={muted}>{M_PER[units].unit}</span></span></label>
          <label className="grid gap-1 text-sm">Time<input className="cx-input w-full" inputMode="numeric" value={time} onChange={e => setTime(e.target.value)} placeholder="25:00" /></label>
        </div>
      )}
      {kind === "bodyweight" && (
        <label className="grid gap-1 text-sm">Target weight<span className="flex items-center gap-2"><input className="cx-input w-full" inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} /><span style={muted}>{unit}</span></span></label>
      )}
      {kind === "sessions" && (
        <label className="grid gap-1 text-sm">Sessions a week<input className="cx-input w-full" inputMode="decimal" value={sessions} onChange={e => setSessions(e.target.value)} placeholder="3" /><span className="text-xs" style={muted}>Logged sessions, over the last 4 weeks.</span></label>
      )}
      <label className="grid gap-1 text-sm">
        <span>Look back on</span>
        <input type="date" className="cx-input" style={{ color: "var(--ink)" }} min={plusDays(answer.today, 1)} value={lookBack} onChange={e => setLookBack(e.target.value)} data-goal-look-back="" />
        {weeks > 0 && <span className="text-xs" style={muted}>{new Date(`${lookBack}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })} · {weeks} {weeks === 1 ? "week" : "weeks"}</span>}
      </label>
      {kind === "lift" && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="cx-tick mt-0.5" checked={nudge} onChange={e => setNudge(e.target.checked)} data-goal-nudge="" />
          <span>Suggest a weight towards it when {first === "their" ? "they log" : `${first} logs`} this exercise</span>
        </label>
      )}
      {today && <p className="text-sm" style={muted} data-goal-today="">Today: best {today}, from logged sessions.</p>}
      {problem && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
      <div className="flex items-center gap-3">
        <button type="button" className="cx-btn-primary px-5 py-2.5" disabled={busy} onClick={save} data-goal-save="">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null} Save the goal
        </button>
        {onCancel && <button type="button" className="cx-quiet px-4 py-2.5" onClick={onCancel}>Cancel</button>}
      </div>
    </section>
  );
}

/** On the client's Programs tab: the goal, changing it, the look-back, and the goals before it. */
export function ClientGoal({ client, start = null, onSignedOut }) {
  const [answer, setAnswer] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/clients/${client.id}/goal`).then(a => { if (alive) setAnswer(a); })
      .catch(err => { if (alive && err.status === 401) onSignedOut?.(); });
    return () => { alive = false; };
  }, [client.id, onSignedOut]);
  /* Set as goal, from their first answers (FirstAnswers.jsx): the editor opened with their words, to give it a date. */
  useEffect(() => { if (start?.at) setEditing(true); }, [start?.at]);
  if (!answer) return null;
  const g = answer.goal;
  const first = client.firstName || "them";
  const saved = (a) => { setAnswer(a); setEditing(false); };
  const respond = async (met) => {
    setBusy(true); setProblem("");
    try { setAnswer(await apiRequest("POST", `/clients/${client.id}/goal/answer`, { met })); } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setProblem(err.message || "That didn't save. Try again.");
    } finally { setBusy(false); }
  };
  const history = answer.history || [];
  return (
    <div className="mb-4 grid gap-2" data-client-goal="">
      {editing || !g ? (
        editing ? <GoalEditor key={start?.at || 0} client={client} answer={answer} startWords={start?.words || ""} onSaved={saved} onCancel={() => setEditing(false)} onSignedOut={onSignedOut} /> : (
          <div className="cx-card p-4 flex items-center justify-between gap-3" data-goal-none="">
            <p className="text-sm" style={muted}>No goal with a date for {first} yet.</p>
            <button type="button" className="cx-btn-quiet px-4 py-2" onClick={() => setEditing(true)} data-goal-set="">{history.length ? "Set the next goal" : "Set a goal"}</button>
          </div>
        )
      ) : (
        <GoalCard goal={g} units={answer.units}>
          {g.due ? (
            <div className="mt-3 pt-3 grid gap-2" style={{ borderTop: "1px solid var(--iron-line)" }} data-goal-look-back-due="">
              <p className="text-sm font-medium" style={{ color: "var(--ink)" }}>Time to look back</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="cx-btn-primary px-4 py-2" disabled={busy} onClick={() => respond(true)} data-goal-met="">Met it</button>
                <button type="button" className="cx-btn-quiet px-4 py-2" disabled={busy} onClick={() => respond(false)} data-goal-not-yet="">Not yet</button>
                <button type="button" className="cx-quiet px-4 py-2" onClick={() => setEditing(true)}>Set the next goal</button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <button type="button" className="cx-link text-sm" onClick={() => setEditing(true)} data-goal-change="">Change the goal</button>
              {g.kind === "lift" && !g.nudge && <span className="text-xs self-center" style={muted}>No suggestion when logging</span>}
            </div>
          )}
          {problem && <p className="text-sm mt-2" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
        </GoalCard>
      )}
      {history.length > 0 && !editing && (
        <details className="text-sm" data-goal-history="">
          <summary className="cursor-pointer" style={muted}>Earlier goals · {history.length}</summary>
          <ul className="grid gap-1.5 mt-2">
            {history.map(h => (
              <li key={h.id} className="cx-card px-3 py-2">
                <span style={{ color: "var(--ink)" }}>{h.words || h.text.target}</span>
                <span className="block text-xs" style={muted}>
                  {h.kind !== "words" && h.words ? `${h.text.target} · ` : ""}{h.met ? "Met" : "Not met"} · {dateText(h.answeredOn || h.lookBack, answer.today)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** On the client's /me Progress: their goal at the top, and their own words to change. */
export function MeGoal({ onSignedOut }) {
  const [answer, setAnswer] = useState(null);
  const [editing, setEditing] = useState(false);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/me/goal").then(a => { if (alive) setAnswer(a); }).catch(err => { if (alive && err.status === 401) onSignedOut?.(); });
    return () => { alive = false; };
  }, [onSignedOut]);
  if (!answer?.goal) return null;
  const g = answer.goal;
  const save = async () => {
    setBusy(true); setProblem("");
    try { setAnswer(await apiRequest("PUT", "/me/goal/words", { words })); setEditing(false); } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setProblem(err.message || "That didn't save. Try again.");
    } finally { setBusy(false); }
  };
  return (
    <GoalCard goal={g} units={answer.units} self>
      {editing ? (
        <div className="mt-3 grid gap-2" data-me-goal-words="">
          <label className="grid gap-1 text-sm">
            <span>Your goal, in your words</span>
            <textarea className="cx-input" rows={2} maxLength={WORDS_MAX} value={words} onChange={e => setWords(e.target.value)} />
          </label>
          {problem && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
          <div className="flex gap-3">
            <button type="button" className="cx-btn-primary px-4 py-2" disabled={busy} onClick={save}>Save</button>
            <button type="button" className="cx-quiet px-4 py-2" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="cx-link text-sm mt-2" onClick={() => { setWords(g.words); setEditing(true); }} data-me-goal-change="">Change my words</button>
      )}
    </GoalCard>
  );
}
