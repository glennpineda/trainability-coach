import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";

/**
 * A row's ⋯ and what is under it: Studio's MoreMenu (its src/components/primitives.jsx; Glenn, 15 Nov 2026, the calm
 * look's rows), copied for Coach (Glenn, 30 Dec 2026, the log's exercise links: "Let's just move these links as a menu
 * item on a ... Button next to the accordion chevron"). Closed by a press outside it, by Escape, or by choosing
 * something in it. `align` "left" opens it rightwards from the button; `up` opens it above. The items are row buttons
 * (`cx-btn-row`), which the menu sets flat and full width, as Studio's.
 */
export function MoreMenu({ id, label, children, icon: Icon = MoreHorizontal, title = "More", align = "right", up = false }) {
  const [open, setOpen] = useState(false);
  /* Opened the other way when there isn't room on the screen for it (the program page's ⋯ on a phone, 31 Dec 2026). */
  const [side, setSide] = useState(align);
  const menu = useRef(null);
  useLayoutEffect(() => {
    if (!open) { setSide(align); return; }
    const r = menu.current?.getBoundingClientRect();
    if (!r) return;
    if (r.right > window.innerWidth - 8 && side === "left") setSide("right");
    else if (r.left < 8 && side === "right") setSide("left");
  }, [open, side, align]);
  useEffect(() => {
    if (!open) return undefined;
    const off = (e) => { if (!e.target.closest?.(`[data-menu="${CSS.escape(id)}"]`)) setOpen(false); };
    /* Escape closes the menu only, not the dialog it sits in (the log's Escape puts the workout away). */
    const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", off);
    document.addEventListener("touchstart", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("touchstart", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open, id]);
  return (
    <div className="relative flex-none" data-menu={id}>
      <button type="button" className="cx-icon-btn" aria-haspopup="true" aria-expanded={open} aria-label={label} title={title}
        onClick={() => setOpen(o => !o)}>
        <Icon size={16} aria-hidden="true" />
      </button>
      {open && (
        <div ref={menu} className="cx-row-menu" role="menu"
          style={{ ...(side === "left" ? { left: 0, right: "auto" } : {}), ...(up ? { top: "auto", bottom: "calc(100% + 4px)" } : {}) }}
          onClick={(e) => { if (e.target.closest("button, a")) setOpen(false); }}>
          {children}
        </div>
      )}
    </div>
  );
}
