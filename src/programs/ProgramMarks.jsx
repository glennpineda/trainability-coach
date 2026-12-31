import React from "react";
import { EyeOff, Store } from "lucide-react";

/**
 * A program's marks beside its name (Glenn, 30 Dec 2026): **Current**, the client's current program, chosen by the
 * trainer; and **Hidden from Avery**, kept off the client's page. `who` is the client's first name ("you" for the
 * trainer's own record); and **Store listing**, a template whose listing for the Program Store has been started (step 1,
 * 31 Dec 2026). Nothing when none is set.
 */
export function ProgramMarks({ p, who = "the client", className = "" }) {
  if (!p.current && !p.hidden && !p.storeDraft) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 align-middle ${className}`} data-program-marks="">
      {p.current && <span className="cx-mark cx-mark-on" data-program-current="">Current</span>}
      {p.hidden && <span className="cx-mark" data-program-hidden=""><EyeOff size={11} aria-hidden="true" /> Hidden from {who}</span>}
      {/* A template with a Store listing started, a draft until it is sent and listed (docs/PROGRAM-STORE.md). */}
      {p.storeDraft && <span className="cx-mark" data-program-store=""><Store size={11} aria-hidden="true" /> Store listing</span>}
    </span>
  );
}
