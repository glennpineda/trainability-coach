import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { Face } from "../clients/Face";

/*
 * Picking a person: a searchable dropdown, Studio's PersonPicker and
 * PersonList (its components/primitives.jsx), copied for Coach in its
 * colours (Glenn, 25 Dec 2026: "Make it searchable"; Studio's rule, 16 Dec
 * 2026: "a searchable drop down for people searching should be standard to
 * our app"). A rounded button with the person's face and name; tapped, a list
 * under it, with a box to type a name in from 8 people up (Studio's
 * FILTER_FROM). Accents are ignored in the search, Escape clears the box
 * before it closes the list, and Enter takes the one name left.
 *
 * `options`: `{ id, label, photoUrl?, initials }`.
 */

const FILTER_FROM = 8;
const fold = (s) => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function Face26({ o }) {
  return (
    <Face photoUrl={o.photoUrl} size={26}>
      <span className="flex-none rounded-full flex items-center justify-center font-semibold text-[10px]"
        style={{ width: 26, height: 26, background: "var(--fill-cerulean)", color: "#fff" }} aria-hidden="true">{o.initials}</span>
    </Face>
  );
}

function PersonList({ options, valueId, onChange, onClose, emptyText = "No one to pick." }) {
  const listRef = useRef(null);
  const boxRef = useRef(null);
  const [q, setQ] = useState("");
  const filtered = options.length >= FILTER_FROM;
  const needle = fold(q.trim());
  const shown = useMemo(() => (filtered && needle ? options.filter(o => fold(o.label).includes(needle)) : options), [options, needle, filtered]);

  /* The one picked in view; the box focused where typing is free (a mouse),
     left alone on a phone, where the keyboard would cover the names. */
  useEffect(() => {
    listRef.current?.querySelector("[data-selected='true']")?.scrollIntoView({ block: "nearest" });
    if (filtered && window.matchMedia?.("(pointer: fine)").matches) boxRef.current?.focus();
  }, [filtered]);

  const onBoxKey = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); if (q) setQ(""); else onClose(); return; }
    if (e.key === "Enter") { e.preventDefault(); if (shown.length === 1) onChange(shown[0].id); }
  };

  return (
    <div className="cx-card absolute z-40 left-0 right-0 mt-1 overflow-hidden" style={{ borderRadius: 12 }}>
      {filtered && (
        <div className="flex items-center gap-2 px-2 py-2 border-b" style={{ borderColor: "var(--iron-line)" }}>
          <Search size={26} strokeWidth={1.5} style={{ color: "var(--iron)", flexShrink: 0, padding: 5 }} aria-hidden="true" />
          <input ref={boxRef} value={q} onChange={e => setQ(e.target.value)} onKeyDown={onBoxKey}
            aria-label="Filter the list" placeholder="Type a name"
            className="flex-1 min-w-0 text-base bg-transparent border-0 p-0" style={{ outline: "none", color: "var(--ink)" }} />
          {q && (
            <button type="button" onClick={() => { setQ(""); boxRef.current?.focus(); }} aria-label="Clear the filter">
              <X size={16} style={{ color: "var(--iron)" }} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      <div ref={listRef} role="listbox" className="max-h-56 overflow-y-auto">
        {shown.map(o => (
          <button key={o.id} type="button" role="option" aria-selected={o.id === valueId} data-selected={o.id === valueId}
            onClick={() => onChange(o.id)}
            className="w-full flex items-center gap-2 px-2 py-2 text-left border-b last:border-b-0"
            style={{ borderColor: "var(--iron-line)", color: "var(--ink)", background: o.id === valueId ? "var(--accent-soft)" : undefined }}>
            <Face26 o={o} />
            <span className="flex-1 text-base truncate">{o.label}</span>
            {o.id === valueId && <Check size={14} style={{ color: "var(--accent)", flexShrink: 0 }} aria-hidden="true" />}
          </button>
        ))}
        {/* Two different nothings: an empty list, and a name that matches nobody. */}
        {shown.length === 0 && (
          <div className="px-2 py-2 text-sm" style={{ color: "var(--iron)" }}>
            {options.length === 0 ? emptyText : <>Nobody matches “{q.trim()}”.</>}
          </div>
        )}
      </div>
    </div>
  );
}

export function PersonPicker({ options, valueId, onChange, placeholder = "Choose…", label, emptyText, invalid = false }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", away);
    ref.current?.addEventListener("keydown", key);
    const el = ref.current;
    return () => { document.removeEventListener("mousedown", away); el?.removeEventListener("keydown", key); };
  }, [open]);
  const selected = options.find(o => o.id === valueId);
  return (
    <div className="relative" ref={ref}>
      {/* Rounded, as Studio's pickers (iw-picker, 12px); fields you type in stay square. */}
      <button type="button" onClick={() => setOpen(v => !v)} aria-haspopup="listbox" aria-expanded={open} aria-label={label}
        aria-invalid={invalid || undefined}
        className="w-full flex items-center gap-2 border px-2 text-left"
        style={{ minHeight: "2.75rem", borderRadius: 12, background: "var(--chalk)", borderColor: invalid ? "var(--ember)" : "var(--iron-line)" }}>
        {selected ? (
          <>
            <Face26 o={selected} />
            <span className="flex-1 text-base truncate" style={{ color: "var(--ink)" }}>{selected.label}</span>
          </>
        ) : (
          <span className="flex-1 text-base px-1" style={{ color: "var(--iron)" }}>{placeholder}</span>
        )}
        <ChevronDown size={16} style={{ color: "var(--iron)", flexShrink: 0 }} aria-hidden="true" />
      </button>
      {open && (
        <PersonList options={options} valueId={valueId} emptyText={emptyText}
          onClose={() => setOpen(false)} onChange={(id) => { onChange(id); setOpen(false); }} />
      )}
    </div>
  );
}
