import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, X } from "lucide-react";
import { apiRequest } from "../lib/api";

/**
 * Coach linked to Trainability Studio (server/studio-link.js; Glenn, 25 Dec
 * 2026: "coach needs to be on its own account, but just syncs what it needs
 * from studio"). Not linked: what linking does, and Continue to Trainability,
 * which opens Studio's own Link Coach page (they sign in there, in Studio's
 * look, and tap Link Coach) and comes back to Coach's /link/done (LinkDone.jsx).
 * Linked: Unlink, which ends Coach's key at Studio; what they made stays.
 * Studio's three lines (its CoachLinkPage.jsx) say what Coach may do.
 */
export async function goLink() {
  const { url } = await apiRequest("POST", "/link/start");
  window.location.assign(url);
}

function Line({ children }) {
  return (
    <li className="flex gap-2.5 items-start text-sm">
      <span className="w-5 h-5 flex-none rounded-full flex items-center justify-center mt-0.5" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
        <Check size={12} aria-hidden="true" />
      </span>
      <span>{children}</span>
    </li>
  );
}

export function LinkDialog({ user, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const linked = !!user?.studioLinked;
  const act = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (!linked) return await goLink();
      await apiRequest("DELETE", "/link");
      try { sessionStorage.setItem("coach-tab", "home"); } catch { /* not kept */ }
      window.location.reload();
    } catch (err) {
      setError(err.status >= 500 || err.status === undefined ? "Couldn't reach Trainability. Check your connection and try again." : err.message || "That didn't work. Try again.");
      setBusy(false);
    }
  };
  /* On the page itself: opened from the header, whose blur would hold a
     fixed layer inside it. */
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <div role="dialog" aria-label={linked ? "Your Trainability account" : "Link your Trainability account"} className="cx-card w-full sm:max-w-md p-5 grid gap-3">
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center gap-3 -mx-5 -mt-5 px-5 py-4 border-b" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl flex-1">{linked ? "Your Trainability account" : "Link your Trainability account"}</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close"><X size={16} aria-hidden="true" /></button>
        </div>
        {linked ? (
          <p className="text-sm" style={{ color: "var(--iron)" }}>
            Coach is linked to your Trainability account, so your clients and sessions from Trainability Studio show here.
            Unlink, and they stop showing until you link again. Everything you made in Coach stays yours.
          </p>
        ) : (<>
          <p className="text-sm" style={{ color: "var(--iron)" }}>
            If you train clients at Trainability, link your account once. Trainability Studio opens: sign in there and tap Link Coach.
          </p>
          <ul className="grid gap-2">
            <Line>Coach reads your clients and their numbers</Line>
            <Line>Coach adds and changes your clients</Line>
            <Line>Never payments, or other trainers&apos; clients</Line>
          </ul>
        </>)}
        {error && <p role="alert" className="text-sm" style={{ color: "var(--ember)" }}>{error}</p>}
        <div className="flex items-center gap-2">
          {/* Unlink, in ember with Keep it beside it, as Studio's Profile has it (its CoachLinkGroup.jsx). */}
          {linked ? (
            <button type="button" onClick={act} disabled={busy} aria-busy={busy} className="cx-btn-ember px-5 py-2 text-sm inline-flex items-center gap-2">
              {busy ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> One moment…</> : "Unlink"}
            </button>
          ) : (
            <button type="button" onClick={act} disabled={busy} aria-busy={busy} className="cx-btn-primary px-5 py-2 text-sm inline-flex items-center gap-2">
              {busy ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> One moment…</> : "Continue to Trainability"}
            </button>
          )}
          <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onClose}>{linked ? "Keep it" : "Not now"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
