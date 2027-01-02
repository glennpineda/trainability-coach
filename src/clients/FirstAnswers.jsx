import React, { useEffect, useState } from "react";
import { ClipboardList, AlertTriangle } from "lucide-react";
import { apiRequest } from "../lib/api";
import { longDate } from "./format";
import { yesOf, yesWords, whereWords } from "../lib/first-questions";

/**
 * A client's first questions on their record (src/lib/first-questions.js; Ideas scout, 2 Jan 2027, idea 4): Send the
 * questions, then their answers, each with its own button, since nothing fills anything by itself: Set as goal, Add to
 * limitations, Use in a program. A yes on the health questions is Studio's (its HealthAnswers.jsx): an amber line with
 * the questions, and Noted, which takes it off At a glance once you've talked; the answers stay.
 */
const muted = { color: "var(--iron)" };

export function FirstAnswers({ client: c, onSignedOut, onSetGoal, onAddLimitation, onUseInProgram }) {
  const [q, setQ] = useState(undefined);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const first = c.firstName || "them";
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/clients/${c.id}/first-questions`).then(r => { if (alive) setQ(r.questions); })
      .catch(err => { if (alive && err.status === 401) onSignedOut?.(); if (alive) setQ(null); });
    return () => { alive = false; };
  }, [c.id, onSignedOut]);
  if (q === undefined) return null;

  const act = async (key, method, path, body) => {
    setBusy(key); setError("");
    try { const out = await apiRequest(method, path, body); if ("questions" in out) setQ(out.questions); return out; }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.status ? err.message : "No connection. Try again when it's back."); return null; }
    finally { setBusy(""); }
  };
  const send = () => act("send", "POST", `/clients/${c.id}/first-questions`);
  const a = q?.answers;
  const yes = a ? yesOf(a) : [];
  const row = (label, value, button, extra) => (
    <div className="rounded-lg p-2.5 text-sm grid gap-1.5" style={{ background: "var(--ghost-fill)" }} {...extra}>
      <span className="text-xs font-medium" style={muted}>{label}</span>
      <span className="cx-wrap" style={{ color: "var(--ink)" }}>{value}</span>
      {button}
    </div>
  );
  const quiet = (words, onClick, extra) => <button type="button" className="cx-link text-sm justify-self-start" onClick={onClick} {...extra}>{words}</button>;

  return (
    <div className="sm:col-span-2 mt-2 pt-3 border-t grid gap-2" style={{ borderColor: "var(--iron-line)" }} data-first-answers="">
      <div className="flex items-center gap-2">
        <ClipboardList size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <span className="text-sm font-semibold">First questions</span>
      </div>
      {!q ? (
        <div className="grid gap-2">
          <p className="text-sm" style={muted}>Before they start: their goal, days a week, where they train and with what, injuries, and the health questions (PAR-Q), answered on their own page.</p>
          <button type="button" className="cx-btn-quiet px-4 py-2 text-sm justify-self-start" onClick={send} disabled={!!busy} aria-busy={busy === "send"} data-first-send-questions="">
            {busy === "send" ? "Sending…" : "Send the questions"}
          </button>
        </div>
      ) : !q.answeredAt ? (
        <div className="grid gap-2" data-first-waiting="">
          <p className="text-sm" style={muted}>Sent {longDate(q.askedAt.slice(0, 10), true)}. Waiting for {first}'s answers: they're at the top of their page, and a message told them.</p>
          {quiet(busy === "back" ? "Taking back…" : "Take them back", () => act("back", "DELETE", `/clients/${c.id}/first-questions`), { "data-first-take-back": "" })}
        </div>
      ) : (
        <div className="grid gap-2" data-first-answered="">
          <p className="text-xs" style={muted}>Answered {longDate(q.answeredAt.slice(0, 10), true)}.</p>
          {yes.length > 0 && (
            <div className="cx-note cx-note-amber text-sm px-3 py-2.5 grid gap-2" data-first-yes="">
              <span className="font-medium flex items-center gap-1.5"><AlertTriangle size={15} aria-hidden="true" /> {yesWords(yes.length)}</span>
              <ul className="list-disc pl-5 grid gap-1">{yes.map(x => <li key={x}>{x}</li>)}</ul>
              {q.notedAt ? <span className="text-xs">Noted by {q.notedBy || "their trainer"}, {longDate(q.notedAt.slice(0, 10), true)}.</span> : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" onClick={() => act("noted", "POST", `/clients/${c.id}/first-questions/noted`)} disabled={!!busy} aria-busy={busy === "noted"} data-first-noted="">
                    {busy === "noted" ? "Saving…" : "Noted"}
                  </button>
                  <span className="text-xs">Takes it off At a glance once you've talked with {first}.</span>
                </div>
              )}
            </div>
          )}
          {a.goal && row("Their goal", a.goal, quiet("Set as goal", () => onSetGoal(a.goal), { "data-first-set-goal": "" }))}
          {(a.days || a.where.length > 0 || a.equipment) && row("Their week", [a.days ? `${a.days} ${a.days === 1 ? "day" : "days"} a week` : "", whereWords(a.where), a.equipment].filter(Boolean).join(" · "),
            quiet("Use in a program", () => onUseInProgram(a), { "data-first-use": "" }))}
          {a.injuries && row("Injuries", a.injuries, added ? <span className="text-xs" style={{ color: "var(--moss-text, var(--accent))" }}>Added to limitations.</span>
            : quiet(busy === "lim" ? "Adding…" : "Add to limitations", async () => {
              setBusy("lim"); setError("");
              try { await apiRequest("POST", `/clients/${c.id}/limitations`, { text: a.injuries.slice(0, 300) }); setAdded(true); onAddLimitation?.(); }
              catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't save."); }
              finally { setBusy(""); }
            }, { "data-first-add-limitation": "" }))}
          {row("Health questions", !a.parq ? "Skipped." : yes.length ? `Yes to ${yes.length} of ${a.parq.length}.` : `No to all ${a.parq.length}.`)}
          {quiet(busy === "send" ? "Sending…" : "Send them again", send, { "data-first-send-again": "" })}
        </div>
      )}
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
    </div>
  );
}
