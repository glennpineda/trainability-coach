import React, { useEffect, useState } from "react";
import { Check, Moon } from "lucide-react";
import { apiRequest } from "../lib/api";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { OuraConsent, OuraView } from "./OuraParts";
import { trackerOf } from "../lib/trackers";

/**
 * Their health tracker on their own page, /me (Glenn, 28 Dec 2026: "From their /me page"; 29 Dec 2026, WHOOP and
 * Fitbit too, one at a time): what Coach will read and who sees it, then **Connect Oura**, **Connect WHOOP** or
 * **Connect Fitbit** (those this copy of Coach can connect), which goes to that service's page to agree and comes back
 * here; once connected, what it says and **Disconnect**. Nothing shows on a copy of Coach without any set up.
 */
const muted = { color: "var(--iron)" };
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };
/* Back from the service (server/oura.js, tracker-core.js finish): what to say. */
export const backWords = (back, kind = "oura") => {
  const t = trackerOf(kind);
  const words = {
    connected: `Your ${t.device} is connected.`,
    denied: `${t.name} wasn't connected: you didn't agree on ${kind === "fitbit" ? "Google" : t.name}'s page. Try again whenever you like.`,
    scopes: kind === "garmin" ? "Garmin wasn't connected: Coach needs your health or your activities, and both were unticked. Try again and leave them ticked."
      : kind === "oura" ? "Oura wasn't connected: Coach needs your readiness, heart rate and workouts, and one was unticked. Try again and leave all three ticked."
      : `${t.name} wasn't connected: one of the things Coach reads was unticked. Try again and leave them all ticked.`,
    notlinked: "Fitbit wasn't connected: Google Health isn't set up yet. Open the Fitbit app, follow its steps to move to your Google account, then try again.",
    expired: `That took too long. Tap Connect ${t.name} again.`,
    down: `${t.name} didn't answer. Try again in a minute.`,
  };
  return words[back] || words.down;
};
export const BACK_WORDS = { connected: backWords("connected"), denied: backWords("denied"), scopes: backWords("scopes"), expired: backWords("expired"), oura: backWords("down") };

export function MeOura({ me, onSignedOut, back, said = "", backKind = "oura", onLogIt = null, logged = 0 }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const load = () => apiRequest("GET", `/me/tracker?tz=${encodeURIComponent(zone())}`).then(setData)
    .catch(err => { if (err.status === 401) onSignedOut?.(); else setData({ configured: false }); });
  /* Again after a session is logged here, so its workout moves onto it. */
  useEffect(() => { load(); }, [me.client.id, logged]);  // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !data.configured) return null;
  const trainer = me.self ? "you" : (me.trainerName ? me.trainerName.split(" ")[0] : "your trainer");
  const kinds = data.kinds || ["oura"];
  const t = trackerOf(data.tracker);
  const only = kinds.length === 1 ? kinds[0] : null;
  const connect = async (kind) => {
    setBusy(kind); setError("");
    try { window.location.assign((await apiRequest("POST", "/me/tracker/connect", { kind })).url); }
    catch (err) { setBusy(""); if (err.status === 401) onSignedOut?.(); else setError(err.message); }
  };
  return (
    <section className="cx-card p-4 sm:p-5" data-me-oura="">
      <div className="flex items-center gap-2 mb-2">
        <Moon size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <h2 className="cx-display text-xl flex-1">{data.connected ? `Your ${t.device}` : only ? `Your ${trackerOf(only).device}` : "Your health tracker"}</h2>
        {data.connected && <span className="text-xs inline-flex items-center gap-1" style={{ color: "var(--moss)" }}><Check size={13} aria-hidden="true" /> Connected</span>}
      </div>
      {/* Back from the service, said once; "connected" only when it still is (it may refuse the key at once: then why). */}
      {back && !(back === "connected" && !data.connected) && <p className="text-sm mb-2" role="status" style={{ color: back === "connected" ? "var(--moss)" : "var(--ember)" }} data-oura-back={back}>{backWords(back === "oura" ? "down" : back, backKind)}{back === "scopes" && said ? ` (${trackerOf(backKind).name} said it gave: ${said})` : ""}</p>}
      {!data.connected && data.dropped && (
        <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }} data-oura-dropped="">
          {trackerOf(data.dropped.kind).name} was connected, but stopped Coach reading it: {data.dropped.reason}. Connect it again; if it happens again, tell {trainer === "you" ? "Trainability" : trainer}.
        </p>
      )}
      {error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {data.connected ? (
        <>
          <OuraView data={data} who="you" onLogIt={onLogIt} />
          <button type="button" className="cx-btn-quiet px-3 py-2 text-sm mt-3" onClick={() => setAsking(true)} data-oura-disconnect="">Disconnect {t.name}</button>
        </>
      ) : only ? (
        <div className="grid gap-3">
          <OuraConsent trainer={trainer} self={!!me.self} kind={only} />
          <button type="button" className="cx-btn-primary w-full py-2.5 text-base" disabled={!!busy} data-oura-connect="" onClick={() => connect(only)}>
            {busy ? `Opening ${trackerOf(only).name}…` : `Connect ${trackerOf(only).name}`}
          </button>
          <p className="text-xs" style={muted}>{trackerOf(only).needs}</p>
        </div>
      ) : (
        <div className="grid gap-3">
          <OuraConsent trainer={trainer} self={!!me.self} kind={null} />
          <TrackerChoices kinds={kinds} busy={busy} onPick={connect} />
        </div>
      )}
      {asking && (
        <ConfirmDialog title={`Disconnect ${t.name}?`} yes="Disconnect" no="Keep it" busy={!!busy} onNo={() => setAsking(false)}
          onYes={async () => {
            setBusy("stop");
            try { await apiRequest("DELETE", "/me/tracker"); setData({ ...data, connected: false, tracker: null }); }
            catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
            finally { setBusy(""); setAsking(false); }
          }}>
          Coach deletes the key {data.tracker === "fitbit" ? "Google" : t.name} gave it, and {trainer === "you" ? "nobody" : trainer} no longer sees what it records. Connect it again whenever you like.
        </ConfirmDialog>
      )}
    </section>
  );
}

/** One button for each tracker, with what each needs; connecting one replaces any other. */
export function TrackerChoices({ kinds, busy, onPick }) {
  return (
    <div className="grid gap-2" data-tracker-choices="">
      {kinds.map(k => (
        <div key={k}>
          <button type="button" className="cx-btn-quiet w-full py-2.5 text-base" disabled={!!busy} data-oura-connect={k} onClick={() => onPick(k)}>
            {busy === k ? `Opening ${trackerOf(k).name}…` : `Connect ${trackerOf(k).name}`}
          </button>
          <p className="text-xs mt-1" style={muted}>{trackerOf(k).needs}</p>
        </div>
      ))}
    </div>
  );
}
