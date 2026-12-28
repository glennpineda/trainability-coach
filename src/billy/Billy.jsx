import React, { useEffect, useRef, useState } from "react";
import { Paperclip, X, FileText, RotateCcw, Send, Loader2, Film } from "lucide-react";
import { AssistantMark } from "./AssistantMark";
import { prepareFile } from "../hooks/useBilly";
import { apiRequest } from "../lib/api";
import { LiftCheckDialog, LiftCheckAnswer, checkWords } from "./LiftCheck";
import { LIFTS, VIEWS } from "../lib/lift-measure";

/* A mouse and keyboard, for the ↵ beside Send (Studio's `KEYBOARD`). */
const KEYBOARD = typeof window !== "undefined" && !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

/* What he is, at the top of his conversation in Messages (Studio's ChatPanel `BillyThread`). */
const INTRO = "Billy is an automated assistant. He can tell you about your clients, read a photo or a PDF you send him, and check a lift from a video, 24 hours a day, 7 days a week.";

/* "This didn't help", quiet under an answer (Studio's Assistant.jsx `NoHelp`):
   one flag on the question asked, then it goes. */
function NoHelp({ questionId }) {
  const [said, setSaid] = useState(false);
  const [busy, setBusy] = useState(false);
  if (said) return <span className="text-xs" style={{ color: "var(--iron)" }}>Noted — thank you</span>;
  return (
    <button type="button" className="cx-quiet text-xs" disabled={busy} data-no-help="" onClick={async () => {
      if (busy) return;
      setBusy(true);
      try { await apiRequest("POST", `/assistant/questions/${encodeURIComponent(questionId)}/unhelpful`); } catch { /* said all the same */ }
      setSaid(true);
    }}>This didn&apos;t help</button>
  );
}

/* His face, for his row and his conversation alike (Studio passes `billy.mood` to its row): thinking while he looks,
   serious after a quarter of a minute of an empty box, waving before the first question. */
export function billyMood(billy, { wondering = false } = {}) {
  if (billy.asking) return "thinking";
  if (wondering) return "serious";
  return billy.turns.length ? "normal" : "waving";
}

/* Billy's button in the header is gone: he is the first row in Messages (Glenn, 25 Dec 2026, reviewing Getting
   around: "Billy into Messages", Studio's "move Billy to chat Panel", 9 Nov 2026). Whether his answer is waiting. */
export const hasAnswer = (billy) => billy.turns.length > 0 && billy.turns[billy.turns.length - 1].who === "billy";

/* His answers are short Markdown: paragraphs, "- " lists and **bold**. Drawn
   as that and no more, from text, never as HTML. */
function Bold({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    /^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : <React.Fragment key={i}>{part}</React.Fragment>);
}
function Answer({ text }) {
  const blocks = [];
  for (const line of text.split("\n")) {
    const item = /^\s*[-*•]\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (item) {
      if (last?.kind === "list") last.items.push(item[1]);
      else blocks.push({ kind: "list", items: [item[1]] });
    } else if (line.trim()) {
      if (last?.kind === "p" && !last.closed) last.lines.push(line);
      else blocks.push({ kind: "p", lines: [line] });
    } else if (last) {
      last.closed = true;
    }
  }
  return blocks.map((b, i) => b.kind === "list"
    ? <ul key={i} className="list-disc pl-5 my-1.5 space-y-0.5">{b.items.map((it, j) => <li key={j}><Bold text={it} /></li>)}</ul>
    : <p key={i} className="my-1.5">{b.lines.map((l, j) => <React.Fragment key={j}>{j > 0 && <br />}<Bold text={l} /></React.Fragment>)}</p>);
}

function FileChip({ file, onRemove }) {
  return (
    <span className="cx-billy-file">
      {file.kind === "photo" && file.preview
        ? <img src={file.preview} alt="" className="w-9 h-9 rounded-md object-cover flex-none" />
        : <FileText size={20} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />}
      <span className="truncate min-w-0">{file.name}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${file.name}`} className="flex-none p-1 rounded hover:bg-[var(--ghost-fill)]">
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

/**
 * His conversation, and a box to ask in with a paperclip for a photo or a PDF.
 * `inline`: his thread in Messages (MessagesTab). Otherwise it hangs from the
 * header's corner when another page asks him something (the program
 * designer's Ask Billy), with a cross to fold it away. Either keeps the
 * conversation; New conversation clears it.
 */
export function BillyPanel({ billy, inline = false }) {
  const { open, setOpen, turns, asking, error, ask, reset } = billy;
  /* Check a lift (billy/LiftCheck.jsx): its dialog, over him. */
  const [checking, setChecking] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const pick = useRef(null);
  const box = useRef(null);
  const scroller = useRef(null);

  const shown = inline || open;
  useEffect(() => { if (open && !inline) box.current?.focus(); }, [open, inline]);
  /* Scrolled inside his own thread, not the page (review phase 5). */
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [turns, asking, shown]);
  /* A quarter of a minute of an empty box and he starts wondering (Studio's
     Assistant.jsx): his face says the question is still open. Gone the
     moment a key lands. */
  const [wondering, setWondering] = useState(false);
  useEffect(() => {
    if (!shown || asking || text.trim() || file) { setWondering(false); return undefined; }
    const t = window.setTimeout(() => setWondering(true), 15000);
    return () => window.clearTimeout(t);
  }, [shown, asking, text, file]);
  /* The box grows with what is typed, as Studio's. */
  useEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight + 2, 96)}px`; } }, [text]);
  useEffect(() => {
    if (!open || inline) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, inline, setOpen]);

  const choose = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setFileError("");
    setReading(true);
    try { setFile(await prepareFile(f)); } catch (err) { setFileError(err.message); } finally { setReading(false); }
  };

  const send = async (e) => {
    e?.preventDefault();
    if (asking || reading || (!text.trim() && !file)) return;
    /* Cleared only once he has answered, so a question that did not get
       through is still there to send again. */
    if (await ask(text, file)) { setText(""); setFile(null); }
  };

  if (!shown) return null;
  const mood = billyMood(billy, { wondering });
  const fresh = () => { reset(); setText(""); setFile(null); setFileError(""); box.current?.focus(); };
  const answered = turns.length > 0 && turns[turns.length - 1].who === "billy";
  return (
    <div id={inline ? undefined : "cx-billy-panel"} className={inline ? "cx-billy-inline" : "cx-billy-panel"} role={inline ? "region" : "dialog"} aria-label="Billy">
      {!inline && (
        <div className="flex items-center gap-3 px-4 pt-3 pb-2">
          <AssistantMark id="billy-panel" size={44} mood={mood} />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Billy</div>
            <div className="text-xs" style={{ color: "var(--iron)" }}>{asking ? "Looking…" : "Ask about your clients, or send a photo or a PDF."}</div>
          </div>
          {turns.length > 0 && (
            <button type="button" onClick={fresh} className="cx-billy-icon" title="New conversation" aria-label="New conversation" disabled={asking}>
              <RotateCcw size={18} aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => setOpen(false)} className="cx-billy-icon" title="Hide — the conversation is kept" aria-label="Hide Billy">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      <div ref={scroller} className="cx-billy-thread" aria-live="polite">
        {/* In Messages, what he is in a bar of his own colour with his face moving beside it (Studio's, Glenn, 9 Nov
            2026: "have his animated icon to the left of the text inside this bar"). */}
        {inline && (
          <div className="cx-billy-intro mt-3 mb-1 flex items-center gap-3 text-sm px-3 py-2 rounded-[10px]" data-billy-intro="">
            <span className="flex-none"><AssistantMark size={44} id="billy-panel" mood={mood} /></span>
            <span className="min-w-0 flex-1">{INTRO}</span>
            {turns.length > 0 && (
              <button type="button" onClick={fresh} className="cx-billy-icon flex-none" title="New conversation" aria-label="New conversation" disabled={asking}>
                <RotateCcw size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {turns.length === 0 && !asking && (
          <p className="text-sm px-1 py-2" style={{ color: "var(--iron)" }}>
            I can tell you about the clients on your list, read what you send me — a food log, a form, a program — and check a lift from a video of one set (the film button). I don&apos;t change your clients or their programs: you do that on their pages.
          </p>
        )}
        {turns.map((t, i) => t.who === "you" ? (
          <div key={i} className="flex flex-col items-end gap-1.5 my-2">
            {t.file && <FileChip file={t.file} />}
            <div className="cx-billy-you">{t.text}</div>
          </div>
        ) : (
          <div key={i} className="cx-billy-says text-sm my-2">
            {t.check ? <LiftCheckAnswer check={t.check} compact /> : <Answer text={t.text} />}
            {t.questionId && <div className="flex justify-end mt-1"><NoHelp questionId={t.questionId} /></div>}
          </div>
        ))}
        {asking && <p className="text-sm my-2" style={{ color: "var(--iron)" }}>Billy is looking…</p>}
      </div>

      <form onSubmit={send} className="px-3 pb-3 pt-2 border-t" style={{ borderColor: "var(--iron-line)" }}>
        {(error || fileError) && <p className="text-sm mb-2" style={{ color: "var(--ember)" }}>{error || fileError}</p>}
        {(file || reading) && (
          <div className="mb-2">
            {reading ? <span className="text-sm" style={{ color: "var(--iron)" }}>Getting it ready…</span>
              : <FileChip file={file} onRemove={() => setFile(null)} />}
          </div>
        )}
        {/* The box as every conversation in Messages has it (Studio's, Glenn, 9 Nov 2026: "change his buttons to look
            like this"): the words, and under them the paperclip and Send. */}
        <div className="cx-msg-box" onClick={() => box.current?.focus()}>
          <input ref={pick} type="file" accept="image/jpeg,image/png,image/gif,image/webp,application/pdf" className="hidden" onChange={choose} />
          <textarea ref={box} rows={1} value={text} onChange={e => setText(e.target.value)} maxLength={4000} aria-label="Ask Billy"
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e); } }}
            placeholder={file ? "What should Billy look for?" : answered ? "Ask something else…" : "Ask Billy…"}
            className="cx-msg-field" />
          <div className="flex items-center justify-end gap-1.5">
            {billy.addCheck && (
              <button type="button" onClick={e => { e.stopPropagation(); setChecking(true); }} className="cx-icon-btn" title="Check a lift from a video"
                aria-label="Check a lift from a video" disabled={asking || reading} data-check-lift="">
                <Film size={18} aria-hidden="true" />
              </button>
            )}
            <button type="button" onClick={e => { e.stopPropagation(); pick.current?.click(); }} className="cx-icon-btn" title="Add a photo or a PDF"
              aria-label="Add a photo or a PDF" disabled={asking || reading}>
              <Paperclip size={18} aria-hidden="true" />
            </button>
            <button type="submit" onClick={e => e.stopPropagation()} aria-keyshortcuts="Enter" className="cx-btn-primary text-sm px-3 py-1.5 inline-flex items-center gap-1"
              disabled={asking || reading || (!text.trim() && !file)}>
              {asking ? <><Loader2 size={14} className="animate-spin" aria-hidden="true" />Asking…</>
                : <>Send{KEYBOARD ? <span className="ml-1 text-[11px] opacity-75" aria-hidden="true">↵</span> : <Send size={14} aria-hidden="true" />}</>}
            </button>
          </div>
        </div>
      </form>
      {checking && (
        <LiftCheckDialog clients={billy.clients || []} onClose={() => setChecking(false)}
          onDone={(check) => {
            const who = (billy.clients || []).find(c => c.id === check.clientId);
            const name = who?.self ? "my" : `${who?.firstName || "their"}'s`;
            billy.addCheck(check, checkWords(check), `Check ${name} ${check.exerciseName} (${LIFTS[check.lift]?.label.toLowerCase()}, filmed ${VIEWS[check.view]?.toLowerCase()}, ${check.numbers?.reps?.length || 0} reps).`);
          }} />
      )}
    </div>
  );
}
