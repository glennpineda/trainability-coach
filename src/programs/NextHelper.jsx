/**
 * Coach IQ's Next exercise helper, beside the day while it is edited (server/programs.js helperFor; Glenn, 29 Dec 2026:
 * "a coach iq helper that helps the trainer add exercises by suggesting that next exercise based on what specific
 * musclen group they are currently thinking about", "side by side on a larger screen would be good"). The trainer
 * chooses the muscle groups (the day's first, the rest under More), the part of them and the equipment, on one line of
 * dropdowns where several can be ticked ("To save space"), and can join the next one to the exercise above as a
 * superset. Add puts a suggestion on the day at once, with Coach IQ's starting sets, reps and rest; the helper stays,
 * ready for the next. With nothing chosen, nothing is suggested ("The current helper gives a random muscle group, i
 * want the trainer to focus it more"), but the day's gaps are a tap away.
 */
import React, { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { MultiPicker } from "../chrome/Picker";
import { SetsReps, doseLine } from "./Designer";
import { kindsWords } from "../lib/words";

const muted = { color: "var(--iron)" };
const KEY = "coach-next-helper";
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

function Suggestion({ s, units, placeName, busy, onAdd }) {
  const rest = doseLine({ ...s.dose, sets: "", reps: "" }, units);
  return (
    <li className="cx-next-card">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-medium">{s.name}</div>
          {s.tags?.length > 0 && <div className="text-xs font-semibold" style={{ color: "var(--accent)" }}>{s.tags.join(" · ")}</div>}
        </div>
        <button type="button" className="cx-btn-row flex-none" disabled={busy} onClick={() => onAdd(s)} data-helper-add={s.id}><Plus size={14} aria-hidden="true" /> Add</button>
      </div>
      <p className="text-sm mt-1" style={muted}>{s.why}</p>
      {(s.dose.sets || s.dose.reps) && <p className="text-xs mt-0.5" style={muted}>Starts at <SetsReps sets={s.dose.sets} reps={s.dose.reps} still />{rest ? ` · ${rest}` : ""}.</p>}
      {s.askFirst && <p className="text-xs mt-0.5" style={muted}>Check {placeName ? `“${placeName}”` : "the place"} has {kindsWords(s.askFirst)}.</p>}
      {s.modifyFor && <p className="text-xs mt-0.5" style={{ color: "#B7791F" }}>Make easier for: {s.modifyFor.join(", ")}.</p>}
    </li>
  );
}

export function NextHelper({ day, version, units, placeName, busy, onPick, onError }) {
  const start = kept();
  const [groups, setGroups] = useState(start.groups || []);
  const [parts, setParts] = useState(start.parts || []);
  /* Only real keys: a tap that ticked every row (below) kept `null` here, which must not come back. */
  const [kit, setKit] = useState((start.kit || []).filter(k => typeof k === "string" && k));
  const [superset, setSuperset] = useState(false);
  const [out, setOut] = useState(null);
  const [gaps, setGaps] = useState(null);
  const hasExercises = day.exercises.length > 0;
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ groups, parts, kit })); } catch { /* not kept */ } }, [groups, parts, kit]);
  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams({ groups: groups.join(","), parts: parts.join(","), equipment: kit.join(","), ...(superset && hasExercises ? { superset: "1" } : {}) });
    apiRequest("GET", `/program-days/${day.id}/helper?${q}`).then(o => alive && setOut(o)).catch(() => alive && setOut(null));
    return () => { alive = false; };
  }, [day.id, version, groups.join(","), parts.join(","), kit.join(","), superset, hasExercises]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setGaps(null); }, [day.id, version]);

  /* Add opens the exercise's box with Coach IQ's sets, reps and rest filled in, to set before it goes on the day
     (Glenn, 30 Dec 2026: "After adding a workout through coach IQ, instead of adding standard reps/sets, lets go to
     edit mode setting them first before adding"). The Designer adds it on Save. */
  const add = (s) => {
    onPick(s, { superset: superset && hasExercises });
    setSuperset(false);
  };
  const showGaps = async () => {
    try { setGaps(await apiRequest("GET", `/program-days/${day.id}/suggestions`)); } catch (err) { onError(err); }
  };

  const groupOptions = (out?.groups || []).filter(g => g.shown).map(g => ({ value: g.key, label: g.label, dot: g.done }))
    .concat((out?.groups || []).filter(g => !g.shown).map(g => ({ value: g.key, label: g.label, dot: g.done, section: "More" })));
  const partOptions = (out?.parts || []).map(p => ({ value: p.key, label: p.label, hint: p.done ? "done today" : "", section: (out.parts.some(x => x.group !== p.group)) ? p.group : undefined }));
  const aiming = groups.length > 0 || (superset && hasExercises);
  const clear = () => { setGroups([]); setParts([]); setKit([]); setSuperset(false); };

  return (
    <aside className="cx-next-helper" aria-label="Coach IQ: next exercise" data-next-helper="">
      <div className="flex items-center justify-between gap-2">
        <div className="font-semibold inline-flex items-center gap-1.5"><CoachIQIcon size={16} aria-hidden="true" /> Coach IQ · Next exercise</div>
        {(groups.length > 0 || kit.length > 0 || superset) && <button type="button" className="text-sm cx-link inline-flex items-center gap-1" onClick={clear}><X size={14} aria-hidden="true" /> Clear</button>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <MultiPicker label="Muscle" options={groupOptions} values={groups} placeholder="Choose"
          onChange={(v) => { setGroups(v); setParts(parts.filter(p => (out?.parts || []).some(x => x.key === p))); }} />
        <MultiPicker label="Which part" options={partOptions} values={parts} placeholder="Any" disabled={!groups.length} onChange={setParts} />
        {/* The server names each by `key`; the picker reads `value` (Glenn, 30 Dec 2026: "Clicking an option on the
            equipment dropdown selects everything by default": with no value, every row matched the one tapped). */}
        <MultiPicker label="Equipment" options={(out?.equipment || []).map(e => ({ value: e.key, label: e.label }))} values={kit} placeholder="Any" disabled={!aiming} onChange={setKit} />
      </div>
      {hasExercises && out?.supersetWith && (
        <button type="button" role="switch" aria-checked={superset} className="flex items-center gap-2.5 text-sm text-left" onClick={() => setSuperset(v => !v)} data-helper-superset="">
          <span className={`cx-switch${superset ? " cx-switch-on" : ""}`} aria-hidden="true" />
          <span>Superset with <b className="font-semibold">{out.supersetWith.name}</b></span>
        </button>
      )}
      {!out ? <p className="text-sm">Coach IQ is looking…</p> : !aiming ? (
        <div className="grid gap-2">
          <p className="text-sm">Choose a muscle, and Coach IQ suggests what goes well with what the day already has.</p>
          {gaps?.full && <p className="text-sm" style={muted}>{gaps.full}</p>}
          {!gaps ? <button type="button" className="text-sm cx-link justify-self-start" onClick={showGaps} data-helper-gaps="">What's this day missing?</button> : (
            gaps.suggestions.length ? (
              <ul className="grid gap-2">{gaps.suggestions.map(s => <Suggestion key={s.id} s={s} units={units} placeName={placeName} busy={busy} onAdd={add} />)}</ul>
            ) : <p className="text-sm" style={muted}>Nothing more to suggest for this day.</p>
          )}
        </div>
      ) : (
        <>
          {out.already.length > 0 && (
            <p className="cx-next-already">Already today for that: {out.already.map((a, i) => <React.Fragment key={a.name}>{i > 0 && "; "}<b className="font-semibold">{a.name}</b> ({a.about})</React.Fragment>)}.</p>
          )}
          {out.suggestions.length > 0 ? (
            <ul className="grid gap-2">{out.suggestions.map(s => <Suggestion key={s.id} s={s} units={units} placeName={placeName} busy={busy} onAdd={add} />)}</ul>
          ) : <p className="text-sm">{out.none || "Nothing more to suggest for that."}</p>}
          {out.weekly && <p className="text-xs" style={{ opacity: 0.85 }}>{out.weekly}</p>}
        </>
      )}
    </aside>
  );
}

