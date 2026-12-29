/**
 * The app's own dropdown, in place of the phone's (Glenn, 29 Dec 2026, with a screenshot of the drops menu in Add an
 * exercise: "Lets not use the native submenu style and use our own").
 *
 * Copied from Studio (src/components/primitives.jsx: useFloatingList, Picker, Select; its sweep of 30 Nov 2026, where
 * the phone's own box "doesn't look like the other pickers"), in Coach's colours. `Select` takes a native <select>'s
 * <option> children, `value` and `onChange`, and hands onChange an event-like `{ target: { value } }`, so a call site
 * changes only its tag.
 *
 * The list floats over the page (fixed, through a portal), so a dialog's scrolling body never clips it; it follows the
 * box as the page scrolls and opens upward when there is more room above. While it is open, Escape closes the list and
 * nothing else (the dialog behind keeps its own Escape for the next press).
 */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

const LIST_MAX_PX = 280;
/* Past this many, the list has a box to type into at its top (Studio's PersonPicker filters from 8; a country list
   needs one, a list of five doesn't). */
const FILTER_FROM = 12;
const fold = (t) => String(t || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function useFloatingList(open, anchorRef, listMax = LIST_MAX_PX) {
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    if (!open) { setBox(null); return undefined; }
    const place = () => {
      const r = anchorRef.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - 8;
      const above = r.top - 8;
      const up = below < listMax && above > below;
      setBox({
        position: "fixed", left: r.left, minWidth: r.width, width: "max-content", maxWidth: Math.max(r.width, window.innerWidth - r.left - 8), zIndex: 80,
        maxHeight: Math.max(46, Math.min(listMax, up ? above : below)),
        ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [open, anchorRef, listMax]);
  return box;
}

/** Studio's Picker: options are `{ value, label, disabled? }`. */
export function Picker({ options, value, onChange, placeholder = "Choose…", disabled = false, className = "", wrapStyle, buttonClass = "", buttonStyle, ariaLabel, buttonProps = null, required = false }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState("");
  const filtering = options.length > FILTER_FROM;
  const ref = useRef(null);
  const listRef = useRef(null);
  const listId = useId();
  const box = useFloatingList(open && !disabled, ref);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current?.contains(e.target) || listRef.current?.contains(e.target)) return; setOpen(false); };
    /* Escape: the list, and nothing behind it (capture, before the dialog's own listener on the window). */
    const esc = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [open]);

  const selected = options.find(o => o.value === value) || null;
  const shown = filtering && query.trim() ? options.filter(o => fold(o.label).includes(fold(query.trim()))) : options;
  const index = shown.findIndex(o => o.value === value);
  useEffect(() => { if (!open) setQuery(""); }, [open]);
  useEffect(() => { if (open) setActive(index >= 0 ? index : 0); }, [open, index, query]);
  useEffect(() => { if (open && active >= 0) listRef.current?.querySelectorAll("[role=option]")[active]?.scrollIntoView({ block: "nearest" }); }, [open, active]);

  const commit = (i) => { const o = shown[i]; if (!o || o.disabled) return; onChange(o.value); setOpen(false); buttonRef.current?.focus(); };
  const buttonRef = useRef(null);
  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); } return; }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); commit(active); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(i + 1, shown.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
    if (e.key === "Home" && !filtering) { e.preventDefault(); setActive(0); }
    if (e.key === "End" && !filtering) { e.preventDefault(); setActive(shown.length - 1); }
  };

  return (
    <div className={`relative ${className}`} style={wrapStyle} ref={ref}>
      <button ref={buttonRef} type="button" disabled={disabled} onClick={() => !disabled && setOpen(v => !v)} onKeyDown={onKeyDown}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-label={ariaLabel} {...buttonProps}
        className={`cx-input w-full flex items-center gap-2 text-left ${buttonClass}`}
        style={{ color: "var(--ink)", ...buttonStyle, ...(disabled ? { opacity: 0.55, cursor: "not-allowed" } : null) }}>
        <span className="flex-1 truncate" style={selected && selected.value !== "" ? undefined : { color: "var(--iron)" }}>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" style={{ color: "var(--iron)", flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>
      {/* A required box still stops the form, as a select's would. */}
      {required && <input tabIndex={-1} aria-hidden="true" required value={value ?? ""} onChange={() => {}}
        style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 1, opacity: 0, pointerEvents: "none" }} />}
      {open && !disabled && box && createPortal(
        <div ref={listRef} className="cx-picker-list overflow-y-auto" style={box}>
          {filtering && (
            <div className="sticky top-0 p-2" style={{ background: "var(--chalk)", borderBottom: "1px solid var(--iron-line)" }}>
              <input className="cx-input w-full text-base" autoFocus value={query} placeholder="Type to find" aria-label="Type to find" onKeyDown={e => { if (e.key !== " ") onKeyDown(e); }}
                onChange={e => setQuery(e.target.value)} />
            </div>
          )}
          <div id={listId} role="listbox">
          {shown.map((o, i) => (
            <button key={String(o.value)} type="button" role="option" aria-selected={o.value === value} aria-disabled={o.disabled || undefined}
              onClick={() => commit(i)} onMouseEnter={() => setActive(i)}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-base"
              style={{
                background: o.value === value ? "var(--accent-soft)" : i === active ? "var(--paper)" : undefined,
                ...(o.disabled ? { opacity: 0.55, cursor: "not-allowed" } : null),
              }}>
              <span className="flex-1 truncate">{o.label}</span>
              {o.value === value && <Check size={15} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />}
            </button>
          ))}
          {shown.length === 0 && <div className="px-3 py-2 text-sm" style={{ color: "var(--iron)" }}>{query ? `Nothing matches “${query.trim()}”.` : "Nothing to choose."}</div>}
          </div>
        </div>, document.body)}
    </div>
  );
}

const textOf = (c) => (typeof c === "string" || typeof c === "number" ? String(c) : Array.isArray(c) ? c.map(textOf).join("") : React.isValidElement(c) ? textOf(c.props.children) : "");
function optionsOf(children, out = []) {
  React.Children.forEach(children, c => {
    if (!React.isValidElement(c)) return;
    if (c.type === "option") {
      const label = textOf(c.props.children);
      out.push({ value: String(c.props.value ?? label), label, disabled: !!c.props.disabled || undefined });
    } else if (c.type === "optgroup" || c.type === React.Fragment) optionsOf(c.props.children, out);
  });
  return out;
}

/* What a select's classes keep: how it sits (width, margins) on the wrapper; its text size on the button. */
const LAYOUT = /^(w-|min-w-|max-w-|flex-|self-|basis-|grow|shrink|order-|col-|row-|m[trblxy]?-|-m[trblxy]?-|justify-self-|block$|(sm|md|lg):)/;
const TEXT = /^(text-(xs|sm|base|lg)|py-|font-)/;

/** A native <select>, drawn as the app's Picker. */
export function Select({ value, defaultValue, onChange, children, className = "", style, disabled = false, required = false, placeholder, "aria-label": ariaLabel, autoComplete: _autoComplete, ...rest }) {
  const [own, setOwn] = useState(defaultValue === undefined ? undefined : String(defaultValue));
  const options = optionsOf(children);
  const held = value === undefined ? own : value === null ? "" : String(value);
  const shown = options.some(o => o.value === held) ? held : options[0]?.value;
  const pick = (v) => { if (value === undefined) setOwn(v); onChange?.({ target: { value: v }, currentTarget: { value: v } }); };
  const classes = String(className).split(/\s+/);
  const { width, maxWidth, minWidth, ...look } = style || {};
  return (
    <Picker options={options} value={shown} onChange={pick} disabled={disabled} placeholder={placeholder} required={required}
      className={classes.filter(c => LAYOUT.test(c)).join(" ")} wrapStyle={{ width, maxWidth, minWidth }}
      buttonClass={classes.filter(c => TEXT.test(c)).join(" ")} buttonStyle={look} ariaLabel={ariaLabel} buttonProps={rest} />
  );
}

/**
 * The same list, where several can be ticked (Glenn, 29 Dec 2026, of Coach IQ's Next exercise helper: "Maybe a multi
 * select drop down is better here. To save space"). Options are `{ value, label, hint?, section?, dot? }`: a change of
 * `section` starts a heading (the day's muscle groups, then "More"); `hint` sits at the row's end ("done today"); `dot`
 * marks one already on the day. The list stays open while ticking; the box says what is ticked, or `placeholder`.
 */
export function MultiPicker({ options, values = [], onChange, placeholder = "Any", label, ariaLabel, disabled = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const listRef = useRef(null);
  const listId = useId();
  const box = useFloatingList(open && !disabled, ref);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current?.contains(e.target) || listRef.current?.contains(e.target)) return; setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc, true); };
  }, [open]);
  const chosen = options.filter(o => values.includes(o.value));
  const toggle = (v) => onChange(values.includes(v) ? values.filter(x => x !== v) : [...values, v]);
  return (
    <div className={`relative min-w-0 ${className}`} ref={ref}>
      {label && <div className="text-xs font-semibold mb-1">{label}</div>}
      <button type="button" disabled={disabled} onClick={() => setOpen(v => !v)} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-label={`${ariaLabel || label}: ${chosen.length ? chosen.map(o => o.label).join(", ") : placeholder}`}
        className="cx-input w-full flex items-center gap-1 text-left" style={{ color: "var(--ink)", paddingLeft: ".625rem", paddingRight: ".5rem", ...(disabled ? { opacity: 0.55, cursor: "not-allowed" } : null) }}>
        <span className="flex-1 truncate" style={chosen.length ? undefined : { color: "var(--iron)" }}>{chosen.length ? chosen.map(o => o.label).join(", ") : placeholder}</span>
        <ChevronDown size={15} aria-hidden="true" style={{ color: "var(--iron)", flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>
      {open && !disabled && box && createPortal(
        <div ref={listRef} id={listId} role="listbox" aria-multiselectable="true" aria-label={ariaLabel || label} className="cx-picker-list overflow-y-auto" style={{ ...box, minWidth: Math.max(box.minWidth, 190) }}>
          {options.map((o, i) => (
            <React.Fragment key={String(o.value)}>
              {o.section && o.section !== options[i - 1]?.section && i > 0 && <div className="cx-picker-section">{o.section}</div>}
              <button type="button" role="option" aria-selected={values.includes(o.value)} onClick={() => toggle(o.value)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-base" style={values.includes(o.value) ? { background: "var(--accent-soft)" } : undefined}>
                <span className={`cx-tick${values.includes(o.value) ? " cx-tick-on" : ""}`} aria-hidden="true">{values.includes(o.value) && <Check size={13} strokeWidth={3} />}</span>
                <span className="flex-1 truncate">{o.label}</span>
                {o.hint && <span className="text-xs" style={{ color: "var(--iron)" }}>{o.hint}</span>}
                {o.dot && <span className="cx-on-day-dot" title="On the day already" aria-label="on the day already" />}
              </button>
            </React.Fragment>
          ))}
          {options.length === 0 && <div className="px-3 py-2 text-sm" style={{ color: "var(--iron)" }}>Nothing to choose.</div>}
        </div>, document.body)}
    </div>
  );
}
