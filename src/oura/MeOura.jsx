import React, { useEffect, useState } from "react";
import { Check, Moon, Plus } from "lucide-react";
import { apiRequest } from "../lib/api";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { OuraConsent, OuraView } from "./OuraParts";
import { trackerOf } from "../lib/trackers";
import { Picker } from "../chrome/Picker";

/**
 * Their health tracker on their own page, /me (Glenn, 28 Dec 2026: "From their /me page"; 29 Dec 2026, WHOOP and
 * Fitbit too, one at a time): what Coach will read and who sees it, then **Connect Oura**, **Connect WHOOP** or
 * **Connect Fitbit** (those this copy of Coach can connect), which goes to that service's page to agree and comes back
 * here; once connected, what it says and **Disconnect**. Nothing shows on a copy of Coach without any set up.
 *
 * Several at once (Glenn, 2 Jan 2027: "Build two trackers at once"): with one connected, **Connect another tracker**
 * offers the rest; with two or more the card is **Your trackers**, each listed with its own **Disconnect**, and **Which
 * to use** has **Mornings from** and **Workouts from** (server/trackers.js: the chosen one first, another filling in).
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
  const [asking, setAsking] = useState(null);
  const [adding, setAdding] = useState(false);
  const load = () => apiRequest("GET", `/me/tracker?tz=${encodeURIComponent(zone())}`).then(setData)
    .catch(err => { if (err.status === 401) onSignedOut?.(); else setData({ configured: false }); });
  /* Again after a session is logged here, so its workout moves onto it. */
  useEffect(() => { load(); }, [me.client.id, logged]);  // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !data.configured) return null;
  const trainer = me.self ? "you" : (me.trainerName ? me.trainerName.split(" ")[0] : "your trainer");
  const kinds = data.kinds || ["oura"];
  const t = trackerOf(data.tracker);
  const only = kinds.length === 1 ? kinds[0] : null;
  const mine = data.connected ? (data.trackers?.length ? data.trackers.map(x => x.kind) : [data.tracker]) : [];
  const several = mine.length > 1;
  const more = kinds.filter(k => !mine.includes(k));
  const stopping = asking ? trackerOf(asking) : t;
  const choose = async (which, kind) => {
    setBusy(which); setError("");
    try { await apiRequest("PUT", "/me/tracker/use", { [which]: kind }); await load(); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(""); }
  };
  const connect = async (kind) => {
    setBusy(kind); setError("");
    try { window.location.assign((await apiRequest("POST", "/me/tracker/connect", { kind })).url); }
    catch (err) { setBusy(""); if (err.status === 401) onSignedOut?.(); else setError(err.message); }
  };
  return (
    <section className="cx-card p-4 sm:p-5" data-me-oura="">
      <div className="flex items-center gap-2 mb-2">
        <Moon size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <h2 className="cx-display text-xl flex-1">{several ? "Your trackers" : data.connected ? `Your ${t.device}` : only ? `Your ${trackerOf(only).device}` : "Your health tracker"}</h2>
        {data.connected && !several && <span className="text-xs inline-flex items-center gap-1" style={{ color: "var(--moss)" }}><Check size={13} aria-hidden="true" /> Connected</span>}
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
          {several && (
            <div className="grid gap-3 mb-4" data-trackers-which="">
              <ul className="grid gap-1.5" aria-label="Connected">
                {mine.map(k => (
                  <li key={k} className="flex items-center gap-2 text-sm" data-tracker-row={k}>
                    <Check size={14} aria-hidden="true" style={{ color: "var(--moss)" }} />
                    <span className="flex-1 font-medium">{trackerOf(k).device[0].toUpperCase() + trackerOf(k).device.slice(1)}</span>
                    <button type="button" className="cx-link text-sm" onClick={() => setAsking(k)} data-oura-disconnect={k}>Disconnect</button>
                  </li>
                ))}
              </ul>
              <div>
                <h3 className="text-sm font-semibold mb-1.5">Which to use</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[["mornings", "Mornings from", data.morningsFrom], ["workouts", "Workouts from", data.workoutsFrom]].map(([which, label, value]) => (
                    <label key={which} className="grid gap-1 text-xs" style={muted}>
                      {label}
                      <Picker options={mine.map(k => ({ value: k, label: trackerOf(k).name }))} value={value || mine[0]} disabled={!!busy}
                        ariaLabel={label} onChange={(k) => { if (k !== value) choose(which, k); }} buttonProps={{ "data-tracker-use": which }} />
                    </label>
                  ))}
                </div>
                <p className="text-xs mt-1.5" style={muted}>Mornings are your readiness, sleep and resting heart rate; workouts are your own workouts and your heart rate in a session. Where one has nothing for a day, the other fills in, and says so. Scores are never averaged: each maker works its own out differently.</p>
              </div>
            </div>
          )}
          <OuraView data={data} who="you" onLogIt={onLogIt} />
          <div className="flex flex-wrap gap-2 mt-3">
            {!several && <button type="button" className="cx-btn-quiet px-3 py-2 text-sm" onClick={() => setAsking(data.tracker)} data-oura-disconnect="">Disconnect {t.name}</button>}
            {more.length > 0 && !adding && (
              <button type="button" className="cx-btn-quiet px-3 py-2 text-sm inline-flex items-center gap-1.5" onClick={() => setAdding(true)} data-tracker-add="">
                <Plus size={15} aria-hidden="true" /> Connect another tracker
              </button>
            )}
          </div>
          {adding && more.length > 0 && (
            <div className="grid gap-3 mt-3" data-tracker-more="">
              <p className="text-sm" style={muted}>Both stay connected. Coach reads the same from the one you add, and you choose which your mornings and your workouts come from.</p>
              <OuraConsent trainer={trainer} self={!!me.self} kind={more.length === 1 ? more[0] : null} />
              <TrackerChoices kinds={more} busy={busy} onPick={connect} />
            </div>
          )}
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
        <ConfirmDialog title={`Disconnect ${stopping.name}?`} yes="Disconnect" no="Keep it" busy={!!busy} onNo={() => setAsking(null)}
          onYes={async () => {
            setBusy("stop");
            try { await apiRequest("DELETE", `/me/tracker?kind=${encodeURIComponent(asking)}`); await load(); }
            catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
            finally { setBusy(""); setAsking(null); }
          }}>
          Coach deletes the key {asking === "fitbit" ? "Google" : stopping.name} gave it, and {trainer === "you" ? "nobody" : trainer} no longer sees what it records{several ? `; your ${mine.filter(k => k !== asking).map(k => trackerOf(k).name).join(" and ")} stays connected` : ""}. Connect it again whenever you like.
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
