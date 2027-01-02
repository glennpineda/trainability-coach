import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Moon, Share2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { LoadingLine } from "../chrome/LoadingLine";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { NoticeDialog } from "../chrome/NoticeDialog";
import { DialogShell } from "../chrome/DialogShell";
import { OuraView } from "./OuraParts";
import { localMinutes } from "../lib/oura";
import { LogSession } from "../programs/LogSession";
import { trackerOf, namesOf } from "../lib/trackers";

/**
 * The client's health tracker on their record, under their Tests (Glenn, 28 Dec 2026: "All three", "All their
 * trainers"; 29 Dec 2026, WHOOP and Fitbit too: one at a time). Connected: its mornings, their sessions' heart rate,
 * their own workouts. Not yet: how they connect one, on their own page (/me) when Coach keeps them, or by a link the
 * trainer sends, seven days and once, on which they pick theirs (a client of Trainability Studio signs in on Studio's
 * /me, which has none yet).
 */
const muted = { color: "var(--iron)" };
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };

export function OuraSection({ client: c, onSignedOut }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [copied, setCopied] = useState(false);
  /* Log it as a session (Glenn, 2 Jan 2027): a tracker's workout logged on their newest program, day and times filled. */
  const [logging, setLogging] = useState(null);
  const [noProgram, setNoProgram] = useState(false);
  const logIt = async (w) => {
    setError("");
    try {
      const { programs = [] } = await apiRequest("GET", "/programs");
      const mine = programs.filter(p => p.clientId === c.id && !p.template).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      if (!mine.length) { setNoProgram(true); return; }
      const program = await apiRequest("GET", `/programs/${mine[0].id}`);
      setLogging({ program: { clientName: `${c.firstName || ""} ${c.lastName || ""}`.trim(), clientId: c.id, ...program }, date: w.day, start: localMinutes(w.start), duration: w.minutes });
    } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); }
  };
  const first = c.firstName || "them";
  const kinds = data?.kinds || ["oura"];
  const t = trackerOf(data?.tracker);
  /* Several at once (Glenn, 2 Jan 2027): "Health trackers, Oura and Garmin"; Stop reading stops them all. */
  const theirs = (data?.trackers || []).map(x => x.kind);
  const several = !!data?.connected && theirs.length > 1;
  const stopName = several ? namesOf(theirs) : t.name;
  /* "an Oura ring, WHOOP or Fitbit", from those this copy of Coach can connect. */
  const choices = kinds.map(k => (k === "oura" ? "an Oura ring" : trackerOf(k).name));
  const which = choices.length > 1 ? `${choices.slice(0, -1).join(", ")} or ${choices.at(-1)}` : choices[0];
  const one = kinds.length === 1 ? trackerOf(kinds[0]).name : "a tracker";
  const load = useCallback(() => {
    apiRequest("GET", `/clients/${c.id}/tracker?tz=${encodeURIComponent(zone())}`).then(setData)
      .catch(err => { if (err.status === 401) onSignedOut?.(); else setError("The tracker couldn't be asked just now. Try again in a minute."); });
  }, [c.id, onSignedOut]);
  useEffect(() => { setData(null); load(); }, [load]);
  if (data && !data.configured) return null;
  const makeLink = async () => {
    setBusy(true); setError("");
    try { setLink(await apiRequest("POST", `/clients/${c.id}/tracker/link`)); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <section className="mt-4 pt-3 border-t" style={{ borderColor: "var(--iron-line)" }} data-oura="">
      <div className="flex items-center gap-2 mb-2">
        <Moon size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <h3 className="text-sm font-semibold flex-1">{several ? `Health trackers, ${namesOf(theirs)}` : data?.connected ? t.device : kinds.length === 1 ? trackerOf(kinds[0]).device : "Health tracker"}</h3>
        {data?.connected && <span className="text-xs inline-flex items-center gap-1" style={{ color: "var(--moss)" }}><Check size={13} aria-hidden="true" /> Connected</span>}
      </div>
      {error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {!data ? (!error && <LoadingLine />) : data.connected ? (
        <>
          <OuraView data={data} onLogIt={logIt} />
          {logging && (
            <LogSession program={logging.program} day={null} date={logging.date} start={logging.start} duration={logging.duration} past units={data.units}
              onClose={() => setLogging(null)} onSignedOut={onSignedOut} onSaved={() => { setLogging(null); load(); }} />
          )}
          {noProgram && (
            <NoticeDialog title="No program to log it on" onClose={() => setNoProgram(false)}>
              <p>A session is logged on a day of a program. Give {c.self ? "yourself" : first} a program first, on Programs.</p>
            </NoticeDialog>
          )}
          <button type="button" className="cx-btn-quiet px-3 py-2 text-sm mt-3" onClick={() => setStopping(true)} data-oura-stop="">Stop reading {several ? "them" : t.name}</button>
        </>
      ) : (
        <div className="grid gap-2" data-oura-off="">
          {data.dropped && (
            <p className="text-sm" role="alert" style={{ color: "var(--ember)" }} data-oura-dropped="">
              {first}&apos;s {trackerOf(data.dropped.kind).name} was connected, but stopped Coach reading it: {data.dropped.reason}.
            </p>
          )}
          <p className="text-sm" style={muted}>
            When {first} connects {which}, you see how ready they are before a session, their heart rate during it, and the
            workouts they do on their own. {data.studioClient ? `Send ${first} a link: they open it on their phone, pick theirs, sign in and agree.`
              : `${first} connects it on their own page in Coach (/me), or from a link you send.`}
          </p>
          <div>
            <button type="button" className="cx-btn-row" onClick={makeLink} disabled={busy} data-oura-link="">
              <Link2 size={15} aria-hidden="true" /> {busy ? "Making the link…" : `Link for ${first} to connect ${one}`}
            </button>
          </div>
        </div>
      )}
      {link && (
        <DialogShell title={`A link for ${first}`} onClose={() => { setLink(null); setCopied(false); }}
          footer={<button type="button" className="cx-btn-primary w-full py-2.5" onClick={() => { setLink(null); setCopied(false); }}>Done</button>}>
          <p className="text-sm mb-3">Send it to {first} by text, email or message. It works once, for 7 days. When they have agreed, what it records shows here.</p>
          <div className="cx-input text-sm break-all select-all" style={{ color: "var(--ink)" }} data-oura-url="">{link.url}</div>
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" className="cx-btn-row"
              onClick={async () => { try { await navigator.clipboard.writeText(link.url); setCopied(true); } catch { /* select it by hand */ } }}>
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copied ? "Copied" : "Copy the link"}
            </button>
            {typeof navigator !== "undefined" && navigator.share && (
              <button type="button" className="cx-btn-row"
                onClick={() => navigator.share({ title: "Connect your health tracker", text: `Connect your ${kinds.length === 1 ? trackerOf(kinds[0]).device : "health tracker"} to Trainability Coach:`, url: link.url }).catch(() => {})}>
                <Share2 size={15} aria-hidden="true" /> Share
              </button>
            )}
          </div>
        </DialogShell>
      )}
      {stopping && (
        <ConfirmDialog title={`Stop reading ${first}'s ${stopName}?`} yes="Stop reading it" no="Keep it" busy={busy} onNo={() => setStopping(false)}
          onYes={async () => {
            setBusy(true);
            try { setData(await apiRequest("DELETE", `/clients/${c.id}/tracker`).then(() => ({ ...data, connected: false }))); }
            catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
            finally { setBusy(false); setStopping(false); }
          }}>
          Coach deletes the {several ? `keys ${stopName} gave it` : `key ${data.tracker === "fitbit" ? "Google" : t.name} gave it`}, for every trainer of {first}. To see it again, {first} connects it again.
        </ConfirmDialog>
      )}
    </section>
  );
}
