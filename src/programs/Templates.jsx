import React, { useEffect, useState } from "react";
import { BookCopy, Check, History, Link2, Store } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { BusyWords } from "../chrome/BusyWords";
import { LoadingLine } from "../chrome/LoadingLine";
import { fmtDay } from "../lib/date";

/*
 * Program Templates (Glenn, 30-31 Dec 2026): any program saved as a template; a template used for a client as a copy
 * that keeps its link, kept in step or not; the changes to a template offered, checked against what suits the client
 * and what the trainer changed for them; each template's history (who made it, what it came from); and whether it is
 * on the Program Store, which is to come. Studio has no templates of programs (its only templates are a campaign's
 * emails), so these are made in Coach's own parts: DialogShell, the switch of Settings, the marks beside a name.
 */
const muted = { color: "var(--iron)" };
const fail = (setError, onSignedOut) => (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };

/** "you" for the trainer's own name, else the name as it was kept. */
const byWords = (name, me) => (!name ? "someone" : me && name === me ? "you" : name);

/** Save as a template (a client's program) or Save as a new template (a template): its name, then it opens. */
export function SaveTemplate({ program, onClose, onMade, onSignedOut }) {
  const fromTemplate = !!program.template;
  const [name, setName] = useState(fromTemplate ? `${program.name} (copy)` : program.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = (program.clientName || "").split(" ")[0];
  async function save(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const out = await apiRequest("POST", `/programs/${program.id}/template`, { name });
      onMade(out.id, `${name.trim()} saved as a template.`);
    } catch (err) { fail(setError, onSignedOut)(err); setBusy(false); }
  }
  return (
    <DialogShell title={fromTemplate ? "Save as a new template" : "Save as a template"} onClose={onClose} as="form" onSubmit={save}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy || !name.trim()} aria-busy={busy}>{busy ? <BusyWords>Saving…</BusyWords> : "Save the template"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-3" data-save-template="">
        <p className="text-sm" style={muted}>
          {fromTemplate
            ? `A copy of ${program.name} to change as you like. It keeps where it came from: based on ${program.name}.`
            : `A copy of every day and exercise, kept on your Templates tab to use for any client. Sets, reps, rest and a % of a 1RM are kept; a weight in kg or lb is left out, since it was ${first || "the client"}'s. ${first ? `${first}'s` : "This"} program stays as it is.`}
        </p>
        <label className="grid gap-1 text-xs" style={muted}>Name
          <input className="cx-input" value={name} maxLength={120} required onChange={e => setName(e.target.value)} style={{ color: "var(--ink)" }} />
        </label>
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
  );
}

/** A template's history: who made it and when, and what it came from (Glenn, 31 Dec 2026: "it has its origin still"). */
export function TemplateHistory({ p, me }) {
  return (
    <div className="text-sm grid gap-0.5" style={muted} data-template-history="">
      <span>Template · made by {byWords(p.madeBy?.name, me)}, {fmtDay(p.madeAt)}</span>
      {p.basedOn && <span>Based on “{p.basedOn.name}” by {byWords(p.basedOn.by, me)}</span>}
      {p.origin && <span>First made as “{p.origin.name}” by {byWords(p.origin.by, me)}</span>}
      {p.fromProgram && <span>Saved from {p.fromProgram.name}{p.fromProgram.clientName ? `, ${p.fromProgram.clientName}'s program` : ""}</span>}
    </div>
  );
}

/** The Program Store setting (Glenn, 31 Dec 2026: "templates are the programs we can publish to the program store"). */
export function StoreSection({ p, busy, onSet }) {
  const s = p.store || {};
  return (
    <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--iron-line)" }} role="group" aria-label="Program Store" data-store="">
      <span className="text-sm font-semibold mb-1.5 flex items-center gap-1.5"><Store size={15} style={{ color: "var(--accent)" }} aria-hidden="true" /> Program Store</span>
      <button type="button" role="switch" aria-checked={!!s.on} disabled={busy} className="flex items-center gap-2.5 text-sm text-left" onClick={() => onSet(!s.on)} data-store-switch="">
        <span className={`cx-switch${s.on ? " cx-switch-on" : ""}`} aria-hidden="true" />
        <span>Publish on the Program Store</span>
      </button>
      <p className="text-sm mt-2" style={muted}>
        {s.on ? `Published ${fmtDay(s.at)}${s.by ? ` by ${s.by}` : ""}. ` : s.offAt ? `Taken off the store ${fmtDay(s.offAt)}. ` : ""}
        The Program Store is coming. {s.on ? "Your template will be listed there once it opens." : "Publish it, and it will be listed there once it opens."}
      </p>
    </div>
  );
}

/** The clients' programs made from a template. */
export function TemplateUses({ p, onOpen }) {
  const uses = p.usedFor || [];
  return (
    <div className="mt-3 pt-3 border-t text-sm" style={{ borderColor: "var(--iron-line)" }} data-template-uses="">
      <span className="font-medium">Used for: </span>
      {uses.length === 0 ? <span style={muted}>no client yet. Tap Use for a client.</span> : (
        <ul className="grid gap-1 mt-1">
          {uses.map(u => (
            <li key={u.id} className="flex flex-wrap items-baseline gap-x-2">
              <button type="button" className="cx-link" onClick={() => onOpen(u.id)}>{u.clientName}</button>
              <span className="text-xs" style={muted}>{u.name} · {u.sync ? "kept in step" : "a copy"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * A client's program made from a template: the link, always kept (Glenn, 31 Dec 2026: "let's not lose the connection
 * where that program started"), Keep it in step with the template, and, kept in step, the template's changes waiting.
 */
export function TemplateLink({ p, busy, onSync, onSee, onOpenTemplate }) {
  const t = p.fromTemplate;
  return (
    <div className="mt-2 grid gap-1.5" data-template-link="">
      <p className="text-sm flex items-center gap-1.5" style={muted}>
        <Link2 size={14} className="flex-none" aria-hidden="true" />
        <span>From the template {t.live ? <button type="button" className="cx-link" onClick={() => onOpenTemplate(t.id)}>“{t.name}”</button> : <>“{t.name}” (archived)</>}</span>
      </p>
      {!p.frozen && (
        <button type="button" role="switch" aria-checked={!!t.sync} disabled={busy || (!t.live && !t.sync)} className="flex items-center gap-2.5 text-sm text-left" onClick={() => onSync(!t.sync)} data-template-sync="">
          <span className={`cx-switch${t.sync ? " cx-switch-on" : ""}`} aria-hidden="true" />
          <span>Keep it in step with the template</span>
        </button>
      )}
      {t.sync && t.changes > 0 && !p.frozen && (
        <div className="cx-note text-sm px-3 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1" data-template-changed="">
          <span className="inline-flex items-center gap-1.5"><History size={15} style={{ color: "var(--accent)" }} aria-hidden="true" /> The template has changed ({t.changes === 1 ? "1 change" : `${t.changes} changes`}).</span>
          <button type="button" className="cx-link" onClick={onSee} data-see-changes="">See the changes</button>
        </div>
      )}
    </div>
  );
}

/* What each state says, under the change. */
const STATE = {
  fits: null,
  swap: "Coach IQ's swap",
  yours: "You changed this one for them",
  no: "Doesn't suit them",
};

/**
 * See the changes: each change the template made, ticked when it suits the client and the trainer hadn't changed that
 * part for them (Glenn, 31 Dec 2026: "we can offer what has changed (if that exercise, equipment etc is compatible with
 * the client's copied program)"). Bring them in, Not now, or Skip these.
 */
export function TemplateChanges({ p, onClose, onDone, onSignedOut }) {
  const [data, setData] = useState(null);
  const [take, setTake] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = (p.clientName || "").split(" ")[0] || "them";
  useEffect(() => {
    apiRequest("GET", `/programs/${p.id}/template-changes`).then(o => { setData(o); setTake(o.items.filter(i => i.take).map(i => i.key)); })
      .catch(fail(setError, onSignedOut));
  }, [p.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function send(keys) {
    setBusy(true); setError("");
    try {
      const out = await apiRequest("POST", `/programs/${p.id}/template-changes`, { take: keys });
      onDone(out, keys.length ? `${keys.length === 1 ? "1 change" : `${keys.length} changes`} brought in.` : "Changes skipped.");
    } catch (err) { fail(setError, onSignedOut)(err); setBusy(false); }
  }
  const flip = (k) => setTake(t => (t.includes(k) ? t.filter(x => x !== k) : [...t, k]));
  return (
    <DialogShell title={data ? `What changed in ${data.templateName}` : "What changed in the template"} onClose={onClose} wide
      footer={(
        <div className="cx-btn-share">
          <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={busy || !data || take.length === 0} aria-busy={busy} onClick={() => send(take)} data-bring-in="">
            {busy ? <BusyWords>Bringing them in…</BusyWords> : take.length === 1 ? "Bring it in" : take.length ? `Bring in ${take.length}` : "Bring them in"}
          </button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Not now</button>
        </div>
      )}>
      {!data ? (error ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p> : <LoadingLine />) : (
        <div className="grid gap-3" data-template-changes="">
          <p className="text-sm" style={muted}>
            Ticked are the ones that suit {first} and that you haven&apos;t changed for them. Coach IQ checked each against {first}&apos;s place, limitations and level.
          </p>
          {data.items.length === 0 ? <p className="text-sm">Nothing has changed since {first}&apos;s program last matched it.</p> : (
            <ul className="grid">
              {data.items.map(i => (
                <li key={i.key} className="py-2 border-b" style={{ borderColor: "var(--iron-line)" }}>
                  <label className={`flex items-start gap-3 ${i.state === "no" ? "" : "cursor-pointer"}`}>
                    <input type="checkbox" className="cx-tick flex-none mt-0.5" checked={take.includes(i.key)} disabled={i.state === "no"} onChange={() => flip(i.key)} data-change={i.state} />
                    <span className="grid gap-0.5 min-w-0">
                      <span className="text-sm font-medium cx-wrap">{i.text}</span>
                      {(STATE[i.state] || i.why) && (
                        <span className="text-xs" style={{ color: i.state === "no" ? "var(--ember)" : "var(--iron)" }}>
                          {[STATE[i.state] && (i.state === "swap" && i.swapName ? `${STATE[i.state]}: ${i.swapName}` : STATE[i.state]), i.why].filter(Boolean).join(" · ")}
                          {i.state === "yours" && ". Tick it to take the template's instead."}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="cx-link text-sm justify-self-start" disabled={busy} onClick={() => send([])} data-skip-changes="">
            <Check size={14} aria-hidden="true" /> Skip these: keep {first}&apos;s program as it is
          </button>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </div>
      )}
    </DialogShell>
  );
}

export const TemplateIcon = BookCopy;
