import React, { useEffect, useState } from "react";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { apiRequest } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { PersonPicker } from "../chrome/PersonPicker";
import { BusyWords } from "../chrome/BusyWords";
import { personOptions } from "../clients/format";
import { Select } from "../chrome/Picker";

/*
 * **Use for another client** (Ideas scout, 28 Dec 2026, idea 1; Glenn, 29 Dec 2026, shown the mock-up: "Yeah"):
 * the client, their level and where they train, then everything Coach IQ would change for them (programs.copyFor),
 * then **Make it for Jordan**. The program copied stays as it is. Studio has no programs; its nearest is a campaign's
 * **Copy to a new draft**, a quiet button with a copy icon, which the link beside Print follows. The client's level
 * and place start as a new program's do (DetailsForm): from their earlier programs or lifts, and their gym in Studio.
 */
const muted = { color: "var(--iron)" };
const LEVELS = ["beginner", "intermediate", "advanced"];

export function CopyProgram({ program, clients, places, onClose, onMade, onSignedOut }) {
  const from = (program.clientName || "").split(" ")[0];
  /* From a template, Use for a client, kept in step at first (Program Templates; Glenn, 31 Dec 2026). */
  const template = !!program.template;
  const [f, setF] = useState({ clientId: "", name: program.name, level: program.level, placeId: program.placeId || "", sync: true });
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [known, setKnown] = useState(null);
  const [gym, setGym] = useState(null);
  const others = (clients || []).filter(c => !c.archived);
  const to = others.find(c => c.id === f.clientId);
  const first = to?.firstName || "them";
  const fail = (err) => { if (err.status === 401 && onSignedOut) onSignedOut(); else setError(err.message || "That didn't work. Try again."); };

  /* Their level and their gym, as a new program's (DetailsForm). */
  useEffect(() => {
    if (!f.clientId) { setKnown(null); setGym(null); return undefined; }
    let live = true;
    apiRequest("GET", `/clients/${f.clientId}/level`).then(o => {
      if (!live) return;
      setKnown(o);
      const level = o.level || o.fromTests?.level;
      if (level) setF(d => ({ ...d, level }));
    }).catch(() => {});
    apiRequest("GET", `/clients/${f.clientId}/place`).then(o => {
      if (!live) return;
      setGym(o.place);
      if (o.place) setF(d => ({ ...d, placeId: o.place.id }));
    }).catch(() => {});
    return () => { live = false; };
  }, [f.clientId]);
  const placeList = gym && !(places || []).some(p => p.id === gym.id) ? [...(places || []), gym] : (places || []);

  const body = (make) => ({ clientId: f.clientId, name: f.name, level: f.level, placeId: f.placeId, make, ...(template ? { sync: f.sync } : {}) });
  async function look(e) {
    e.preventDefault();
    if (!f.clientId) { setError("Choose a client."); return; }
    setBusy(true); setError("");
    try { setPlan(await apiRequest("POST", `/programs/${program.id}/copy`, body(false))); } catch (err) { fail(err); } finally { setBusy(false); }
  }
  async function make() {
    setBusy(true); setError("");
    try {
      const out = await apiRequest("POST", `/programs/${program.id}/copy`, body(true));
      onMade(out.id, `${f.name} made for ${first}.`);
    } catch (err) { fail(err); setBusy(false); }
  }

  if (plan) {
    const kept = plan.total - plan.changes.filter(c => !c.from.includes(": ")).length;
    return (
      <DialogShell title={`What changes for ${first}`} onClose={onClose} wide
        footer={(
          <div className="cx-btn-share">
            <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} onClick={make}>{busy ? <BusyWords>Making it…</BusyWords> : `Make it for ${first}`}</button>
            <button type="button" className="cx-quiet py-2.5 text-sm" onClick={() => { setPlan(null); setError(""); }}>Back</button>
          </div>
        )}>
        <div className="grid gap-3" data-copy-plan="">
          <p className="text-sm" style={muted}>
            {f.name}, {program.days.length === 1 ? "1 day" : `${program.days.length} days`}, {plan.total} exercise{plan.total === 1 ? "" : "s"}.{" "}
            {plan.changes.length ? `Coach IQ's changes${kept > 0 ? ` (the other ${kept} stay as they are)` : ""}:` : plan.notes.length ? "" : `Nothing needs changing for ${first}.`}
          </p>
          {plan.changes.length > 0 && (
            <ul className="grid">
              {plan.changes.map((c, i) => (
                <li key={i} className="grid gap-0.5 py-2 border-b" style={{ borderColor: "var(--iron-line)" }}>
                  <span className="text-sm font-medium">{c.from} → {c.to}</span>
                  <span className="text-xs" style={muted}>{c.day} · {c.why}</span>
                </li>
              ))}
            </ul>
          )}
          {plan.notes.map((n, i) => (
            <p key={i} className="cx-note cx-note-amber text-sm px-3 py-2.5">
              <CoachIQIcon size={14} className="inline mr-1.5 align-[-2px]" style={{ color: "#B7791F" }} aria-hidden="true" />
              <strong>Coach IQ: </strong>{n}
            </p>
          ))}
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </div>
      </DialogShell>
    );
  }

  const lab = (name, el) => <label className="grid gap-1 text-xs" style={muted}>{name}{el}</label>;
  return (
    <DialogShell title={template ? `Use ${program.name} for a client` : `Use ${program.name} for another client`} onClose={onClose} as="form" onSubmit={look}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy}>{busy ? <BusyWords>Checking…</BusyWords> : "Next"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-3">
        <p className="text-sm" style={muted}>
          Coach IQ copies it for them: it swaps what their place, level or limitations rule out, works out the weights from their own 1RMs, and shows you every change before it&apos;s made. {template ? "The template" : from ? `${from}'s program` : "This program"} stays as it is.
        </p>
        <div className="grid gap-1 text-xs" style={muted}>
          <span>Client</span>
          <PersonPicker label="Client" placeholder="Choose a client…" valueId={f.clientId} emptyText="You have no clients yet."
            options={personOptions(others)}
            onChange={(id) => {
              const c = others.find(x => x.id === id);
              /* "Avery's strength" becomes "Jordan's strength". */
              /* From a template, "Hypertrophy A" becomes "Blair's Hypertrophy A" (and follows the client chosen). */
              const was = others.find(x => x.id === f.clientId);
              setF(d => ({ ...d, clientId: id, name: c && template ? (d.name === program.name || (was && d.name === `${was.firstName}'s ${program.name}`) ? `${c.firstName}'s ${program.name}` : d.name)
                : c && from && d.name.includes(from) ? d.name.split(from).join(c.firstName) : d.name }));
            }} />
        </div>
        {lab("Name", <input className="cx-input" value={f.name} maxLength={120} required onChange={e => setF(d => ({ ...d, name: e.target.value }))} style={{ color: "var(--ink)" }} />)}
        <div className="grid sm:grid-cols-2 gap-3">
          {lab("Fitness level", (
            <Select className="cx-input" value={f.level} onChange={e => setF(d => ({ ...d, level: e.target.value }))} style={{ color: "var(--ink)" }}>
              {LEVELS.map(l => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}
            </Select>
          ))}
          {lab("Where they train", (
            <Select className="cx-input" value={f.placeId} onChange={e => setF(d => ({ ...d, placeId: e.target.value }))} style={{ color: "var(--ink)" }}>
              <option value="">Not chosen</option>
              {placeList.map(pl => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
            </Select>
          ))}
        </div>
        {known?.level && <p className="text-xs" style={muted}>Coach IQ: {known.why}</p>}
        {/* The link to the template is kept either way; in step, its changes are offered to you later. */}
        {template && (
          <div>
            <button type="button" role="switch" aria-checked={f.sync} className="flex items-center gap-2.5 text-sm text-left" onClick={() => setF(d => ({ ...d, sync: !d.sync }))} data-copy-sync="">
              <span className={`cx-switch${f.sync ? " cx-switch-on" : ""}`} aria-hidden="true" />
              <span style={{ color: "var(--ink)" }}>Keep it in step with the template</span>
            </button>
            <p className="text-xs mt-1.5" style={muted}>
              {f.sync ? "When you change the template, their program shows what changed, for you to bring in or not. Nothing changes by itself."
                : "A copy, still linked to the template. You can keep it in step later, on their program."}
            </p>
          </div>
        )}
        {!known?.level && known?.fromTests && <p className="text-xs" style={muted}>Coach IQ: {known.fromTests.why}</p>}
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
  );
}
