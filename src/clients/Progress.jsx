import React, { useState } from "react";
import { ChartLine } from "lucide-react";
import { Trend } from "./Trend";
import { oneRmText } from "../lib/one-rm";
import { measureOf, toShown, unitOf } from "../lib/measures";

/*
 * Progress towards the client's goal (workout logging, phase 2's rest;
 * Glenn, 26 Dec 2026: "Progress card on client" and "On the client's /me",
 * then "As recommended"): the cards src/lib/progress.js makes for the goal,
 * each with its words and, where there is one, a chart drawn as Trend draws
 * Measurements' (Studio's Events chart). The trainer and the client read the
 * same; `self` only changes who the heading speaks to.
 */

const muted = { color: "var(--iron)" };

function Lifts({ card, units }) {
  const [key, setKey] = useState(card.lifts[0].id);
  const l = card.lifts.find(x => x.id === key) || card.lifts[0];
  const shown = (kg) => Number(oneRmText(kg, units).split(" ")[0]);
  const unit = units === "metric" ? "kg" : "lb";
  return (
    <>
      {card.lifts.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5" role="group" aria-label="Which lift">
          {card.lifts.map(o => (
            <button key={o.id} type="button" aria-pressed={o.id === l.id} onClick={() => setKey(o.id)}
              className="cx-chip text-xs px-2.5 py-1 rounded-full border"
              style={o.id === l.id ? { background: "var(--fill-cerulean)", color: "#fff", borderColor: "var(--fill-cerulean)" } : { background: "var(--chalk)", color: "var(--ink)", borderColor: "var(--iron-line)" }}>{o.name}</button>
          ))}
        </div>
      )}
      <p className="text-sm mt-1.5"><strong>{l.name}</strong>: {l.verdict}.</p>
      <Trend series={[{ name: l.name, points: l.points.map(p => ({ date: p.date, value: shown(p.value) })) }]} format={(v) => `${v} ${unit}`} label={`${l.name}, estimated 1RM over time`} />
    </>
  );
}

function Muscles({ card }) {
  const top = Math.max(card.high + 4, ...card.rows.map(r => r.sets));
  const at = (n) => `${(n / top) * 100}%`;
  return (
    <ul className="grid gap-1.5 mt-2" aria-label="Hard sets a week for each muscle">
      {card.rows.map(r => (
        <li key={r.muscle} className="text-sm grid grid-cols-[6.5rem_1fr] sm:grid-cols-[8rem_1fr] items-center gap-2">
          <span className="truncate">{r.label}</span>
          <span className="min-w-0">
            {/* The bar, over the 10 to 20 band. */}
            <span className="relative block h-2.5 rounded-full" style={{ background: "var(--ghost-fill)" }} aria-hidden="true">
              <span className="absolute inset-y-0 rounded-full" style={{ left: at(card.low), width: `calc(${at(card.high)} - ${at(card.low)})`, background: "var(--accent-soft)" }} />
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: at(r.sets), background: r.verdict === "in" ? "var(--accent)" : "#B7791F" }} />
            </span>
            <span className="block text-xs mt-0.5" style={r.verdict === "in" ? muted : { color: "#B7791F" }}>{r.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Measure({ card, units }) {
  const m = measureOf(card.key);
  const unit = unitOf(m, units);
  return (
    <>
      <p className="text-sm mt-1">{card.verdict}</p>
      <Trend series={[{ name: card.title, points: card.points.map(p => ({ date: p.date, value: toShown(m, p.value, units) })) }]} format={(v) => `${v} ${unit}`} label={`${card.title} over time`} />
    </>
  );
}

function Card({ card, units }) {
  return (
    <div className="pt-3 first:pt-0" data-progress-card={card.kind}>
      <h4 className="text-sm font-semibold" style={{ color: "var(--ink)" }}>{card.title}</h4>
      {card.kind === "lifts" && <Lifts card={card} units={units} />}
      {card.kind === "muscles" && <Muscles card={card} />}
      {card.kind === "measure" && <Measure card={card} units={units} />}
      {card.kind === "load" && (
        <>
          <p className="text-sm mt-1">{card.verdict}</p>
          <Trend series={[{ name: "Session load", points: card.points }]} format={(v) => `${v}`} label="Session load a week" />
        </>
      )}
      {card.kind === "sessions" && <p className="text-sm mt-1">{card.verdict}</p>}
      {card.about && <p className="text-xs mt-1" style={muted}>{card.about}</p>}
    </div>
  );
}

export function Progress({ progress, units, self = false }) {
  if (!progress?.cards?.length) return null;
  return (
    <section className="cx-card p-4 sm:p-5" aria-labelledby="cx-progress-head" data-progress="">
      <h3 id="cx-progress-head" className="text-[15px] font-semibold flex items-center gap-1.5" style={{ color: "var(--ink)" }}>
        <ChartLine size={16} style={{ color: "var(--accent)" }} aria-hidden="true" /> {self ? "Your progress" : "Progress"}
      </h3>
      <p className="text-xs" style={muted}>Towards {progress.goalLabel.toLowerCase()}, from {self ? "your" : "their"} logged sessions{progress.cards.some(c => c.kind === "measure") ? " and measurements" : ""}.</p>
      <div className="grid gap-3 mt-3 divide-y" style={{ borderColor: "var(--iron-line)" }}>
        {progress.cards.map((c, i) => <Card key={`${c.kind}-${c.key || i}`} card={c} units={units} />)}
      </div>
    </section>
  );
}
