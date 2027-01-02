import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Settings, Bell, ChevronDown, ChevronLeft, ClipboardList, Download, LogOut, MessageCircle, NotebookPen, History, ScanFace, Send, Trash2, UserRound, WifiOff } from "lucide-react";
import { apiRequest } from "../lib/api";
import { usePoll } from "../hooks/usePoll";
import { BusyWords } from "../chrome/BusyWords";
import { DialogShell } from "../chrome/DialogShell";
import { NotificationsDialog, currentSubscription } from "../chrome/NotificationsDialog";
import { HomeScreenSteps } from "../auth/InstallBanner";
import { useInstall } from "../lib/install";
import { Bubble, dayLine, sameDay } from "../tabs/MessagesTab";
import { addMePasskey, canPasskey, fetchMePasskeys, markMeAsked, meAskedHere, mePasskeyHere, removeMePasskey, sendMeProveCode, setMePasskeyHere, takeMeOffer } from "../lib/passkeys";

/**
 * The parts of a client's own page added in review phase 6 (Glenn, 26 Dec 2026, every one offered): Studio's /me
 * (its src/public/ClientPage.jsx), in Coach's look. The account menu (its AccountMenu, as a client's), the welcome
 * once, the bar when there's no connection (its OfflineBar.jsx), Messages with their trainer (its ChatPanel on /me),
 * notifications on their phone (its PushNotifications at /me/push), Face ID after a code (its PasskeyAsk `member`)
 * and adding the page to the Home Screen (its /install).
 */
const muted = { color: "var(--iron)" };
const Trouble = ({ children }) => (children ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{children}</p> : null);
const initialsOf = (c) => `${(c.firstName || "")[0] || ""}${(c.lastName || "")[0] || ""}`.toUpperCase();
const KEYBOARD = typeof window !== "undefined" && !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

/* ------------------------------------------------------------------ no connection */

/* Whether the page can reach Coach (Studio's lib/use-online.js, its rules simplified): the browser's word, and the
   health check every 10 seconds once it says it's off or a look fails, every 3 while away. */
export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let live = true, timer = null;
    const look = async () => {
      clearTimeout(timer);
      let ok = false;
      try { ok = (await fetch(`/api/health?t=${Date.now()}`, { cache: "no-store" })).ok; } catch { ok = false; }
      if (!live) return;
      setOnline(ok);
      timer = setTimeout(look, ok ? 30_000 : 3_000);
    };
    const off = () => { setOnline(false); look(); };
    window.addEventListener("offline", off);
    window.addEventListener("online", look);
    timer = setTimeout(look, 30_000);
    return () => { live = false; clearTimeout(timer); window.removeEventListener("offline", off); window.removeEventListener("online", look); };
  }, []);
  return online;
}

/* Studio's amber bar (OfflineBar.jsx; its AI-1, Glenn, 24 Dec 2026: "Go with A"), under the header, gone by itself. */
export function OfflineBar() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" aria-live="polite" data-offline-bar="" className="max-w-3xl mx-auto mt-3 mx-4 flex items-center gap-2 px-3 py-2 text-sm font-semibold"
      style={{ background: "#F2C14E", color: "#2A1D00", borderRadius: 10, lineHeight: 1.3 }}>
      <WifiOff size={18} strokeWidth={2.2} aria-hidden="true" className="flex-none" />
      <span>No connection. A session you log is kept on this phone and sent when it&apos;s back. A message won&apos;t go through until then.</span>
    </div>
  );
}

/* ------------------------------------------------------------------ the welcome, once */

/* Studio's member Welcome (ClientPage.jsx `Welcome`; Glenn, 26 Dec 2026: "Welcome note once"): what the page is for,
   a line each, and Got it. Never again once closed (POST /me/welcomed). */
export function MeWelcome({ me, onClose }) {
  const trainer = me.trainerName ? me.trainerName.split(" ")[0] : "your trainer";
  const rows = [
    [ClipboardList, "Your program", `What ${trainer} has planned for you, day by day, and how it went last time.`],
    [NotebookPen, "Log this session", `Training on your own? Log it, and ${trainer} sees how it went.`],
    [MessageCircle, "Messages", `Write to ${trainer}, and read what they send you.`],
    [History, "Your sessions", `Every session logged, by you or by ${trainer}, under your programs.`],
  ];
  return (
    <DialogShell title="Welcome to your page" onClose={onClose}
      footer={<button type="button" onClick={onClose} className="cx-btn-primary w-full py-2 text-base">Got it</button>}>
      <div className="text-base space-y-3" data-me-welcome="">
        <p>{me.studio
          ? <>Hi {me.client.firstName}. This is your page in Trainability Coach with {me.trainerName || "your trainer"}, opened from your member page in Studio. Open it from there any time, or sign in here with a code to your email or phone.</>
          : <>Hi {me.client.firstName}. This is your own page with {me.trainerName || "your trainer"}: no password, just a code to your email or phone whenever you sign in.</>}</p>
        <div className="space-y-2.5">
          {rows.map(([Icon, label, line]) => (
            <div key={label} className="flex items-start gap-3">
              <span className="flex-none w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--accent-soft)" }}>
                <Icon size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="font-semibold">{label}</div>
                <div className="text-sm" style={{ color: "var(--ink-soft)" }}>{line}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm" style={muted}>{me.studio ? "Your name, email and phone come from your member record in Studio: change them there." : `Your name, address and phone are kept by ${trainer}: ask them to change any of it.`}</p>
      </div>
    </DialogShell>
  );
}

/* ------------------------------------------------------------------ the account menu */

/* Their initials in the corner, opening who is signed in and what they can set (Studio's client AccountMenu; Glenn,
   26 Dec 2026: "Account menu"): Notifications, Face ID or fingerprint and Add to Home Screen where this device can,
   switching to another person on the same address, and Log out. */
export function MeMenu({ me, onSwitch, onOut, push, onNotifications, onSettings }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { how, install } = useInstall();
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("touchstart", down);
    window.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("touchstart", down); window.removeEventListener("keydown", key); };
  }, [open]);
  const c = me.client;
  const row = (Icon, label, onClick, extra = {}) => (
    <button role="menuitem" type="button" className="cx-acct-row" onClick={() => { setOpen(false); onClick(); }} {...extra}>
      <Icon size={18} aria-hidden="true" /><span className="truncate">{label}</span>
    </button>
  );
  return (
    <div className="relative" ref={ref}>
      {steps && <HomeScreenSteps app="Your page" onClose={() => setSteps(false)} />}
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={`${c.firstName} ${c.lastName}: account menu`}
        className="flex items-center gap-1.5 rounded-full pl-0.5 pr-1.5 h-9 hover:bg-(--ghost-fill)" style={open ? { background: "var(--ghost-fill)" } : undefined} data-me-menu="">
        <span className="flex-none w-[30px] h-[30px] rounded-full flex items-center justify-center text-xs font-semibold" style={{ background: "var(--fill-cerulean)", color: "#fff" }}>{initialsOf(c)}</span>
        <span className="hidden sm:block text-sm font-medium truncate" style={{ maxWidth: "8em", color: "var(--ink)" }}>{c.firstName}</span>
        <ChevronDown size={16} style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : undefined, transition: "transform .2s ease" }} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" aria-label="Account" className="cx-card absolute right-0 mt-2 w-72 p-2" style={{ borderRadius: 14, zIndex: 40, background: "var(--badge-open)" }}>
          <div className="px-3 py-2 flex items-center gap-3">
            <span className="flex-none w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold" style={{ background: "var(--fill-cerulean)", color: "#fff" }}>{initialsOf(c)}</span>
            <div className="min-w-0">
              <div className="font-semibold truncate">{c.firstName} {c.lastName}</div>
              <div className="text-xs truncate" style={muted}>{c.email}</div>
            </div>
          </div>
          <div className="my-1 border-t" />
          {/* Back to Coach (Glenn, 1 Jan 2027: "just like “back to studio” here from Studio"): Studio's row on its /me,
              first, with its arrow in the accent, while this browser is signed in to Coach as them too (me.coachHere). */}
          {/* Back to Studio in the menu too (Glenn, 1 Jan 2027: "Didn't we move back to studio inside the account menu?"):
              handed over from Studio's member page, the way back there, as Studio's own menu has Back to Studio. */}
          {me.backToStudio && (
            <>
              <button role="menuitem" type="button" className="cx-acct-row" onClick={() => { setOpen(false); window.location.assign(me.backToStudio); }} data-back-to-studio="">
                <ArrowLeft size={18} aria-hidden="true" style={{ color: "var(--accent)" }} /><span className="truncate">Back to Studio</span>
              </button>
              {!me.coachHere && <div className="my-1 border-t" />}
            </>
          )}
          {me.coachHere && (
            <>
              <button role="menuitem" type="button" className="cx-acct-row" onClick={() => { setOpen(false); window.location.assign("/"); }} data-me-back-to-coach="">
                <ArrowLeft size={18} aria-hidden="true" style={{ color: "var(--accent)" }} /><span className="truncate">Back to Coach</span>
              </button>
              <div className="my-1 border-t" />
            </>
          )}
          {push && row(Bell, "Notifications", onNotifications)}
          {/* Settings (Glenn, 1 Jan 2027: "Call the item on the account menu “Settings”"), as Studio's member menu has it;
              Accessibility and Face ID moved into it. */}
          {onSettings && row(Settings, "Settings", onSettings, { "data-me-settings": "" })}
          {how && row(Download, "Add to Home Screen", async () => { if (how === "ios") setSteps(true); else await install(); })}
          {/* The others behind the same address, each with their trainer (review phase 6: two trainers may keep one name). */}
          {(me.others || []).filter(o => o.id !== c.id).map(o => (
            <React.Fragment key={o.id}>{row(UserRound, `Switch to ${o.firstName} ${o.lastName}${o.trainerName ? ` (${o.trainerName})` : ""}`, () => onSwitch(o.id), { "data-switch": o.id })}</React.Fragment>
          ))}
          <div className="my-1 border-t" />
          {row(LogOut, "Log out", onOut)}
        </div>
      )}
    </div>
  );
}

/* What the server offers this client's phone, and whether this one is on (as the trainer's account menu asks). */
export function useMePush(clientId) {
  const [push, setPush] = useState(null);
  const [state, setState] = useState({ on: false, kinds: [] });
  /* Asked once somebody is signed in, and again for whoever they switch to. */
  useEffect(() => {
    let live = true;
    setPush(null);
    if (!clientId) return undefined;
    (async () => {
      try {
        const got = await apiRequest("GET", "/me/push");
        if (!live || !got.publicKey) return;
        const sub = await currentSubscription().catch(() => null);
        if (sub) { const found = await apiRequest("POST", "/me/push/lookup", { endpoint: sub.endpoint }); if (live) setState(found); }
        if (live) setPush(got);
      } catch { /* no row */ }
    })();
    return () => { live = false; };
  }, [clientId]);
  return { push, state, setState };
}
export const MeNotifications = ({ push, state, setState, onClose }) => (
  <NotificationsDialog info={push} state={state} setState={setState} onClose={onClose} base="/me/push" app="your page" />
);

/* ------------------------------------------------------------------ Face ID */

const Busy = ({ children }) => <BusyWords>{children}</BusyWords>;

/* The offer, once for each client on each device, after a code (Studio's PasskeyAsk `member`; Glenn, 26 Dec 2026:
   "Face ID after a code"). Waits for any other box to close first. */
export function MePasskeyAsk({ clientId, ready }) {
  const [step, setStep] = useState(null);   // null | waiting | ask | done | later
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!takeMeOffer() || meAskedHere(clientId)) return undefined;
    let live = true;
    canPasskey().then(can => { if (live && can) setStep("waiting"); });
    return () => { live = false; };
  }, [clientId]);
  useEffect(() => { if (step === "waiting" && ready) setStep("ask"); }, [step, ready]);
  if (!step || step === "waiting") return null;
  const later = () => { markMeAsked(clientId); setStep("later"); };
  async function setUp() {
    setBusy(true); setProblem("");
    try { await addMePasskey(); markMeAsked(clientId); setStep("done"); }
    catch (err) {
      if (err.code === "passkey_there") { markMeAsked(clientId); setStep("done"); }
      else setProblem(err.code === "prove_code" ? "It's been a while since you typed your code. Tap Not now: you can set it up from your account menu." : err.message);
    } finally { setBusy(false); }
  }
  if (step === "ask") {
    return (
      <DialogShell title="Skip the code next time?" onClose={() => { if (!busy) later(); }}
        footer={(
          <div className="flex items-center gap-2">
            <button type="button" onClick={setUp} disabled={busy} aria-busy={busy} className="cx-btn-primary px-5 py-2 text-sm">{busy ? <Busy>One moment…</Busy> : "Set it up"}</button>
            <button type="button" onClick={later} disabled={busy} className="cx-quiet px-3 py-2 text-sm">Not now</button>
          </div>
        )}>
        <div className="space-y-3 text-base" data-passkey-ask="">
          <ScanFace size={44} className="mx-auto" style={{ color: "var(--accent)" }} aria-hidden="true" />
          <p>Open your page with Face ID, your fingerprint or this device&apos;s own PIN. Your device checks it: we never see your face or finger. A code still works.</p>
          <Trouble>{problem}</Trouble>
        </div>
      </DialogShell>
    );
  }
  return (
    <DialogShell title={step === "done" ? "You're set up" : "You can set it up any time"} onClose={() => setStep(null)}
      footer={<button type="button" onClick={() => setStep(null)} className="cx-btn-primary w-full py-2 text-base">OK</button>}>
      <p className="text-base">
        {step === "done"
          ? <>Next time, tap <strong>Use Face ID or fingerprint</strong> on the sign-in page. To remove this device, open your account menu and tap <strong>Face ID or fingerprint</strong>.</>
          : <>It&apos;s in your account menu, under <strong>Face ID or fingerprint</strong>.</>}
      </p>
    </DialogShell>
  );
}

const shortDay = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/* Their devices, from the account menu: this one added (after a code, sent to their own address, if none was typed in
   the last ten minutes), any removed. Studio's member Face ID dialog. */
export function MeFaceIdDialog({ me, onClose }) {
  const [devices, setDevices] = useState(null);
  const [proved, setProved] = useState(true);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [asking, setAsking] = useState(null);
  const [here, setHere] = useState(mePasskeyHere);
  useEffect(() => {
    fetchMePasskeys().then(r => { setDevices(r.devices); setProved(r.proved); }).catch(err => { setDevices([]); setProblem(err.message); });
  }, []);
  async function addThis() {
    setBusy("add"); setProblem("");
    try { const r = await addMePasskey(proved ? null : code); setDevices(r.devices); setProved(true); setSent(false); setCode(""); setHere(true); markMeAsked(me.client.id); }
    catch (err) {
      if (err.code === "prove_code") setProved(false);
      else if (err.code === "passkey_there") setHere(true);
      else setProblem(err.message);
    } finally { setBusy(""); }
  }
  async function sendCode() {
    setBusy("code"); setProblem("");
    try { await sendMeProveCode(); setSent(true); } catch (err) { setProblem(err.message); } finally { setBusy(""); }
  }
  async function takeOff(d) {
    setBusy(d.id); setProblem("");
    try { const r = await removeMePasskey(d.id); setDevices(r.devices); setAsking(null); if (!r.devices.length) { setMePasskeyHere(false); setHere(false); } }
    catch (err) { setProblem(err.message); } finally { setBusy(""); }
  }
  return (
    <DialogShell title="Face ID or fingerprint" onClose={onClose}>
      <div className="space-y-3 text-base" data-me-faceid="">
        <p className="text-sm" style={muted}>Open your page without a code, on the devices below. Your device checks your face or finger: we never see them.</p>
        {!devices ? <p className="text-sm" style={muted}>Finding your devices…</p> : devices.length === 0 ? <p className="text-sm">No device is set up yet.</p> : (
          <ul className="grid gap-2">
            {devices.map(d => (
              <li key={d.id} className="flex items-center gap-3 rounded-lg p-2.5" style={{ background: "var(--ghost-fill)" }}>
                <ScanFace size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">{d.name}</span>
                  <span className="block text-xs" style={muted}>Added {shortDay(d.addedAt)} · {d.usedAt ? `last used ${shortDay(d.usedAt)}` : "not used yet"}</span>
                </span>
                {asking === d.id
                  ? <button type="button" className="cx-btn-row" disabled={!!busy} onClick={() => takeOff(d)}>{busy === d.id ? <Busy>Removing…</Busy> : "Remove it"}</button>
                  : <button type="button" className="cx-icon-btn" aria-label={`Remove ${d.name}`} onClick={() => setAsking(d.id)}><Trash2 size={16} aria-hidden="true" /></button>}
              </li>
            ))}
          </ul>
        )}
        {/* This device already one of them: nothing to add here. */}
        {here ? <p className="text-sm" style={muted}>This device is set up. To set up another, open your page on it and come here.</p> : <>
        {!proved && (
          <div className="grid gap-2 rounded-lg p-3" style={{ background: "var(--accent-soft)" }}>
            <p className="text-sm">To add this device, we send you a code first, to {me.client.email}.</p>
            {!sent ? <button type="button" className="cx-btn-quiet py-2 text-sm" disabled={busy === "code"} onClick={sendCode}>{busy === "code" ? <Busy>Sending…</Busy> : "Send me a code"}</button> : (
              <label className="block">
                <span className="block text-sm font-medium mb-1">Code</span>
                <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="cx-input text-center tracking-[0.4em] text-xl" />
              </label>
            )}
          </div>
        )}
        <button type="button" className="cx-btn-primary w-full py-2.5 text-base" disabled={!!busy || (!proved && code.length !== 6)} onClick={addThis}>
          {busy === "add" ? <Busy>One moment…</Busy> : "Set up this device"}
        </button>
        </>}
        <Trouble>{problem}</Trouble>
      </div>
    </DialogShell>
  );
}

/* ------------------------------------------------------------------ Messages */

const THREAD_EVERY_MS = 4_000;   // Studio's ChatPanel

/* Their conversation with their trainer (Glenn, 26 Dec 2026: "Messages with trainer"), as the trainer's own: grouped
   by sender, the day above, "Read 2:14 PM" under the newest of theirs the trainer has read, Studio's box with Send under
   it; only what's new asked for every 4 seconds; scrolled down only for somebody already at the foot. Words only, as
   Studio's /me answers. */
export function MeMessages({ me, onBack, onSignedOut, onRead }) {
  const [t, setT] = useState(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef(null);
  const box = useRef(null);
  const atEnd = useRef(true);
  const lastSeen = useRef(null);
  const trainer = me.trainerName ? me.trainerName.split(" ")[0] : "your trainer";
  const take = useCallback((d) => {
    setT(g => (d.since && g ? { ...d, messages: [...g.messages, ...d.messages.filter(m => !g.messages.some(x => x.id === m.id))] } : d));
    lastSeen.current = d.messages[d.messages.length - 1]?.id || (d.since ? lastSeen.current : null);
    setError("");
  }, []);
  const load = useCallback(() => apiRequest("GET", `/me/messages${lastSeen.current ? `?after=${encodeURIComponent(lastSeen.current)}` : ""}`)
    .then(d => { take(d); if (d.wasUnread || !lastSeen.current) onRead?.(); })
    .catch(err => { if (err.status === 401) return onSignedOut(); if (!t) setError("Your messages couldn't be loaded. Try again in a minute."); }), [take, onRead, onSignedOut, t]);
  useEffect(() => { load(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  usePoll(load, THREAD_EVERY_MS);
  const count = t?.messages.length || 0;
  useEffect(() => { const el = scroller.current; if (el && atEnd.current) el.scrollTop = el.scrollHeight; }, [count]);
  useEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`; } }, [text]);

  async function send(e) {
    e?.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true); setError("");
    try {
      const out = await apiRequest("POST", "/me/messages", { text });
      atEnd.current = true; setText(""); lastSeen.current = null; take({ ...out, since: false });
      lastSeen.current = out.messages[out.messages.length - 1]?.id || null;
      box.current?.focus();
    } catch (err) {
      if (err.status === 401) return onSignedOut();
      setError(err.message || "That didn't go. Try again.");
    } finally { setSending(false); }
  }

  return (
    <section className="cx-card overflow-hidden flex flex-col" data-me-messages="" style={{ height: "calc(100dvh - 7.5rem)", minHeight: 360 }}>
      <div className="flex-none flex items-center gap-2 px-3 py-2.5 border-b" style={{ borderColor: "var(--iron-line)" }}>
        <button type="button" className="cx-icon-btn cx-icon-bare" aria-label="Back to your program" title="Back" onClick={onBack}><ChevronLeft size={22} aria-hidden="true" /></button>
        <h1 className="cx-display text-lg truncate">{me.trainerName || "Your trainer"}</h1>
      </div>
      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto px-3 pb-3" data-thread=""
        onScroll={e => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
        {!t ? (error ? <p className="p-4 text-sm text-center" style={{ color: "var(--ember)" }}>{error}</p> : <p className="p-6 text-sm text-center" style={muted}>Finding your messages…</p>)
          : t.messages.length === 0 ? <p className="p-6 text-sm text-center" style={muted}>No messages yet. Write to {trainer} below.</p>
          : t.messages.map((m, i) => {
            const prev = t.messages[i - 1];
            const newDay = !prev || !sameDay(prev.at, m.at);
            const run = !newDay && prev.authorKind === m.authorKind && Date.parse(m.at) - Date.parse(prev.at) < 5 * 60_000;
            return (
              <React.Fragment key={m.id}>
                {newDay && <div className="text-xs text-center mt-3" style={muted}>{dayLine(m.at)}</div>}
                <Bubble m={m} mine={m.authorKind === "client"} run={run} forClient theirName={me.trainerName}
                  read={t.seen?.messageId === m.id ? t.seen.at : null} />
              </React.Fragment>
            );
          })}
      </div>
      <form onSubmit={send} className="flex-none p-3 border-t" style={{ borderColor: "var(--iron-line)" }} data-composer="">
        {t && error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        <div className="cx-msg-box" onClick={() => box.current?.focus()}>
          <textarea ref={box} rows={1} value={text} maxLength={4000} onChange={e => { setText(e.target.value); setError(""); }}
            onKeyDown={e => { if (e.key !== "Enter" || e.shiftKey) return; e.preventDefault(); send(e); }}
            placeholder={`Message ${trainer}`} aria-label={`Message ${trainer}`} className="cx-msg-field" />
          <div className="flex items-center justify-end">
            <button type="submit" onClick={e => e.stopPropagation()} className="cx-btn-primary text-sm px-3 py-1.5 inline-flex items-center gap-1" disabled={sending || !text.trim()}>
              {sending ? <BusyWords>Sending…</BusyWords> : <>Send{KEYBOARD ? <span className="ml-1 text-[11px] opacity-75" aria-hidden="true">↵</span> : <Send size={14} aria-hidden="true" />}</>}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

/* The header's way to Messages, with how many are new (Studio's /me chat button and its count). */
export function MessagesButton({ unread, on, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} data-me-messages-btn=""
      aria-label={`Messages${unread ? `, ${unread} new` : ""}`}
      className="relative flex items-center gap-1.5 rounded-full px-2.5 h-9 text-sm font-medium hover:bg-(--ghost-fill)"
      style={on ? { background: "var(--accent-soft)", color: "var(--accent)" } : { color: "var(--ink)" }}>
      <MessageCircle size={20} aria-hidden="true" />
      <span className="hidden sm:inline">Messages</span>
      {unread > 0 && <span className="cx-count" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
    </button>
  );
}

