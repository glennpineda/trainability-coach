/**
 * A client's Nutrition tab (server/nutrition.js; Glenn, 29 Dec 2026: "I would start with 1, 2 and 4", then of the
 * mock-ups of daily targets and habits: "Build it"). Daily targets, set by the trainer with Coach IQ's suggestion,
 * and the habits they chose, with each habit's last seven days as the client ticked them on their page. Studio has
 * none to copy; it is laid out as Measurements is: in its own tab, the tab names it.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Flame } from "lucide-react";
import { apiRequest } from "../lib/api";
import { todayIso } from "../lib/date";
import { LoadingLine } from "../chrome/LoadingLine";
import { DialogShell } from "../chrome/DialogShell";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { SegRow } from "../chrome/SegRow";

const muted = { color: "var(--iron)" };
const LB_PER_KG = 2.20462;
const OZ_PER_L = 33.814;
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const n0 = (v) => Number(v).toLocaleString("en-US");
const dayText = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short" });

/** Water as the trainer reads it: litres, or fluid ounces. */
export const waterText = (ml, units) => (units === "metric" ? `${Math.round(ml / 100) / 10}` : `${Math.round((ml / 1000) * OZ_PER_L)}`);
export const waterUnit = (units) => (units === "metric" ? "L" : "fl oz");

/** The targets as tiles: calories wide, then protein, carbs, fat and water. Shared with the client's page. */
export function TargetTiles({ t, units, perKg = null }) {
  const tile = (value, unit, label, key) => (
    <div key={key} className="cx-nut-tile" data-target={key}>
      <b>{value} <small>{unit}</small></b><span>{label}</span>
    </div>
  );
  return (
    <div className="cx-nut-tiles">
      {t.mode === "full" && t.kcal != null && (
        <div className="cx-nut-tile cx-nut-wide" data-target="kcal"><span>Calories</span><b>{n0(t.kcal)} <small>kcal</small></b></div>
      )}
      {t.protein != null && tile(t.protein, "g", perKg ? `Protein · ${perKg} g per kg` : "Protein", "protein")}
      {t.mode === "full" && t.carbs != null && tile(t.carbs, "g", "Carbs", "carbs")}
      {t.mode === "full" && t.fat != null && tile(t.fat, "g", "Fat", "fat")}
      {t.waterMl != null && tile(waterText(t.waterMl, units), waterUnit(units), "Water", "water")}
    </div>
  );
}

/** A habit's last seven days, oldest first: kept in green, missed in grey, not due blank, today ringed. */
export function WeekSquares({ week, today }) {
  return (
    <div className="cx-nut-week" aria-hidden="true">
      {week.map(d => (
        <span key={d.day} className="cx-nut-day">
          <span className="text-[10px]" style={muted}>{DAY_LETTERS[new Date(`${d.day}T12:00:00`).getDay()]}</span>
          <i className={`cx-nut-sq${d.kept ? " cx-nut-kept" : ""}${!d.due ? " cx-nut-off" : ""}${d.day === today ? " cx-nut-today" : ""}`} />
        </span>
      ))}
    </div>
  );
}

const habitLine = (h) => {
  if (h.slipping) return { text: `${h.kept} of ${h.due} days · slipping since ${h.slippingSince}`, color: "var(--amber, #B7791F)" };
  const streak = h.streak >= 2 ? ` · ${h.streak}-day streak` : "";
  return { text: `${h.kept} of ${h.due} ${h.due === 1 ? "day" : "days"}${streak}`, color: h.due && h.kept * 2 >= h.due ? "var(--moss)" : "var(--iron)" };
};

/* ---- The targets box ---- */

const toShownWeight = (kg, units) => (kg == null ? "" : String(units === "metric" ? Math.round(kg * 10) / 10 : Math.round(kg * LB_PER_KG)));
const fromShownWeight = (v, units) => (v === "" ? null : units === "metric" ? Number(v) : Number(v) / LB_PER_KG);
const heightParts = (cm) => (cm == null ? { ft: "", inch: "" } : { ft: String(Math.floor(cm / 2.54 / 12)), inch: String(Math.round((cm / 2.54) % 12)) });

function TargetsDialog({ client, data, onClose, onSaved, onSignedOut }) {
  const units = data.units;
  const first = client.firstName || "them";
  const t = data.targets;
  const k = data.known;
  const [mode, setMode] = useState(t?.mode || "full");
  const [about, setAbout] = useState(() => ({
    sex: k.sex, age: k.age == null ? "" : String(k.age), goal: k.goal, days: String(k.days ?? 3),
    weight: toShownWeight(k.weightKg, units), heightCm: k.heightCm == null ? "" : String(k.heightCm), ...heightParts(k.heightCm),
  }));
  const [v, setV] = useState(() => ({
    kcal: t?.kcal ?? "", protein: t?.protein ?? "", carbs: t?.carbs ?? "", fat: t?.fat ?? "",
    water: t?.waterMl != null ? waterText(t.waterMl, units) : "", note: t?.note || "",
  }));
  const [iq, setIq] = useState(null);
  const [iqError, setIqError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fromIq, setFromIq] = useState(!!t?.basis?.fromCoachIQ);

  const basis = () => ({
    sex: about.sex, age: Number(about.age), goal: about.goal, days: Number(about.days),
    weightKg: fromShownWeight(about.weight, units),
    heightCm: units === "metric" ? Number(about.heightCm) : Math.round((Number(about.ft) * 12 + Number(about.inch || 0)) * 2.54),
  });
  /* Coach IQ's suggestion, again each time what it knows about them changes. */
  useEffect(() => {
    let alive = true;
    const b = basis();
    const t1 = setTimeout(() => {
      apiRequest("POST", `/clients/${client.id}/nutrition/suggest`, b)
        .then(o => { if (alive) { setIq(o); setIqError(""); } })
        .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); setIq(null); setIqError(err.message); });
    }, 250);
    return () => { alive = false; clearTimeout(t1); };
  }, [JSON.stringify(about)]); // eslint-disable-line react-hooks/exhaustive-deps

  const use = () => {
    if (!iq) return;
    setV(s => ({ ...s, kcal: iq.kcal, protein: iq.protein, carbs: iq.carbs, fat: iq.fat, water: waterText(iq.waterMl, units) }));
    setFromIq(true);
  };
  const edit = (key) => (e) => { setV(s => ({ ...s, [key]: e.target.value })); setFromIq(false); };
  const adds = mode === "full" && [v.protein, v.carbs, v.fat].every(x => x !== "" && Number.isFinite(Number(x)))
    ? Math.round(Number(v.protein) * 4 + Number(v.carbs) * 4 + Number(v.fat) * 9) : null;
  const save = async (e) => {
    e?.preventDefault();
    setBusy(true); setError("");
    const waterMl = v.water === "" ? null : Math.round(units === "metric" ? Number(v.water) * 1000 : (Number(v.water) / OZ_PER_L) * 1000);
    try {
      const out = await apiRequest("PUT", `/clients/${client.id}/nutrition/targets?today=${todayIso()}`, {
        mode, kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat, waterMl, note: v.note, basis: { ...basis(), fromCoachIQ: fromIq },
      });
      onSaved(out);
    } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); } finally { setBusy(false); }
  };
  const field = (key, label, unit, extra = {}) => (
    <label className="grid gap-1 text-sm min-w-0">
      <span className="font-semibold">{label}</span>
      <span className="cx-input flex items-center gap-1 min-w-0">
        <input className="w-0 min-w-0 flex-1 bg-transparent outline-none" inputMode="decimal" value={v[key]} onChange={edit(key)} data-field={key} {...extra} />
        <span style={muted}>{unit}</span>
      </span>
    </label>
  );
  const aboutField = (key, label, unit, w = "") => (
    <label className={`grid gap-1 text-sm min-w-0 ${w}`}>
      <span className="font-semibold">{label}</span>
      <span className="cx-input flex items-center gap-1 min-w-0">
        <input className="w-0 min-w-0 flex-1 bg-transparent outline-none" inputMode="decimal" value={about[key]} onChange={e => setAbout(s => ({ ...s, [key]: e.target.value }))} data-about={key} />
        {unit && <span style={muted}>{unit}</span>}
      </span>
    </label>
  );
  const iqLine = iq && (mode === "full"
    ? `${n0(iq.kcal)} kcal · protein ${iq.protein} g · carbs ${iq.carbs} g · fat ${iq.fat} g · water ${waterText(iq.waterMl, units)} ${waterUnit(units)}`
    : `Protein ${iq.protein} g · water ${waterText(iq.waterMl, units)} ${waterUnit(units)}`);
  const goalWords = { lose: "losing fat", keep: "keeping their weight", build: "building muscle" };
  return (
    <DialogShell title={`Daily targets for ${first}`} onClose={onClose} as="form" onSubmit={save}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} data-save-targets="">{busy ? "Saving…" : "Save targets"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-3">
        <SegRow items={[{ key: "full", label: "Calories and macros" }, { key: "protein", label: "Protein and water" }]} value={mode} onPick={setMode} label="What to set" fit />
        <details className="cx-nut-about" open={!iq}>
          <summary className="text-sm font-semibold">About {first}, for Coach IQ</summary>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <div className="col-span-2 grid gap-1 text-sm">
              <span className="font-semibold">Aiming to</span>
              <SegRow items={Object.entries(data.goals).map(([key, label]) => ({ key, label: label.replace(" their weight", "") }))} value={about.goal} onPick={(g) => setAbout(s => ({ ...s, goal: g }))} label="Aiming to" fit />
            </div>
            <div className="col-span-2 grid gap-1 text-sm">
              <span className="font-semibold">Numbers for</span>
              <SegRow items={[{ key: "female", label: "Women" }, { key: "male", label: "Men" }]} value={about.sex} onPick={(x) => setAbout(s => ({ ...s, sex: x }))} label="Numbers for" fit />
            </div>
            {aboutField("weight", "Weight", units === "metric" ? "kg" : "lb")}
            {units === "metric" ? aboutField("heightCm", "Height", "cm") : (
              <div className="grid grid-cols-2 gap-1">{aboutField("ft", "Height", "ft")}{aboutField("inch", "\u00a0", "in")}</div>
            )}
            {aboutField("age", "Age", "")}
            {aboutField("days", "Training days a week", "")}
          </div>
        </details>
        <div className="cx-nut-iq" data-iq-suggests="">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold inline-flex items-center gap-1.5"><CoachIQIcon size={16} aria-hidden="true" /> Coach IQ suggests</span>
            {iq && <button type="button" className="text-sm font-semibold cx-iq-use" onClick={use} data-use-iq="">Use these</button>}
          </div>
          {iq ? (
            <>
              <p className="text-sm mt-1">{iqLine}</p>
              <p className="text-xs mt-1" style={{ opacity: 0.85 }}>
                From {about.weight} {units === "metric" ? "kg" : "lb"}{data.latestWeightKg != null && k.weightKg === data.latestWeightKg ? " (their latest measurements)" : ""}, {goalWords[about.goal]}, training {iq.days} {iq.days === 1 ? "day" : "days"} a week:
                {" "}about {n0(iq.stay)} kcal to stay the same{about.goal === "lose" ? ", 20% less to lose fat" : about.goal === "build" ? ", 10% more to build slowly" : ""}.
                {" "}Protein {iq.perKg} g per kg; fat a quarter of the calories; carbs the rest. (Principles: Nutrition)
              </p>
            </>
          ) : <p className="text-sm mt-1">{iqError || "Coach IQ is working it out…"}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2 min-w-0">
          {mode === "full" && field("kcal", "Calories", "kcal")}
          {field("protein", "Protein", "g")}
          {mode === "full" && field("carbs", "Carbs", "g")}
          {mode === "full" && field("fat", "Fat", "g")}
          {field("water", "Water", waterUnit(units))}
        </div>
        {adds != null && (
          <p className="text-xs" style={muted} data-adds-up="">
            {v.kcal !== "" && Math.abs(adds - Number(v.kcal)) > 50
              ? `Protein, carbs and fat add up to ${n0(adds)} kcal, not ${n0(Number(v.kcal))}.`
              : `Protein, carbs and fat add up to ${n0(adds)} kcal.`}
          </p>
        )}
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">A note for {first} (optional)</span>
          <textarea className="cx-input" rows={2} maxLength={500} value={v.note} onChange={e => setV(s => ({ ...s, note: e.target.value }))} placeholder="Such as: protein first; the rest can move day to day." />
        </label>
        <p className="text-xs" style={muted}>A guide, not a diet. If {first} has a medical condition, is pregnant or has had an eating disorder, ask their doctor or a registered dietitian first.</p>
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
  );
}

/* ---- Adding or changing a habit ---- */

function HabitDialog({ client, data, habit = null, onClose, onSaved, onSignedOut }) {
  const first = client.firstName || "them";
  const taken = new Set(data.habits.map(h => h.name.toLowerCase()));
  const [name, setName] = useState(habit?.name || "");
  const [when, setWhen] = useState(habit?.when || "daily");
  const [days, setDays] = useState(habit?.days || []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const water = data.targets?.waterMl ? `Water: ${waterText(data.targets.waterMl, data.units)} ${waterUnit(data.units)}` : null;
  const ideas = [...(water ? [water] : []), ...data.ideas].filter(x => !taken.has(x.toLowerCase()) || x === habit?.name);
  const save = async (e) => {
    e?.preventDefault();
    setBusy(true); setError("");
    try {
      const out = habit
        ? await apiRequest("PUT", `/clients/${client.id}/habits/${habit.key}?today=${todayIso()}`, { name, when, days })
        : await apiRequest("POST", `/clients/${client.id}/habits?today=${todayIso()}`, { name, when, days });
      onSaved(out);
    } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); } finally { setBusy(false); }
  };
  return (
    <DialogShell title={habit ? "Change this habit" : `Add a habit for ${first}`} onClose={onClose} as="form" onSubmit={save}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} data-save-habit="">{busy ? "Saving…" : habit ? "Save" : "Add habit"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-3">
        {!habit && (
          <div className="grid gap-1.5 text-sm">
            <span className="font-semibold">Choose one</span>
            <div className="flex flex-wrap gap-1.5">
              {ideas.map(x => (
                <button type="button" key={x} className={`cx-nut-chip${name === x ? " cx-nut-chip-on" : ""}`} aria-pressed={name === x} onClick={() => setName(x)} data-idea={x}>{x}</button>
              ))}
            </div>
          </div>
        )}
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">{habit ? "The habit" : "Or write your own"}</span>
          <input className="cx-input" maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Such as: a protein shake after training" data-habit-name="" />
        </label>
        <div className="grid gap-1 text-sm">
          <span className="font-semibold">How often</span>
          <SegRow items={[{ key: "daily", label: "Every day" }, { key: "days", label: "Days I choose" }]} value={when} onPick={setWhen} label="How often" fit />
        </div>
        {when === "days" && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which days">
            {[1, 2, 3, 4, 5, 6, 0].map(d => (
              <button type="button" key={d} className={`cx-nut-chip${days.includes(d) ? " cx-nut-chip-on" : ""}`} aria-pressed={days.includes(d)}
                onClick={() => setDays(s => (s.includes(d) ? s.filter(x => x !== d) : [...s, d]))}>{DAY_SHORT[d]}</button>
            ))}
          </div>
        )}
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
  );
}

/* ---- The tab ---- */

export function Nutrition({ client, onSignedOut }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);   // "targets" | "habit" | { habit }
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const first = client.firstName || "They";
  const load = useCallback(async () => {
    try { setData(await apiRequest("GET", `/clients/${client.id}/nutrition?today=${todayIso()}`)); setError(""); } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
  }, [client.id, onSignedOut]);
  useEffect(() => { load(); }, [load]);
  const remove = async (h) => {
    setBusy(true);
    try { setData(await apiRequest("DELETE", `/clients/${client.id}/habits/${h.key}?today=${todayIso()}`)); setRemoving(null); } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); } finally { setBusy(false); }
  };
  if (!data) return error ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p> : <LoadingLine />;
  const t = data.targets;
  const units = data.units;
  const moved = t?.basis?.weightKg != null && data.latestWeightKg != null ? data.latestWeightKg - t.basis.weightKg : 0;
  const movedText = units === "metric" ? `${Math.round(Math.abs(moved) * 10) / 10} kg` : `${Math.round(Math.abs(moved) * LB_PER_KG)} lb`;
  const pronoun = String(client.gender || "").toLowerCase().startsWith("f") ? "Her" : String(client.gender || "").toLowerCase().startsWith("m") ? "His" : "Their";
  return (
    <div className="cx-nut-two" data-nutrition="">
      <section className="cx-nut-card" aria-labelledby="nut-targets">
        <div className="flex items-center justify-between gap-2">
          <h3 id="nut-targets" className="font-semibold">Daily targets</h3>
          {t && <button type="button" className="cx-btn-row" onClick={() => setDialog("targets")} data-edit-targets=""><Pencil size={14} aria-hidden="true" /> Edit</button>}
        </div>
        {!t ? (
          <>
            <p className="text-sm mt-1" style={muted}>None set yet. Coach IQ suggests calories, protein, carbs, fat and water from {client.firstName ? `${client.firstName}'s` : "their"} weight, height, age, goal and training.</p>
            <button type="button" className="cx-btn-quiet w-full mt-3 py-2 text-sm" onClick={() => setDialog("targets")} data-set-targets=""><Plus size={14} aria-hidden="true" /> Set daily targets</button>
          </>
        ) : (
          <>
            <TargetTiles t={t} units={units} perKg={t.protein && t.basis?.weightKg ? Math.round((t.protein / t.basis.weightKg) * 10) / 10 : null} />
            {t.note && <p className="text-sm mt-2 cx-wrap">“{t.note}”</p>}
            <p className="text-xs mt-2" style={muted}>
              Set {dayText(t.setOn)}{t.setBy ? ` by ${t.setBy}` : ""}{t.basis?.fromCoachIQ ? ", from Coach IQ's suggestion" : ""}.
              {Math.abs(moved) >= 1 && <> {pronoun} weight has changed {movedText} since: <button type="button" className="cx-link text-xs" onClick={() => setDialog("targets")} data-new-suggestion="">See a new suggestion</button></>}
            </p>
          </>
        )}
      </section>

      <section className="cx-nut-card" aria-labelledby="nut-habits">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="nut-habits" className="font-semibold">Habits</h3>
          {data.habits.length > 0 && data.week.due > 0 && <span className="text-xs" style={muted}>last 7 days: {data.week.kept} of {data.week.due} kept</span>}
        </div>
        {data.habits.length === 0 ? (
          <p className="text-sm mt-1" style={muted}>None yet. Choose one to three to start; {first.toLowerCase() === "they" ? "they" : client.firstName} ticks them each day on their own page.</p>
        ) : (
          <ul className="mt-1">
            {data.habits.map(h => {
              const l = habitLine(h);
              return (
                <li key={h.key} className="cx-nut-habit" data-habit={h.name}>
                  <div className="flex items-start gap-2 w-full">
                    <span className="min-w-0 flex-1 cx-wrap">
                      {h.name}
                      {h.when === "days" && <span className="text-xs" style={muted}> · {h.days.map(d => DAY_SHORT[d]).join(", ")}</span>}
                    </span>
                    <span className="flex gap-0.5 flex-none">
                      <button type="button" className="cx-icon-btn" aria-label={`Change ${h.name}`} title="Change" onClick={() => setDialog({ habit: h })}><Pencil size={14} aria-hidden="true" /></button>
                      <button type="button" className="cx-icon-btn" aria-label={`Take off ${h.name}`} title="Take off" onClick={() => setRemoving(h.key)}><Trash2 size={14} aria-hidden="true" /></button>
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2 w-full">
                    <div className="text-xs inline-flex items-center gap-1 min-w-0" style={{ color: l.color }}>{h.streak >= 3 && !h.slipping && <Flame size={12} aria-hidden="true" />}{l.text}</div>
                    <WeekSquares week={h.week} today={data.today} />
                  </div>
                  {removing === h.key && (
                    <div className="w-full mt-2 rounded-lg p-2.5 flex flex-wrap items-center gap-2" style={{ background: "var(--ember-soft)", color: "var(--ink-soft)" }}>
                      <span className="text-sm flex-1 min-w-[10rem]">Take off {h.name}? {client.firstName || "They"} will no longer see it.</span>
                      <span className="flex items-center gap-1">
                        <button type="button" className="cx-btn-ember px-3 py-1.5 text-sm" disabled={busy} onClick={() => remove(h)}>{busy ? "Taking off…" : "Take it off"}</button>
                        <button type="button" className="px-3 py-1.5 text-sm" style={{ color: "var(--ink-soft)" }} onClick={() => setRemoving(null)}>Keep it</button>
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {data.habits.length < 8 && (
          <button type="button" className="cx-btn-quiet w-full mt-3 py-2 text-sm" onClick={() => setDialog("habit")} data-add-habit=""><Plus size={14} aria-hidden="true" /> Add a habit</button>
        )}
      </section>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}

      {dialog === "targets" && <TargetsDialog client={client} data={data} onClose={() => setDialog(null)} onSaved={(out) => { setData(out); setDialog(null); }} onSignedOut={onSignedOut} />}
      {(dialog === "habit" || dialog?.habit) && (
        <HabitDialog client={client} data={data} habit={dialog?.habit || null} onClose={() => setDialog(null)} onSaved={(out) => { setData(out); setDialog(null); }} onSignedOut={onSignedOut} />
      )}
    </div>
  );
}
