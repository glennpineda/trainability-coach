import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DriftingHexes } from "../chrome/DriftingHexes";

/**
 * /training: the trainer's own training, from Studio's Coach card (server/trainer-summary.js selfOf; Glenn, 1 Jan 2027).
 * Signed in by now (App.jsx shows the sign-in page first, the address kept). Then:
 * - /training?start=1 (no program of their own yet): Programs, starting a new one for themselves, as At a glance's
 *   Your training does (Shell's newProgramFor, through coach-new-program).
 * - /training?log=<day id>: their own page (POST /me/as-self, as the account menu's My training page), opening that
 *   workout ready to log (MePage reads ?log).
 * - /training: their own page.
 */
export function OwnPageGo({ onCoach }) {
  const [error, setError] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    let live = true;
    (async () => {
      if (q.get("start")) {
        const { client } = await apiRequest("GET", "/self");
        try { sessionStorage.setItem("coach-new-program", client.id); sessionStorage.removeItem("coach-program"); sessionStorage.setItem("coach-tab", "programs"); } catch { /* not kept */ }
        window.history.replaceState(null, "", "/");
        if (live) onCoach();
        return;
      }
      const out = await apiRequest("POST", "/me/as-self");
      const log = q.get("log");
      window.location.assign(`${out.url || "/me"}${log ? `?log=${encodeURIComponent(log)}` : ""}`);
    })().catch(err => {
      if (live) setError(err.status >= 500 || err.status === undefined ? "Couldn't reach Coach. Check your connection and try again." : err.message || "That didn't work. Try again.");
    });
    return () => { live = false; };
  }, [onCoach]);
  return (
    <div className="min-h-dvh flex justify-center items-center p-3 relative" style={{ background: "var(--paper)" }} data-own-page-go="">
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
        <DriftingHexes bodyShare={0.75} />
      </div>
      <div className="w-full max-w-sm relative z-10 cx-card p-6 space-y-4 text-center" style={{ borderRadius: 20, boxShadow: "0 10px 40px rgba(0,123,167,0.16)" }}>
        {error ? (<>
          <h1 className="cx-display text-2xl" style={{ color: "var(--accent)" }}>Couldn&apos;t open it</h1>
          <p role="alert" className="text-sm" style={{ color: "var(--ink-soft)" }}>{error}</p>
          <a href="/" className="cx-btn-primary w-full text-base font-semibold inline-flex items-center justify-center" style={{ height: 50, borderRadius: 12 }}>Back to Coach</a>
        </>) : (
          <p className="text-base inline-flex items-center gap-2" role="status"><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Opening your training…</p>
        )}
      </div>
    </div>
  );
}
