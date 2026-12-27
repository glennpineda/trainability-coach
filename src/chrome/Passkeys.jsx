import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Plus, ScanFace, X } from "lucide-react";
import { GroupHead } from "./DialogShell";
import { addPasskey, askedHere, canPasskey, fetchPasskeys, markAsked, removePasskey, setPasskeyHere, takeOffer } from "../lib/passkeys";

/**
 * Face ID or fingerprint in Coach (Glenn, 25 Dec 2026: "Just start with the face I'd now"; server/passkeys.js).
 * Studio's components/Passkeys.jsx, its team half, in Coach's look: offered in a box once on each device after
 * a password (PasskeyAsk), and kept in Settings › Account (FaceIdGroup, under the password, as Studio's), where
 * devices are added and removed. Studio's words, with Coach's place for it.
 */
const WHERE = <>It&apos;s in <strong>Settings</strong>, under <strong>Account</strong>.</>;
const Trouble = ({ children }) => (children ? <div className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{children}</div> : null);
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(new Date(iso).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
const used = (iso) => (!iso ? "not used yet" : new Date(iso).toDateString() === new Date().toDateString() ? "last used today" : `last used ${day(iso)}`);
const Busy = ({ children }) => <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" aria-hidden="true" /> {children}</span>;

/* Coach's dialog: the title and an × over a hairline (Studio's DialogShell), the body, then its buttons. */
function Box({ title, onClose, children, footer }) {
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label={title} className="cx-card w-full sm:max-w-md p-5 grid gap-4 overflow-y-auto" style={{ maxHeight: "90dvh" }}>
        <div className="flex items-center gap-3 -mx-5 -mt-5 px-5 py-4 border-b" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl flex-1">{title}</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close"><X size={16} aria-hidden="true" /></button>
        </div>
        {children}
        {footer}
      </div>
    </div>,
    document.body,
  );
}

/**
 * The offer. Once for each person on each device, after a password. Waits its turn behind the intro and any
 * other box.
 */
export function PasskeyAsk({ userId }) {
  const [step, setStep] = useState(null);   // null | waiting | ask | later | done
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!takeOffer() || askedHere(userId)) return undefined;
    let live = true;
    canPasskey().then(can => { if (live && can) setStep("waiting"); });
    return () => { live = false; };
  }, [userId]);
  useEffect(() => {
    if (step !== "waiting") return undefined;
    const every = window.setInterval(() => { if (!document.querySelector('[role="dialog"], [data-coach-intro]')) { window.clearInterval(every); setStep("ask"); } }, 1500);
    return () => window.clearInterval(every);
  }, [step]);
  if (!step || step === "waiting") return null;

  const later = () => { markAsked(userId); setStep("later"); };
  async function setUp() {
    setBusy(true); setProblem("");
    try { await addPasskey(); markAsked(userId); setStep("done"); }
    catch (err) {
      if (err.code === "passkey_there") { markAsked(userId); setStep("done"); }
      else setProblem(err.code === "prove_password" ? "It's been a while since you typed your password. Tap Not now: you can set it up in Settings, under Account." : err.message);
    } finally { setBusy(false); }
  }
  if (step === "ask") {
    return (
      <Box title="Skip the password next time?" onClose={() => { if (!busy) later(); }}
        footer={(
          <div className="flex items-center gap-2">
            <button type="button" onClick={setUp} disabled={busy} aria-busy={busy} className="cx-btn-primary px-5 py-2 text-sm">{busy ? <Busy>One moment…</Busy> : "Set it up"}</button>
            <button type="button" onClick={later} disabled={busy} className="cx-quiet px-3 py-2 text-sm">Not now</button>
          </div>
        )}>
        <div className="space-y-3 text-base" data-passkey-ask="">
          <ScanFace size={44} className="mx-auto" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <p>Sign in with Face ID, your fingerprint or this device&apos;s own PIN. Your device checks it: we never see your face or finger. Your password still works.</p>
          <Trouble>{problem}</Trouble>
        </div>
      </Box>
    );
  }
  return (
    <Box title={step === "done" ? "You're set up" : "You can set it up any time"} onClose={() => setStep(null)}
      footer={<button type="button" onClick={() => setStep(null)} className="cx-btn-primary w-full py-2 text-base">OK</button>}>
      <div className="text-base" data-passkey-said={step}>
        {step === "done"
          ? <p>Next time, tap <strong>Use Face ID or fingerprint</strong> on the sign-in page. To remove this device, open <strong>Settings</strong> and tap <strong>Account</strong>.</p>
          : <p>{WHERE}</p>}
      </div>
    </Box>
  );
}

/** Your own devices, under the password in Settings › Sign in › Account (Studio's PasskeyGroup, where it is too). */
export function FaceIdGroup({ userId, onCount }) {
  const [devices, setDevices] = useState(null);
  const [can, setCan] = useState(false);
  const [asking, setAsking] = useState(null);     // the device Remove is asking about
  const [prove, setProve] = useState(false);      // the password is needed first
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let live = true;
    fetchPasskeys().then(r => { if (live) setDevices(r.devices); }).catch(err => { if (live) { setDevices([]); setProblem(err.message); } });
    canPasskey().then(v => { if (live) setCan(v); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (devices) onCount?.(devices.length); }, [devices, onCount]);

  async function addThis() {
    setBusy("add"); setProblem("");
    try { const r = await addPasskey(prove ? password : null); setDevices(r.devices); setProve(false); setPassword(""); markAsked(userId); }
    catch (err) {
      if (err.code === "prove_password") setProve(true);
      else setProblem(err.message);
    } finally { setBusy(""); }
  }
  async function takeOff(d) {
    setBusy(d.id); setProblem("");
    try { const r = await removePasskey(d.id); setDevices(r.devices); setAsking(null); if (!r.devices.length) setPasskeyHere(false); }
    catch (err) { setProblem(err.message); } finally { setBusy(""); }
  }
  return (
    <section className="grid gap-3" aria-label="Face ID or fingerprint" data-faceid-group="">
      <GroupHead>Face ID or fingerprint</GroupHead>
      {!devices ? <p className="text-sm" style={{ color: "var(--iron)" }}><Busy>One moment…</Busy></p> : (
        <div className="space-y-3" data-passkeys="">
          {devices.length > 0 && (
            <div className="rounded-xl border divide-y" style={{ borderColor: "var(--iron-line)" }}>
              {devices.map(d => (
                <div key={d.id} className="px-3 py-2.5" style={{ borderColor: "var(--iron-line)" }}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium">{d.name}</div>
                      <div className="text-sm" style={{ color: "var(--iron)" }}>Added {day(d.addedAt)} · {used(d.usedAt)}</div>
                    </div>
                    {asking !== d.id && <button type="button" onClick={() => setAsking(d.id)} aria-label={`Remove ${d.name}`} className="cx-btn-row text-sm flex-none">Remove</button>}
                  </div>
                  {asking === d.id && (
                    <div className="rounded-lg p-3 mt-2 space-y-2 text-sm" style={{ background: "var(--ember-soft)", color: "var(--ink-soft)" }}>
                      <p>Remove {d.name}? It can&apos;t sign in to your account with Face ID or a fingerprint any more, nor can a device it shares that with.</p>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => takeOff(d)} disabled={!!busy} aria-busy={busy === d.id} className="cx-btn-ember px-3 py-1.5 text-sm">{busy === d.id ? <Busy>Removing…</Busy> : "Remove it"}</button>
                        <button type="button" onClick={() => setAsking(null)} disabled={!!busy} className="cx-quiet px-3 py-1.5 text-sm">Keep it</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!devices.length && <p className="text-sm" style={{ color: "var(--iron)" }}>Sign in without typing your password. Your device checks your face or finger: we never see either.</p>}
          {prove && (
            <label className="grid gap-1 text-sm font-medium">Your password, to add this device
              <input type="password" className="cx-input" autoComplete="current-password" autoFocus value={password}
                onChange={e => { setPassword(e.target.value); setProblem(""); }}
                onKeyDown={e => { if (e.key === "Enter" && password && !busy) addThis(); }} />
            </label>
          )}
          <Trouble>{problem}</Trouble>
          {can ? (
            <button type="button" onClick={addThis} disabled={!!busy || (prove && !password)} aria-busy={busy === "add"} className="cx-btn-quiet w-full py-2 text-base flex items-center justify-center gap-1.5">
              {busy === "add" ? <Busy>One moment…</Busy> : <><Plus size={16} aria-hidden="true" /> Add this device</>}
            </button>
          ) : (
            <p className="text-sm" style={{ color: "var(--iron)" }}>This browser can&apos;t do it. Open Coach on a phone or computer with Face ID, a fingerprint reader or its own PIN.</p>
          )}
          {devices.length > 0 && <p className="text-sm" style={{ color: "var(--iron)" }}>Lost a phone? Remove it here, and change your password.</p>}
        </div>
      )}
    </section>
  );
}
