import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useMySettings } from "../hooks/useUnits";
import { Select } from "./Picker";

/*
 * The trainer's own settings (Glenn, 19 Oct 2026: "For units and
 * measurement weeks, create a new settings item on the profile menu
 * containing those two"): their units, and how many weeks apart their
 * clients' measurements are due. Laid out as Accessibility is
 * (AccessibilityDialog.jsx): each a heading, a segmented row or a choice,
 * and a line saying what it does. Each trainer's own, kept in Coach.
 */

const UNITS = [["imperial", "Imperial", "lb, in, ft"], ["metric", "Metric", "kg, cm, m"]];
const WEEKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/* A retest's usual gaps: a training block (4 to 12 weeks), a season, half a year (server: up to 26). */
const RETEST_WEEKS = [4, 6, 8, 10, 12, 16, 26];

export function SettingsDialog({ onClose }) {
  const [s, change] = useMySettings();
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Units and measurements" className="cx-card w-full sm:max-w-lg p-5 grid gap-5 overflow-y-auto" style={{ maxHeight: "90dvh" }}>
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center gap-3 -mx-5 -mt-5 px-5 py-4 border-b" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl flex-1">Units and measurements</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close"><X size={16} aria-hidden="true" /></button>
        </div>

        <div role="group" aria-label="Units">
          <div className="text-sm font-semibold mb-1.5">Units</div>
          <div className="flex rounded-[10px] p-1 gap-1" style={{ background: "var(--ghost-fill)" }}>
            {UNITS.map(([key, word, hint]) => (
              <button key={key} type="button" aria-pressed={s.units === key} onClick={() => change({ units: key })}
                className="cx-chip flex-1 min-w-0 px-1.5 py-1.5 rounded-lg text-sm font-medium transition-colors"
                style={s.units === key ? { background: "var(--chalk)", color: "var(--ink)", boxShadow: "0 1px 2px rgba(23,42,58,0.15)" } : { color: "var(--iron)" }}>
                {word} <span className="text-xs font-normal" style={{ opacity: 0.8 }}>{hint}</span>
              </button>
            ))}
          </div>
          <div className="text-sm mt-2" style={{ color: "var(--iron)" }}>
            How weights, measurements and distances are shown to you, in Coach IQ and by Billy. Loads are rounded to what a gym has: 5 lb or 2.5 kg.
          </div>
        </div>

        <div role="group" aria-label="Measurements every">
          <label className="text-sm font-semibold mb-1.5 block" htmlFor="measure-every">Measurements every</label>
          <Select id="measure-every" className="cx-input text-sm" style={{ color: "var(--ink)" }}
            value={s.measureEvery} onChange={e => change({ measureEvery: Number(e.target.value) })}>
            {WEEKS.map(n => <option key={n} value={n}>{n === 1 ? "1 week" : `${n} weeks`}</option>)}
            <option value={0}>Off</option>
          </Select>
          <div className="text-sm mt-2" style={{ color: "var(--iron)" }}>
            {s.measureEvery
              ? `When a client's last measurements are ${s.measureEvery === 1 ? "a week" : `${s.measureEvery} weeks`} old, or they have none, the Clients list says Measurements due.`
              : "The Clients list never says Measurements due."}
          </div>
        </div>

        <div role="group" aria-label="New program every">
          <label className="text-sm font-semibold mb-1.5 block" htmlFor="program-every">New program every</label>
          <Select id="program-every" className="cx-input text-sm" style={{ color: "var(--ink)" }}
            value={s.programEvery} onChange={e => change({ programEvery: Number(e.target.value) })}>
            {WEEKS.map(n => <option key={n} value={n}>{n === 1 ? "1 week" : `${n} weeks`}</option>)}
            <option value={0}>Off</option>
          </Select>
          <div className="text-sm mt-2" style={{ color: "var(--iron)" }}>
            {s.programEvery
              ? `When a client's newest program is ${s.programEvery === 1 ? "a week" : `${s.programEvery} weeks`} old, or they have none, At a glance says they need a new program.`
              : "At a glance only counts clients with no program at all."}
          </div>
        </div>

        <div role="group" aria-label="Retest every">
          <label className="text-sm font-semibold mb-1.5 block" htmlFor="retest-every">Retest every</label>
          <Select id="retest-every" className="cx-input text-sm" style={{ color: "var(--ink)" }}
            value={s.retestEvery || 0} onChange={e => change({ retestEvery: Number(e.target.value) })}>
            <option value={0}>Off</option>
            {RETEST_WEEKS.map(n => <option key={n} value={n}>{n} weeks</option>)}
          </Select>
          <div className="text-sm mt-2" style={{ color: "var(--iron)" }}>
            {s.retestEvery
              ? `When a client's last fitness test is ${s.retestEvery} weeks old, or they have none, the Clients list says Tests due, and Coach IQ notes a load worked out from a 1RM older than that.`
              : "Nobody is shown as due a retest of their fitness tests."}
          </div>
        </div>

        {/* Glenn, 30 Dec 2026: "Maybe a setting on the trainer side as well that only allows current programs as the only
            visible program would be good". Off: clients see their current program first and the rest as earlier ones. */}
        <div role="group" aria-label="Clients' programs">
          <span className="text-sm font-semibold mb-1.5 block">Clients' programs</span>
          <button type="button" role="switch" aria-checked={!!s.onlyCurrent} className="flex items-center gap-2.5 text-sm text-left" onClick={() => change({ onlyCurrent: !s.onlyCurrent })} data-only-current="">
            <span className={`cx-switch${s.onlyCurrent ? " cx-switch-on" : ""}`} aria-hidden="true" />
            <span>Clients see only their current program</span>
          </button>
          <div className="text-sm mt-2" style={{ color: "var(--iron)" }}>
            {s.onlyCurrent
              ? "Their page shows only the program you made current. A client with no current program sees none until you make one current."
              : "Their page shows the program you made current first, and their others under Earlier programs, except any you hid."}
          </div>
        </div>

        <p className="text-xs" style={{ color: "var(--iron)" }}>These are yours; other trainers keep their own.</p>
      </div>
    </div>,
    document.body,
  );
}
