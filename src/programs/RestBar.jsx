import React, { useEffect, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";

/**
 * The rest between sets, at the foot of the session log (Ideas scout idea 8; Glenn, 29 Dec 2026: "multiple buttons
 * to click 30s, 1min, 1.5min, 2min, 3min to start the rest quickly" and "an option for a chime when the timer
 * ends"). Five rests, the program's ringed; one tap starts it. Running: the time left, a ring, what's next, +15 s
 * and Skip. At 0:00 a short chime if the bell is on (kept on this phone), a buzz where the phone can (not an
 * iPhone), and back to the five. While it runs the screen is kept on, as a locked phone can't chime.
 *
 *   planned  the program's rest for the exercise last written in, in seconds, or null
 *   next     "3a, set 3", what comes after the rest, or ""
 */
export const RESTS = [30, 60, 90, 120, 180];
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;
const CHIME_KEY = "coach-rest-chime";
const chimeKept = () => { try { return localStorage.getItem(CHIME_KEY) !== "off"; } catch { return true; } };

/* One audio context, made on the tap that starts a rest: a phone plays sound only after a tap.
   The chime wasn't heard on an iPhone (Glenn, 31 Dec 2026: "The chime is not playing after the countdown"). Two causes
   on iOS: its silent switch mutes the page's sound unless the page says it plays short alerts (Safari's audioSession,
   "transient", which also lowers music for a moment rather than stopping it); and a context made in a tap isn't
   unlocked until a sound actually starts in that tap, so one silent instant is played then. A context found
   suspended or interrupted at the end of a rest is resumed before the notes, not after. */
let audio = null;
const alerts = () => { try { if (navigator.audioSession) navigator.audioSession.type = "transient"; } catch { /* not offered */ } };
export function wake() {
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    alerts();
    if (!audio || audio.state === "closed") audio = new A();
    if (audio.state !== "running") audio.resume?.();
    /* The unlock: an instant of silence, started in the tap. */
    const b = audio.createBuffer(1, 1, 22050), src = audio.createBufferSource();
    src.buffer = b; src.connect(audio.destination); src.start(0);
    return audio;
  } catch { return null; }
}
/* Two soft rising notes, about half a second. */
export function chime() {
  try {
    alerts();
    const a = audio || wake();
    if (!a) return;
    if (a.state !== "running" && a.resume) { a.resume().then(() => notes(a), () => notes(a)); return; }
    notes(a);
  } catch { /* no sound here */ }
}
function notes(a) {
  const t = a.currentTime + 0.02;
  [[880, 0], [1318.5, 0.16]].forEach(([f, d]) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.45);
    o.connect(g).connect(a.destination);
    o.start(t + d); o.stop(t + d + 0.5);
  });
}

export function RestBar({ planned = null, next = "", kept = null, onKeep = null, compact = false }) {
  /* A workout on-going (lib/live-workout.js) keeps the rest running while the log is put away: `kept` is
     { restEnd, restLength } as left, and `onKeep` is told of each change. */
  const [endAt, setEndAtOnly] = useState(() => (kept?.restEnd && kept.restEnd > Date.now() ? kept.restEnd : null));
  const [length, setLength] = useState(() => kept?.restLength || 0);
  const setEndAt = (v) => setEndAtOnly(e => {
    const next = typeof v === "function" ? v(e) : v;
    onKeep?.({ restEnd: next, restLength: next ? undefined : 0 });
    return next;
  });
  const [now, setNow] = useState(() => Date.now());
  const [ring, setRing] = useState(chimeKept);
  const lock = useRef(null);

  const keepAwake = async (on) => {
    try {
      if (on && !lock.current && navigator.wakeLock) lock.current = await navigator.wakeLock.request("screen");
      if (!on && lock.current) { await lock.current.release(); lock.current = null; }
    } catch { lock.current = null; }
  };
  const stop = () => { setEndAt(null); keepAwake(false); };
  const start = (s) => {
    if (ring) wake();
    setLength(s); setNow(Date.now()); setEndAt(Date.now() + s * 1000); onKeep?.({ restEnd: Date.now() + s * 1000, restLength: s });
    keepAwake(true);
  };
  const more = () => { setEndAt(e => e + 15000); setLength(l => { onKeep?.({ restLength: l + 15 }); return l + 15; }); };

  useEffect(() => {
    if (!endAt) return undefined;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= endAt) {
        /* Back on the page long after it ended: no chime for a rest long over. */
        if (ring && t - endAt < 5000) chime();
        try { navigator.vibrate?.(200); } catch { /* none */ }
        stop();
      }
    };
    const id = setInterval(tick, 250);
    /* A screen turned back on: the lock comes back while it runs. */
    const seen = () => { if (document.visibilityState === "visible") { lock.current = null; keepAwake(true); tick(); } };
    document.addEventListener("visibilitychange", seen);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", seen); };
  }, [endAt, ring]);  // eslint-disable-line react-hooks/exhaustive-deps
  /* Mounted mid-rest (the panel folded or opened): the screen kept on again. */
  useEffect(() => { if (endAt) keepAwake(true); return () => { keepAwake(false); }; }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const flip = () => {
    const on = !ring;
    setRing(on);
    try { localStorage.setItem(CHIME_KEY, on ? "on" : "off"); } catch { /* not kept */ }
    if (on) wake();
  };

  /* Folded, beside the workout's clock: the same, smaller (Glenn, 31 Dec 2026: "can we make smaller buttons for the
     quickview here for the timer shortcuts as well?"). The bell stays on the open panel. */
  const small = "h-8 rounded-lg text-xs font-medium tabular-nums flex-none";
  if (compact && endAt) {
    const left = Math.max(0, Math.ceil((endAt - now) / 1000));
    const done = length ? Math.min(1, 1 - (endAt - now) / (length * 1000)) : 0;
    return (
      <div className="flex items-center gap-1.5 min-w-0" data-rest-running="" data-rest-compact="">
        <div className="w-6 h-6 rounded-full flex-none" aria-hidden="true"
          style={{ background: `conic-gradient(var(--accent) 0 ${done * 100}%, var(--iron-line) ${done * 100}% 100%)`, WebkitMask: "radial-gradient(circle, transparent 8px, #000 9px)", mask: "radial-gradient(circle, transparent 8px, #000 9px)" }} />
        <span className="text-sm font-medium tabular-nums" role="timer" aria-live="off" aria-label={`Rest, ${left} seconds left`} style={{ color: "var(--accent)" }} data-rest-left="">{clock(left)}</span>
        <button type="button" className={`${small} px-2.5`} style={{ background: "var(--chalk)", boxShadow: "inset 0 0 0 1px var(--iron-line)" }} onClick={more} aria-label="15 seconds more">+15</button>
        <button type="button" className={`${small} px-2.5`} style={{ background: "var(--chalk)", boxShadow: "inset 0 0 0 1px var(--iron-line)" }} onClick={stop}>Skip</button>
      </div>
    );
  }
  if (compact) {
    return (
      <div className="flex items-center gap-1 min-w-0 flex-1" role="group" aria-label="Rest between sets" data-rest="" data-rest-compact="">
        {RESTS.map(s => {
          const theirs = planned != null && s === RESTS.reduce((a, b) => (Math.abs(b - planned) < Math.abs(a - planned) ? b : a));
          return (
            <button key={s} type="button" onClick={() => start(s)} aria-label={`Rest ${clock(s)}${theirs ? ", the program's rest" : ""}`} data-rest-start={s}
              className="h-8 rounded-lg text-xs font-medium tabular-nums flex-1 min-w-0 px-0"
              style={{ background: "var(--chalk)", color: theirs ? "var(--accent)" : "var(--ink)", boxShadow: `inset 0 0 0 ${theirs ? 2 : 1}px ${theirs ? "var(--accent)" : "var(--iron-line)"}` }}>
              {clock(s)}
            </button>
          );
        })}
      </div>
    );
  }
  if (endAt) {
    const left = Math.max(0, Math.ceil((endAt - now) / 1000));
    const done = length ? Math.min(1, 1 - (endAt - now) / (length * 1000)) : 0;
    return (
      <div className="flex items-center gap-3 px-4 py-3" style={{ background: "var(--fill-cerulean)", color: "#fff" }} data-rest-running="">
        <div className="w-11 h-11 rounded-full flex-none" aria-hidden="true"
          style={{ background: `conic-gradient(#fff 0 ${done * 100}%, rgba(255,255,255,.25) ${done * 100}% 100%)`, WebkitMask: "radial-gradient(circle, transparent 17px, #000 18px)", mask: "radial-gradient(circle, transparent 17px, #000 18px)" }} />
        <div className="flex-1 min-w-0" role="timer" aria-live="off" aria-label={`Rest, ${left} seconds left`}>
          <p className="text-[26px] leading-tight font-medium tabular-nums" data-rest-left="">{clock(left)}</p>
          <p className="text-xs truncate" style={{ opacity: 0.9 }}>Rest{next ? ` · next: ${next}` : ""}</p>
        </div>
        <button type="button" className="min-h-[44px] px-3.5 rounded-full text-sm flex-none" style={{ background: "rgba(255,255,255,.18)", color: "#fff" }} onClick={more}>+15 s</button>
        <button type="button" className="min-h-[44px] px-3.5 rounded-full text-sm flex-none" style={{ background: "rgba(255,255,255,.18)", color: "#fff" }} onClick={stop}>Skip</button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 px-3 py-2.5 border-b" style={{ borderColor: "var(--iron-line)" }} role="group" aria-label="Rest between sets" data-rest="">
      <button type="button" aria-pressed={ring} onClick={flip} title={ring ? "Chime at the end: on" : "Chime at the end: off"}
        aria-label="Chime when the rest ends" className="w-11 h-11 rounded-full flex-none flex items-center justify-center" data-rest-chime=""
        style={ring ? { background: "var(--accent-soft)", color: "var(--accent)" } : { background: "var(--chalk)", color: "var(--iron)", boxShadow: "inset 0 0 0 1px var(--iron-line)" }}>
        {ring ? <Bell size={20} aria-hidden="true" /> : <BellOff size={20} aria-hidden="true" />}
      </button>
      {RESTS.map(s => {
        /* The program's rest, or the nearest of the five to it (75 s rings 1:00). */
        const theirs = planned != null && s === RESTS.reduce((a, b) => (Math.abs(b - planned) < Math.abs(a - planned) ? b : a));
        return (
          <button key={s} type="button" onClick={() => start(s)} aria-label={`Rest ${clock(s)}${theirs ? ", the program's rest" : ""}`} data-rest-start={s}
            className="flex-1 min-w-0 min-h-[44px] rounded-full text-sm font-medium tabular-nums"
            style={{ background: "var(--chalk)", color: theirs ? "var(--accent)" : "var(--ink)", boxShadow: `inset 0 0 0 ${theirs ? 2 : 1}px ${theirs ? "var(--accent)" : "var(--iron-line)"}` }}>
            {clock(s)}
          </button>
        );
      })}
    </div>
  );
}
