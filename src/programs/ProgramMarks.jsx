import React from "react";
import { EyeOff } from "lucide-react";

/**
 * A program's marks beside its name (Glenn, 30 Dec 2026): **Current**, the client's current program, chosen by the
 * trainer; and **Hidden from Avery**, kept off the client's page. `who` is the client's first name ("you" for the
 * trainer's own record); nothing when neither is set.
 */
export function ProgramMarks({ p, who = "the client", className = "" }) {
  if (!p.current && !p.hidden) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 align-middle ${className}`} data-program-marks="">
      {p.current && <span className="cx-mark cx-mark-on" data-program-current="">Current</span>}
      {p.hidden && <span className="cx-mark" data-program-hidden=""><EyeOff size={11} aria-hidden="true" /> Hidden from {who}</span>}
    </span>
  );
}
