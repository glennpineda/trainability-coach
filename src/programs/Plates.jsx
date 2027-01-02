import React, { useRef, useState } from "react";
import { DialogShell } from "../chrome/DialogShell";
import { PLATES, BARS, plateMatch, platesFor, totalOf, sideWords, weightShown, loadFor, keepLoad } from "../lib/plates";
import { shownWeight } from "../lib/workout-log";

/**
 * Plates (Ideas scout idea 8; Glenn, 29 Dec 2026: "a weight calculator with this dialog as well standard weight for a
 * barbell (with no plates), +1/2.5/5/10/15/25/35/45/55 lb plates (and kg equivalent)"), opened from a barbell set's
 * weight in the session log. Either way round: tap plates and the total adds up, or type a weight and it picks the
 * plates (src/lib/plates.js). Its button puts the total in the set. The bar picked is kept on this phone.
 *
 *   units    the log's units ("metric" or "imperial"); the sheet starts in them, and can switch
 *   start    the set's weight as typed, in the log's units, or ""
 *   label    "Back squat · set 3"
 *   bw       the set is done at body weight (Glenn, 31 Dec 2026: "we should be able to add body weight on lbs"):
 *            the weight is then only what is added to it, on a belt or a vest, so there is no bar and no pairs
 *   bodyKg   the client's latest body weight from Measurements, shown beside BW, or null
 *   who      the client's first name, for that line
 *   barbell  the exercise is a barbell lift: plates and a bar. Anything else (dumbbells, a machine, a cable) is one
 *            number with steps to add or take off (Glenn, 31 Dec 2026: "when it is not a barbell exercise, maybe we
 *            can just have a number that we edit but have +1, +2.5, +5, +10, +15, +25, +35, +45, +55 ? and the
 *            negative values as well"): the plates' own sizes, in kg the kg ones.
 *   onUse    (weight as the log's box shows it, bw) => void
 */
const LB_PER_KG = 2.20462262;
const BAR_KEY = (unit) => `coach-plates-bar-${unit}`;
const barKept = (unit) => {
  try {
    const kept = localStorage.getItem(BAR_KEY(unit));
    return kept != null && BARS[unit].includes(Number(kept)) ? Number(kept) : BARS[unit][0];
  } catch { return BARS[unit][0]; }
};
const onStyle = { background: "var(--fill-cerulean)", color: "#fff" };
const offStyle = { background: "var(--chalk)", color: "var(--ink)", boxShadow: "inset 0 0 0 1px var(--iron-line)" };

export function Plates({ units, start, label, onUse, onClose, bw: bwAt = false, bodyKg = null, who = "", barbell = true }) {
  const logUnit = units === "metric" ? "kg" : "lb";
  const [unit, setUnit] = useState(logUnit);
  /* The way this weight was loaded last, if it was; else the fewest plates on the bar kept. */
  const [first] = useState(() => (Number(start) > 0 && loadFor(logUnit, start)) || null);
  const [bar, setBar] = useState(() => first?.bar ?? barKept(logUnit));
  const fromTotal = (t, b, u) => (Number(t) > 0 && loadFor(u, t)?.bar === b ? loadFor(u, t).counts : platesFor(t, b, u)?.counts || {});
  const [counts, setCounts] = useState(() => first?.counts || fromTotal(start, barKept(logUnit), logUnit));
  const [typed, setTyped] = useState(String(start || ""));
  const [missed, setMissed] = useState(null);
  const [bw, setBw] = useState(!!bwAt);
  const [added, setAdded] = useState(bwAt ? String(start || "") : "");
  const total = totalOf(bar, counts);
  const other = unit === "lb" ? "kg" : "lb";
  const otherTotal = unit === "lb" ? total / LB_PER_KG : total * LB_PER_KG;
  const side = (total - bar) / 2;

  const keepBar = (b, u) => { try { localStorage.setItem(BAR_KEY(u), String(b)); } catch { /* not kept */ } };
  const show = (c) => { setCounts(c); setTyped(weightShown(totalOf(bar, c))); setMissed(null); };
  const add = (p) => show({ ...counts, [p]: (counts[p] || 0) + 1 });
  const takeOff = (p) => {
    if (!counts[p]) return;
    const c = { ...counts, [p]: counts[p] - 1 };
    if (!c[p]) delete c[p];
    show(c);
  };
  const pickBar = (b) => {
    setBar(b); keepBar(b, unit);
    setTyped(weightShown(totalOf(b, counts)));
  };
  const type = (v) => {
    const clean = v.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6);
    setTyped(clean);
    if (clean === "") { setCounts({}); setMissed(null); return; }
    const k = loadFor(unit, clean);
    if (k && k.bar === bar) { setCounts(k.counts); setMissed(null); return; }
    const r = platesFor(clean, bar, unit);
    if (!r) { setCounts({}); setMissed(`Less than the bar (${bar} ${unit}).`); return; }
    setCounts(r.counts);
    setMissed(r.exact ? null : `${clean} ${unit} can't be made with these plates: ${weightShown(r.total)} ${unit} is the nearest under it.`);
  };
  const switchUnit = (u) => {
    if (u === unit) return;
    const t = u === "kg" ? total / LB_PER_KG : total * LB_PER_KG;
    const k = loadFor(u, Math.round(t * 100) / 100);
    const b = k?.bar ?? barKept(u);
    const r = k ? { counts: k.counts, total: totalOf(k.bar, k.counts) } : platesFor(t, b, u);
    setUnit(u); setBar(b);
    setCounts(r?.counts || {});
    setTyped(weightShown(r ? r.total : b));
    setMissed(null);
  };
  /* Not a barbell: one number, in the sheet's unit, never under 0. */
  const [amount, setAmount] = useState(String(start || ""));
  const step = (by) => setAmount(a => weightShown(Math.max(0, Math.round(((Number(a) || 0) + by) * 100) / 100)));
  const switchPlain = (u) => {
    if (u === unit) return;
    const n = Number(amount) || 0;
    setUnit(u);
    if (n) setAmount(shownWeight(u === "kg" ? n / LB_PER_KG : n, u === "kg" ? "metric" : "imperial"));
  };
  const plainForLog = !Number(amount) ? "" : unit === logUnit ? weightShown(Number(amount)) : shownWeight(unit === "kg" ? Number(amount) : Number(amount) / LB_PER_KG, units);
  /* The total in the log's units, as its box shows it. */
  const forLog = unit === logUnit ? weightShown(total) : shownWeight(unit === "kg" ? total : total / LB_PER_KG, units);

  /* Hold a plate to take one off; a tap adds one. Right-click takes one off too. */
  const held = useRef(null);
  const press = (p) => { held.current = setTimeout(() => { held.current = "done"; takeOff(p); }, 500); };
  const release = (p) => {
    if (held.current === "done") { held.current = null; return; }
    clearTimeout(held.current); held.current = null; add(p);
  };
  const cancel = () => { if (held.current !== "done") clearTimeout(held.current); held.current = null; };

  const plates = Object.keys(counts).map(Number).sort((a, b) => b - a).flatMap(p => Array(counts[p]).fill(p));
  const max = PLATES[unit][0];
  return (
    <DialogShell title={barbell ? "Plates" : "Weight"} onClose={onClose}
      footer={(
        <div className="cx-btn-share">
          {bw ? (
            <button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={() => onUse(added, true)} data-plates-use="">
              Use BW{Number(added) > 0 ? ` + ${added} ${logUnit}` : ""}{label ? ` for ${label.split(" · ").pop()}` : ""}
            </button>
          ) : (
            <button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={() => { if (barbell) keepLoad(unit, bar, counts); onUse(barbell ? forLog : plainForLog, false); }} data-plates-use="">
              Use {barbell ? forLog : plainForLog || "0"} {logUnit}{label ? ` for ${label.split(" · ").pop()}` : ""}
            </button>
          )}
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-4" data-plates="">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm min-w-0 truncate" style={{ color: "var(--iron)" }}>{label}</span>
          <div className={`flex gap-1.5 flex-none${bw ? " invisible" : ""}`} role="group" aria-label="Units">
            {["lb", "kg"].map(u => (
              <button key={u} type="button" aria-pressed={unit === u} className="min-h-[44px] px-4 rounded-full text-sm" style={unit === u ? onStyle : offStyle} onClick={() => (barbell ? switchUnit(u) : switchPlain(u))}>{u}</button>
            ))}
          </div>
        </div>
        {/* Weights or body weight: two choices, as the bar's. */}
        <div className="flex gap-2" role="group" aria-label="What it is lifted with">
          <button type="button" aria-pressed={!bw} className="flex-1 min-h-[44px] px-4 rounded-full text-sm" style={!bw ? onStyle : offStyle} onClick={() => setBw(false)} data-plates-kind="weights">Weights</button>
          <button type="button" aria-pressed={bw} className="flex-1 min-h-[44px] px-4 rounded-full text-sm" style={bw ? onStyle : offStyle} onClick={() => setBw(true)} data-plates-kind="bw">Body weight (BW)</button>
        </div>
        {bw ? (
          <div className="grid gap-3" data-plates-bw="">
            <div className="text-center">
              <p className="text-4xl font-medium tabular-nums">BW{Number(added) > 0 ? ` + ${added} ${logUnit}` : ""}</p>
              <p className="text-xs mt-1" style={{ color: "var(--iron)" }}>
                {bodyKg ? `${who ? `${who}'s` : "Their"} body weight: ${shownWeight(bodyKg, units)} ${logUnit}, from Measurements${Number(added) > 0 ? `; about ${weightShown(Number(shownWeight(bodyKg, units)) + Number(added))} ${logUnit} in all` : ""}.` : "Body weight, plus anything added on a belt or a vest."}
              </p>
            </div>
            <label className="grid gap-1 text-xs" style={{ color: "var(--iron)" }}>Added weight, if any, in {logUnit}
              <input type="text" inputMode="decimal" className="cx-input text-[15px] min-h-[44px]" style={{ color: "var(--ink)" }} value={added} placeholder="0"
                onChange={(e) => setAdded(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6))} aria-label={`Weight added to body weight, in ${logUnit}`} data-plates-added="" />
            </label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Common added weights">
              {(logUnit === "kg" ? ["0", "5", "10", "15", "20", "25"] : ["0", "10", "25", "35", "45", "55"]).map(v => (
                <button key={v} type="button" className="min-h-[44px] px-4 rounded-full text-sm" aria-pressed={(added || "0") === v} style={(added || "0") === v ? onStyle : offStyle} onClick={() => setAdded(v === "0" ? "" : v)}>
                  {v === "0" ? "Nothing added" : `+${v}`}
                </button>
              ))}
            </div>
          </div>
        ) : !barbell ? (
          <div className="grid gap-3" data-plates-plain="">
            <label className="grid gap-1 text-xs text-center" style={{ color: "var(--iron)" }}>The weight, in {unit}
              <input type="text" inputMode="decimal" className="cx-input text-4xl font-medium tabular-nums text-center min-h-[64px]" style={{ color: "var(--ink)" }}
                value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6))}
                aria-label={`The weight, in ${unit}`} data-plates-amount="" />
            </label>
            {[1, -1].map(sign => (
              <div key={sign} className="grid gap-1.5">
                <span className="text-xs font-medium">{sign > 0 ? "Add" : "Take off"}</span>
                <div className="grid grid-cols-5 gap-2" role="group" aria-label={sign > 0 ? "Add" : "Take off"}>
                  {[...PLATES[unit]].reverse().map(p => (
                    <button key={p} type="button" className="h-11 rounded-xl text-[15px] font-medium tabular-nums" style={offStyle}
                      disabled={sign < 0 && (Number(amount) || 0) <= 0} onClick={() => step(sign * p)}
                      aria-label={`${sign > 0 ? "Add" : "Take off"} ${p} ${unit}`} data-plates-step={sign * p}>
                      {sign > 0 ? "+" : "−"}{p}
                    </button>
                  ))}
                  {sign < 0 && <button type="button" className="h-11 rounded-xl text-[13px] font-medium" style={offStyle} onClick={() => setAmount("")} disabled={!Number(amount)}>Clear</button>}
                </div>
              </div>
            ))}
          </div>
        ) : (
        <>
        <div className="text-center" aria-live="polite">
          <p className="text-4xl font-medium tabular-nums" data-plates-total="">{weightShown(total)} {unit}</p>
          <p className="text-xs" style={{ color: "var(--iron)" }}>
            {Math.round(otherTotal * 10) / 10} {other} · {bar ? (side ? `the bar and ${weightShown(side)} ${unit} a side` : "the bar alone") : (side ? `${weightShown(side)} ${unit} a side, no bar` : "nothing on")}
          </p>
        </div>
        {/* The bar and its plates, the biggest nearest the middle, drawn to their size. */}
        <svg viewBox="0 0 340 90" className="w-full" style={{ maxHeight: 90 }} aria-hidden="true">
          {bar > 0 && <rect x="0" y="40" width="340" height="10" rx="3" style={{ fill: "var(--iron)" }} />}
          {bar > 0 && <><rect x="96" y="33" width="10" height="24" rx="2" style={{ fill: "var(--iron)" }} /><rect x="234" y="33" width="10" height="24" rx="2" style={{ fill: "var(--iron)" }} /></>}
          {(() => {
            let at = 0;
            return plates.slice(0, 12).map((p, i) => {
              const h = Math.max(26, Math.round(80 * Math.sqrt(p / max)));
              const w = p >= max * 0.4 ? 14 : 9;
              const x = at; at += w + 2;
              return (
                <g key={i} style={{ fill: p >= max * 0.4 ? "var(--fill-cerulean)" : "var(--accent)" }}>
                  <rect x={94 - x - w} y={45 - h / 2} width={w} height={h} rx="3" />
                  <rect x={246 + x} y={45 - h / 2} width={w} height={h} rx="3" />
                </g>
              );
            });
          })()}
        </svg>
        <p className="text-sm text-center -mt-2">{plates.length ? <>Each side: <b>{sideWords(counts)}</b></> : bar ? "No plates" : "Nothing on yet"}</p>

        <div className="grid gap-1.5">
          <span className="text-xs font-medium">The bar</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="The bar">
            {BARS[unit].map(b => (
              <button key={b} type="button" aria-pressed={bar === b} className="min-h-[44px] px-4 rounded-full text-sm" style={bar === b ? onStyle : offStyle} onClick={() => pickBar(b)}>
                {b ? `${b} ${unit}` : "No bar"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-1.5">
          <span className="text-xs"><span className="font-medium">Plates on each side</span><span style={{ color: "var(--iron)" }}> · tap to add, hold to take off</span></span>
          <div className="grid grid-cols-5 gap-2 pt-1.5">
            {PLATES[unit].map(p => {
              const n = counts[p] || 0;
              return (
                <button key={p} type="button" className="relative h-[52px] rounded-xl flex flex-col items-center justify-center select-none" style={{ ...(n ? onStyle : offStyle), touchAction: "manipulation", WebkitTouchCallout: "none" }}
                  aria-label={`${p} ${unit} plate${n ? `, ${n} on each side` : ""}. Tap to add one each side; hold to take one off.`}
                  onPointerDown={() => press(p)} onPointerUp={() => release(p)} onPointerLeave={cancel} onPointerCancel={cancel}
                  onContextMenu={(e) => { e.preventDefault(); }}
                  onKeyDown={(e) => { if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); takeOff(p); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); add(p); } }}
                  data-plate={p}>
                  <span className="text-[15px] font-medium">{p}</span>
                  <span className="text-[11px]" style={{ color: n ? "#fff" : "var(--iron)", opacity: n ? 0.85 : 1 }}>{plateMatch(p, unit)} {other}</span>
                  {n > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full text-[11px] font-semibold flex items-center justify-center" style={{ background: "var(--fill-cerulean)", color: "#fff", boxShadow: "0 0 0 2px var(--chalk)" }}>{n}</span>}
                </button>
              );
            })}
            <button type="button" className="h-[52px] rounded-xl text-[13px] font-medium" style={offStyle} onClick={() => show({})} disabled={!plates.length}>Clear</button>
          </div>
        </div>

        <label className="grid gap-1 text-xs" style={{ color: "var(--iron)" }}>Or type the weight you want
          <input type="text" inputMode="decimal" className="cx-input text-[15px] min-h-[44px]" style={{ color: "var(--ink)" }} value={typed} onChange={(e) => type(e.target.value)}
            aria-label={`The weight you want, in ${unit}`} data-plates-typed="" />
        </label>
        {missed && <p className="text-xs -mt-2" role="status" style={{ color: "#B7791F" }}>{missed}</p>}
        </>
        )}
      </div>
    </DialogShell>
  );
}
