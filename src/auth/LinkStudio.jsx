import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DriftingHexes } from "../chrome/DriftingHexes";

/**
 * /link/studio: linking started from Studio (Glenn, 1 Jan 2027: Studio's Connect Coach button sends the trainer to
 * COACH_ORIGIN/link/studio). Signed in by now (App.jsx shows the sign-in page first, and this page after it, the
 * address kept): what the Link with Studio dialog does (LinkDialog.jsx goLink), at once, so they land on Studio's own
 * Link Coach page in one step. Linked already: Coach's home. A refusal is said, with the way back, as on /link/done.
 */
export function LinkStudio({ user, onHome }) {
  const [error, setError] = useState("");
  useEffect(() => {
    const home = () => { window.history.replaceState(null, "", "/"); try { sessionStorage.setItem("coach-tab", "home"); } catch { /* not kept */ } onHome(); };
    if (user.studioLinked) return home();
    let live = true;
    apiRequest("POST", "/link/start")
      .then(({ url }) => { if (live) window.location.assign(url); })
      .catch(err => {
        if (!live) return;
        if (err.status === 409 && err.code === "linked") return home();
        setError(err.status >= 500 || err.status === undefined ? "Couldn't reach Trainability. Go back to Coach and try again." : err.message || "That didn't work. Go back to Coach and try again.");
      });
    return () => { live = false; };
  }, [user.studioLinked, onHome]);
  return (
    <div className="min-h-dvh flex justify-center items-center p-3 relative" style={{ background: "var(--paper)" }} data-link-studio="">
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
        <DriftingHexes bodyShare={0.75} />
      </div>
      <div className="w-full max-w-sm relative z-10 cx-card p-6 space-y-4 text-center" style={{ borderRadius: 20, boxShadow: "0 10px 40px rgba(0,123,167,0.16)" }}>
        {error ? (<>
          <h1 className="cx-display text-2xl" style={{ color: "var(--accent)" }}>Not linked</h1>
          <p role="alert" className="text-sm" style={{ color: "var(--ink-soft)" }}>{error}</p>
          <a href="/" className="cx-btn-primary w-full text-base font-semibold inline-flex items-center justify-center" style={{ height: 50, borderRadius: 12 }}>Back to Coach</a>
        </>) : (
          <p className="text-base inline-flex items-center gap-2" role="status"><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Opening Trainability…</p>
        )}
      </div>
    </div>
  );
}
