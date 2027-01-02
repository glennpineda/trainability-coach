import React, { useEffect, useRef, useState } from "react";
import { FileUp, ImagePlus, X, AlertTriangle, Search, Trash2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { shrinkPhoto } from "../hooks/useBilly";
import { BusyWords } from "../chrome/BusyWords";
import { DetailsForm } from "./Designer";

/*
 * Bring in a program from a file (server/program-import.js; Ideas scout, 2 Jan 2027, idea 1). Part of the paid
 * Personal Trainer Assistant (Glenn: "Part of the paid tier"): off for the free tier once there is one.
 *
 * The steps of Equipment from photos (src/tabs/EquipmentFromPhotos.jsx): choose the file (a PDF, up to 6 photos, or a
 * spreadsheet), **Read the program**; each day's exercises matched, **Check this** on one found only in part (with
 * what the file said and up to three choices), **Choose** on one not found; then the program's details and **Add the
 * program**. Nothing is made until then, and the file is not kept.
 */
const MAX = 6;
const muted = { color: "var(--iron)" };
const base64Of = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1] || "");
  r.onerror = () => reject(new Error("That file couldn't be opened."));
  r.readAsDataURL(file);
});
const kindOfFile = (f) => (/\.pdf$/i.test(f.name) || f.type === "application/pdf" ? "pdf" : /\.xlsx$/i.test(f.name) ? "xlsx" : /\.csv$/i.test(f.name) || f.type === "text/csv" ? "csv" : f.type.startsWith("image/") ? "photo" : "");

/* Choosing from the library by name, for Choose or a different choice. */
function FindExercise({ initial, onPick, onCancel }) {
  const [q, setQ] = useState(initial);
  const [found, setFound] = useState([]);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      if (!q.trim()) { setFound([]); return; }
      apiRequest("GET", `/coach-iq/exercises?q=${encodeURIComponent(q.trim())}`).then(o => { if (alive) setFound(o.exercises.slice(0, 6)); }).catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);
  return (
    <div className="grid gap-2" data-import-find="">
      <label className="flex items-center gap-2 cx-input text-sm">
        <Search size={15} aria-hidden="true" style={muted} />
        <input className="flex-1 min-w-0 bg-transparent outline-none" aria-label="Search the library" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </label>
      <div className="flex flex-wrap gap-2">
        {found.map(x => <button key={x.id} type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" onClick={() => onPick({ id: x.id, name: x.name })}>{x.name}</button>)}
        <button type="button" className="cx-quiet text-sm px-2" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

export function ProgramImport({ vocab, clients, places, forClient, template = false, personal = false, selfId, onCancel, onMade, onSignedOut }) {
  const [file, setFile] = useState(null);     // { kind, name, data } or { kind: "photos", photos: [url] }
  const [days, setDays] = useState(null);     // read and matched
  const [name, setName] = useState("");
  const [step, setStep] = useState("file");   // file | check | details
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [finding, setFinding] = useState(null); // "d:i"
  const picker = useRef(null);

  const pick = async (files) => {
    setError("");
    const list = [...files];
    const photos = list.filter(f => kindOfFile(f) === "photo");
    const doc = list.find(f => ["pdf", "xlsx", "csv"].includes(kindOfFile(f)));
    try {
      if (doc) { setFile({ kind: kindOfFile(doc), name: doc.name, data: await base64Of(doc) }); return; }
      if (!photos.length) { setError("Choose a PDF, photos, or a spreadsheet (.xlsx or .csv)."); return; }
      const had = file?.kind === "photos" ? file.photos : [];
      if (had.length + photos.length > MAX) setError(`Up to ${MAX} photos at a time.`);
      const made = await Promise.all(photos.slice(0, MAX - had.length).map(f => shrinkPhoto(f)));
      setFile({ kind: "photos", photos: [...had, ...made] });
    } catch (err) { setError(err.message || "That file couldn't be opened."); }
  };

  const read = async () => {
    setBusy("reading"); setError("");
    try {
      const body = file.kind === "photos" ? { kind: "photos", photos: file.photos.map(u => ({ type: "image/jpeg", data: u.split(",")[1] })) } : { kind: file.kind, data: file.data };
      const out = await apiRequest("POST", "/programs/read-file", { file: body });
      setDays(out.days.map(d => ({ ...d, exercises: d.exercises.map(e => ({ ...e, chosen: e.match || null })) })));
      setName(out.name || "");
      setStep("check");
    } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setError(err.status ? err.message : "Couldn't reach Coach. Check your connection and try again.");
    } finally { setBusy(""); }
  };

  const setEx = (d, i, change) => setDays(ds => ds.map((x, j) => (j !== d ? x : { ...x, exercises: x.exercises.map((e, k) => (k !== i ? e : { ...e, ...change })) })));
  const drop = (d, i) => setDays(ds => ds.map((x, j) => (j !== d ? x : { ...x, exercises: x.exercises.filter((_, k) => k !== i) })).filter(x => x.exercises.length));
  const open = days ? days.flatMap(d => d.exercises).filter(e => !e.chosen).length : 0;
  const count = days ? days.flatMap(d => d.exercises).length : 0;
  const dose = (s) => [s.sets && s.reps ? `${s.sets} × ${s.reps}` : s.sets ? `${s.sets} sets` : s.reps, s.load, s.rest && `rest ${s.rest}`].filter(Boolean).join(" · ");

  const add = async (details) => {
    setBusy("adding"); setError("");
    try {
      const p = await apiRequest("POST", "/programs/import", {
        ...details, ...(template ? { template: true } : {}),
        days: days.map(d => ({ name: d.name, exercises: d.exercises.map(e => ({ exerciseId: e.chosen.id, sets: e.said.sets, reps: e.said.reps, load: e.said.load, rest: e.said.rest, note: e.said.note })) })),
      });
      onMade(p);
    } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setError(err.status ? err.message : "Couldn't reach Coach. Check your connection and try again.");
    } finally { setBusy(""); }
  };

  if (step === "details") {
    return (
      <div className="grid gap-3" data-import-step="details">
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        <DetailsForm clients={template ? undefined : clients} goals={vocab.goals || []} places={places} busy={busy === "adding"} word="Add the program"
          initial={{ goal: "general", name: name || "", ...(personal && selfId ? { clientId: selfId } : forClient && clients?.some(c => c.id === forClient) ? { clientId: forClient } : {}) }}
          onBack={() => setStep("check")} onCancel={onCancel} onSave={add} />
      </div>
    );
  }

  return (
    <div className="grid gap-4" data-import-step={step}>
      {step === "file" ? (
        <>
          <p className="text-sm">A program from another app, a document or your own notes: a PDF, up to {MAX} photos of the pages, or a spreadsheet (.xlsx or .csv). Coach reads it and matches each exercise to the library, and you check them before anything is made.</p>
          {file?.kind === "photos" ? (
            <div className="grid grid-cols-3 gap-2">
              {file.photos.map((u, i) => (
                <div key={i} className="relative aspect-square rounded-lg overflow-hidden" style={{ background: "var(--ghost-fill)" }}>
                  <img src={u} alt={`Page ${i + 1}`} className="w-full h-full object-cover" />
                  <button type="button" className="absolute top-1 right-1 rounded-full p-1" disabled={!!busy} style={{ background: "rgba(0,0,0,0.55)", color: "#fff" }} aria-label={`Take out page ${i + 1}`}
                    onClick={() => setFile(f => (f.photos.length > 1 ? { ...f, photos: f.photos.filter((_, j) => j !== i) } : null))}><X size={14} aria-hidden="true" /></button>
                </div>
              ))}
              {file.photos.length < MAX && (
                <button type="button" disabled={!!busy} onClick={() => picker.current?.click()} className="aspect-square rounded-lg flex flex-col items-center justify-center gap-1 text-xs font-medium border-2 border-dashed" style={{ borderColor: "var(--iron-line)", color: "var(--accent)" }}>
                  <ImagePlus size={22} aria-hidden="true" /> Add a page
                </button>
              )}
            </div>
          ) : file ? (
            <div className="rounded-lg px-3 py-2.5 flex items-center gap-3 text-sm" style={{ background: "var(--ghost-fill)" }} data-import-file="">
              <FileUp size={18} aria-hidden="true" style={{ color: "var(--accent)" }} />
              <span className="flex-1 min-w-0 truncate">{file.name}</span>
              <button type="button" className="cx-quiet text-sm" disabled={!!busy} onClick={() => setFile(null)}>Change</button>
            </div>
          ) : (
            <button type="button" className="rounded-xl py-8 flex flex-col items-center justify-center gap-2 text-sm font-medium border-2 border-dashed" style={{ borderColor: "var(--iron-line)", color: "var(--accent)" }}
              onClick={() => picker.current?.click()} data-import-choose="">
              <FileUp size={26} aria-hidden="true" /> Choose the file or photos
            </button>
          )}
          <input ref={picker} type="file" hidden multiple accept="application/pdf,.pdf,image/*,.xlsx,.csv,text/csv" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
          <p className="text-xs" style={muted}>The file is only read, never kept.</p>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="cx-btn-primary px-5 py-2.5 text-sm" disabled={!file || !!busy} aria-busy={busy === "reading"} onClick={read} data-import-read="">
              {busy === "reading" ? <BusyWords>Reading the program…</BusyWords> : "Read the program"}
            </button>
            <button type="button" className="cx-quiet py-2.5 text-sm px-4" disabled={!!busy} onClick={onCancel}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm">{count} exercises on {days.length} {days.length === 1 ? "day" : "days"}{open ? `: ${open} to check before you go on.` : ", all matched."} Sets, reps and weights are as the file wrote them; change them once the program is made.</p>
          {days.map((d, di) => (
            <div key={di} className="grid gap-2" data-import-day="">
              <h3 className="text-base font-semibold">{d.name}</h3>
              {d.exercises.map((e, i) => {
                const unsure = !e.match;
                const key = `${di}:${i}`;
                return (
                  <div key={i} className="rounded-lg p-3 grid gap-2 text-sm" style={{ background: "var(--ghost-fill)", ...(unsure && !e.chosen ? { boxShadow: "inset 3px 0 0 var(--amber)" } : {}) }} data-import-exercise={unsure ? (e.chosen ? "chosen" : "open") : "matched"}>
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0 grid gap-0.5">
                        <span className="font-medium" style={{ color: e.chosen ? "var(--ink)" : "var(--iron)" }}>{e.chosen ? e.chosen.name : e.said.name}</span>
                        {dose(e.said) && <span className="text-xs" style={muted}>{dose(e.said)}</span>}
                        {e.chosen && e.chosen.name.toLowerCase() !== e.said.name.toLowerCase() && <span className="text-xs" style={muted}>The file said: {e.said.name}</span>}
                      </div>
                      <button type="button" className="cx-quiet p-1.5 flex-none" aria-label={`Take out ${e.said.name}`} onClick={() => drop(di, i)}><Trash2 size={15} aria-hidden="true" /></button>
                    </div>
                    {finding === key ? (
                      <FindExercise initial={e.said.name} onCancel={() => setFinding(null)} onPick={(x) => { setEx(di, i, { chosen: x }); setFinding(null); }} />
                    ) : unsure && !e.chosen ? (
                      <div className="grid gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--amber)" }}><AlertTriangle size={13} aria-hidden="true" /> {e.options.length ? "Check this" : "Not in the library"}</span>
                        <div className="flex flex-wrap gap-2">
                          {e.options.map(o => <button key={o.id} type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" onClick={() => setEx(di, i, { chosen: o })}>{o.name}</button>)}
                          <button type="button" className="cx-link text-sm px-1" onClick={() => setFinding(key)} data-import-choose-one="">{e.options.length ? "Something else" : "Choose"}</button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" className="cx-link text-xs justify-self-start" onClick={() => setFinding(key)}>Change</button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="cx-btn-primary px-5 py-2.5 text-sm" disabled={open > 0 || !count} onClick={() => setStep("details")} data-import-next="">{open ? `${open} to check` : "Next"}</button>
            <button type="button" className="cx-quiet py-2.5 text-sm px-4" onClick={() => { setStep("file"); setDays(null); }}>Back</button>
            <button type="button" className="cx-quiet py-2.5 text-sm px-4" onClick={onCancel}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
