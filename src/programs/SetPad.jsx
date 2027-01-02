import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Delete, Disc, X } from "lucide-react";
import { clockOf, digitsOfTime, secondsOfDigits } from "../lib/padkeys.js";

export { clockOf };

/**
 * The log's own number pad (Glenn, 31 Dec 2026: "i don't like that the os keyboard keeps pushing up everything when it
 * pops out when we focus on the fields. Why don't we use our load calculator and set dialog and just build that out
 * together with a numeric pad we just tap. The value should be in larger font on top (along with some info of what we
 * are inputting for - info sent by the field itself)"; then, on the mockup: "doing two at the time is great! It is also
 * able to do 1 at a time right?", "Build it"). A panel over the foot of the log, so nothing under it moves. The keys
 * are Studio's kiosk NumberPad (its src/kiosk/parts.jsx): 1 to 9, 0 and delete, in three columns, typed on a computer's
 * keys too.
 *
 *   who      { label: "2a", color, name: "Barbell deadlift", set: "Set 2" }, sent by the box; with `was`, the planned
 *            exercise's name, struck through before it, when another was done in its place
 *   fields   this exercise's boxes in this set, [{ key: "amount" | "weight", label: "Reps", shown: "10" }]; two are
 *            tabs (tap one to switch), one is no tabs
 *   field    the box being filled: { key, kind: "reps" | "time" | "distance" | "weight", value, unit, bw, base, hint }
 *            value is as the set keeps it (a time in seconds); base the number the steps start from when it is empty
 *   picks    the quick picks for reps or a time (seconds), or null
 *   onValue  (value as the set keeps it) => void, on every key
 *   onBw     (on) => void; onPlates () => void   (weight only)
 *   facts    [{ label: "Last time", text: "10 × 175 lb", use: { amount, weight } | null, accent }], shown under the value;
 *            why: Coach IQ's reason for its start; onUse(use) puts a fact's numbers into the set
 *   onField  (key) => void; next { label } | null; onNext; onDone
 */
const LB_STEPS = [2.5, 5, 10];
const KG_STEPS = [1, 2.5, 5];
const trimNum = (n) => String(Math.round(n * 100) / 100);

export function SetPad({ who, fields, field, picks, facts = [], why = "", onUse, onValue, onBw, onPlates, onField, next, onNext, onDone }) {
  const { kind } = field;
  const decimal = kind === "weight" || kind === "distance";
  /* The first key typed takes the place of what is there; after that each one adds on. */
  const fresh = useRef(true);
  const [digits, setDigits] = useState(() => (kind === "time" ? digitsOfTime(field.value) : ""));
  const value = String(field.value ?? "");
  const write = (v) => onValue(v);

  const press = (d) => {
    if (kind === "time") {
      const cur = fresh.current ? "" : digits;
      if (cur.length >= 4 || (cur === "" && d === "0")) { fresh.current = false; return; }
      const nd = cur + d;
      fresh.current = false; setDigits(nd); write(secondsOfDigits(nd));
      return;
    }
    let cur = fresh.current ? "" : value;
    fresh.current = false;
    if (d === ".") { if (!decimal || cur.includes(".")) return; cur = cur === "" ? "0" : cur; }
    const nv = (cur === "0" && d !== "." ? "" : cur) + d;
    if (nv.replace(".", "").length > (kind === "reps" ? 3 : 5)) return;
    write(nv);
  };
  const back = () => {
    fresh.current = false;
    if (kind === "time") { const nd = digits.slice(0, -1); setDigits(nd); write(secondsOfDigits(nd)); return; }
    write(value.slice(0, -1));
  };
  const pick = (v) => { fresh.current = true; if (kind === "time") setDigits(digitsOfTime(v)); write(String(v)); };
  const step = (by) => {
    const from = Number(value || field.base || 0) || 0;
    fresh.current = true;
    write(trimNum(Math.max(0, from + by)));
  };

  /* A computer's keys: the digits, a point, delete; Enter goes on, Escape is Done (and not the log's Escape). */
  useEffect(() => {
    const typed = (e) => {
      if (e.target?.closest?.("input, textarea")) return;
      if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); }
      else if (e.key === "." || e.key === ",") { press("."); e.preventDefault(); }
      else if (e.key === "Backspace") { back(); e.preventDefault(); }
      else if (e.key === "Enter") { e.preventDefault(); next ? onNext() : onDone(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); onDone(); }
    };
    window.addEventListener("keydown", typed, true);
    return () => window.removeEventListener("keydown", typed, true);
  });

  const empty = kind === "time" ? !digits : value === "";
  const bigText = kind === "time" ? clockOf(secondsOfDigits(digits)) : empty ? (field.base || "0") : value;
  const unitWords = kind === "reps" ? "reps" : kind === "time" ? "min:sec" : kind === "distance" ? field.unit : field.unit;
  const steps = (field.unit === "kg" ? KG_STEPS : LB_STEPS);
  const keyStyle = { background: "var(--chalk)", boxShadow: "inset 0 0 0 1px var(--iron-line)", color: "var(--ink)" };
  const chip = (on) => ({ background: "var(--chalk)", color: on ? "var(--accent)" : "var(--ink)", boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? "var(--accent)" : "var(--iron-line)"}` });

  return createPortal(
    <div className="fixed inset-0 flex items-end justify-center" style={{ zIndex: 55 }} data-set-pad="">
      {/* A tap on the log above it is Done, as the ✕ is. Dimmed enough that the pad stands out on its own (Glenn, 2 Jan
          2027: "dim everything behind the numeric pad a bit more so that it shows more clearly"). */}
      <button type="button" className="absolute inset-0 w-full h-full cursor-default" style={{ background: "rgba(0,0,0,0.55)" }} aria-label="Done" tabIndex={-1} onClick={onDone} />
      <div role="dialog" aria-modal="true" aria-label={`${who.label ? `${who.label} ` : ""}${who.name}, ${who.set}`}
        className="relative w-full sm:max-w-lg px-4 pt-2 pb-4 sm:mb-4 sm:rounded-2xl max-h-[94vh] overflow-y-auto"
        style={{ background: "var(--paper)", color: "var(--ink)", borderRadius: "18px 18px 0 0", boxShadow: "0 -10px 30px rgba(0,0,0,.35)", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        <div className="w-10 h-1 rounded-full mx-auto mb-2" style={{ background: "var(--iron-line)" }} aria-hidden="true" />
        {/* What is being filled, larger and in the exercise's own colour (Glenn, 1 Jan 2027: "lets make this a bit bigger
            and even different color se we clearly see what we are inputting for"): a band tinted in it, with a bar down
            its side. */}
        <div className="flex items-center gap-2 rounded-xl pl-3 pr-1.5 py-1.5" data-pad-what=""
          style={{ background: `color-mix(in srgb, ${who.color || "var(--accent)"} 18%, var(--paper))`, boxShadow: `inset 4px 0 0 ${who.color || "var(--accent)"}` }}>
          <div className="min-w-0 flex-1">
            <p className="text-[18px] leading-6 font-medium line-clamp-2 [@media(max-height:740px)]:line-clamp-1 [@media(max-height:740px)]:text-[16px]" style={{ color: "var(--ink)" }}>
              {who.label && <span className="font-bold mr-1.5" style={{ color: who.color }}>{who.label}</span>}
              {who.was && <><s className="font-normal" style={{ color: "var(--iron)" }} data-pad-was="">{who.was}</s> </>}{who.name}
            </p>
            <p className="text-[13px] leading-5" style={{ color: "var(--iron)" }} data-pad-set="">{who.set}{fields.length === 1 ? ` · ${fields[0].label}` : ""}</p>
          </div>
          <button type="button" className="cx-icon-btn flex-none" onClick={onDone} aria-label="Done" title="Done"><X size={16} aria-hidden="true" /></button>
        </div>
        {fields.length > 1 && (
          <div className="grid grid-cols-2 gap-1.5 mt-2" role="tablist" aria-label="The set's boxes">
            {fields.map(f => {
              const on = f.key === field.key;
              return (
                <button key={f.key} type="button" role="tab" aria-selected={on} onClick={() => onField(f.key)} data-pad-tab={f.key}
                  className="rounded-[10px] px-2.5 py-1.5 flex items-baseline justify-between gap-2 text-xs min-w-0"
                  style={{ background: "var(--chalk)", color: on ? "var(--accent)" : "var(--iron)", boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? "var(--accent)" : "var(--iron-line)"}` }}>
                  <span>{f.label}</span><span className="text-sm tabular-nums truncate" style={{ color: "var(--ink)" }}>{f.shown || "–"}</span>
                </button>
              );
            })}
          </div>
        )}
        <p className="text-center mt-2 leading-none tabular-nums" aria-live="polite" data-pad-value="">
          {kind === "weight" && field.bw && <span className="text-[22px] font-medium mr-1.5" style={{ color: "var(--accent)" }}>BW +</span>}
          <span className="text-[56px] [@media(max-height:740px)]:text-[44px] font-medium" style={empty ? { color: "var(--iron)", opacity: 0.55 } : undefined}>{bigText}</span>
          <span className="inline-block w-[3px] h-11 [@media(max-height:740px)]:h-9 rounded-sm align-[-4px] ml-1 cx-pad-caret" style={{ background: "var(--accent)" }} aria-hidden="true" />
          {unitWords && <span className="text-lg ml-1.5" style={{ color: "var(--iron)" }}>{unitWords}</span>}
        </p>
        {/* What is known about this set, under the value (Glenn, 31 Dec 2026: "When we have information back last
            weight/reps done, PR weight, Coach IQ recommendation etc, we should be able to see it below the typed value"):
            last time, the best, Coach IQ's start, earlier today, the plan. Tapping one puts its numbers in. */}
        {facts.length > 0 ? (
          <div className="mt-2 mb-2.5" data-pad-facts="">
            <div className="grid grid-cols-2 gap-1">
              {facts.map(x => (
                <button key={x.label} type="button" disabled={!x.use} onClick={() => { fresh.current = true; if (kind === "time" && x.use?.amount != null) setDigits(digitsOfTime(x.use.amount)); onUse(x.use); }}
                  className="rounded-lg px-2 py-1 text-left min-w-0 disabled:cursor-default" style={{ background: `color-mix(in srgb, var(--accent) ${x.accent ? 24 : 10}%, var(--paper))`, boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent) 45%, transparent)" }}
                  aria-label={`${x.label}: ${x.text}${x.use ? ". Use it" : ""}`} data-pad-fact={x.label}>
                  <span className="block text-[11px] leading-4 font-medium" style={{ color: "var(--accent)" }}>{x.label}</span>
                  <span className="block text-[13px] leading-4 font-medium tabular-nums truncate" style={{ color: "var(--ink)" }}>{x.text}</span>
                </button>
              ))}
            </div>
            {why && <p className="text-[11px] leading-4 mt-1 line-clamp-2" style={{ color: "var(--iron)" }} data-pad-why="">{why}</p>}
          </div>
        ) : <div className="mb-2.5" />}
        {picks && (
          <div className="grid grid-cols-7 gap-1 mb-2.5" role="group" aria-label={kind === "time" ? "Common times" : "Common reps"}>
            {picks.map(v => {
              const on = String(field.value) === String(v);
              return <button key={v} type="button" className="h-9 rounded-lg text-[13px] font-medium tabular-nums" style={chip(on)} aria-pressed={on} onClick={() => pick(v)} data-pad-pick={v}>{kind === "time" ? clockOf(v) : v}</button>;
            })}
          </div>
        )}
        {kind === "weight" && (
          <>
            <div className="grid grid-cols-6 gap-1 mb-1.5" role="group" aria-label="Add or take off">
              {[...steps].reverse().map(v => <button key={`-${v}`} type="button" className="h-9 rounded-lg text-[13px] font-medium tabular-nums" style={chip(false)} onClick={() => step(-v)} data-pad-step={-v}>−{v}</button>)}
              {steps.map(v => <button key={`+${v}`} type="button" className="h-9 rounded-lg text-[13px] font-medium tabular-nums" style={chip(false)} onClick={() => step(v)} data-pad-step={v}>+{v}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-1.5 mb-2.5">
              <button type="button" className="h-9 rounded-lg text-[13px] font-medium" style={chip(field.bw)} aria-pressed={!!field.bw} onClick={() => onBw(!field.bw)} data-pad-bw="">Body weight{field.bw ? " +" : ""}</button>
              <button type="button" className="h-9 rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5" style={{ background: "var(--accent-soft)", color: "var(--accent)" }} onClick={onPlates} data-pad-plates="">
                <Disc size={14} aria-hidden="true" /> Plates
              </button>
            </div>
          </>
        )}
        <div className="grid grid-cols-3 gap-1.5" data-pad-keys="">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(d => (
            <button key={d} type="button" className="h-12 [@media(max-height:740px)]:h-10 rounded-xl text-2xl" style={keyStyle} onClick={() => press(d)} data-pad-key={d}>{d}</button>
          ))}
          {decimal
            ? <button type="button" className="h-12 [@media(max-height:740px)]:h-10 rounded-xl text-2xl" style={keyStyle} onClick={() => press(".")} aria-label="Point" data-pad-key=".">.</button>
            : <span aria-hidden="true" />}
          <button type="button" className="h-12 [@media(max-height:740px)]:h-10 rounded-xl text-2xl" style={keyStyle} onClick={() => press("0")} data-pad-key="0">0</button>
          <button type="button" className="h-12 [@media(max-height:740px)]:h-10 rounded-xl flex items-center justify-center" style={keyStyle} onClick={back} aria-label="Delete the last digit" data-pad-key="back">
            <Delete size={22} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
        <div className={`grid ${next ? "grid-cols-[2fr_1fr]" : "grid-cols-1"} gap-2 mt-3`}>
          {next && (
            <button type="button" className="cx-btn-primary min-h-[46px] text-[15px] inline-flex items-center justify-center gap-1 min-w-0" onClick={onNext} data-pad-next="">
              <span className="truncate">Next: {next.label}</span> <ChevronRight size={16} className="flex-none" aria-hidden="true" />
            </button>
          )}
          <button type="button" className="cx-btn-row min-h-[46px] text-[15px] justify-center" onClick={onDone} data-pad-done="">Done</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
