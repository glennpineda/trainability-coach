import React, { useEffect, useState } from "react";
import { Check, Moon } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DriftingHexes } from "../chrome/DriftingHexes";
import { CoachLockup } from "../auth/CoachLockup";
import { OuraConsent } from "./OuraParts";
import { backWords, TrackerChoices } from "./MeOura";
import { trackerOf } from "../lib/trackers";

/**
 * /oura?t=…: the link a trainer sends a client who can't sign in to Coach's /me (a client of Trainability Studio;
 * Glenn, 28 Dec 2026: "Studio prompt too", this link until Studio's /me has its own). Who it is from, what Coach will
 * read, and **Connect Oura** (since 29 Dec 2026 **Connect WHOOP** and **Connect Fitbit** beside it: they pick theirs);
 * back from the service (?oura=…&kind=…), how it went. The link is the key: seven days, once.
 */
const muted = { color: "var(--iron)" };

export function OuraLinkPage() {
  const q = new URLSearchParams(window.location.search);
  const t = q.get("t") || "";
  const back = q.get("oura");
  const backKind = q.get("kind") || "oura";
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    document.title = "Connect your health tracker · Trainability Coach";
    if (back || !t) return;
    apiRequest("GET", `/tracker/link?t=${encodeURIComponent(t)}`).then(setInfo).catch(err => setError(err.message || "This link doesn't work. Ask your trainer for a new one."));
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const trainer = info?.trainerName ? info.trainerName.split(" ")[0] : "your trainer";
  const kinds = info?.kinds || ["oura"];
  const only = kinds.length === 1 ? kinds[0] : null;
  const start = async (kind) => {
    setBusy(kind);
    try { window.location.assign((await apiRequest("POST", "/tracker/link/start", { t, kind })).url); }
    catch (err) { setBusy(""); setError(err.message); }
  };
  return (
    <div className="min-h-dvh flex justify-center items-center p-4 relative overflow-hidden" style={{ background: "var(--ground)" }}>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}><DriftingHexes bodyShare={1.3} /></div>
      <div className="w-full max-w-sm relative z-10 cx-card p-7 grid gap-4" style={{ borderRadius: 20, boxShadow: "0 18px 50px rgba(0,0,0,0.35)" }} data-oura-link-page="">
        <div className="flex flex-col items-center"><CoachLockup style={{ height: 52, width: "auto" }} /></div>
        {back ? (
          <div className="text-center grid gap-2" data-oura-back={back}>
            {back === "connected" && <Check size={36} className="mx-auto" style={{ color: "var(--moss)" }} aria-hidden="true" />}
            <h1 className="cx-display text-2xl">{back === "connected" ? "Connected" : "Not connected"}</h1>
            <p className="text-sm" style={muted}>{back === "connected" ? `Your ${trackerOf(backKind).device} is connected to Trainability Coach. You can close this page.` : backWords(back === "oura" ? "down" : back, backKind)}{back === "scopes" && q.get("said") ? ` (${trackerOf(backKind).name} said it gave: ${q.get("said")})` : ""}</p>
            {back === "connected" && <p className="text-xs" style={muted}>To disconnect, ask your trainer{backKind === "fitbit" ? ", or remove Trainability Coach from your Google account's connections." : `, or remove Trainability Coach in the ${trackerOf(backKind).name} app.`}</p>}
          </div>
        ) : error ? (
          <div className="text-center grid gap-2">
            <h1 className="cx-display text-2xl">Link not working</h1>
            <p className="text-sm" role="alert" style={muted}>{error}</p>
          </div>
        ) : !info ? null : (
          <>
            <h1 className="cx-display text-2xl text-center flex items-center justify-center gap-2"><Moon size={22} style={{ color: "var(--accent)" }} aria-hidden="true" /> Connect your {only ? trackerOf(only).device : "health tracker"}</h1>
            <p className="text-sm text-center">{info.trainerName || "Your trainer"} asked to see {only ? `your ${trackerOf(only).device}` : "your health tracker"} in Trainability Coach.</p>
            <OuraConsent trainer={trainer} kind={only} />
            {only ? (
              <>
                <button type="button" className="cx-btn-primary w-full py-2.5 text-base" disabled={!!busy} data-oura-connect="" onClick={() => start(only)}>
                  {busy ? `Opening ${trackerOf(only).name}…` : `Connect ${trackerOf(only).name}`}
                </button>
                <p className="text-xs text-center" style={muted}>{trackerOf(only).needs}</p>
              </>
            ) : <TrackerChoices kinds={kinds} busy={busy} onPick={start} />}
          </>
        )}
      </div>
    </div>
  );
}
