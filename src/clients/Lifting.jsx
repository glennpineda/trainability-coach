import React from "react";
import { ChartLine } from "lucide-react";
import { oneRmText } from "../lib/one-rm";

/*
 * Your lifting (src/lib/lifting.js; Glenn, 30 Dec 2026, "Build it", as mocked up): the last six months on the
 * client's own page, under Hi, and on their Programs tab for their trainers; At a glance's Your training has a line
 * of it (LiftingLine). The trainer and the client read the same; `self` only changes who the heading speaks to.
 */

const LB = 2.20462262;
const muted = { color: "var(--iron)" };
const label = "text-xs font-medium uppercase tracking-[0.06em]";
/** Weight lifted in their units: "326,410" (lb or kg), "101K". */
export const amount = (kg, units) => Math.round(units === "metric" ? kg : kg * LB);
const unitOf = (units) => (units === "metric" ? "kg" : "lb");
const short = (kg, units) => {
  const n = amount(kg, units);
  return n >= 10000 ? `${Math.round(n / 1000)}K` : n.toLocaleString("en-US");
};
const pctText = (p) => `${p > 0 ? "Up" : "Down"} ${Math.abs(p)}%`;

/** The month bars: the best in Cerulean, the rest pale. `height` in px. */
export function MonthBars({ months, best, height, gap = 8, width = null, labels = false }) {
  const top = Math.max(1, ...months.map(m => m.kg));
  return (
    <div aria-hidden="true">
      <div className="grid items-end" style={{ gridTemplateColumns: `repeat(${months.length}, ${width ? `${width}px` : "minmax(0,1fr)"})`, gap, height }}>
        {months.map(m => (
          <span key={m.key} className="block rounded-t-md rounded-b-sm"
            style={{ height: m.kg ? Math.max(3, (m.kg / top) * height) : 3, background: m.key === best ? "var(--fill-cerulean)" : "var(--accent-soft)" }} />
        ))}
      </div>
      {labels && (
        <div className="grid text-xs mt-1.5 text-center" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0,1fr))`, gap }}>
          {months.map(m => <span key={m.key} style={m.key === best ? { color: "var(--accent)", fontWeight: 500 } : muted}>{m.label}</span>)}
        </div>
      )}
    </div>
  );
}

/* The muscle tiles: the two biggest tall, the next two stacked, the last (Other) tall. */
const PLACE = [
  { gridColumn: 1, gridRow: "1 / span 2" }, { gridColumn: 2, gridRow: "1 / span 2" },
  { gridColumn: 3, gridRow: 1 }, { gridColumn: 3, gridRow: 2 }, { gridColumn: 4, gridRow: "1 / span 2" },
];
const LOOK = [
  { background: "var(--fill-cerulean)", color: "#fff" }, { background: "var(--sky)", color: "#0E1C28" },
  { background: "var(--accent-soft)", color: "var(--ink)" }, { background: "var(--accent-soft)", color: "var(--ink)" },
];
function Muscles({ muscles, units }) {
  const n = muscles.length;
  const cols = n >= 5 ? "1.15fr 1fr 1.3fr 0.85fr" : n === 4 ? "1.35fr 1fr 1.2fr" : n === 3 ? "1.35fr 1fr 1fr" : n === 2 ? "1.35fr 1fr" : "1fr";
  return (
    <ul className="grid gap-1.5 mt-2" style={{ gridTemplateColumns: cols, gridTemplateRows: "56px 56px" }} aria-label="Weight lifted by muscle">
      {muscles.map((m, i) => {
        const tall = i < 2 || i === 4 || (i === 2 && n === 3);
        const look = m.label === "Other" ? { background: "var(--ghost-fill)", color: "var(--ink)" } : LOOK[i];
        return (
          <li key={m.label} className="rounded-[10px] px-2.5 py-1.5 flex flex-col justify-between min-w-0 text-xs"
            style={{ ...PLACE[i], ...(i === 2 && n === 3 ? { gridRow: "1 / span 2" } : {}), ...look }}>
            <span className="text-[13px] font-medium truncate">{m.label}</span>
            <span>
              <span className="block text-[15px] font-medium tabular-nums">{m.pct}%</span>
              {tall && <span className="block tabular-nums" style={{ opacity: 0.85 }}>{short(m.kg, units)} {unitOf(units)}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Lifting({ lifting: l, units, self }) {
  const unit = unitOf(units);
  const facts = [
    l.heaviest && { key: "heaviest", label: "Heaviest", value: oneRmText(l.heaviest.kg, units), sub: l.heaviest.name },
    l.mostLogged && { key: "logged", label: "Most logged", value: l.mostLogged.name, sub: `${l.mostLogged.sets} ${l.mostLogged.sets === 1 ? "set" : "sets"}` },
    l.equipment && { key: "kit", label: "Equipment", value: l.equipment.label, sub: `${l.equipment.times} ${l.equipment.times === 1 ? "time" : "times"}` },
  ].filter(Boolean);
  return (
    <section className="cx-card p-4 sm:p-5" aria-label={self ? "Your lifting" : "Lifting"} data-lifting="">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <ChartLine size={16} style={{ color: "var(--accent)" }} aria-hidden="true" /> {self ? "Your lifting" : "Lifting"}
      </h2>
      <p className="text-sm" style={muted}>The last 6 months</p>
      <p className="mt-2.5 leading-none tabular-nums" data-lifting-total="">
        <span className="text-[40px] font-medium tracking-[-0.01em]">{amount(l.totalKg, units).toLocaleString("en-US")}</span>
        <span className="text-[17px] ml-1" style={muted}>{unit} lifted</span>
      </p>
      {l.changePct != null && Math.abs(l.changePct) >= 1 && (
        <p className="text-sm font-medium mt-1.5" style={{ color: "var(--accent)" }}>{pctText(l.changePct)} on the 6 months before</p>
      )}
      <div className="mt-4"><MonthBars months={l.months} best={l.best.key} height={92} labels /></div>
      <p className="text-sm mt-2.5" style={muted}>Best month: <strong className="font-medium" style={{ color: "var(--ink)" }}>{l.best.name}, {amount(l.best.kg, units).toLocaleString("en-US")} {unit}</strong></p>

      {l.muscles.length > 0 && (
        <div className="border-t mt-3.5 pt-3" style={{ borderColor: "var(--iron-line)" }}>
          <p className={label} style={muted}>By muscle</p>
          <Muscles muscles={l.muscles} units={units} />
        </div>
      )}

      {l.improved.length > 0 && (
        <div className="border-t mt-3.5 pt-3" style={{ borderColor: "var(--iron-line)" }}>
          <p className={label} style={muted}>Most improved · estimated 1RM</p>
          <ol className="grid gap-2.5 mt-2" data-lifting-improved="">
            {l.improved.map((x, i) => (
              <li key={x.name} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-2 items-baseline text-sm">
                <span className="font-medium" style={{ color: "var(--accent)" }}>{i + 1}</span>
                <span className="min-w-0">{x.name}<span className="block text-[13px]" style={muted}>{oneRmText(x.fromKg, units)} → {oneRmText(x.toKg, units)}</span></span>
                <span className="font-medium tabular-nums" style={{ color: "var(--accent)" }}>+{x.pct}%</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {facts.length > 0 && (
        <div className="border-t mt-3.5 pt-3 grid" style={{ borderColor: "var(--iron-line)", gridTemplateColumns: `repeat(${facts.length}, minmax(0,1fr))` }}>
          {facts.map((f, i) => (
            <div key={f.key} className={`min-w-0 ${i ? "pl-2 border-l" : ""} ${i < facts.length - 1 ? "pr-2" : ""}`} style={{ borderColor: "var(--iron-line)" }}>
              <p className={`${label} whitespace-nowrap text-[11px] tracking-[0.04em]`} style={muted}>{f.label}</p>
              <p className="text-[15px] font-medium mt-1 leading-tight break-words">{f.value}</p>
              <p className="text-xs mt-0.5 truncate" style={muted}>{f.sub}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** At a glance's line in Your training: this month's weight lifted, and the six months' bars. */
export function liftingWords(l, units) {
  const m = l.thisMonth, unit = unitOf(units);
  const head = m.bestYet ? `Your best month yet${m.changePct > 0 ? ` · up ${m.changePct}%` : ""}`
    : m.changePct != null && Math.abs(m.changePct) >= 1 ? `${pctText(m.changePct)} on ${l.months[l.months.length - 2].name}` : null;
  return { number: amount(m.kg, units).toLocaleString("en-US"), rest: `${unit} in ${m.name}`, head };
}
