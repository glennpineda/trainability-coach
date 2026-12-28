import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Moon, Share2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { LoadingLine } from "../chrome/LoadingLine";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { DialogShell } from "../chrome/DialogShell";
import { OuraView } from "./OuraParts";

/**
 * The client's Oura ring on their record, under their Tests (Glenn, 28 Dec 2026: "All three", "All their
 * trainers"). Connected: readiness, their sessions' heart rate, their own workouts. Not yet: how they connect it,
 * on their own page (/me) when Coach keeps them, or by a link the trainer sends, seven days and once (a client of
 * Trainability Studio signs in on Studio's /me, which has no Oura yet).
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
  const first = c.firstName || "them";
  const load = useCallback(() => {
    apiRequest("GET", `/clients/${c.id}/oura?tz=${encodeURIComponent(zone())}`).then(setData)
      .catch(err => { if (err.status === 401) onSignedOut?.(); else setError("Oura couldn't be asked just now. Try again in a minute."); });
  }, [c.id, onSignedOut]);
  useEffect(() => { setData(null); load(); }, [load]);
  if (data && !data.configured) return null;
  const makeLink = async () => {
    setBusy(true); setError("");
    try { setLink(await apiRequest("POST", `/clients/${c.id}/oura/link`)); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <section className="mt-4 pt-3 border-t" style={{ borderColor: "var(--iron-line)" }} data-oura="">
      <div className="flex items-center gap-2 mb-2">
        <Moon size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        <h3 className="text-sm font-semibold flex-1">Oura ring</h3>
        {data?.connected && <span className="text-xs inline-flex items-center gap-1" style={{ color: "var(--moss)" }}><Check size={13} aria-hidden="true" /> Connected</span>}
      </div>
      {error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {!data ? (!error && <LoadingLine />) : data.connected ? (
        <>
          <OuraView data={data} />
          <button type="button" className="cx-btn-quiet px-3 py-2 text-sm mt-3" onClick={() => setStopping(true)} data-oura-stop="">Stop reading Oura</button>
        </>
      ) : (
        <div className="grid gap-2" data-oura-off="">
          {data.dropped && (
            <p className="text-sm" role="alert" style={{ color: "var(--ember)" }} data-oura-dropped="">
              {first}&apos;s Oura was connected, but stopped Coach reading it: {data.dropped.reason}.
            </p>
          )}
          <p className="text-sm" style={muted}>
            When {first} connects an Oura ring, you see their readiness before a session, their heart rate during it, and the
            workouts they do on their own. {data.studioClient ? `Send ${first} a link: they open it on their phone, sign in to Oura and agree.`
              : `${first} connects it on their own page in Coach (/me), or from a link you send.`}
          </p>
          <div>
            <button type="button" className="cx-btn-row" onClick={makeLink} disabled={busy} data-oura-link="">
              <Link2 size={15} aria-hidden="true" /> {busy ? "Making the link…" : `Link for ${first} to connect Oura`}
            </button>
          </div>
        </div>
      )}
      {link && (
        <DialogShell title={`A link for ${first}`} onClose={() => { setLink(null); setCopied(false); }}
          footer={<button type="button" className="cx-btn-primary w-full py-2.5" onClick={() => { setLink(null); setCopied(false); }}>Done</button>}>
          <p className="text-sm mb-3">Send it to {first} by text, email or message. It works once, for 7 days. When they have agreed on Oura&apos;s page, their ring shows here.</p>
          <div className="cx-input text-sm break-all select-all" style={{ color: "var(--ink)" }} data-oura-url="">{link.url}</div>
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" className="cx-btn-row"
              onClick={async () => { try { await navigator.clipboard.writeText(link.url); setCopied(true); } catch { /* select it by hand */ } }}>
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copied ? "Copied" : "Copy the link"}
            </button>
            {typeof navigator !== "undefined" && navigator.share && (
              <button type="button" className="cx-btn-row"
                onClick={() => navigator.share({ title: "Connect your Oura ring", text: `Connect your Oura ring to Trainability Coach:`, url: link.url }).catch(() => {})}>
                <Share2 size={15} aria-hidden="true" /> Share
              </button>
            )}
          </div>
        </DialogShell>
      )}
      {stopping && (
        <ConfirmDialog title={`Stop reading ${first}'s Oura?`} yes="Stop reading it" no="Keep it" busy={busy} onNo={() => setStopping(false)}
          onYes={async () => {
            setBusy(true);
            try { setData(await apiRequest("DELETE", `/clients/${c.id}/oura`).then(() => ({ ...data, connected: false }))); }
            catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
            finally { setBusy(false); setStopping(false); }
          }}>
          Coach deletes the key Oura gave it, for every trainer of {first}. To see it again, {first} connects it again.
        </ConfirmDialog>
      )}
    </section>
  );
}
