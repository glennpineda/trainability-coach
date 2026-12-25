import React, { useEffect, useRef, useState } from "react";
import { Search, X, CheckSquare, Archive, ArchiveRestore } from "lucide-react";
import { DialogShell } from "./DialogShell";

/*
 * The parts of a list page that Clients and Programs share, each one Studio's:
 * the search box with its × (SearchBox), the strip above the rows for picking
 * several (PickBar) and its question (the bulk confirm), and the heading that
 * stays put as the list scrolls (StickyTabHead).
 */

/* Studio's SearchBox: an × inside its right end while something is typed
   (Glenn, 18 Nov 2026 there), emptying it and keeping the cursor in it. */
export function SearchBox({ id, value, onChange, placeholder, label, className = "mb-3", autoFocus = false, maxLength }) {
  const input = useRef(null);
  return (
    <div className={`relative ${className}`}>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--iron)" }} aria-hidden="true" />
      <input ref={input} id={id} type="search" autoFocus={autoFocus} maxLength={maxLength} value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} className="cx-input cx-search" style={{ paddingLeft: "2.4rem", paddingRight: value ? "2.6rem" : undefined }} />
      {value && (
        <button type="button" aria-label="Clear" className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full hover:bg-[var(--ghost-fill)]"
          onClick={() => { onChange(""); input.current?.focus(); }} data-search-clear="">
          <X size={16} style={{ color: "var(--iron)" }} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* True once the page under a sticky heading has moved, so it can frost. */
export function useStuck(ref, again) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const scroller = ref.current?.closest(".cx-app-scroll");
    const check = () => setStuck((scroller?.scrollTop || 0) > 8 || window.scrollY > 8);
    check();
    scroller?.addEventListener("scroll", check, { passive: true });
    window.addEventListener("scroll", check, { passive: true });
    return () => { scroller?.removeEventListener("scroll", check); window.removeEventListener("scroll", check); };
  }, [ref, again]);
  return stuck;
}

/*
 * Studio's PickBar: "4 clients" and Pick several; picking, "2 of 4 picked",
 * All or None, the action (Archive, or Put back under Archived) and Cancel.
 * `count(n)` words the number ("4 clients").
 */
export function PickBar({ total, count, picking, picked, onStart, onAll, onStop, archived, onAct }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm border-b" style={{ borderColor: "var(--iron-line)" }} data-pick-bar="">
      {!picking ? (
        <>
          <span style={{ color: "var(--iron)" }}>{count(total)}</span>
          <button type="button" className="cx-link inline-flex items-center gap-1" onClick={onStart}><CheckSquare size={14} aria-hidden="true" /> Pick several</button>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <span style={{ color: "var(--iron)" }}>{picked} of {total} picked</span>
            <button type="button" className="cx-link" onClick={onAll}>{picked === total ? "None" : "All"}</button>
          </div>
          <div className="flex items-center gap-2">
            {archived
              ? <button type="button" className="cx-btn-row py-1 px-2 text-sm" disabled={!picked} onClick={onAct}><ArchiveRestore size={14} aria-hidden="true" /> Put back</button>
              : <button type="button" className="cx-btn-row py-1 px-2 text-sm" disabled={!picked} onClick={onAct}><Archive size={14} aria-hidden="true" /> Archive</button>}
            <button type="button" className="cx-quiet py-1 px-2 text-sm" onClick={onStop}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}

/* Studio's bulk confirm: "Archive these clients?", the names, "Archive 2". */
export function BulkConfirm({ title, yes, busy, onYes, onNo, text, names }) {
  return (
    <DialogShell title={title} onClose={() => !busy && onNo()}
      footer={(
        <div className="cx-btn-share">
          <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} onClick={onYes}>{busy ? "Working…" : yes}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" disabled={busy} onClick={onNo}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-3">
        <p className="text-sm" style={{ color: "var(--iron)" }}>{text}</p>
        <ul className="text-sm grid gap-1">{names.map((n, i) => <li key={i}>{n}</li>)}</ul>
      </div>
    </DialogShell>
  );
}
