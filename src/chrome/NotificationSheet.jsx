import React from "react";
import { createPortal } from "react-dom";
import { Bell, HeartPulse, Repeat, MessagesSquare, ClipboardList } from "lucide-react";

/**
 * Notifications, slid down from the top like a phone's (Studio's components/NotificationSheet.jsx; Glenn, 25 Dec 2026,
 * reviewing Getting around: "Notifications list"). Opened from Notifications in the account menu; the list is
 * useRecentNotices' (what was sent to this account in the last 30 days).
 *
 * - It slides down over the app on frosted glass, the app blurred behind it; each notification a rounded card with its
 *   icon, title, when, and its words. New ones (not seen before it opened) under **New**, the rest under **Earlier**.
 *   One with somewhere to go opens it.
 * - Put away by its bar at the foot (pushed up or tapped), a tap on the app behind, or Escape.
 * - Coach's one addition: **Settings for this device** at its foot, the push on and off that Notifications opened before.
 */
const SLIDE_MS = 280;
const ICON_OF = { client_message: MessagesSquare, client_pain: HeartPulse, client_change: Repeat, client_answers: ClipboardList };

/* "9:41 AM" today, "Mon 9:41 AM" this week, "Nov 2" before. */
const whenShort = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return time;
  if (now - d < 6 * 86_400_000) return `${d.toLocaleDateString("en-US", { weekday: "short" })} ${time}`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function NotificationSheet({ open, onClose, items = [], onSettings = null }) {
  const [drawn, setDrawn] = React.useState(open);
  const [down, setDown] = React.useState(false);
  React.useEffect(() => {
    if (open) {
      setDrawn(true);
      let inner = 0;
      const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setDown(true)); });
      return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
    }
    setDown(false);
    const t = setTimeout(() => setDrawn(false), SLIDE_MS);
    return () => clearTimeout(t);
  }, [open]);
  React.useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /* Pushed up by its bar: it follows the finger, and goes once pushed far enough (or tapped). */
  const [drag, setDrag] = React.useState(0);
  const from = React.useRef(null);
  const onDown = (e) => { from.current = e.clientY; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const onMove = (e) => { if (from.current !== null) setDrag(Math.min(0, e.clientY - from.current)); };
  const onUp = () => {
    if (from.current === null) return;
    const pushed = drag;
    from.current = null;
    setDrag(0);
    if (pushed < -60 || pushed === 0) onClose();
  };

  if (!drawn) return null;
  const fresh = items.filter(n => n.fresh);
  const earlier = items.filter(n => !n.fresh);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  return createPortal(
    <div className="cx-notes-root" role="dialog" aria-modal="true" aria-label="Notifications" data-notifications="">
      <div className={`cx-notes-back${down ? " cx-notes-back-on" : ""}`} onClick={onClose} aria-hidden="true" />
      <div className={`cx-notes-sheet${down ? " cx-notes-down" : ""}`}
        style={drag ? { transform: `translate(-50%, ${drag}px)`, transition: "none" } : undefined}>
        <div className="cx-notes-head">
          <div className="text-xs font-medium" style={{ color: "var(--iron)" }}>{today}</div>
          <div className="cx-display text-2xl" style={{ color: "var(--ink)" }}>Notifications</div>
        </div>
        <div className="cx-notes-list">
          {!items.length && (
            <div className="cx-notes-empty">
              <Bell size={28} aria-hidden="true" style={{ color: "var(--iron)", opacity: 0.6 }} />
              <div>No notifications yet.</div>
            </div>
          )}
          {fresh.length > 0 && <Group title="New" items={fresh} />}
          {earlier.length > 0 && <Group title={fresh.length ? "Earlier" : null} items={earlier} />}
          {onSettings && (
            <div className="flex justify-center pt-1 pb-2">
              <button type="button" className="cx-quiet px-3 py-1.5 text-sm" onClick={() => { onClose(); onSettings(); }}>Settings for this device</button>
            </div>
          )}
        </div>
        <button type="button" className="cx-notes-grab" aria-label="Put notifications away"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { from.current = null; setDrag(0); }}>
          <span aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body,
  );
}

function Group({ title, items }) {
  return (
    <section className="mb-2">
      {title && <div className="cx-notes-group">{title}</div>}
      <ul className="space-y-2">
        {items.map(n => {
          const Icon = ICON_OF[n.kind] || Bell;
          const body = (
            <>
              <span className="cx-notes-icon" aria-hidden="true"><Icon size={16} /></span>
              <span className="min-w-0 flex-1 text-left">
                <span className="flex items-baseline gap-2">
                  <span className="flex-1 min-w-0 truncate text-sm font-semibold" style={{ color: "var(--ink)" }}>{n.title || "Coach"}</span>
                  <span className="flex-none text-xs tabular-nums" style={{ color: "var(--iron)" }}>
                    {n.fresh && <span className="cx-recent-new" aria-label="New" />}{whenShort(n.at)}
                  </span>
                </span>
                <span className="block text-sm" style={{ color: "var(--ink)" }}>{n.body}</span>
              </span>
            </>
          );
          return (
            <li key={n.id}>
              {n.url
                ? <button type="button" className="cx-notes-card" onClick={() => window.location.assign(n.url)}>{body}</button>
                : <div className="cx-notes-card">{body}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
