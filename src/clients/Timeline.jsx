import React, { useCallback, useEffect, useState } from "react";
import { CalendarCheck, CalendarX, ClipboardList, NotebookPen, Ruler, Camera, Timer, ShieldAlert, UserPlus, RefreshCw, Film, ChevronRight } from "lucide-react";
import { apiRequest } from "../lib/api";
import { todayIso } from "../lib/date";
import { shownText, measureOf } from "../lib/measures";
import { TESTS, titleOf, describe } from "../lib/fitness-tests";
import { longDate } from "./format";
import { timeWords } from "../lib/client-next";
import { LoadingLine, EmptyState } from "../chrome/LoadingLine";
import { LiftCheckView } from "../billy/LiftCheck";

/*
 * A client's Timeline: everything that happened with them, newest first, in
 * one list. Studio's Timeline tab on a client's record (its ClientHistory;
 * Glenn, 29 Oct 2026 there), brought to Coach in Phase 3 (Glenn, 25 Dec
 * 2026: "Timeline tab"), with Coach's own things in it: programs, sessions
 * logged, measurements, progress photos, fitness tests and limitations, and
 * their sessions with this trainer from Trainability's schedule. Grouped by
 * month, each line a day, what it was, and who did it when it wasn't you.
 */
const KINDS = {
  session: { icon: CalendarCheck },
  program: { icon: ClipboardList },
  log: { icon: NotebookPen },
  measurements: { icon: Ruler },
  photos: { icon: Camera },
  test: { icon: Timer },
  limitation: { icon: ShieldAlert },
  joined: { icon: UserPlus },
  liftCheck: { icon: Film },
};

/* Every line has a second line saying what it was about (Glenn, 1 Jan 2027: "Can we always have an explanation on what
   each row is about? Like the 1 RM rows doesn't give me any info on what exercise or even what the 1 rm is"): a test
   is named with what it was of (the Tests tab's titleOf) and its result as the Tests tab writes it (describe). */
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
function testWords(i, units) {
  if (!i.result) return { title: TESTS[i.test]?.label || "Fitness test", line: "A fitness test" };
  try {
    const d = describe(i.result, units);
    return { title: titleOf(i.result), line: [d.text, d.rating, d.detail].filter(Boolean).join(" · ") };
  } catch { return { title: titleOf(i.result) || TESTS[i.test]?.label || "Fitness test", line: "A fitness test" }; }
}
function words(i, units, self) {
  switch (i.kind) {
    case "session": {
      const t = timeWords(i.start);
      const what = i.assessment ? "Assessment" : "Session";
      if (i.status === "cancelled") return { title: `${what} cancelled`, line: t, quiet: true, icon: CalendarX };
      return { title: i.status === "trained" ? `${what} trained` : i.status === "today" ? `${what} today` : `${what} booked`, line: t };
    }
    case "program": return { title: `Program started: ${i.name}`, line: [i.goalLabel, i.days ? plural(i.days, "day") : "", i.putAway ? "Archived" : ""].filter(Boolean).join(" · ") || "A new program" };
    case "log": return { title: i.by === "client" ? (self ? "You logged a session" : "They logged a session") : "Session logged", line: [i.programName, i.dayName].filter(Boolean).join(" · ") || "A workout logged" };
    case "measurements": return { title: "Measurements taken", line: [i.weightKg != null ? `Weight ${shownText(measureOf("weight"), i.weightKg, units)}` : "", i.others ? `${plural(i.others, i.weightKg != null ? "other measurement" : "measurement")}` : ""].filter(Boolean).join(" · ") || "A note only" };
    case "photos": return { title: "Progress photos taken", line: i.count ? plural(i.count, "photo") : "Progress photos" };
    case "test": return testWords(i, units);
    case "limitation": return { title: "Limitation written", line: i.text };
    case "joined": return self ? { title: "Your own training began", line: "The record for your own training was made" } : { title: "Became your client", line: "Added to your clients" };
    case "liftCheck": return { title: `Lift checked by Billy: ${i.name}`, line: i.fixes ? `${i.fixes} ${i.fixes === 1 ? "thing" : "things"} to fix` : "Nothing to fix" };
    default: return { title: i.kind, line: "" };
  }
}

const monthOf = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });

export function Timeline({ client, onSignedOut, me }) {
  const [data, setData] = useState(undefined);
  const [error, setError] = useState("");
  /* A lift check opened from its line (billy/LiftCheck.jsx). */
  const [check, setCheck] = useState(null);
  const openCheck = (id) => apiRequest("GET", `/clients/${encodeURIComponent(client.id)}/lift-checks`)
    .then(o => setCheck((o.checks || []).find(c => c.id === id) || null))
    .catch(err => { if (err.status === 401) onSignedOut?.(); });
  const load = useCallback(() => {
    setError("");
    apiRequest("GET", `/clients/${encodeURIComponent(client.id)}/timeline?date=${todayIso()}`)
      .then(setData)
      .catch((err) => {
        if (err.status === 401) return onSignedOut?.();
        setError(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : "Their timeline couldn't be loaded. Try again in a minute.");
      });
  }, [client.id, onSignedOut]);
  useEffect(() => { load(); }, [load]);
  if (error) {
    return (
      <div className="text-center py-4">
        <p className="text-sm" style={{ color: "var(--ember)" }}>{error}</p>
        <button type="button" onClick={() => { setData(undefined); load(); }} className="cx-btn-row mt-3"><RefreshCw size={16} aria-hidden="true" /> Try again</button>
      </div>
    );
  }
  if (data === undefined) return <LoadingLine className="py-4 justify-center">Loading their timeline…</LoadingLine>;
  if (!data.items.length) return <EmptyState>Nothing yet. Sessions, programs, measurements and tests show here as they happen.</EmptyState>;
  const months = [];
  for (const i of data.items) {
    const m = monthOf(i.when);
    if (!months.length || months[months.length - 1].m !== m) months.push({ m, items: [] });
    months[months.length - 1].items.push(i);
  }
  return (
    <div className="grid gap-5" data-timeline="">
      {months.map(({ m, items }) => (
        <section key={m}>
          <h3 className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--iron)" }}>{m}</h3>
          <ol>
            {items.map((i, n) => {
              const w = words(i, data.units, !!client.self);
              const Icon = w.icon || KINDS[i.kind]?.icon || CalendarCheck;
              const by = i.by && i.by !== "client" && me && i.by !== me ? i.by : null;
              const body = (
                <>
                  <Icon size={18} className="flex-none mt-0.5" style={{ color: w.quiet ? "var(--iron)" : "var(--accent)" }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium" style={w.quiet ? { color: "var(--iron)", textDecoration: "line-through" } : undefined}>{w.title}</div>
                    {(w.line || by) && <div className="text-xs break-words" style={{ color: "var(--iron)" }}>{[w.line, by && `by ${by}`].filter(Boolean).join(" · ")}</div>}
                  </div>
                  <div className="text-xs flex-none tabular-nums" style={{ color: "var(--iron)" }}>{longDate(i.when)}</div>
                  {i.kind === "liftCheck" && <ChevronRight size={16} className="flex-none mt-0.5" style={{ color: "var(--iron)" }} aria-hidden="true" />}
                </>
              );
              return (
                <li key={`${i.kind}-${i.when}-${n}`} className="border-t first:border-t-0" style={{ borderColor: "var(--iron-line)" }}>
                  {i.kind === "liftCheck"
                    ? <button type="button" className="w-full text-left flex items-start gap-3 py-2" onClick={() => openCheck(i.id)} data-lift-check-line="">{body}</button>
                    : <div className="flex items-start gap-3 py-2">{body}</div>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {check && <LiftCheckView check={check} onSignedOut={onSignedOut} onClose={() => setCheck(null)} onDeleted={() => { setCheck(null); load(); }} />}
      {!data.schedule && !String(client.id).startsWith("cli") && (
        <p className="text-xs" style={{ color: "var(--iron)" }}>Sessions from Trainability's schedule couldn't be read just now, so they aren't here.</p>
      )}
    </div>
  );
}
