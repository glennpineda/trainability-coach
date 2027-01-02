import React, { useCallback, useEffect, useRef, useState } from "react";
import { Archive, FolderOpen, Loader2, Upload, UserPlus, Users } from "lucide-react";
import { apiRequest } from "../lib/api";
import { TabHeading } from "./TabHeading";
import { SystemHealth } from "../chrome/SystemHealth";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { Picker } from "../chrome/Picker";

const muted = { color: "var(--iron)" };

/**
 * Installation, for the Primary Master: settings for this copy of Coach on
 * its server, as Studio has under Settings → Installation: System health
 * (chrome/SystemHealth.jsx, Studio's), then Where files are saved
 * (server/durable-home.js).
 *
 * The host rebuilds the app's own folder on every deploy, so what Coach
 * keeps on disk has to live where the host leaves it alone: on GoDaddy, its
 * Private Storage, /private. The app chooses that by itself; this is for
 * naming another. The server tries the folder before accepting it and says
 * why not in its own words. Nothing already saved is moved.
 */
export function InstallationTab({ onSignedOut }) {
  const [state, setState] = useState(null);
  const [folder, setFolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const fail = useCallback((err) => {
    if (err.status === 401) onSignedOut?.();
    else setError(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : err.message);
  }, [onSignedOut]);

  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/storage")
      .then(out => { if (alive) { setState(out); setFolder(out.chosen || ""); } })
      .catch(err => { if (alive) fail(err); });
    return () => { alive = false; };
  }, [fail]);

  const save = async (next) => {
    setBusy(true); setError(""); setDone("");
    try {
      const out = await apiRequest("PUT", "/storage", { folder: next });
      setState(out); setFolder(out.chosen || "");
      setDone(out.chosen ? `Files are now saved in ${out.folder}.` : `Back to the folder the app chooses: ${out.folder}.`);
    } catch (err) { fail(err); } finally { setBusy(false); }
  };

  const typed = folder.trim();
  const unchanged = typed === (state?.chosen || "");

  return (
    <div className="max-w-5xl mx-auto px-4">
      <TabHeading>Installation</TabHeading>
      <p className="text-sm -mt-2 mb-4" style={muted}>Settings for this copy of Coach on its server.</p>

      <NewAccounts onSignedOut={onSignedOut} />

      <SystemHealth onSignedOut={onSignedOut} />

      <OldPrograms onSignedOut={onSignedOut} />
      <OldClientPrograms onSignedOut={onSignedOut} />

      <section className="cx-card p-4">
        <h2 className="font-semibold flex items-center gap-2">
          <FolderOpen size={18} style={{ color: "var(--accent)" }} aria-hidden="true" /> Where files are saved
        </h2>
        <p className="text-sm mt-1 mb-3" style={muted}>
          Files Coach keeps are written to one folder on the server. It has to be a folder the host keeps when the
          app is deployed again, and outside the app's own folder.
        </p>

        {!state && !error && <p className="text-sm" style={muted}>Reading…</p>}
        {!state && error && <p className="text-sm" style={{ color: "var(--ember)" }}>{error}</p>}

        {state && (
          <div className="grid gap-3 text-sm">
            <div className="rounded-lg p-3" style={{ background: "var(--ghost-fill)" }}>
              <div className="text-xs uppercase tracking-wide" style={muted}>Saved in now</div>
              <div className="mt-1 break-all"><code>{state.filesIn}</code></div>
              <div className="text-xs mt-1" style={muted}>
                {state.fixed ? "Set in the host's own settings." : state.chosen ? "Inside the folder you named." : "Inside the folder the app chooses by itself."}
                {" "}{state.kept === 1 ? "1 file is" : `${state.kept || 0} files are`} in it.
              </div>
            </div>

            {state.unusable && (
              <p style={{ color: "var(--ember)" }}>
                The folder named before, <code>{state.unusable}</code>, can no longer be written to, so the app is
                using its own choice. Name it again, or another.
              </p>
            )}

            {state.fixed ? (
              <p style={muted}>
                The host's settings name this folder (<code>COACH_FILES_DIR</code>), and it is not changed from here.
              </p>
            ) : (
              <>
                <label className="grid gap-1">
                  <span className="text-xs" style={muted}>Folder on the server</span>
                  <input className="cx-input" value={folder} placeholder={state.automatic}
                    autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    onChange={e => { setFolder(e.target.value); setDone(""); }}
                    onKeyDown={e => { if (e.key === "Enter" && typed && !unchanged && !busy) save(typed); }} />
                </label>
                <p className="text-xs" style={muted}>
                  The full path, starting with a slash. Coach keeps its files in a <code>trainability-coach</code> folder
                  inside it. The app tries the folder first and changes nothing if it cannot write there. Files
                  already saved stay where they are: copy the <code>trainability-coach</code> folder across before
                  changing this, or pictures and videos in Messages and progress photos won&apos;t be found. A book
                  being read carries on where it is.
                </p>
                {error && <p style={{ color: "var(--ember)" }}>{error}</p>}
                {done && <p style={{ color: "var(--cerulean)" }}>{done}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="cx-btn-primary px-5 py-2 text-sm inline-flex items-center gap-2"
                    disabled={busy || !typed || unchanged} aria-busy={busy} onClick={() => save(typed)}>
                    {busy ? <><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Saving…</> : "Save folder"}
                  </button>
                  {state.chosen && (
                    <button type="button" className="cx-btn-quiet px-4 py-2 text-sm" disabled={busy} onClick={() => save("")}>
                      Let the app choose
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * New accounts (Glenn, 2 Jan 2027: "Can we put a master switch on account creation for Coach?", then "let's create a
 * tick box where we have the master switch for account creation, to allow trainers that already have account to send
 * invitations as well"): Studio's join page switch (its PlaceMemberships.jsx, "Open the join page", asked first), and
 * the tick box under it. Off, the sign-in page offers no new account; an invitation still makes one
 * (server/invitations.js).
 */
function NewAccounts({ onSignedOut }) {
  const [rules, setRules] = useState(null);
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/signup-rules").then(r => { if (alive) setRules(r); })
      .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); else setError(err.message); });
    return () => { alive = false; };
  }, [onSignedOut]);
  const save = async (change) => {
    setBusy(true); setError("");
    try { setRules(await apiRequest("PUT", "/signup-rules", change)); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(false); setAsking(null); }
  };
  return (
    <section className="cx-card p-4 mb-4" data-new-accounts="">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold flex items-center gap-2">
          <UserPlus size={18} style={{ color: "var(--accent)" }} aria-hidden="true" /> New accounts
        </h2>
        {rules && (
          <button type="button" role="switch" aria-checked={rules.open} aria-label="Anyone can make a Coach account" disabled={busy}
            className="flex flex-none mt-0.5" onClick={() => setAsking(!rules.open)} data-signup-switch="">
            <span className={`cx-switch${rules.open ? " cx-switch-on" : ""}`} aria-hidden="true" />
          </button>
        )}
      </div>
      {!rules && !error && <p className="text-sm mt-1" style={muted}>Reading…</p>}
      {rules && (
        <>
          <p className="text-sm mt-1" style={muted}>
            {rules.open
              ? "Anyone can make a Coach account from the sign-in page."
              : "Only people with an invitation can make a Coach account. Signing in is the same as ever."}
          </p>
          <label className="flex items-start gap-2 text-sm mt-3 select-none">
            <input type="checkbox" checked={rules.trainersInvite} disabled={busy} onChange={e => save({ trainersInvite: e.target.checked })}
              className="w-4 h-4 mt-0.5 flex-none" style={{ accentColor: "var(--cerulean)" }} data-trainers-invite="" />
            <span>
              Trainers can send invitations too
              <span className="block text-xs" style={muted}>Masters always can, from Settings › Invitations.</span>
            </span>
          </label>
        </>
      )}
      {error && <p className="text-sm mt-2" style={{ color: "var(--ember)" }}>{error}</p>}
      {asking !== null && (
        <ConfirmDialog title={asking ? "Open new accounts?" : "Close new accounts?"} yes={asking ? "Open" : "Close"} no="Dismiss"
          danger={!asking} busy={busy} onYes={() => save({ open: asking })} onNo={() => setAsking(null)}>
          {asking
            ? "Anyone will be able to make a Coach account from the sign-in page."
            : "The sign-in page will say new accounts are by invitation only. Everyone who has an account keeps signing in, and invitations still work."}
        </ConfirmDialog>
      )}
    </section>
  );
}

/**
 * Your programs from Studio 2 (Glenn, 2 Jan 2027: "Approve the list, build the import"; server/restore/studio2.js):
 * once, onto your own record, with what the library gains. Asked first; afterwards it only says when it was done.
 */
function OldPrograms({ onSignedOut }) {
  const [state, setState] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/restore/studio2").then(r => { if (alive) setState(r); })
      .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); else setError({ message: err.message }); });
    return () => { alive = false; };
  }, [onSignedOut]);
  const bring = async () => {
    setBusy(true); setError(null);
    try { setState(await apiRequest("POST", "/restore/studio2")); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError({ message: err.message, problems: err.data?.problems || [] }); }
    finally { setBusy(false); setAsking(false); }
  };
  if (!state && !error) return null;
  const done = state?.done;
  return (
    <section className="cx-card p-4 mb-4" data-old-programs="">
      <h2 className="font-semibold flex items-center gap-2">
        <Archive size={18} style={{ color: "var(--accent)" }} aria-hidden="true" /> Your programs from Studio 2
      </h2>
      {done ? (
        <p className="text-sm mt-1" style={muted} data-old-programs-done="">
          {done.programs} programs brought in on {new Date(done.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.
          They are on Programs, marked For you. The library gained {done.library?.exercises || 0} exercises and new names on {done.library?.named || 0}.
        </p>
      ) : state && (
        <>
          <p className="text-sm mt-1 mb-3" style={muted}>
            The {state.programs} programs you had in the old app, each exercise linked to the library. They go on your
            own record, and none of them is made current.
          </p>
          <button type="button" className="cx-btn-primary px-4 py-2.5 text-sm inline-flex items-center gap-2" disabled={busy} onClick={() => setAsking(true)} data-old-programs-bring="">
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
            {busy ? "Bringing them in…" : "Bring in my old programs"}
          </button>
        </>
      )}
      {error && (
        <div className="text-sm mt-2" style={{ color: "var(--ember)" }}>
          {error.message}
          {error.problems?.length > 0 && <ul className="list-disc pl-5 mt-1">{error.problems.slice(0, 8).map(p => <li key={p}>{p}</li>)}</ul>}
        </div>
      )}
      {asking && (
        <ConfirmDialog title="Bring in your old programs?" yes="Bring them in" no="Dismiss" danger={false} busy={busy} onYes={bring} onNo={() => setAsking(false)}>
          {`Your ${state.programs} programs from Studio 2 go on your own record, and the library gains the exercises and names you approved. This is done once. The library's part can be undone on Review Coach IQ, and any program can be archived.`}
        </ConfirmDialog>
      )}
    </section>
  );
}

/*
 * Their client programs from Studio 2 (server/restore/studio2-clients.js; Glenn, 2 Jan 2027: "What about the workout
 * programs I've created for my clients from Studio 2 … connect them with the clients I'm imported here?"). The file is
 * made on their own computer (scripts/studio2-client-export.py) and chosen here; the server matches each old client
 * to one of theirs, they confirm or pick, and each person is brought in by their own request, in turn. The file
 * button is Studio's (primitives.jsx, FileButton): "Choose a file", the file's name beside it.
 */
function OldClientPrograms({ onSignedOut }) {
  const [had, setHad] = useState(null);
  const [name, setName] = useState("");
  const [file, setFile] = useState(null);
  const [check, setCheck] = useState(null);
  const [pick, setPick] = useState({});
  const [extra, setExtra] = useState({ others: true, listings: true, measured: true });
  const [asking, setAsking] = useState(false);
  const [going, setGoing] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const input = useRef(null);
  const failed = useCallback((err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message); }, [onSignedOut]);
  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/restore/studio2-clients").then(r => { if (alive) setHad(r); }).catch(err => { if (alive && err.status !== 404) failed(err); });
    return () => { alive = false; };
  }, [failed]);
  const choose = async (f) => {
    setError(""); setCheck(null); setResult(null); setFile(null); setName(f?.name || "");
    if (!f) return;
    let parsed;
    try { parsed = JSON.parse(await f.text()); } catch { setError("That isn't the file from your old programs. Choose studio2-client-programs.json."); return; }
    try {
      const r = await apiRequest("POST", "/restore/studio2-clients", { file: parsed });
      setFile(parsed); setCheck(r);
      setPick(Object.fromEntries(r.people.filter(p => !p.done).map(p => [p.oldId, p.clientId])));
      setExtra({ others: !!r.others?.programs && !r.others.done, listings: !!r.listings?.own && !r.listings.done, measured: !!r.ownMeasured?.sets && !r.ownMeasured.done });
    } catch (err) { failed(err); }
  };
  if (!had) return null;
  const people = check?.people || [];
  const open = people.filter(p => !p.done);
  const chosen = open.filter(p => pick[p.oldId]);
  const notFound = open.filter(p => !p.clientId);
  /* Two clients with one name told apart by their email. */
  const twice = new Set((check?.clients || []).map(c => c.name).filter((n, i, all) => all.indexOf(n) !== i));
  const options = [{ value: "", label: "Skip them" }, ...(check?.clients || []).map(c => ({ value: c.id,
    label: `${c.name}${twice.has(c.name) && c.email ? ` · ${c.email}` : ""}${c.archived ? " (archived)" : ""}` }))];
  /* The other trainers' programs and their own old listings, when ticked and not done. */
  const others = check?.others?.programs && !check.others.done && extra.others ? check.others : null;
  const listings = check?.listings?.own && !check.listings.done && extra.listings ? check.listings : null;
  const ownMeasured = check?.ownMeasured?.sets && !check.ownMeasured.done && extra.measured ? check.ownMeasured : null;
  const total = chosen.reduce((n, p) => n + p.programs, 0) + (others?.programs || 0);
  const sets = chosen.reduce((n, p) => n + (p.measured || 0), 0) + (ownMeasured?.sets || 0);
  const sessions = chosen.reduce((n, p) => n + (p.logs || 0), 0);
  const steps = chosen.length + (others ? 1 : 0) + (listings ? 1 : 0) + (ownMeasured ? 1 : 0);
  const bring = async () => {
    setAsking(false); setError("");
    let made = 0, done = 0, theirs = 0, listed = null, measured = 0, logged = 0;
    const missed = [];
    const step = async (at, label, fn) => {
      setGoing({ at, of: steps });
      try { return await fn(); } catch (err) {
        if (err.status === 401) { onSignedOut?.(); throw err; }
        missed.push(`${label}: ${err.message}`); return null;
      }
    };
    for (let i = 0; i < chosen.length; i++) {
      const p = chosen[i];
      setGoing({ at: i + 1, of: steps });
      try {
        const r = await apiRequest("POST", "/restore/studio2-clients/person", { oldId: p.oldId, clientId: pick[p.oldId], programs: file.programs.filter(x => x[0] === p.oldId),
          measurements: file.measurements?.[p.oldId] || [] });
        made += r.made; measured += r.measured?.sets || 0; logged += r.logs?.saved || 0; done++;
      } catch (err) {
        if (err.status === 401) { onSignedOut?.(); return; }
        missed.push(`${p.name}: ${err.message}`);
      }
    }
    try {
      if (others) theirs = (await step(chosen.length + 1, "The other trainers' programs", () => apiRequest("POST", "/restore/studio2-clients/others", { programs: file.others })))?.made || 0;
      if (ownMeasured) measured += (await step(chosen.length + (others ? 2 : 1), "Your own measurements", () => apiRequest("POST", "/restore/studio2-clients/own-measurements", { measurements: file.ownMeasurements })))?.sets || 0;
      if (listings) listed = await step(steps, "Your old store listings", () => apiRequest("POST", "/restore/studio2-clients/own-listings", { listings: file.ownStore }));
    } catch { return; }
    setGoing(null);
    setResult({ made, done, missed, theirs, listed, measured, logged });
    setHad(await apiRequest("GET", "/restore/studio2-clients").catch(() => had));
    setCheck(null); setFile(null); setName("");
  };
  const row = (p) => (
    <li key={p.oldId} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5" data-old-client={p.oldId}>
      <div className="min-w-0 flex-1 basis-40">
        <div className="text-sm font-medium truncate">{p.name}</div>
        <div className="text-xs truncate" style={muted}>{[p.email, p.programs > 0 && `${p.programs} program${p.programs === 1 ? "" : "s"}`, p.logs > 0 && `${p.logs} session${p.logs === 1 ? "" : "s"}`, p.measured > 0 && `${p.measured} measurement${p.measured === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</div>
      </div>
      {p.done ? <span className="text-xs" style={muted}>Brought in</span> : (
        <div className="w-full sm:w-56">
          <Picker options={options} value={pick[p.oldId] || ""} onChange={v => setPick(was => ({ ...was, [p.oldId]: v }))}
            ariaLabel={`The client ${p.name} is`} buttonClass="w-full" />
          {p.clientId && pick[p.oldId] === p.clientId && <div className="text-xs mt-0.5" style={muted}>{p.how === "email" ? "Same email" : "Same name"}</div>}
        </div>
      )}
    </li>
  );
  return (
    <section className="cx-card p-4 mb-4" data-old-client-programs="">
      <h2 className="font-semibold flex items-center gap-2">
        <Users size={18} style={{ color: "var(--accent)" }} aria-hidden="true" /> Your client programs from Studio 2
      </h2>
      <p className="text-sm mt-1 mb-3" style={muted}>
        The programs you made for your clients in the old app, each exercise linked to the library. Choose the file made
        on your computer (studio2-client-programs.json). Each program goes on the client it was for, archived clients too,
        and none of them is made current. Their logged sessions and body measurements from the old app come with them.
        {had.people > 0 && ` So far, ${[`${had.programs} programs`, had.logs > 0 && `${had.logs} logged sessions`, had.measured > 0 && `${had.measured} measurement sets`].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1")} for ${had.people} ${had.people === 1 ? "person" : "people"} have been brought in.`}
      </p>
      {!going && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0" data-file-button="">
          <input ref={input} type="file" accept=".json,application/json" className="hidden" tabIndex={-1} aria-hidden="true"
            onChange={e => { const f = e.target.files?.[0] || null; e.target.value = ""; choose(f); }} />
          <button type="button" className="cx-btn-quiet text-sm px-3 py-1.5 inline-flex items-center gap-1.5" onClick={() => input.current?.click()} data-old-clients-choose="">
            <Upload size={14} aria-hidden="true" /> Choose a file
          </button>
          {name && <span className="text-sm min-w-0 break-all" style={muted}>{name}</span>}
        </div>
      )}
      {check && !going && (
        <div className="mt-3" data-old-clients-check="">
          <p className="text-sm">
            {[`${people.length} ${people.length === 1 ? "person" : "people"} in the file.`,
              open.length > notFound.length && `${open.length - notFound.length} matched to your clients.`,
              notFound.length > 0 && `${notFound.length} not found: choose who they are, or leave them skipped.`,
              people.length > open.length && `${people.length - open.length} already brought in.`].filter(Boolean).join(" ")}
          </p>
          {check.unknown.length > 0 && (
            <p className="text-sm mt-2" style={{ color: "var(--ember)" }}>Some exercises aren't in the library yet ({check.unknown.slice(0, 5).join(", ")}), so those people can't be brought in.</p>
          )}
          {notFound.length > 0 && (<>
            <h3 className="text-sm font-semibold mt-3">Not found</h3>
            <ul className="divide-y" style={{ borderColor: "var(--line)" }}>{notFound.map(row)}</ul>
          </>)}
          {open.length > notFound.length && (<>
            <h3 className="text-sm font-semibold mt-3">Matched</h3>
            <ul className="divide-y" style={{ borderColor: "var(--line)" }}>{open.filter(p => p.clientId).map(row)}</ul>
          </>)}
          {people.length > open.length && (<>
            <h3 className="text-sm font-semibold mt-3">Already brought in</h3>
            <ul className="divide-y" style={{ borderColor: "var(--line)" }}>{people.filter(p => p.done).map(row)}</ul>
          </>)}
          {(check.others?.programs > 0 || check.listings?.own > 0 || check.ownMeasured?.sets > 0) && (<>
            <h3 className="text-sm font-semibold mt-3">Also in the file</h3>
            <ul className="divide-y" style={{ borderColor: "var(--line)" }}>
              {check.others?.programs > 0 && (
                <li className="py-2.5 flex items-start gap-3" data-old-others="">
                  {check.others.done ? <span className="text-xs mt-0.5 shrink-0 order-2 ml-auto" style={muted}>Brought in</span>
                    : <input type="checkbox" className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: "var(--accent)" }} checked={extra.others}
                      onChange={e => setExtra(was => ({ ...was, others: e.target.checked }))} aria-label="Bring in the other trainers' programs" />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium">Programs by other trainers</div>
                    <div className="text-xs" style={muted}>
                      {`${check.others.programs} programs by ${check.others.trainers} trainers, on your own record. Each says who made it.`}
                      {check.others.listed > 0 && ` ${check.others.listed} had a store listing.`}
                    </div>
                  </div>
                </li>
              )}
              {check.ownMeasured?.sets > 0 && (
                <li className="py-2.5 flex items-start gap-3" data-old-own-measured="">
                  {check.ownMeasured.done ? <span className="text-xs mt-0.5 shrink-0 order-2 ml-auto" style={muted}>Brought in</span>
                    : <input type="checkbox" className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: "var(--accent)" }} checked={extra.measured}
                      onChange={e => setExtra(was => ({ ...was, measured: e.target.checked }))} aria-label="Bring in your own measurements" />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium">Your own measurements</div>
                    <div className="text-xs" style={muted}>{`${check.ownMeasured.sets} ${check.ownMeasured.sets === 1 ? "set" : "sets"} of your own, onto your own record.`}</div>
                  </div>
                </li>
              )}
              {check.listings?.own > 0 && (
                <li className="py-2.5 flex items-start gap-3" data-old-listings="">
                  {check.listings.done ? <span className="text-xs mt-0.5 shrink-0 order-2 ml-auto" style={muted}>Brought in</span>
                    : <input type="checkbox" className="mt-1 w-4 h-4 shrink-0" style={{ accentColor: "var(--accent)" }} checked={extra.listings}
                      onChange={e => setExtra(was => ({ ...was, listings: e.target.checked }))} aria-label="Bring in your old store listings" />}
                  <div className="min-w-0">
                    <div className="text-sm font-medium">Your old store listings</div>
                    <div className="text-xs" style={muted}>
                      {`${check.listings.own} of your own programs ${check.listings.own === 1 ? "was" : "were"} in the old store. Each becomes a template with its listing filled in (about, category, level, price), not on sale. Bring in your own programs above first.`}
                    </div>
                  </div>
                </li>
              )}
            </ul>
          </>)}
          {(open.length > 0 || others || listings || ownMeasured) && <button type="button" className="cx-btn-primary px-4 py-2.5 text-sm inline-flex items-center gap-2 mt-3" disabled={!steps}
            onClick={() => setAsking(true)} data-old-clients-bring="">
            <Archive size={16} aria-hidden="true" /> {total ? `Bring in ${total} programs` : sets ? `Bring in ${sets} measurements` : "Bring in the listings"}
          </button>}
        </div>
      )}
      {going && (
        <p className="text-sm flex items-center gap-2" data-old-clients-going="">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Bringing in {going.at} of {going.of}… Keep this page open.
        </p>
      )}
      {result && (
        <div className="text-sm mt-3" data-old-clients-done="">
          {result.done > 0 && `${result.made} programs brought in for ${result.done} ${result.done === 1 ? "person" : "people"}. They are on each client's Programs. `}
          {result.theirs > 0 && `${result.theirs} programs by other trainers are on your own record. `}
          {result.logged > 0 && `${result.logged} logged sessions are on their programs. `}
          {result.measured > 0 && `${result.measured} measurement sets are on each person's Measurements. `}
          {result.listed && `${result.listed.listings} of your old store listings are on Templates, not on sale.`}
          {result.missed.length > 0 && (<>
            <div className="mt-2" style={{ color: "var(--ember)" }}>Not brought in:</div>
            <ul className="list-disc pl-5 mt-1" style={{ color: "var(--ember)" }}>{result.missed.map(m => <li key={m}>{m}</li>)}</ul>
          </>)}
        </div>
      )}
      {error && <div className="text-sm mt-2" style={{ color: "var(--ember)" }}>{error}</div>}
      {asking && (
        <ConfirmDialog title="Bring in their programs?" yes="Bring them in" no="Dismiss" danger={false} onYes={bring} onNo={() => setAsking(false)}>
          {[chosen.length > 0 && `${chosen.reduce((n, p) => n + p.programs, 0)} programs go on ${chosen.length} ${chosen.length === 1 ? "client" : "clients"}, none made current.`,
            sessions > 0 && `${sessions} logged sessions come with their programs.`,
            sets > 0 && `${sets} measurement sets come too.`,
            others && `${others.programs} programs by other trainers go on your own record.`,
            listings && `Your ${listings.own} old store listings become templates, not on sale.`,
            "The library gains the exercises and names you approved. Anybody skipped can be brought in later with the same file."].filter(Boolean).join(" ")}
        </ConfirmDialog>
      )}
    </section>
  );
}
