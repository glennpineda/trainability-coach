import React, { useCallback, useEffect, useState } from "react";
import { Archive, Plus, Trash2, Sparkles, Search, Send, Undo2, Link2, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { TabHeading } from "./TabHeading";
import { SearchBox } from "../chrome/ListParts";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { AssistantMark } from "../billy/AssistantMark";
import { fmtDay } from "../lib/date";
import { Select } from "../chrome/Picker";
import { CoachIQIcon } from "../chrome/CoachIQIcon";

const ByBilly = () => (
  <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "rgba(201,162,220,0.22)", color: "var(--ink)" }}>
    <Sparkles size={11} aria-hidden="true" /> Noted by Billy
  </span>
);

const muted = { color: "var(--iron)" };
const line = { borderColor: "var(--iron-line)" };

/* Studio's Field: the label above the box (review phase 7, Glenn: "Labels above boxes"). */
export const Labelled = ({ label, children }) => (
  <label className="grid gap-1">
    <span className="text-xs font-medium" style={{ color: "var(--ink-soft)" }}>{label}</span>
    {children}
  </label>
);

/* "In 2 programs: Avery's strength (Avery Lane) and …", for the question before something is archived. */
export function programsLine(programs, what, after) {
  if (!programs?.length) return `No program uses ${what}.`;
  const named = programs.slice(0, 3).map(p => (p.clientName ? `${p.name} (${p.clientName})` : p.name));
  const rest = programs.length - named.length;
  const list = rest > 0 ? `${named.join(", ")} and ${rest} more` : named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}` : named[0];
  return `${programs.length === 1 ? "1 program uses" : `${programs.length} programs use`} ${what}: ${list}. ${typeof after === "function" ? after(programs.length) : after}`;
}

/* Search Coach IQ's library and pick one (also a 1RM's exercise, FitnessTests). */
export function LibraryPicker({ onPick, onCancel, busy, lifted = false, onSignedOut, initial = "" }) {
  const [q, setQ] = useState(initial);
  const [found, setFound] = useState(null);
  /* A failed search said "Nothing in the library by that name" (review phase 7): it says what went wrong now. */
  const [problem, setProblem] = useState("");
  useEffect(() => {
    setProblem("");
    if (q.trim().length < 2) { setFound(null); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      apiRequest("GET", `/coach-iq/exercises?q=${encodeURIComponent(q.trim())}${lifted ? "&for=lift" : ""}`)
        .then(({ exercises }) => { if (alive) setFound(exercises); })
        .catch((err) => {
          if (!alive) return;
          if (err.status === 401) { onSignedOut?.(); return; }
          setFound(null);
          setProblem(err.status ? err.message : "Couldn't search the library. Check your connection and try again.");
        });
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, lifted, onSignedOut]);
  return (
    <div className="mt-2 grid gap-2" data-library-picker="">
      {/* Coach's search box, with Studio's clear × (review phase 7). */}
      <div className="flex items-center gap-2">
        <SearchBox id="cx-library-search" className="flex-1" autoFocus value={q} onChange={setQ} maxLength={120}
          placeholder="Search the library, such as goblet squat" label="Search the library" />
        <button type="button" className="cx-icon-btn" onClick={onCancel} aria-label="Cancel" title="Cancel">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {problem && <p className="text-xs" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
      {found && (found.length === 0 ? (
        <p className="text-xs" style={muted}>Nothing in the library by that name.</p>
      ) : (
        <ul className="rounded-lg overflow-hidden border" style={line}>
          {found.map(x => (
            <li key={x.id} className="border-t first:border-t-0" style={line}>
              <button type="button" disabled={busy} onClick={() => onPick(x)} className="w-full text-left px-3 py-2 hover:bg-(--ghost-fill)">
                <span className="block text-sm font-medium">{x.name}</span>
                <span className="block text-xs" style={muted}>{x.master}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/* A private exercise's details: what it's called, its movement, what it
   needs and works. With Billy here, he can fill in the rest from its name
   (Glenn, 19 Oct 2026), as he looks up prices in Studio (ActivityStats.jsx,
   CostRates): the form is filled, nothing is saved, and the trainer checks
   it first. */
/**
 * Coach IQ's question when a new exercise of a trainer's own looks like one the library has (Glenn, 30 Dec 2026, of
 * adding exercises: "Links them to existing exercises wiith same or different names?"). Use the library's keeps their
 * word as their name for it; Mine is different saves theirs.
 */
export function LikeCard({ like, name, busy, onUse, onDifferent }) {
  return (
    <div className="cx-nut-iq grid gap-2 text-sm" role="status" data-like-card="">
      <div className="font-medium inline-flex items-center gap-1.5"><CoachIQIcon size={15} aria-hidden="true" /> {like.sameName ? "The library has it already" : "Coach IQ found one like it"}</div>
      <div className="rounded-lg px-3 py-2" style={{ background: "var(--chalk)", color: "var(--ink)", border: "1px solid var(--iq-card-line)" }}>
        <div className="font-medium">{like.master || like.name}</div>
        <div className="text-xs" style={muted}>{[like.also?.length ? `Also called: ${like.also.join(", ")}` : "", like.family, like.level].filter(Boolean).join(" · ")}</div>
      </div>
      <p>{like.sameName ? "Use the library's? It has a full name, other names, its easier and harder steps, and how to do it."
        : <>Is it the same thing? Use the library's and <b className="font-semibold">{name.trim()}</b> becomes your name for it, so you can still search by it.</>}</p>
      <div className="cx-btn-share">
        <button type="button" className="cx-btn-row" disabled={busy} onClick={onUse}>Use the library's</button>
        <button type="button" className="cx-btn-row" disabled={busy} onClick={onDifferent}>Mine is different</button>
      </div>
    </div>
  );
}

/* `onSave(f)` answers `{ like }` when Coach IQ found one like it before saving (server: POST /my-exercises/own, 409
   "like"), and the form asks; `onUseLibrary(like, name)` takes the library's instead. `saveLabel` names the button. */
export function OwnForm({ initial, data, busy, billy = false, onSave, onCancel, onSignedOut, onUseLibrary, saveLabel = "Save", cancelLabel = "Cancel" }) {
  const [f, setF] = useState(() => {
    const d = { name: "", familyId: "", needs: [], primary: [], note: "", ...initial };
    return { ...d, familyId: d.familyId || "" };
  });
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [like, setLike] = useState(null);
  const [different, setDifferent] = useState(false);
  const isNew = !initial?.id;
  async function save() {
    const out = await onSave({ ...f, ...(isNew && different ? { checked: true } : {}) });
    if (out?.like) setLike(out.like);
  }
  async function askBilly() {
    setAsking(true); setError(""); setMessage(""); setLike(null); setDifferent(false);
    try {
      const got = await apiRequest("POST", "/my-exercises/fill", { name: f.name.trim() });
      setF(d => ({ ...d, familyId: got.familyId || "", needs: got.needs || [], primary: got.primary || [], note: got.note || "" }));
      setMessage("Billy filled in what he found. Check it, then Save.");
      if (got.like && isNew && onUseLibrary) setLike(got.like);
    } catch (err) {
      if (err.status === 401) { onSignedOut?.(); return; }
      setError(err.status ? err.message || "Billy couldn't look that up. Try again." : "Couldn't reach Billy. Check your connection and try again.");
    } finally {
      setAsking(false);
    }
  }
  const toggle = (field, key) => setF(d => ({ ...d, [field]: d[field].includes(key) ? d[field].filter(k => k !== key) : [...d[field], key] }));
  const chip = (on) => on
    ? { background: "var(--fill-cerulean)", color: "#fff", borderColor: "var(--fill-cerulean)" }
    : { background: "var(--chalk)", color: "var(--ink)", borderColor: "var(--iron-line)" };
  return (
    <form className="mt-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {like && <LikeCard like={like} name={f.name} busy={busy} onUse={() => onUseLibrary(like, f.name)} onDifferent={() => { setLike(null); setDifferent(true); }} />}
      <Labelled label="Its name">
        <input className="cx-input" value={f.name} maxLength={120} placeholder="Such as Landmine row"
          onChange={e => { setF(d => ({ ...d, name: e.target.value })); setLike(null); setDifferent(false); }} />
      </Labelled>
      {billy && (
        <button type="button" className="cx-btn-quiet w-full py-2 text-sm" disabled={asking || busy || !f.name.trim()} aria-busy={asking} onClick={askBilly}>
          {asking ? "Billy is looking…" : <><AssistantMark size={18} id="fill-billy" still mood="normal" /> Ask Billy to fill it in</>}
        </button>
      )}
      {message && <p className="text-sm" role="status" style={{ color: "var(--moss)" }}>{message}</p>}
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      <Labelled label="The movement it is closest to (optional)">
        <Select className="cx-input" value={f.familyId} onChange={e => setF(d => ({ ...d, familyId: e.target.value }))}>
          <option value="">None chosen</option>
          {data.families.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
        </Select>
      </Labelled>
      <div className="text-xs font-medium" style={{ color: "var(--ink-soft)" }}>What it needs</div>
      <div className="flex flex-wrap gap-1.5">
        {data.kinds.map(k => (
          <button key={k.key} type="button" aria-pressed={f.needs.includes(k.key)} onClick={() => toggle("needs", k.key)}
            className="text-xs px-2.5 py-1 rounded-full border" style={chip(f.needs.includes(k.key))}>{k.label}</button>
        ))}
      </div>
      <div className="text-xs font-medium" style={{ color: "var(--ink-soft)" }}>What it mainly works</div>
      <div className="flex flex-wrap gap-1.5">
        {data.muscles.map(m => (
          <button key={m} type="button" aria-pressed={f.primary.includes(m)} onClick={() => toggle("primary", m)}
            className="text-xs px-2.5 py-1 rounded-full border" style={chip(f.primary.includes(m))}>{m}</button>
        ))}
      </div>
      <Labelled label="How it's done (optional)">
        <textarea className="cx-input text-sm" rows={3} maxLength={300} value={f.note} placeholder="A line or two, for you and Billy"
          onChange={e => setF(d => ({ ...d, note: e.target.value }))} />
      </Labelled>
      <div className="flex gap-2">
        <button type="submit" className="cx-btn-primary px-5 py-2 text-sm" disabled={busy || !f.name.trim()} aria-busy={busy}>{busy ? "Saving…" : saveLabel}</button>
        <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onCancel}>{cancelLabel}</button>
      </div>
    </form>
  );
}

/**
 * My exercises (ideas audit, 3): the trainer's own names for exercises, each
 * tied to Coach IQ's library or to an exercise of their own; names still to
 * sort out (from a scanned program, or told to Billy); and their own
 * exercises, each of which can be suggested to Glenn for the shared library.
 * Their word wins: Billy calls an exercise what they call it.
 */
export function ExercisesTab({ onSignedOut }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);   // what is being done: { id, mode }
  const [newName, setNewName] = useState("");
  const [suggestNote, setSuggestNote] = useState("");
  /* What is about to be taken out, asked first (review phase 7, Studio's way): { kind: "name" | "own", x, programs }. */
  const [asking, setAsking] = useState(null);

  const call = useCallback(async (method, path, body) => {
    setBusy(true);
    setError("");
    try {
      const out = await apiRequest(method, path, body);
      setData(out);
      return out;
    } catch (err) {
      if (err.status === 401) onSignedOut?.();
      else setError(!err.status ? "Couldn't reach Coach. Check your connection and try again." : err.message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [onSignedOut]);

  useEffect(() => { call("GET", "/my-exercises"); }, [call]);
  /* Billy's button only where there is a Billy (Studio's CostRates). */
  const [billy, setBilly] = useState(false);
  useEffect(() => {
    let live = true;
    apiRequest("GET", "/assistant").then(r => { if (live) setBilly(!!r.available); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const done = (out) => { if (out) setOpen(null); };
  /* A new one of their own: Coach IQ may answer with one like it first (OwnForm asks), or the library's is taken. */
  async function addOwn(body) {
    setBusy(true); setError("");
    try { const out = await apiRequest("POST", "/my-exercises/own", body); setData(out); setOpen(null); return out; }
    catch (err) {
      if (err.status === 409 && err.code === "like") return { like: err.data.like };
      if (err.status === 401) onSignedOut?.(); else setError(!err.status ? "Couldn't reach Coach. Check your connection and try again." : err.message);
      return null;
    } finally { setBusy(false); }
  }
  const useLibrary = async (like, name, fromName) => done(await call("POST", "/my-exercises/use-library", { name, exerciseId: like.id, ...(fromName ? { fromName } : {}) }));
  /* A note typed for one exercise no longer turns up on the next (review phase 7). */
  const openSuggest = (id) => { setSuggestNote(""); setOpen({ id, mode: "suggest" }); };
  async function askOwn(x) {
    try { const { programs } = await apiRequest("GET", `/my-exercises/own/${x.id}/programs`); setAsking({ kind: "own", x, programs }); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.status ? err.message : "Couldn't reach Coach. Check your connection and try again."); }
  }
  const is = (id, mode) => open?.id === id && open?.mode === mode;
  const toSort = data?.names.filter(n => !n.exerciseId) || [];
  const tied = data?.names.filter(n => n.exerciseId) || [];

  return (
    <div className="max-w-5xl mx-auto px-4">
      <TabHeading>My exercises</TabHeading>
      <p className="text-sm -mt-2 mb-4" style={muted}>
        What you call your exercises, and exercises of your own. Billy uses your names when he talks to you.
      </p>
      {error && <p className="text-sm mb-3" style={{ color: "var(--ember)" }}>{error}</p>}

      {!data ? (
        !error && <p className="text-sm" style={muted}>Loading your exercises…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          <div className="grid gap-4">
            {toSort.length > 0 && (
              <section className="cx-card p-4">
                <h2 className="font-semibold">Names to sort out</h2>
                <p className="text-xs mt-0.5 mb-2" style={muted}>
                  Names Coach didn't recognise. Find each one in the library, or keep it as an exercise of your own.
                </p>
                <ul>
                  {toSort.map(n => (
                    <li key={n.id} className="py-2 border-t first:border-t-0" style={line}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium min-w-0 truncate">{n.name}</span>
                        <button type="button" disabled={busy} onClick={() => setAsking({ kind: "name", x: n })}
                          className="cx-icon-btn" aria-label={`Remove ${n.name}`} title="Remove">
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                      {n.source === "billy" && <div className="mt-1"><ByBilly /></div>}
                      {is(n.id, "find") ? (
                        <LibraryPicker busy={busy} onCancel={() => setOpen(null)} onSignedOut={onSignedOut} initial={n.name}
                          onPick={async (x) => done(await call("PATCH", `/my-exercises/names/${n.id}`, { exerciseId: x.id }))} />
                      ) : is(n.id, "own") ? (
                        <OwnForm initial={{ name: n.name }} data={data} busy={busy} billy={billy} onCancel={() => setOpen(null)} onSignedOut={onSignedOut}
                          onUseLibrary={(like, name) => useLibrary(like, name, n.id)}
                          onSave={(f) => addOwn({ ...f, fromName: n.id })} />
                      ) : (
                        <div className="flex flex-wrap gap-4 mt-1 text-sm">
                          <button type="button" className="cx-link" onClick={() => setOpen({ id: n.id, mode: "find" })}>
                            <Search size={15} aria-hidden="true" /> Find it in the library
                          </button>
                          <button type="button" className="cx-link" onClick={() => setOpen({ id: n.id, mode: "own" })}>
                            <Plus size={15} aria-hidden="true" /> Keep it as my own
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="cx-card p-4">
              <h2 className="font-semibold">My names</h2>
              <p className="text-xs mt-0.5 mb-2" style={muted}>What you call an exercise, and what it is.</p>
              {tied.length === 0 ? (
                <p className="text-sm py-2" style={muted}>None yet.</p>
              ) : (
                <ul>
                  {tied.map(n => (
                    <li key={n.id} className="py-2 border-t first:border-t-0" style={line}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block text-sm font-medium truncate">{n.name}</span>
                          <span className="block text-xs" style={muted}>
                            {n.library ? n.library.master : n.own ? `Your own: ${n.own.name}` : ""}
                          </span>
                        </span>
                        <span className="flex items-center gap-1 flex-none">
                          <button type="button" className="cx-icon-btn" onClick={() => setOpen({ id: n.id, mode: "find" })}
                            aria-label={`Change what ${n.name} is`} title="Change">
                            <Link2 size={15} aria-hidden="true" />
                          </button>
                          <button type="button" disabled={busy} onClick={() => setAsking({ kind: "name", x: n })}
                            className="cx-icon-btn" aria-label={`Remove ${n.name}`} title="Remove">
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </span>
                      </div>
                      {n.source === "billy" && <div className="mt-1"><ByBilly /></div>}
                      {is(n.id, "find") && (
                        <LibraryPicker busy={busy} onCancel={() => setOpen(null)} onSignedOut={onSignedOut}
                          onPick={async (x) => done(await call("PATCH", `/my-exercises/names/${n.id}`, { exerciseId: x.id }))} />
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <form className="mt-3 pt-3 border-t grid gap-2" style={line}
                onSubmit={(e) => { e.preventDefault(); setOpen({ id: "new", mode: "find" }); }}>
                <div className="text-sm font-medium">Add a name</div>
                <Labelled label="What you call it">
                  <input className="cx-input" value={newName} maxLength={120} placeholder="Such as Bulgarians"
                    onChange={e => setNewName(e.target.value)} />
                </Labelled>
                {is("new", "find") ? (
                  <LibraryPicker busy={busy} onCancel={() => setOpen(null)} onSignedOut={onSignedOut}
                    onPick={async (x) => {
                      const out = await call("POST", "/my-exercises/names", { name: newName.trim(), exerciseId: x.id });
                      if (out) { setOpen(null); setNewName(""); }
                    }} />
                ) : (
                  <button type="submit" className="cx-btn-quiet w-full py-2 text-sm" disabled={busy || !newName.trim()}>
                    <Search size={16} aria-hidden="true" /> Find what it is
                  </button>
                )}
              </form>
            </section>
          </div>

          <section className="cx-card p-4">
            <h2 className="font-semibold">My own exercises</h2>
            <p className="text-xs mt-0.5 mb-2" style={muted}>
              Exercises the library doesn't have. Suggest one and it may be added to everybody's library.
            </p>
            {data.exercises.length === 0 && !is("new", "own") && <p className="text-sm py-2" style={muted}>None yet.</p>}
            <ul>
              {data.exercises.map(x => (
                <li key={x.id} className="py-2 border-t first:border-t-0" style={line}>
                  {is(x.id, "edit") ? (
                    <OwnForm initial={x} data={data} busy={busy} onCancel={() => setOpen(null)} onSignedOut={onSignedOut}
                      onSave={async (f) => done(await call("PATCH", `/my-exercises/own/${x.id}`, f))} />
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" className="min-w-0 text-left" onClick={() => setOpen({ id: x.id, mode: "edit" })} title="Change">
                          <span className="block text-sm font-medium">{x.name}</span>
                          <span className="block text-xs" style={muted}>
                            {[x.family, x.primary.join(", "), x.needs.map(k => data.kinds.find(c => c.key === k)?.label || k).join(", ")].filter(Boolean).join(" · ")}
                          </span>
                          {x.note && <span className="block text-xs mt-0.5 cx-wrap" style={muted}>{x.note}</span>}
                        </button>
                        {/* Studio's archive icon, top right, which only asks (review phase 7). */}
                        <button type="button" disabled={busy} onClick={() => askOwn(x)}
                          className="cx-icon-btn" aria-label={`Archive ${x.name}`} title="Archive">
                          <Archive size={14} style={muted} aria-hidden="true" />
                        </button>
                      </div>
                      {/* Not for the library (Glenn, 30 Dec 2026): when, and the Primary Master's word. Suggesting it again clears it. */}
                      {x.declined && !x.suggestedAt && (
                        <div className="text-xs mt-1" data-declined="">
                          <span style={{ color: "var(--amber)" }}>Not added to the library, {fmtDay(x.declined.at)}.</span>
                          {x.declined.note && <span className="block mt-0.5 pl-2 border-l-2 cx-wrap" style={{ ...muted, borderColor: "var(--iron-line)" }}>“{x.declined.note}”{x.declined.by ? ` — ${x.declined.by.split(" ")[0]}` : ""}</span>}
                        </div>
                      )}
                      {x.suggestedAt ? (
                        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs" style={muted}>
                          <span>Suggested for the library on {fmtDay(x.suggestedAt)}</span>
                          <button type="button" className="cx-btn-row" disabled={busy}
                            onClick={() => call("DELETE", `/my-exercises/own/${x.id}/suggestion`)}>
                            <Undo2 size={12} aria-hidden="true" /> Take back
                          </button>
                        </div>
                      ) : is(x.id, "suggest") ? (
                        <form className="mt-2 grid gap-2" onSubmit={async (e) => {
                          e.preventDefault();
                          if (await call("PUT", `/my-exercises/own/${x.id}/suggestion`, { note: suggestNote.trim() })) { setOpen(null); setSuggestNote(""); }
                        }}>
                          <Labelled label="Why it belongs in the library (optional)">
                            <textarea className="cx-input text-sm" rows={2} maxLength={300} value={suggestNote} autoFocus
                              placeholder="A line for the Primary Master" onChange={e => setSuggestNote(e.target.value)} />
                          </Labelled>
                          <div className="flex gap-2">
                            <button type="submit" className="cx-btn-primary px-5 py-2 text-sm" disabled={busy} aria-busy={busy}>{busy ? "Suggesting…" : "Suggest it"}</button>
                            <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={() => { setOpen(null); setSuggestNote(""); }}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                        <button type="button" className="mt-1 text-sm cx-link" onClick={() => openSuggest(x.id)}>
                          <Send size={15} aria-hidden="true" /> Suggest for the library
                        </button>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            {/* What the library took in, the last 60 days: what each is now (Glenn, 30 Dec 2026). */}
            {data.takenIn?.length > 0 && (
              <div className="mt-3 pt-2 border-t" style={line} data-taken-in="">
                <div className="text-xs font-medium mb-1" style={muted}>Now in the library</div>
                <ul className="grid gap-1.5">
                  {data.takenIn.map(t => (
                    <li key={t.id} className="text-sm">
                      <span className="font-medium">{t.name}</span>
                      <span className="block text-xs" style={{ color: "var(--moss)" }}>
                        {t.how === "same" ? `The same as the library's ${t.library.master || t.library.name}` : `Added to the library as ${t.library.master || t.library.name}`}, {fmtDay(t.at)}. Your names and programs use it now.
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {is("new", "own") ? (
              <OwnForm data={data} busy={busy} billy={billy} onCancel={() => setOpen(null)} onSignedOut={onSignedOut}
                onUseLibrary={(like, name) => useLibrary(like, name)} onSave={(f) => addOwn(f)} />
            ) : (
              <button type="button" className="cx-btn-quiet w-full mt-3 py-2 text-sm" onClick={() => setOpen({ id: "new", mode: "own" })}>
                <Plus size={14} aria-hidden="true" /> Add an exercise of my own
              </button>
            )}
          </section>
        </div>
      )}
      {asking?.kind === "name" && (
        <ConfirmDialog title={`Remove ${asking.x.name}?`} yes="Remove it" no="Keep it" busy={busy} onNo={() => setAsking(null)}
          onYes={async () => { if (await call("DELETE", `/my-exercises/names/${asking.x.id}`)) setAsking(null); }}>
          Billy stops knowing it by this name. The exercise itself stays, and your programs are not changed.
        </ConfirmDialog>
      )}
      {asking?.kind === "own" && (
        <ConfirmDialog title={`Archive ${asking.x.name}?`} yes="Archive it" no="Keep it" busy={busy} onNo={() => setAsking(null)}
          onYes={async () => { if (await call("DELETE", `/my-exercises/own/${asking.x.id}`)) setAsking(null); }}>
          It goes from your list and can't be put in a new program. {programsLine(asking.programs, "it", (n) => (n === 1 ? "It stays in it as it is." : "It stays in them as it is."))}
        </ConfirmDialog>
      )}
    </div>
  );
}
