import React, { useEffect, useState } from "react";
import { convertText } from "../lib/units";
import { weightText } from "../lib/one-rm";
import { Printer, Send } from "lucide-react";
import { DialogShell } from "../chrome/DialogShell";
import { apiRequest } from "../lib/api";
import { useUnits } from "../hooks/useUnits";
import { labelsFor } from "./Designer";
import { techniqueText } from "../lib/techniques";
import { BodyMap, scaleOf } from "./BodyMap";
import { PrintMeasurements } from "../clients/PrintMeasurements";
import { PrintTest } from "../clients/PrintTest";
import { PrintPhotos } from "../clients/PrintPhotos";
import { PrintReport } from "../clients/PrintReport";

/**
 * A program printed for the client (Glenn, 17 Oct 2026: "Printable for the
 * client"), at /print/program/<id>, opened from the designer in its own tab:
 * the program's name, who it is for, then each day's exercises in the
 * trainer's names for them, with whatever the trainer filled in, in their
 * units. Only the columns something was written in are printed. Nothing of
 * Coach IQ's check goes on it: that is for the trainer.
 *
 * Written for the client, not the trainer (Run 1, U-18; Glenn, 19 Oct 2026:
 * "For the client"): a load worked out from a 1RM is the weight to lift
 * ("155 lb", not "75% (155 lb)"), a day with nothing in it is left out, the
 * muscle drawing is told in plain words, and the trainer's name is at the top.
 */
const clientLoad = (e, units) => (e.loadKg ? weightText(e.loadKg, units) : convertText(e.load, units));
/* `sent`, instead of `id`: a program as it was sent in a message, the copy
   kept with it (server/messages.js), in the units it was sent in. */
export function PrintProgram({ id, sent }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [ownUnits] = useUnits();
  /* Who is printing it: their trainer, whose name goes at the top. */
  const [trainer, setTrainer] = useState("");
  useEffect(() => { apiRequest("GET", "/auth/me").then(d => setTrainer(d?.user?.name || "")).catch(() => {}); }, []);
  useEffect(() => {
    if (sent) {
      apiRequest("GET", `/attachments/${sent}`)
        /* Measurements sent in a message print as their own sheet. */
        /* A picture or a video has no printed page: it showed one for nobody,
           dated "Invalid Date" (Run 1, D-16). */
        .then(a => (a.kind === "measurements" ? setP({ measurements: a.measurements }) : a.kind === "test" ? setP({ test: a.test }) : a.kind === "photos" ? setP({ photos: a.photos }) : a.kind === "report" ? setP({ report: a.report })
          : a.kind !== "program" ? setError("Only a program, measurements, a fitness test, progress photos or a progress report can be printed. Open this one in Messages.") : setP({ ...a.program, days: (a.program?.days || []).map((d, i) => ({ ...d, id: i, exercises: d.exercises.map((e, j) => ({ ...e, id: j })) })) })))
        .catch(err => setError(err.status === 404 ? "That isn't something you sent." : err.message));
      return;
    }
    apiRequest("GET", `/programs/${id}`).then(setP).catch(err => setError(err.status === 404 ? "That program isn't one of yours." : err.message));
  }, [id, sent]);
  const units = (sent && p?.units) || ownUnits;
  useEffect(() => { if (p) document.title = p.measurements ? `Measurements · ${p.measurements.clientName}` : p.test ? `Fitness test · ${p.test.clientName}` : p.photos ? `Progress photos · ${p.photos.clientName}` : p.report ? `Progress report · ${p.report.clientName}` : `${p.name} · ${p.clientName}`; }, [p]);

  if (!p) return <div className="cx-print p-8 text-sm">{error || "Loading…"}</div>;
  if (p.measurements) return <PrintMeasurements data={p.measurements} />;
  if (p.test) return <PrintTest data={p.test} />;
  if (p.photos) return <PrintPhotos data={p.photos} />;
  if (p.report) return <PrintReport data={p.report} />;
  return (
    <div className="cx-print mx-auto max-w-3xl p-6 sm:p-10" style={{ background: "#fff", color: "#172A3A", minHeight: "100dvh" }}>
      <div className="cx-noprint flex items-center justify-between gap-3 mb-6">
        <span className="text-sm" style={{ color: "#5b6b78" }}>This page is for {p.clientName}. Print it, or save it as a PDF.</span>
        <button type="button" className="cx-btn-primary px-5 py-2 text-sm inline-flex items-center gap-2" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> Print
        </button>
      </div>
      <ProgramSheet p={p} trainer={trainer} units={units} />
    </div>
  );
}

/**
 * Printing from the designer, in the app (review phase 4; Studio's way, its
 * HsaStatement: a dialog that is the page, printed, with **Save as PDF or
 * print** and, beside it, sending it, instead of a new browser tab).
 */
export function PrintDialog({ id, trainer, onClose, onSend }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [units] = useUnits();
  useEffect(() => { apiRequest("GET", `/programs/${id}`).then(setP).catch(err => setError(err.message)); }, [id]);
  const [me, setMe] = useState(trainer || "");
  useEffect(() => { if (!trainer) apiRequest("GET", "/auth/me").then(d => setMe(d?.user?.name || "")).catch(() => {}); }, [trainer]);
  return (
    <DialogShell title="Print for the client" wide printable onClose={onClose}
      footer={(
        <div className="cx-btn-share">
          <button type="button" className="cx-btn-primary py-2.5 text-sm inline-flex items-center justify-center gap-2" disabled={!p} onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Save as PDF or print
          </button>
          {onSend && p ? (
            <button type="button" className="cx-btn-quiet py-2.5 text-sm inline-flex items-center justify-center gap-2" onClick={() => onSend(p)}>
              <Send size={15} aria-hidden="true" /> Send to {(p.clientName || "").split(" ")[0] || "them"}
            </button>
          ) : <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Close</button>}
        </div>
      )}>
      {!p ? <p className="text-sm" style={{ color: error ? "var(--ember)" : "var(--iron)" }}>{error || "Loading…"}</p> : (
        <div className="cx-print rounded-xl p-4 sm:p-6" style={{ background: "#fff", color: "#172A3A", border: "1px solid #D5DEE5" }}>
          <ProgramSheet p={p} trainer={me} units={units} />
        </div>
      )}
    </DialogShell>
  );
}

/* The printed program itself: on its own page (/print/program) or in the
   designer's print dialog. */
function ProgramSheet({ p, trainer, units }) {
  /* What each day works (BodyMap), on one scale for the program, in the
     printed page's own light colours whatever the screen's, and kept in
     colour when printed. */
  const bodyScale = scaleOf(p.days);
  const PAPER = { "--accent": "#007BA7", "--chalk": "#fff", "--ghost-fill": "#E7EEF3", "--iron-line": "#D5DEE5", "--iron": "#5b6b78", "--ink": "#172A3A",
    WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" };
  const cols = [
    ["sets", "Sets"], ["reps", "Reps"], ["load", "Load"], ["effort", "Effort"], ["tempo", "Tempo"], ["restText", "Rest"], ["technique", "How"],
  ];
  return (
    <>
      <div className="text-xs cx-wordmark" style={{ color: "#007BA7" }}>TRAINABILITY® COACH</div>
      <h1 className="text-3xl font-medium mt-1">{p.name}</h1>
      <div className="text-sm mt-1" style={{ color: "#5b6b78" }}>
        For {p.clientName} · {p.goalLabel} · {new Date(p.updatedAt).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}
      </div>
      {trainer && <div className="text-sm mt-0.5" style={{ color: "#5b6b78" }}>Your trainer: {trainer}</div>}
      {p.notes && <p className="text-sm mt-3 whitespace-pre-wrap cx-wrap">{p.notes}</p>}
      {p.days.filter(d => d.exercises.length > 0).map(d => {
        const used = cols.filter(([k]) => d.exercises.some(e => e[k]));
        const labels = labelsFor(d.exercises);
        return (
          <section key={d.id} className="mt-8" style={{ breakInside: "avoid" }}>
            <h2 className="text-xl font-medium">{d.name}</h2>
            {d.notes && <p className="text-sm cx-wrap" style={{ color: "#5b6b78" }}>{d.notes}</p>}
            <Part title="Warm-up" list={d.warmup} />
            {(
              <table className="w-full text-sm mt-2 border-collapse">
                <thead>
                  <tr style={{ borderBottom: "2px solid #172A3A" }}>
                    <th className="text-left py-1.5 pr-2 w-8"></th>
                    <th className="text-left py-1.5 pr-3">Exercise</th>
                    {used.map(([k, label]) => <th key={k} className="text-left py-1.5 pr-3">{label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {d.exercises.map((e, i) => (
                    <tr key={e.id} style={{ borderBottom: "1px solid #d5dde3" }}>
                      <td className="py-2 pr-2 align-top font-semibold" style={{ color: "#007BA7" }}>{labels[i].label}</td>
                      <td className="py-2 pr-3 align-top">
                        <div className="font-medium">{e.name}</div>
                        {e.note && <div className="text-xs cx-wrap" style={{ color: "#5b6b78" }}>{e.note}</div>}
                      </td>
                      {used.map(([k]) => <td key={k} className="py-2 pr-3 align-top whitespace-nowrap">{k === "load" ? clientLoad(e, units) : k === "technique" ? techniqueText(e) : e[k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <Part title="Cool-down" list={d.cooldown} />
            {labels.some(l => l.inPair) && <p className="text-xs mt-1" style={{ color: "#5b6b78" }}>Exercises sharing a number (3a, 3b) are done together, one after the other, before resting: two are a superset, three or more a giant set.</p>}
            {d.exercises.some(e => e.technique === "drop") && <p className="text-xs mt-1" style={{ color: "#5b6b78" }}>A drop set: lift to failure, then straight away about 20–30% lighter and on to failure again, with no rest between drops.</p>}
            {d.exercises.some(e => String(e.technique || "").startsWith("pyramid")) && <p className="text-xs mt-1" style={{ color: "#5b6b78" }}>A pyramid: the reps change each set, as written, and the weight with them, heavier for fewer reps and lighter for more.</p>}
            {/* What the day works (Glenn, 19 Oct 2026: "Go with 3"). A copy
                sent before the muscles were kept with it has none, and no drawing. */}
            {d.exercises.some(e => e.primary?.length) && <div style={PAPER}><BodyMap exercises={d.exercises} top={bodyScale} forClient /></div>}
          </section>
        );
      })}
      {p.days.some(d => d.exercises.some(e => e.tempo)) && (
        <p className="text-xs mt-8" style={{ color: "#5b6b78" }}>Tempo is seconds for each part of a rep: lowering, pause, lifting, pause. X means as fast as you can.</p>
      )}
    </>
  );
}

/* A day's warm-up or cool-down, before and after its exercises: each by
   name and dose in one line, as they go straight one into the next. A copy
   sent before they were kept has none. */
function Part({ title, list }) {
  if (!list?.length) return null;
  return (
    <div className="text-sm mt-2">
      <span className="font-semibold">{title}: </span>
      {list.map((e, i) => (
        <span key={i}>{i > 0 && "; "}{e.name}{e.sets && e.reps ? `, ${e.sets} × ${e.reps}` : e.reps ? `, ${e.reps}` : ""}</span>
      ))}
    </div>
  );
}
