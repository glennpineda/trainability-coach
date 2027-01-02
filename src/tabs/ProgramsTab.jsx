import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, ClipboardCheck, Plus, Archive, ArchiveRestore, Trash2, ChevronRight, FilePlus, FileUp, BookCopy, Store } from "lucide-react";
import { ProgramMarks } from "../programs/ProgramMarks";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { apiRequest } from "../lib/api";
import { Designer, DetailsForm, KindForm } from "../programs/Designer";
import { StoreBrowse } from "../store/StoreBrowse";
import { ProgramSteps } from "../programs/ProgramSteps";
import { ProgramImport } from "../programs/ProgramImport";
import { Toast } from "../chrome/Toast";
import { LogSession } from "../programs/LogSession";
import { useUnits } from "../hooks/useUnits";
import { SegRow } from "../chrome/SegRow";
import { NoticeDialog } from "../chrome/NoticeDialog";
import { SearchBox, PickBar, BulkConfirm, useStuck } from "../chrome/ListParts";
import { plural } from "../clients/format";
import { LoadingLine, EmptyState } from "../chrome/LoadingLine";
import { ConfirmDialog } from "../chrome/ConfirmDialog";

/**
 * Programs (Glenn, 17 Oct 2026: "We need to start creating a workout program
 * designer so we can start testing Coach IQ in real time"): the signed-in
 * trainer's own programs, each for one client of theirs, and the designer
 * (programs/Designer.jsx). Nobody else sees them.
 *
 * The list is Clients' (review phase 4, 25 Dec 2026; Glenn chose each of
 * Studio's ways): Archive, not Put away (Studio's word, and Clients'); the
 * search with its ×; the cards two across in one frosted card under Active ·
 * Archived; the heading that stays put; and Pick several (chrome/ListParts).
 */

const muted = { color: "var(--iron)" };

/* One program's line in the list: what it is, and its archive icon (Studio's
   "Taking something out of a list": 14px, iron, at the row's top right), or,
   picking several, a tick box. */
/* "Last logged Dec 22 · Day A" (Glenn, 29 Dec 2026: "when it was last logged as well … The 'changed' date can be dropped
   there and just moved to the dialog when you click it"). */
const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(String(iso).slice(0, 4) !== String(new Date().getFullYear()) ? { year: "numeric" } : {}) }); /* the year when not this one (old Studio 2 sessions) */
export const loggedWords = (last) => (last ? `Last logged ${shortDay(last.doneOn)}${last.dayName ? ` · ${last.dayName}` : ""}` : "Not logged yet");

function ProgramRow({ p, picking, picked, onPick, onOpen, onArchive, onLog }) {
  const Icon = p.template ? BookCopy : ClipboardList;
  const line = (
    <>
      {p.template ? (
        /* A template's name in full, its store mark on a line of its own. */
        <>
          <span className="block font-semibold truncate">{p.name}</span>
          <ProgramMarks p={p} className="my-0.5" />
        </>
      ) : (
        <span className="flex items-center gap-2 min-w-0"><span className="font-semibold truncate">{p.name}</span><ProgramMarks p={p} who={p.forYou ? "you" : (p.clientName || "").split(" ")[0]} className="flex-none" /></span>
      )}
      <span className="block text-xs" style={muted}>
        {p.template ? (p.basedOn ? `Based on “${p.basedOn.name}”` : `Made ${shortDay(p.madeAt.slice(0, 10))}`) : `For ${p.forYou ? "you" : p.clientName}`} · {p.kindLabel || p.goalLabel} · {plural(p.days, "day")}, {plural(p.exercises, "exercise")}
      </span>
      {p.template ? (
        <span className="block text-xs" style={muted} data-used-for="">{p.usedFor ? `Used for ${plural(p.usedFor, "client")}` : "Not used for a client yet"}</span>
      ) : (
        <span className="block text-xs" style={muted} data-last-logged="">{p.frozen ? `${p.clientName} is no longer on your list · read only` : loggedWords(p.lastLogged)}</span>
      )}
    </>
  );
  if (picking) {
    return (
      <li className="cx-client-row">
        <label className="w-full flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[var(--ghost-fill)]">
          <input type="checkbox" className="cx-tick flex-none" checked={picked} onChange={onPick} />
          <Icon size={20} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <span className="min-w-0 flex-1">{line}</span>
        </label>
      </li>
    );
  }
  const canLog = onLog && !p.template && !p.frozen && p.exercises > 0;
  return (
    <li className="cx-client-row">
      <div className="flex items-start">
        <button type="button" className="min-w-0 flex-1 flex items-center gap-3 pl-4 pr-1 py-3 text-left hover:bg-[var(--ghost-fill)] transition-colors self-stretch" onClick={onOpen}>
          <Icon size={20} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <span className="min-w-0 flex-1">{line}</span>
          <ChevronRight size={18} className="flex-none" style={muted} aria-hidden="true" />
        </button>
        <button type="button" className="cx-icon-btn cx-icon-bare flex-none mt-2 mr-2" onClick={onArchive} aria-label={`Archive ${p.name}`} title="Archive">
          <Archive size={14} style={muted} aria-hidden="true" />
        </button>
      </div>
      {/* Log, on its own row at the foot, for quick logging (Glenn, 29 Dec 2026: "a log button here somewhere on the
          program row for quick logging"; "Have the log button on its own row at the bottom"), under the words. */}
      {canLog && (
        <div className="pl-12 pr-4 pb-3 -mt-1">
          <button type="button" className="cx-btn-row min-h-[44px] px-4 text-sm" onClick={onLog} aria-label={`Log a session of ${p.name}`} data-quick-log="">
            <ClipboardCheck size={15} aria-hidden="true" /> Log a session
          </button>
        </div>
      )}
    </li>
  );
}

export function ProgramsTab({ clients, billy, onSignedOut, onSend, personal = false }) {
  const [data, setData] = useState(null);
  const [openId, setOpenId] = useState(() => { try { return sessionStorage.getItem("coach-program") || null; } catch { return null; } });
  const [made, setMade] = useState("");
  /* A program just made opens on its first day, editing (Glenn, 29 Dec 2026: "After first creating a program, go
     directly to day 1 on edit page rather than the overview of day 1"). */
  const [fresh, setFresh] = useState(null);
  /* The Program Store to browse (step 4), from the Templates tab. */
  const [browsing, setBrowsing] = useState(false);
  const openNew = (pid) => { setFresh(pid); setOpenId(pid); };
  /* Started from a client's page (Run 1, U-9): the steps open with them chosen. */
  const [forClient] = useState(() => { try { const id = sessionStorage.getItem("coach-new-program"); sessionStorage.removeItem("coach-new-program"); return id || null; } catch { return null; } });
  const [making, setMaking] = useState(!!forClient);
  /* Programs, or Program Templates (Glenn, 30 Dec 2026: "From the "Program Templates" list, we can assign/copy the
     program to a client"), on a tab of their own, remembered for the session. */
  const [view, setView] = useState(() => { try { return forClient ? "programs" : sessionStorage.getItem("coach-programs-view") || "programs"; } catch { return "programs"; } });
  /* A personal account: its own programs only, no templates (Glenn, 2 Jan 2027). */
  const tpl = !personal && view === "templates";
  useEffect(() => { try { sessionStorage.setItem("coach-programs-view", view); } catch { /* not kept */ } }, [view]);
  /* The answers to the first step, what kind of program, until the second is saved. */
  const [kind, setKind] = useState(null);
  /* A new program starts with a choice of two (Glenn, 29 Dec 2026: "Let's have two big buttons to choose from if they
     want to create one using Coach IQ or start from blank"): "iq", the questions one at a time (ProgramSteps), from
     which Coach IQ builds it; "blank", the empty program with suggestions, as Skip the questions gave before. */
  const [way, setWay] = useState("");
  const stopMaking = () => { setMaking(false); setKind(null); setWay(""); };
  const [places, setPlaces] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /* Archived, not deleted (Studio's "Archive, don't delete"; Run 1, U-5),
     and put back from there, as on Clients. */
  const [showPutAway, setShowPutAway] = useState(false);
  const [asking, setAsking] = useState(null);   // the program whose archiving is being confirmed
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState([]);
  const [confirming, setConfirming] = useState(null);   // { kind: "archive" | "restore", ids }
  const [notice, setNotice] = useState(null);
  const headRef = useRef(null);
  /* An archived program being deleted for good, asked first (Studio's Delete for good). */
  const [deleting, setDeleting] = useState(null);
  const [toast, setToast] = useState(null);
  const toastGone = useCallback(() => setToast(null), []);
  /* Log a session from the list: the whole program read first; one day opens its log, more ask which. */
  const [units] = useUnits();
  const [logging, setLogging] = useState(null);   // { program, day }
  const quickLog = async (p) => {
    setError("");
    try {
      const full = await apiRequest("GET", `/programs/${p.id}`);
      const days = full.days.filter(d => d.exercises.length > 0);
      setLogging({ program: full, day: days.length === 1 ? days[0] : null });
    } catch (err) { fail(err); }
  };

  useEffect(() => { try { openId ? sessionStorage.setItem("coach-program", openId) : sessionStorage.removeItem("coach-program"); } catch { /* not kept */ } }, [openId]);

  const fail = useCallback((err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message); }, [onSignedOut]);
  const load = useCallback(() => apiRequest("GET", "/programs").then(setData).catch(fail), [fail]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (making) apiRequest("GET", "/equipment").then(o => setPlaces(o.places.map(p => ({ id: p.id, name: p.name, fromStudio: !!p.fromStudio })))).catch(fail); }, [making, fail]);

  const create = async (body) => {
    setBusy(true); setError("");
    try { const p = await apiRequest("POST", "/programs", { ...body, ...kind, ...(tpl ? { template: true } : {}) }); stopMaking(); openNew(p.id); load(); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };
  const archive = async (p) => {
    setBusy(true); setError("");
    try { const o = await apiRequest("DELETE", `/programs/${p.id}`); setData(d => ({ ...d, ...o })); setAsking(null); setToast({ message: `${p.name} archived.`, id: Date.now() }); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };
  const deleteForGood = async (p) => {
    setBusy(true); setError("");
    try { const o = await apiRequest("DELETE", `/programs/${p.id}/for-good`); setData(d => ({ ...d, ...o })); setDeleting(null); setToast({ message: `${p.name} deleted.`, id: Date.now() }); }
    catch (err) { setDeleting(null); fail(err); } finally { setBusy(false); }
  };
  const putBack = async (p) => {
    setBusy(true); setError("");
    try { const o = await apiRequest("POST", `/programs/${p.id}/back`); setData(d => ({ ...d, ...o })); load(); if (!(tpl ? [] : o.putAway || []).length) setShowPutAway(false); setToast({ message: `${p.name} is back on your list.`, id: Date.now() }); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };

  const active = (clients || []).filter(c => !c.archived);
  const stuck = useStuck(headRef, openId);
  /* A program for the trainer themselves (their own record, Glenn 28 Dec 2026) says "For you". */
  const selfId = (clients || []).find(c => c.self)?.id;
  const list = (data ? (tpl ? (showPutAway ? data.putAwayTemplates || [] : data.templates || []) : showPutAway ? data.putAway || [] : data.programs) : [])
    .map(p => (selfId && p.clientId === selfId ? { ...p, forYou: true } : p));
  const awayCount = data ? (tpl ? data.putAwayTemplates || [] : data.putAway || []).length : 0;
  const pickView = (v) => { setView(v); setShowPutAway(false); setQuery(""); setPicking(false); setPicked([]); };
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? list.filter(p => `${p.name} ${p.clientName}`.toLowerCase().includes(q)) : list;
  }, [list, query]);
  const pickTab = (away) => { setShowPutAway(away); setAsking(null); setPicking(false); setPicked([]); };
  /* Several at once, one after another; any that couldn't be are named. */
  const runBulk = async ({ kind, ids }) => {
    setBusy(true); setError("");
    const failed = [];
    let last = null;
    for (const id of ids) {
      try { last = await apiRequest(kind === "archive" ? "DELETE" : "POST", kind === "archive" ? `/programs/${id}` : `/programs/${id}/back`); }
      catch (err) { if (err.status === 401) { onSignedOut?.(); return; } failed.push(id); }
    }
    if (last) setData(d => ({ ...d, ...last }));
    load();
    setBusy(false); setConfirming(null); setPicking(false); setPicked([]);
    const done = ids.length - failed.length;
    if (failed.length) {
      const names = failed.map(id => list.find(p => p.id === id)?.name || "");
      setNotice({ title: kind === "archive" ? "Not all were archived" : "Not all were put back", text: `${plural(done, "program")} done. These couldn't be, just now: ${names.join(", ")}. Try them again in a minute.` });
    } else setToast({ message: kind === "archive" ? `${plural(done, "program")} archived.` : `${plural(done, "program")} put back.`, id: Date.now() });
    if (kind === "restore") setShowPutAway(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-4">
      <Toast toast={toast} onGone={toastGone} />
      {logging && (
        <LogSession program={logging.program} day={logging.day} units={units} onSignedOut={onSignedOut} onClose={() => setLogging(null)}
          onSaved={(out, day) => {
            const name = day?.name || logging.day?.name;
            setLogging(null);
            setToast({ message: name ? `${name} logged.` : "Session logged.", id: Date.now() });
            load();
          }} />
      )}
      {/* Putting away asked in a dialog: the quiet icon on the card only asks,
          the weighty button lives here (Studio's "Quiet on the row, weighty in
          the dialog"), in place of a red strip inside the card. */}
      {asking && (
        <ConfirmDialog title={`Archive “${asking.name}”?`} yes={busy ? "Archiving…" : "Archive"} no="Keep it" busy={busy}
          onNo={() => setAsking(null)} onYes={() => archive(asking)}>
          It goes under Archived, where you can put it back.{asking.template ? " Clients' programs made from it keep their link, but its changes aren't offered while it is archived." : ""}
        </ConfirmDialog>
      )}
      {confirming && (
        <BulkConfirm title={confirming.kind === "archive" ? "Archive these programs?" : "Put these back?"} busy={busy}
          yes={confirming.kind === "archive" ? `Archive ${confirming.ids.length}` : `Put ${confirming.ids.length} back`}
          onYes={() => runBulk(confirming)} onNo={() => setConfirming(null)}
          text={confirming.kind === "archive"
            ? "They come off your list of programs, with every day, exercise and logged session kept. A copy already sent to a client stays with them."
            : "They go back on your list of programs exactly as they were."}
          names={confirming.ids.map(id => { const p = list.find(x => x.id === id); return p ? (p.template ? p.name : `${p.name}, for ${p.clientName}`) : ""; })} />
      )}
      {notice && <NoticeDialog title={notice.title} onClose={() => setNotice(null)}><p>{notice.text}</p></NoticeDialog>}
      {deleting && (
        <ConfirmDialog title={`Delete “${deleting.name}” for good?`} yes="Delete for good" no="Keep it" busy={busy}
          onNo={() => setDeleting(null)} onYes={() => deleteForGood(deleting)}>
          Its days and exercises go with it, and it can't be put back. A copy already sent to {deleting.clientName.split(" ")[0] || "the client"} in Messages stays with them.
        </ConfirmDialog>
      )}
      {/* The heading and New program stay put as the list scrolls (Studio's
          StickyTabHead, as on Clients); the main button on its line (Run 1, D-13). */}
      {openId && data ? <h1 className="sr-only">Programs</h1> : (
        /* Not while a new program's questions are open: it would cover their steps. */
        <div ref={headRef} className={making ? "pt-5 pb-3" : `cx-sticky-head${stuck ? " cx-glance-stuck" : ""}`} data-programs-head="">
          <div className="flex items-center justify-between gap-3">
            <h1 className="cx-display text-2xl">Programs</h1>
            {!making && data && (
              <button type="button" className="cx-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5" onClick={() => setMaking(true)} data-new={tpl ? "template" : "program"}>
                <Plus size={16} aria-hidden="true" /> {tpl ? "New template" : "New program"}
              </button>
            )}
          </div>
          <p className="text-sm mt-1" style={muted}>
            {!data ? "Loading…" : tpl ? `${plural((data.templates || []).length, "template")}${awayCount ? ` · ${awayCount} archived` : ""}`
              : `${plural(data.programs.length, "program")}${(data.putAway || []).length ? ` · ${data.putAway.length} archived` : ""}`}
          </p>
          {!making && data && !personal && (
            <div className="mt-3" data-programs-view="">
              {/* Grey, Studio's second tab look (Glenn, 1 Jan 2027: "the tab on this page should be the secondary
                  color"): the bottom bar is the one lit row. */}
              <SegRow label="Programs or templates" value={view} onPick={pickView}
                items={[{ key: "programs", label: "Programs", figure: data.programs.length }, { key: "templates", label: "Templates", figure: (data.templates || []).length }]} />
            </div>
          )}
        </div>
      )}
      {openId && data ? (
        <Designer key={openId} id={openId} personal={personal} goals={data.goals} vocab={data} billy={billy} clients={active} onSignedOut={onSignedOut} onSend={onSend} onBack={() => { setOpenId(null); setMade(""); setFresh(null); load(); }}
          startEditing={fresh === openId} notice={made}
          onOpen={(next, words, o) => { setMade(words); if (o && typeof o.template === "boolean") { setView(o.template ? "templates" : "programs"); setShowPutAway(false); } setOpenId(next); load(); }} />
      ) : browsing ? (
        <StoreBrowse base="/store" onBack={() => setBrowsing(false)} backLabel="Templates" onSignedOut={onSignedOut} />
      ) : (
        <>
          <p className="text-sm mb-4" style={muted}>
            {tpl ? "Programs you keep to use for any client. Use one for a client and Coach IQ fits it to them; kept in step, what you change in the template is offered to their program. Only you see your templates."
              : personal ? "Your own programs, day by day. Coach IQ checks each one as you build it and suggests what could come next. Only you see them."
              : "Programs you design for your clients, day by day. Coach IQ checks each one as you build it and suggests what could come next. Only you see your programs."}
          </p>
          {tpl && !making && (
            <button type="button" className="cx-link text-sm mb-4 -mt-2" onClick={() => { setBrowsing(true); window.scrollTo?.({ top: 0 }); }} data-store-browse-open="">
              <Store size={15} aria-hidden="true" /> Browse the Program Store
            </button>
          )}
          {error && <p className="text-sm mb-3" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
          {making ? (
            /* The frosted frame of the lists (calm look). */
            <section className="cx-card cx-panel cx-frost-behind p-4 mb-4">
              <h2 className="cx-display text-xl mb-3">{tpl ? "A new template" : "A new program"}</h2>
              {active.length === 0 && !tpl && !personal ? (
                <div className="grid gap-3">
                  <p className="text-sm" style={muted}>You have no clients yet. Add them on the Clients page first.</p>
                  <button type="button" className="cx-quiet py-2 text-sm justify-self-start px-4" onClick={stopMaking}>Cancel</button>
                </div>
              )
                : !data ? <LoadingLine />
                : !way ? (
                  <div className="grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button type="button" className="cx-btn-row cx-way" onClick={() => setWay("iq")} data-way="iq">
                        <CoachIQIcon size={28} aria-hidden="true" style={{ color: "var(--accent)" }} />
                        <span className="cx-way-title">Build it with Coach IQ</span>
                        <span className="cx-way-line">Answer a few questions, and Coach IQ makes the {tpl ? "template" : "program"} for you to change.</span>
                      </button>
                      <button type="button" className="cx-btn-row cx-way" onClick={() => setWay("blank")} data-way="blank">
                        <FilePlus size={28} aria-hidden="true" style={{ color: "var(--accent)" }} />
                        <span className="cx-way-title">Start from blank</span>
                        <span className="cx-way-line">An empty {tpl ? "template" : "program"}, with suggestions as you add the exercises yourself.</span>
                      </button>
                      {/* Part of the paid Personal Trainer Assistant (program-import.js): off for the free tier once there is one. */}
                      {billy?.available && (
                        <button type="button" className="cx-btn-row cx-way" onClick={() => setWay("file")} data-way="file">
                          <FileUp size={28} aria-hidden="true" style={{ color: "var(--accent)" }} />
                          <span className="cx-way-title">Bring in a program</span>
                          <span className="cx-way-line">From a PDF, photos or a spreadsheet: Coach reads it and matches the exercises, for you to check.</span>
                        </button>
                      )}
                    </div>
                    <button type="button" className="cx-quiet py-2 text-sm justify-self-center px-4" onClick={stopMaking}>Cancel</button>
                  </div>
                ) : way === "iq" ? (
                  <ProgramSteps vocab={data} clients={active} places={places} forClient={personal ? selfId : forClient} onSignedOut={onSignedOut} template={tpl} personal={personal}
                    onCancel={stopMaking}
                    onMade={(p) => { stopMaking(); openNew(p.id); load(); }} />
                ) : way === "file" ? (
                  <ProgramImport vocab={data} clients={active} places={places} forClient={forClient} template={tpl} personal={personal} selfId={selfId} onSignedOut={onSignedOut}
                    onCancel={stopMaking} onMade={(p) => { stopMaking(); openNew(p.id); load(); }} />
                ) : !kind ? (
                  <KindForm vocab={data} onCancel={stopMaking} onNext={setKind} />
                ) : (
                  <DetailsForm key={kind.kind} clients={tpl ? undefined : active} goals={data.goals || []} places={places} busy={busy} word="Start designing"
                    initial={{ goal: data.kinds.find(k => k.key === kind.kind)?.goal, ...(personal && selfId ? { clientId: selfId, name: "My program" } : forClient && active.some(c => c.id === forClient) ? { clientId: forClient, name: `${active.find(c => c.id === forClient).firstName}'s program` } : {}) }}
                    onBack={() => setKind(null)} onCancel={stopMaking} onSave={create} />
                )}
            </section>
          ) : null}
          {/* While a new program is being made, only its questions. */}
          {!making && data && (
            <>
              <SearchBox id="program-search" label={tpl ? "Search templates" : "Search programs"} value={query} onChange={setQuery} placeholder={tpl ? "Search by template" : personal ? "Search by program" : "Search by program or client"} />
              <div className="cx-card cx-panel cx-frost-behind overflow-hidden">
                {/* Archived only once something is (Studio: a list with nobody in it gets no tab). */}
                {(awayCount > 0 || showPutAway) && (
                  <div className="p-3 border-b" style={{ borderColor: "var(--iron-line)" }}>
                    <SegRow className="cx-seg-small" label="Which programs" value={showPutAway ? "away" : "active"} onPick={(k) => pickTab(k === "away")}
                      items={[{ key: "active", label: "Active", figure: tpl ? (data.templates || []).length : data.programs.length }, { key: "away", label: "Archived", figure: awayCount }]} />
                  </div>
                )}
                {shown.length === 0 ? (
                  <EmptyState>
                    {query.trim() ? `No program matches “${query.trim()}”.`
                      : showPutAway ? (tpl ? "You have no archived templates." : "You have no archived programs.")
                      : tpl ? "No templates yet. Tap New template, or Save as a template on any program."
                      : "No programs yet. Make the first one above."}
                  </EmptyState>
                ) : (
                  <>
                    <PickBar total={shown.length} count={(n) => plural(n, tpl ? "template" : "program")} picking={picking} picked={picked.length} archived={showPutAway}
                      onStart={() => { setPicking(true); setPicked([]); }} onAll={() => setPicked(picked.length === shown.length ? [] : shown.map(p => p.id))}
                      onStop={() => { setPicking(false); setPicked([]); }} onAct={() => setConfirming({ kind: showPutAway ? "restore" : "archive", ids: picked })} />
                    {/* Two across from a tablet up, as Clients (Studio's ClientBox). */}
                    <ul className="cx-client-box cx-client-box-two">
                      {shown.map(p => showPutAway && !picking ? (
                        <li key={p.id} className="cx-client-row flex items-start gap-3 px-4 py-3">
                          <ClipboardList size={20} className="flex-none mt-0.5" style={muted} aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold truncate">{p.name}</span>
                            <span className="block text-xs" style={muted}>{p.template ? "Template" : `For ${p.forYou ? "you" : p.clientName}`} · {p.kindLabel || p.goalLabel} · {plural(p.days, "day")}, {plural(p.exercises, "exercise")}</span>
                            {p.logged > 0 && <span className="block text-xs" style={muted}>Kept: {p.logged === 1 ? "a logged session uses" : `${p.logged} logged sessions use`} it.</span>}
                            <button type="button" className="cx-link text-sm mt-1 inline-flex items-center gap-1" disabled={busy} onClick={() => putBack(p)}><ArchiveRestore size={14} aria-hidden="true" /> Put back</button>
                          </span>
                          {/* Deleted for good only with nothing to lose (Studio's rule):
                              a logged session is changed against its program. */}
                          {p.logged ? null : (
                            <button type="button" className="cx-icon-btn cx-icon-bare flex-none" disabled={busy} onClick={() => setDeleting(p)} aria-label={`Delete ${p.name} for good`} title="Delete for good"><Trash2 size={14} style={muted} aria-hidden="true" /></button>
                          )}
                        </li>
                      ) : (
                        <ProgramRow key={p.id} p={p} picking={picking} picked={picked.includes(p.id)}
                          onPick={() => setPicked(x => (x.includes(p.id) ? x.filter(i => i !== p.id) : [...x, p.id]))}
                          onOpen={() => setOpenId(p.id)} onArchive={() => setAsking(p)} onLog={() => quickLog(p)} />
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </>
          )}
          {!data && !error && !making && <LoadingLine />}
        </>
      )}
    </div>
  );
}
