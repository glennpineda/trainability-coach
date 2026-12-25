import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/*
 * A dialog, as Studio's DialogShell draws one (its components/primitives.jsx):
 * the title and an × at the top, the body that scrolls, and a footer that
 * stays put with the action first and its way out after it, in one row that
 * shares the width (cx-btn-share). Escape does what the × does. On a phone it
 * rises from the bottom; from 640px it sits in the middle. `as="form"` makes
 * the whole of it the form, so Enter in a box presses the action.
 */
/* `printable` (Studio's DialogShell `printable`): printed, the dialog's body
   is the page, without its head, its footer or the app behind it. */
export function DialogShell({ title, onClose, footer, children, wide = false, as = "div", onSubmit, label, printable = false }) {
  useEffect(() => {
    if (!printable) return undefined;
    document.body.classList.add("cx-printing");
    return () => document.body.classList.remove("cx-printing");
  }, [printable]);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const Tag = as;
  return createPortal(
    <div className={`fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4${printable ? " cx-print-host" : ""}`} style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}>
      <Tag role="dialog" aria-modal="true" aria-label={label || (typeof title === "string" ? title : undefined)} onSubmit={onSubmit}
        className={`cx-card w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-md"} flex flex-col`} style={{ maxHeight: "92dvh", color: "var(--ink)" }}>
        <div className={`flex items-center justify-between gap-3 p-4 border-b flex-none${printable ? " cx-noprint" : ""}`}>
          <h2 className="cx-display text-xl min-w-0">{title}</h2>
          <button type="button" className="cx-icon-btn" aria-label="Close" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        </div>
        <div className={`p-4 overflow-y-auto min-h-0${printable ? " cx-print-body" : ""}`}>{children}</div>
        {footer && <div className={`p-4 border-t flex-none${printable ? " cx-noprint" : ""}`} style={{ background: "var(--chalk)" }}>{footer}</div>}
      </Tag>
    </div>,
    document.body,
  );
}

/* A small sentence-case heading over a group of fields in a dialog (Studio's
   GroupHead): "Who they are". */
export function GroupHead({ children }) {
  return <h3 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>{children}</h3>;
}
