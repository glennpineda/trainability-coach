import React, { useState } from "react";
import { ClipboardList, ChevronRight } from "lucide-react";
import { apiRequest } from "../lib/api";
import { PARQ_INTRO, PARQ_QUESTIONS, PARQ_YES_NOTE, WHERE, MAX_TEXT } from "../lib/first-questions";

/**
 * A client's first questions on /me (src/lib/first-questions.js; Ideas scout, 2 Jan 2027, idea 4): the card on At a
 * glance while they wait, and the page of questions. The health questions are Studio's PAR-Q, word for word, with its
 * note after a yes; they can be skipped. Nothing they answer changes their program by itself: their trainer reads it.
 */
const muted = { color: "var(--iron)" };

export function FirstQuestionsCard({ trainerName, onOpen }) {
  return (
    <button type="button" className="cx-card p-4 sm:p-5 text-left flex items-center gap-3" onClick={onOpen} data-me-first-card="">
      <ClipboardList size={24} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
      <span className="min-w-0 flex-1">
        <span className="font-medium block">Before you start</span>
        <span className="text-sm" style={muted}>{trainerName || "Your trainer"} sent you a few questions: your goal, your week, where you train and your health. About two minutes.</span>
      </span>
      <ChevronRight size={18} className="flex-none" aria-hidden="true" style={muted} />
    </button>
  );
}

function Pick({ options, value, onChange, many = false, label }) {
  const on = (k) => (many ? value.includes(k) : value === k);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map(([k, words]) => (
        <button key={k} type="button" aria-pressed={on(k)} className="px-3.5 py-2 rounded-full text-sm"
          style={on(k) ? { background: "var(--fill-cerulean)", color: "#fff" } : { background: "var(--ghost-fill)", color: "var(--ink)" }}
          onClick={() => onChange(many ? (on(k) ? value.filter(x => x !== k) : [...value, k]) : (on(k) ? null : k))}>{words}</button>
      ))}
    </div>
  );
}

export function FirstQuestions({ trainerName, onBack, onSent, onSignedOut }) {
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState(null);
  const [where, setWhere] = useState([]);
  const [equipment, setEquipment] = useState("");
  const [injuries, setInjuries] = useState("");
  const [parq, setParq] = useState(() => PARQ_QUESTIONS.map(() => null));
  const [skipHealth, setSkipHealth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const who = trainerName || "your trainer";
  const anyYes = !skipHealth && parq.includes("yes");
  const healthDone = skipHealth || parq.every(Boolean);

  async function send(e) {
    e.preventDefault();
    if (!healthDone) { setProblem("Answer each health question with Yes or No, or tap Skip the health questions."); return; }
    setBusy(true); setProblem("");
    try {
      const out = await apiRequest("POST", "/me/first-questions", { goal, days, where, equipment, injuries, parq: skipHealth ? null : parq });
      onSent(out);
    } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setProblem(err.status ? err.message || "That didn't send. Try again." : "No connection. Your answers are still here: try again when it's back.");
    } finally { setBusy(false); }
  }

  const section = (n, title, children, extra) => (
    <section className="cx-card p-4 sm:p-5 grid gap-3" {...extra}>
      <h2 className="cx-display text-lg"><span style={{ color: "var(--accent)" }}>{n}.</span> {title}</h2>
      {children}
    </section>
  );
  const box = (value, set, label, placeholder, rows = 2) => (
    <textarea className="cx-input w-full" rows={rows} maxLength={MAX_TEXT} aria-label={label} placeholder={placeholder} value={value} onChange={(e) => set(e.target.value)} />
  );

  return (
    <form className="grid gap-4" onSubmit={send} data-me-first="">
      <div>
        <button type="button" className="cx-quiet text-sm" onClick={onBack}>Back</button>
        <h1 className="cx-display text-2xl mt-2">Before you start</h1>
        <p className="text-sm mt-1" style={muted}>A few questions from {who}, so your first program fits you. Answer what you can: only {who} sees your answers.</p>
      </div>
      {section(1, "What would you like to get out of training?", box(goal, setGoal, "Your goal", "Such as: stronger for hiking, lose some weight, back to running after my knee"), { "data-first-goal": "" })}
      {section(2, "How many days a week can you train?", <Pick label="Days a week" options={[1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)])} value={days} onChange={setDays} />, { "data-first-days": "" })}
      {section(3, "Where will you train?", (
        <>
          <Pick label="Where" many options={WHERE} value={where} onChange={setWhere} />
          {box(equipment, setEquipment, "What you have", "What you have there, such as: dumbbells to 20 lb, a bench, a pull-up bar")}
        </>
      ), { "data-first-where": "" })}
      {section(4, "Any injuries, past or present?", box(injuries, setInjuries, "Injuries", "Such as: sprained left ankle last year, lower back gets tight. Leave it empty if none."), { "data-first-injuries": "" })}
      {section(5, "Health questions", skipHealth ? (
        <div className="grid gap-2">
          <p className="text-sm" style={muted}>Skipped. {who.charAt(0).toUpperCase() + who.slice(1)} may ask you them before you train.</p>
          <button type="button" className="cx-link text-sm justify-self-start" onClick={() => setSkipHealth(false)}>Answer them after all</button>
        </div>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm" style={muted}>{PARQ_INTRO}</p>
          <ol className="grid gap-3" data-first-parq="">
            {PARQ_QUESTIONS.map((q, i) => (
              <li key={q} className="grid gap-2">
                <span className="text-sm" style={{ color: "var(--ink)" }}>{i + 1}. {q}</span>
                <Pick label={`Question ${i + 1}`} options={[["yes", "Yes"], ["no", "No"]]} value={parq[i]} onChange={(v) => setParq(p => p.map((x, j) => (j === i ? v : x)))} />
              </li>
            ))}
          </ol>
          {anyYes && <p className="cx-note cx-note-amber text-sm px-3 py-2.5" role="note" data-first-yes-note="">{PARQ_YES_NOTE}</p>}
          <button type="button" className="cx-link text-sm justify-self-start" onClick={() => setSkipHealth(true)} data-first-skip="">Skip the health questions</button>
        </div>
      ), { "data-first-health": "" })}
      {problem && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
      <button type="submit" className="cx-btn-primary py-3 text-base" disabled={busy} aria-busy={busy} data-first-send="">{busy ? "Sending…" : `Send to ${trainerName ? trainerName.split(/\s+/)[0] : "your trainer"}`}</button>
    </form>
  );
}
