import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { SAME_KEY } from "../chrome/SamePlaces";
import { DriftingHexes } from "../chrome/DriftingHexes";

/**
 * /link/done: back from Studio's Link Coach page (server/studio-link.js).
 * With a code, Coach's server trades it for the key; then Home, which says
 * once that they are linked (and asks about places both had). Dismissed at
 * Studio, straight back to Coach. A refusal is said, with the way back.
 */
export function LinkDone() {
  const [error, setError] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const home = () => window.location.replace("/");
    if (q.get("dismissed") || !q.get("code")) return home();
    apiRequest("POST", "/link/done", { code: q.get("code"), state: q.get("state") || "" })
      .then(({ samePlaces = [] }) => {
        try {
          sessionStorage.setItem("cx-linked", "1"); sessionStorage.setItem("coach-tab", "home");
          if (samePlaces.length) sessionStorage.setItem(SAME_KEY, JSON.stringify(samePlaces));
        } catch { /* not kept */ }
        home();
      })
      .catch(err => setError(err.status === 401 ? "Sign in to Coach first, then link your Trainability account from the account menu."
        : err.status >= 500 || err.status === undefined ? "Couldn't reach Trainability. Go back to Coach and try again." : err.message || "That didn't work. Go back to Coach and try again."));
  }, []);
  return (
    <div className="min-h-dvh flex justify-center items-center p-3 relative" style={{ background: "var(--paper)" }}>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
        <DriftingHexes bodyShare={0.75} />
      </div>
      <div className="w-full max-w-sm relative z-10 cx-card p-6 space-y-4 text-center" style={{ borderRadius: 20, boxShadow: "0 10px 40px rgba(0,123,167,0.16)" }}>
        {error ? (<>
          <h1 className="cx-display text-2xl" style={{ color: "var(--accent)" }}>Not linked</h1>
          <p role="alert" className="text-sm" style={{ color: "var(--ink-soft)" }}>{error}</p>
          <a href="/" className="cx-btn-primary w-full text-base font-semibold inline-flex items-center justify-center" style={{ height: 50, borderRadius: 12 }}>Back to Coach</a>
        </>) : (
          <p className="text-base inline-flex items-center gap-2" role="status"><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Linking your Trainability account…</p>
        )}
      </div>
    </div>
  );
}
