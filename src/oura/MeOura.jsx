import React, { useEffect, useState } from "react";
import { Check, Moon } from "lucide-react";
import { apiRequest } from "../lib/api";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { OuraConsent, OuraView } from "./OuraParts";

/**
 * Their Oura ring on their own page, /me (Glenn, 28 Dec 2026: "From their /me page"): what Coach will read and who
 * sees it, then **Connect Oura**, which goes to Oura's page to agree and comes back here; once connected, what the
 * ring says and **Disconnect**. Nothing shows on a copy of Coach without Oura set up.
 */
const muted = { color: "var(--iron)" };
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };
/* Back from Oura (server/oura.js finish): what to say. */
export const BACK_WORDS = {
  connected: "Your Oura ring is connected.",
  denied: "Oura wasn't connected: you didn't agree on Oura's page. Try again whenever you like.",
  scopes: "Oura wasn't connected: Coach needs your readiness, heart rate and workouts, and one was unticked. Try again and leave all three ticked.",
  expired: "That took too long. Tap Connect Oura again.",
  oura: "Oura didn't answer. Try again in a minute.",
};

export function MeOura({ me, onSignedOut, back, said = "" }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const load = () => apiRequest("GET", `/me/oura?tz=${encodeURIComponent(zone())}`).then(setData)
    .catch(err => { if (err.status === 401) onSignedOut?.(); else setData({ configured: false }); });
  useEffect(() => { load(); }, [me.client.id]);  // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !data.configured) return null;
  const trainer = me.self ? "you" : (me.trainerName ? me.trainerName.split(" ")[0] : "your trainer");
  return (
    <section className="cx-card p-4 sm:p-5" data-me-oura="">
      <div className="flex items-center gap-2 mb-2">
        <Moon size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <h2 className="cx-display text-xl flex-1">Your Oura ring</h2>
        {data.connected && <span className="text-xs inline-flex items-center gap-1" style={{ color: "var(--moss)" }}><Check size={13} aria-hidden="true" /> Connected</span>}
      </div>
      {/* Back from Oura, said once; "connected" only when it still is (Oura may refuse the key at once: then why). */}
      {back && !(back === "connected" && !data.connected) && <p className="text-sm mb-2" role="status" style={{ color: back === "connected" ? "var(--moss)" : "var(--ember)" }} data-oura-back={back}>{BACK_WORDS[back] || BACK_WORDS.oura}{back === "scopes" && said ? ` (Oura said it gave: ${said})` : ""}</p>}
      {!data.connected && data.dropped && (
        <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }} data-oura-dropped="">
          Oura was connected, but stopped Coach reading it: {data.dropped.reason}. Connect it again; if it happens again, tell {trainer === "you" ? "Trainability" : trainer}.
        </p>
      )}
      {error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {data.connected ? (
        <>
          <OuraView data={data} who="you" />
          <button type="button" className="cx-btn-quiet px-3 py-2 text-sm mt-3" onClick={() => setAsking(true)} data-oura-disconnect="">Disconnect Oura</button>
        </>
      ) : (
        <div className="grid gap-3">
          <OuraConsent trainer={trainer} self={!!me.self} />
          <button type="button" className="cx-btn-primary w-full py-2.5 text-base" disabled={busy} data-oura-connect=""
            onClick={async () => {
              setBusy(true); setError("");
              try { window.location.assign((await apiRequest("POST", "/me/oura/connect")).url); }
              catch (err) { setBusy(false); if (err.status === 401) onSignedOut?.(); else setError(err.message); }
            }}>
            {busy ? "Opening Oura…" : "Connect Oura"}
          </button>
          <p className="text-xs" style={muted}>You need an Oura ring and an Oura membership. Oura asks you to sign in and agree.</p>
        </div>
      )}
      {asking && (
        <ConfirmDialog title="Disconnect Oura?" yes="Disconnect" no="Keep it" busy={busy} onNo={() => setAsking(false)}
          onYes={async () => {
            setBusy(true);
            try { await apiRequest("DELETE", "/me/oura"); setData({ ...data, connected: false }); }
            catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
            finally { setBusy(false); setAsking(false); }
          }}>
          Coach deletes the key Oura gave it, and {trainer === "you" ? "nobody" : trainer} no longer sees your readiness, heart rate or workouts. Connect it again whenever you like.
        </ConfirmDialog>
      )}
    </section>
  );
}
