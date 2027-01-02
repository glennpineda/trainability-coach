import React, { useEffect, useState } from "react";
import { ChartLine, ChevronDown, ClipboardCheck, ClipboardList, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { ProgramMarks } from "../programs/ProgramMarks";
import { apiRequest } from "../lib/api";
import { LoadingLine, EmptyState } from "../chrome/LoadingLine";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { LogSession, SessionSummary } from "../programs/LogSession";
import { entryText, doneLine, setsDone, doneExerciseId, doneExerciseName, changeText, painText, detailsWords, EFFORT, READINESS } from "../lib/workout-log";
import { Trend } from "./Trend";
import { Progress } from "./Progress";
import { ClientGoal } from "./Goal";
import { Lifting } from "./Lifting";

/*
 * Each lift's heaviest set over its logged sessions (Glenn, 19 Oct 2026: "A
 * chart for each lift"), like the measurement charts: one point a day, in
 * the trainer's units; only lifts with a weight on two days or more.
 */
function liftCharts(sessions, units) {
  const byLift = new Map();
  for (const log of [...sessions].reverse()) {
    for (const e of log.entries) {
      const top = Math.max(0, ...setsDone(e).map(x => x.weightKg || 0));
      if (!top) continue;
      const kg = units === "metric" ? 1 : 2.20462262;
      const value = units === "metric" ? Math.round(top * 2) / 2 : Math.round(top * kg);
      /* Under the lift the sets were done on, when it was swapped for another;
         a name from a Studio session Coach couldn't match isn't charted. */
      const id = doneExerciseId(e);
      if (!id) continue;
      if (!byLift.has(id)) byLift.set(id, { key: id, label: doneExerciseName(e), points: new Map() });
      const pts = byLift.get(id).points;
      pts.set(log.doneOn, Math.max(pts.get(log.doneOn) || 0, value));
    }
  }
  return [...byLift.values()].map(l => ({ ...l, points: [...l.points].sort().map(([date, value]) => ({ date, value })) })).filter(l => l.points.length >= 2);
}

function LiftProgress({ sessions, units }) {
  const options = liftCharts(sessions, units);
  const [key, setKey] = useState(options[0]?.key);
  const c = options.find(o => o.key === key) || options[0];
  if (!c) return <p className="text-sm mt-2" style={{ color: "var(--iron)" }}>A chart needs a lift logged with a weight on two days or more.</p>;
  const unit = units === "metric" ? "kg" : "lb";
  return (
    <div className="mt-2 mb-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which lift to chart">
        {options.map(o => (
          <button key={o.key} type="button" aria-pressed={o.key === c.key} onClick={() => setKey(o.key)}
            className="cx-chip text-xs px-2.5 py-1 rounded-full border"
            style={o.key === c.key ? { background: "var(--fill-cerulean)", color: "#fff", borderColor: "var(--fill-cerulean)" } : { background: "var(--chalk)", color: "var(--ink)", borderColor: "var(--iron-line)" }}>{o.label}</button>
        ))}
      </div>
      <Trend series={[{ name: c.label, points: c.points }]} format={(v) => `${v} ${unit}`} label={`${c.label}, heaviest set over time`} />
      <p className="text-xs mt-1" style={{ color: "var(--iron)" }}>The heaviest set of each session it was logged in.</p>
    </div>
  );
}

const dayText = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

/* How they came in, how hard it was, how it went and how long it took (the fuller log, phase 1). */
function SessionDetails({ details }) {
  const w = detailsWords(details);
  const lines = [
    w.cameIn && ["Came in", READINESS.filter(([k]) => details.readiness?.[k]).map(([k, label]) => `${label} ${details.readiness[k]}/5`).join(" · ")],
    details?.effort && ["Effort", `${details.effort} out of 10, ${EFFORT[details.effort].toLowerCase()}`],
    w.felt && ["For them", w.felt],
    w.took && ["Took", w.took],
  ].filter(Boolean);
  if (!lines.length) return null;
  return (
    <dl className="grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-0.5 text-xs mt-2" style={{ color: "var(--iron)" }}>
      {lines.map(([k, v]) => <React.Fragment key={k}><dt className="font-medium">{k}</dt><dd className="cx-wrap">{v}</dd></React.Fragment>)}
    </dl>
  );
}

/*
 * Their logged sessions (Run 1, I-14), newest first, by any of their
 * trainers: the day, the program's day, who logged it and how much was
 * done; opened, each exercise as it went and the notes. The trainer who
 * logged one may change or delete it.
 */
function Sessions({ client, data, setData, loadError, onSignedOut }) {
  const [open, setOpen] = useState(null);
  const [changing, setChanging] = useState(null);   // { log, program, day }
  const [deleting, setDeleting] = useState(null);
  const [seeing, setSeeing] = useState(null);   // { log, day }
  const [chart, setChart] = useState(false);
  const [busy, setBusy] = useState(false);
  const [own, setError] = useState("");
  const error = own || loadError;
  const fail = (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };
  const change = async (log) => {
    setError("");
    try {
      const program = await apiRequest("GET", `/programs/${log.programId}`);
      const day = program.days.find(d => d.id === log.dayId);
      if (!day) throw new Error("That day is no longer in the program, so this session can't be changed.");
      setChanging({ log, program, day });
    } catch (err) { fail(err); }
  };
  /* The Workout done summary of a logged session, as the client opens it from Your sessions on /me (Glenn, 31 Dec
     2026: "Yes, add the summary to the client's record"). The program's day gives the numbers and the planned minutes;
     one deleted since, or not readable, leaves those out and shows the rest. */
  const see = async (log) => {
    setError("");
    let day = null;
    try { day = (await apiRequest("GET", `/programs/${log.programId}`)).days.find(d => d.id === log.dayId) || null; }
    catch (err) { if (err.status === 401) return onSignedOut?.(); }
    setSeeing({ log, day });
  };
  const muted = { color: "var(--iron)" };
  const units = data?.units || "imperial";
  if (!data) return error ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p> : <LoadingLine />;
  return (
    <>
      {error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {data.numbersMissing && <p className="text-xs mb-2" style={muted}>The numbers from their Studio sessions couldn't be read just now.</p>}
      {data.sessions.length > 1 && (
        <button type="button" className="cx-link text-sm mb-1" aria-expanded={chart} onClick={() => setChart(c => !c)}>
          <ChartLine size={14} aria-hidden="true" /> {chart ? "Hide the heaviest sets" : "Show each lift's heaviest set"}
        </button>
      )}
      {chart && <LiftProgress sessions={data.sessions} units={units} />}
      {data.sessions.length === 0 ? (
        <p className="text-sm" style={muted}>None logged yet. Open a program and tap <strong>Log this session</strong> on a day.</p>
      ) : (
        <ul className="grid gap-2">
          {data.sessions.map(log => {
            const isOpen = open === log.id;
            return (
              /* Studio's FoldGroup: 10px, the faint edge, the card's own white. */
              <li key={log.id} className="rounded-[10px] border px-3 py-2.5 text-sm" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }}>
                <button type="button" className="w-full text-left flex items-start gap-2.5" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : log.id)}>
                  <ClipboardCheck size={18} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[15px]">{dayText(log.doneOn)}</span>
                    <span className="block text-xs" style={muted}>
                      {log.fromSessions ? <>{log.entries.length === 1 ? "1 exercise" : `${log.entries.length} exercises`} · from sessions</> : <>
                        {log.programName}, {log.dayName} · {doneLine(log)}{log.details?.effort ? ` · effort ${log.details.effort}/10` : ""}
                        {log.entries.some(e => e.pain) ? " · pain" : ""} · {client.self ? (log.byClient ? "logged by you on your page" : "logged by you") : log.byClient ? `logged by ${log.loggedBy.split(" ")[0]} on their page` : `logged by ${log.mine ? "you" : log.loggedBy}`}
                      </>}
                    </span>
                  </span>
                  <ChevronDown size={16} className="flex-none mt-1" style={{ ...muted, transform: isOpen ? "rotate(180deg)" : undefined }} aria-hidden="true" />
                </button>
                {isOpen && (
                  <div className="mt-2 ml-7">
                    {log.details?.marked && <p className="text-xs mb-1" style={muted}>Marked as done. Nothing was written about the exercises.</p>}
                    <ul className="grid gap-1">
                      {!log.details?.marked && log.entries.map(e => (
                        <li key={e.peId}>
                          <span className="font-medium" style={e.done ? undefined : muted}>{e.name}</span>
                          <span style={muted}> · {entryText(e, log.units || units)}</span>
                          {e.done && e.change && <span className="block text-xs" style={{ color: "#B7791F" }}>{changeText(e)}</span>}
                          {e.pain && <span className="block text-xs" style={{ color: "var(--ember)" }}>{painText(e)}</span>}
                          {e.note && <span className="block text-xs cx-wrap" style={muted}>{e.note}</span>}
                        </li>
                      ))}
                    </ul>
                    <SessionDetails details={log.details} />
                    {log.note && <p className="text-xs mt-2 cx-wrap" style={muted}>{log.note}</p>}
                    {log.fromSessions && <p className="text-xs mt-2" style={muted}>Written down on their Studio session. Read only here.</p>}
                    {(!log.fromSessions || log.mine) && (
                      <div className="flex gap-2 mt-2">
                        {!log.fromSessions && <button type="button" className="cx-btn-row" data-session-summary onClick={() => see(log)}><ListChecks size={14} aria-hidden="true" /> Summary</button>}
                        {log.mine && <button type="button" className="cx-btn-row" onClick={() => change(log)}><Pencil size={14} aria-hidden="true" /> Change</button>}
                        {/* Your own record: every session on it is yours, logged here or on your page (Glenn, 2 Jan 2027). */}
                        {(log.mine || (client.self && !log.fromSessions)) && <button type="button" className="cx-icon-btn" aria-label="Delete this session" title="Delete" onClick={() => setDeleting(log)}><Trash2 size={15} aria-hidden="true" /></button>}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {seeing && (
        <SessionSummary log={seeing.log} day={seeing.day} units={seeing.log.units || units} clientId={client.id}
          who={client.self ? "" : [client.firstName, client.lastName].filter(Boolean).join(" ")}
          logs={data.sessions.filter(l => !l.fromSessions)} onClose={() => setSeeing(null)} />
      )}
      {changing && (
        <LogSession program={changing.program} day={changing.day} existing={changing.log} units={units} onClose={() => setChanging(null)}
          onSaved={(d) => { setData(d); setChanging(null); }} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete this session?" yes="Delete" no="Keep it" busy={busy}
          onYes={async () => {
            setBusy(true);
            try { setData(await apiRequest("DELETE", `/sessions/${deleting.id}`)); setDeleting(null); } catch (err) { fail(err); setDeleting(null); } finally { setBusy(false); }
          }}
          onNo={() => setDeleting(null)}>
          {dayText(deleting.doneOn)}, {deleting.dayName}. Its trainers will no longer see it, and a 1RM worked out from it goes too.
        </ConfirmDialog>
      )}
    </>
  );
}

/*
 * A client's programs, on their page (Run 1, U-9; Glenn, 19 Oct 2026: "Fifth
 * tab: Programs"): the trainer's programs for them, newest change first, each
 * opening in the designer, and New program for them, which starts Programs'
 * new-program steps with the client already chosen. Put-away ones are left
 * on the Programs page.
 */
export function ClientPrograms({ client, goalStart = null, onOpenProgram, onNewProgram, onSignedOut }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  /* Their logged sessions and progress, read once for both (the Progress card and Logged sessions). */
  const [sessions, setSessions] = useState(null);
  const [sessionsError, setSessionsError] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", `/clients/${client.id}/sessions`).then(d => { if (alive) setSessions(d); })
      .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); else setSessionsError(err.message || "Their sessions couldn't be loaded. Try again in a minute."); });
    return () => { alive = false; };
  }, [client.id, onSignedOut]);
  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/programs")
      .then(d => { if (alive) setList((d.programs || []).filter(p => p.clientId === client.id).sort((a, b) => (b.current ? 1 : 0) - (a.current ? 1 : 0))); })
      .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); else setError("Their programs couldn't be loaded. Try again in a minute."); });
    return () => { alive = false; };
  }, [client.id, onSignedOut]);
  const muted = { color: "var(--iron)" };
  return (
    <div>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {/* Their goal with a date, first (Studio's prompt of 1 Jan 2027, Goal.jsx): the trainer's editor and the look-back. */}
      <ClientGoal client={client} start={goalStart} onSignedOut={onSignedOut} />
      {/* Progress towards their goal, at the top (Glenn, 26 Dec 2026: "Progress card on client"). */}
      {sessions?.progress && <div className="mb-4"><Progress progress={sessions.progress} units={sessions.units} /></div>}
      {/* The last six months' lifting, as the client sees it on their page (Lifting.jsx). */}
      {sessions?.lifting && <div className="mb-4"><Lifting lifting={sessions.lifting} units={sessions.units} self={!!client?.self} /></div>}
      {!list ? (!error && <LoadingLine />) : list.length === 0 ? (
        <EmptyState>No programs for {client.firstName || "them"} yet.</EmptyState>
      ) : (
        <ul className="grid gap-2">
          {list.map(p => (
            <li key={p.id}>
              <button type="button" className="w-full text-left rounded-lg p-3 flex items-start gap-3" style={{ background: "var(--ghost-fill)" }} onClick={() => onOpenProgram(p.id)}>
                <ClipboardList size={18} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-medium text-sm">{p.name}</span><ProgramMarks p={p} who={client.self ? "you" : client.firstName || "them"} /></span>
                  <span className="block text-xs" style={muted}>{p.kindLabel || p.goalLabel} · {p.days} {p.days === 1 ? "day" : "days"}, {p.exercises} {p.exercises === 1 ? "exercise" : "exercises"}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {onNewProgram && !client.archived && (
        <button type="button" className="cx-btn-quiet w-full mt-3 py-2 text-sm" onClick={() => onNewProgram(client)}>
          <Plus size={14} className="inline" aria-hidden="true" /> New program for {client.firstName || "them"}
        </button>
      )}
      {/* Studio's GroupHead: sentence case, 15px semibold, in ink. */}
      <h3 className="text-[15px] font-semibold mt-6 mb-2" style={{ color: "var(--ink)" }}>Logged sessions</h3>
      <Sessions client={client} data={sessions} setData={setSessions} loadError={sessionsError} onSignedOut={onSignedOut} />
    </div>
  );
}
