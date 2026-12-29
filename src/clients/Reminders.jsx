import React, { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { apiRequest } from "../lib/api";

/*
 * A client's reminders, each muted or on (Glenn, 28 Dec 2026: "We should be able to mute any of these programs,
 * measurements and tests due, and enable it back on the client settings again"): New program, Measurements and
 * Fitness tests on At a glance and the Clients list. Muted from At a glance's bell, or here; ticked is on. The tick
 * boxes are Notifications' (NotificationsDialog.jsx).
 */
const KINDS = [
  { kind: "program", label: "New program", detail: "When their program is old, or they have none" },
  { kind: "measure", label: "Measurements", detail: "By Measurements every" },
  { kind: "retest", label: "Fitness tests", detail: "By Retest every" },
  { kind: "quiet", label: "Gone quiet", detail: "No session logged for 2 weeks" },
];

export function Reminders({ client: c, onChanged, onSignedOut }) {
  const [muted, setMuted] = useState(c.muted || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setMuted(c.muted || []); }, [c.id, (c.muted || []).join()]);
  const flip = async (kind) => {
    const was = muted;
    const on = muted.includes(kind);
    setMuted(on ? muted.filter(k => k !== kind) : [...muted, kind]); setBusy(true); setError("");
    try {
      const r = await apiRequest("PUT", `/clients/${c.id}/reminders`, { kind, muted: !on });
      setMuted(r.muted || []); onChanged?.();
    } catch (err) {
      setMuted(was);
      if (err.status === 401) onSignedOut?.(); else setError(err.message || "Couldn't save that. Try again.");
    } finally { setBusy(false); }
  };
  return (
    <div className="sm:col-span-2 flex items-start gap-3 py-2" data-reminders="">
      <Bell size={18} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="text-xs" style={{ color: "var(--iron)" }} id={`reminders-${c.id}`}>Reminders</div>
        <div className="grid gap-1 mt-1" role="group" aria-labelledby={`reminders-${c.id}`}>
          {KINDS.map(k => {
            const checked = !muted.includes(k.kind);
            return (
              <button key={k.kind} type="button" role="checkbox" aria-checked={checked} onClick={() => flip(k.kind)} disabled={busy}
                className="w-full flex items-start gap-2 text-left py-1" data-reminder={k.kind}>
                <span className="mt-0.5 w-[18px] h-[18px] rounded flex items-center justify-center flex-none"
                  style={checked ? { background: "var(--fill-cerulean)", color: "#fff" } : { border: "2px solid var(--iron-line)" }}>
                  {checked && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                </span>
                <span>
                  <span className="block text-sm">{k.label}{!checked && <span style={{ color: "var(--iron)" }}> · muted</span>}</span>
                  <span className="block text-xs" style={{ color: "var(--iron)" }}>{k.detail}</span>
                </span>
              </button>
            );
          })}
        </div>
        {error && <p className="text-sm mt-1" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </div>
  );
}
