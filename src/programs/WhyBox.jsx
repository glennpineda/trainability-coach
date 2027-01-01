import React from "react";

/* The optional Why on a change to a program (Glenn, 1 Jan 2027, choosing an optional Why box): kept with the change in
   the program's History (server/program-history.js). Left empty, History says who changed it and when. */
export function WhyBox({ value, onChange }) {
  return (
    <label className="grid gap-1 text-xs" style={{ color: "var(--iron)" }}>Why? (optional, kept in the program's History)
      <input className="cx-input text-sm" value={value} maxLength={400} onChange={e => onChange(e.target.value)} style={{ color: "var(--ink)" }}
        placeholder="Such as: too long for their lunch break" data-why-box="" />
    </label>
  );
}
