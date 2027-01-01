import React, { useEffect, useState } from "react";
import { DialogShell } from "../chrome/DialogShell";
import { apiRequest } from "../lib/api";

/* Where a change came from, as History says it (server/program-history.js `source`). */
const FROM = { client: "asked for by the client", "coach-iq": "Coach IQ", summary: "from the workout's time", template: "from the template" };
const dayOf = (iso) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/**
 * A program's History (Glenn, 1 Jan 2027: "keep all the history of the program, changes in planned time ..., changes in
 * exercises and any of the planned reps/sets/time ... and why it was changed"): every change, newest first, by day, in
 * words, with who made it, where it came from and the Why written with it.
 */
export function ProgramHistory({ programId, name, onClose, onSignedOut }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/programs/${programId}/history`).then(d => alive && setList(d.history || [])).catch(err => {
      if (!alive) return;
      if (err.status === 401) onSignedOut?.(); else setError(err.message);
    });
    return () => { alive = false; };
  }, [programId, onSignedOut]);
  /* Changes made together for one reason (Take off 4 sets on the summary) are one card. */
  const days = [];
  for (const h of list || []) {
    const d = dayOf(h.at);
    if (!days.length || days[days.length - 1].day !== d) days.push({ day: d, items: [] });
    const items = days[days.length - 1].items, last = items[items.length - 1];
    if (last && h.why && last.why === h.why && last.source === h.source && last.by === h.by && Math.abs(new Date(last.at) - new Date(h.at)) < 60000) last.whats.push(h.what);
    else items.push({ ...h, whats: [h.what] });
  }
  return (
    <DialogShell title={`History of ${name}`} onClose={onClose}
      footer={<button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onClose}>Close</button>}>
      {error ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>
        : !list ? <p className="text-sm" style={{ color: "var(--iron)" }}>One moment…</p>
        : !list.length ? (
          <p className="text-sm" style={{ color: "var(--iron)" }} data-history-empty="">
            No changes yet. From now on, each change to this program is kept here: what changed, who changed it and when, and why if it says.
          </p>
        ) : (
          <div className="grid gap-4" data-program-history="">
            {days.map(g => (
              <section key={g.day} className="grid gap-2">
                <h3 className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--iron)" }}>{g.day}</h3>
                <ul className="grid gap-2">
                  {g.items.map(h => (
                    <li key={h.id} className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }} data-history-item={h.source}>
                      {h.whats.map((w, i) => <p key={i} className="text-sm" style={{ color: "var(--ink)" }}>{w}</p>)}
                      {h.why && <p className="text-sm mt-0.5" style={{ color: "var(--ink)", opacity: 0.8 }}><span style={{ color: "var(--iron)" }}>Why: </span>{h.why}</p>}
                      <p className="text-xs mt-1" style={{ color: "var(--iron)" }}>
                        {[h.by || null, FROM[h.source] || null, timeOf(h.at)].filter(Boolean).join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
    </DialogShell>
  );
}
