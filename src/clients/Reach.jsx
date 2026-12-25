import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mail, MessageCircle, MessageSquareText, Phone, Send } from "lucide-react";

/*
 * Reach a client from wherever they are named: Studio's ReachCard and
 * ReachOut (its components/ReachOut.jsx; Glenn, 2 Dec 2026 there: "Yes, with
 * your picks", on "Text or call wherever a client is named"), brought to
 * Coach's Clients list and a client's card in Phase 3 (Glenn, 25 Dec 2026:
 * "Message button on rows"). One quiet button opening a short menu: Message
 * (their conversation in Coach, only for a client kept in Trainability,
 * whose client page is where they read it), Email, Text message and Phone
 * call, each through this phone's own app, as Studio's People card does.
 * Studio's Billy calls and its own email and text sheets aren't Coach's.
 */
export function Reach({ client: c, onMessage, size = 16 }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(null);
  const button = useRef(null);
  const menu = useRef(null);
  const first = c.firstName || "them";
  const name = `${c.firstName || ""} ${c.lastName || ""}`.trim() || "this client";
  const number = String(c.phone || "").replace(/[^\d+]/g, "");
  const chat = onMessage && !c.archived && !String(c.id).startsWith("cli");
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const r = button.current.getBoundingClientRect();
    const w = 220;
    setAt({ top: Math.min(r.bottom + 6, window.innerHeight - 220), left: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), width: w });
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!menu.current?.contains(e.target) && !button.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    const gone = () => setOpen(false);
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", gone, true);
    return () => { document.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key); window.removeEventListener("scroll", gone, true); };
  }, [open]);
  if (!chat && !c.email && !number) return null;
  const item = "w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left hover:bg-[var(--ghost-fill)]";
  const icon = { size: 16, "aria-hidden": true, style: { color: "var(--accent)" } };
  return (
    <>
      <button ref={button} type="button" className="cx-icon-btn cx-icon-bare flex-none" aria-haspopup="menu" aria-expanded={open}
        aria-label={`Message, email, text or call ${name}`} title="Message, email, text or call"
        onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }} data-reach="">
        <Send size={size} style={{ color: "var(--accent)" }} aria-hidden="true" />
      </button>
      {open && at && createPortal(
        <div ref={menu} role="menu" aria-label={`Reach ${first}`} className="cx-card fixed py-1 shadow-lg"
          style={{ top: at.top, left: at.left, width: at.width, zIndex: 60, color: "var(--ink)" }} onClick={(e) => e.stopPropagation()}>
          {chat && (
            <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); onMessage(c); }}>
              <MessageCircle {...icon} /> Message
            </button>
          )}
          {c.email && <a role="menuitem" className={item} href={`mailto:${c.email}`} onClick={() => setOpen(false)}><Mail {...icon} /> Email</a>}
          {number && <a role="menuitem" className={item} href={`sms:${number}`} onClick={() => setOpen(false)}><MessageSquareText {...icon} /> Text message</a>}
          {number && <a role="menuitem" className={item} href={`tel:${number}`} onClick={() => setOpen(false)}><Phone {...icon} /> Phone call</a>}
        </div>,
        document.body,
      )}
    </>
  );
}
