import React, { useCallback, useEffect, useState } from "react";
import { Archive, FolderOpen, Loader2, UserPlus } from "lucide-react";
import { apiRequest } from "../lib/api";
import { TabHeading } from "./TabHeading";
import { SystemHealth } from "../chrome/SystemHealth";
import { ConfirmDialog } from "../chrome/ConfirmDialog";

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
