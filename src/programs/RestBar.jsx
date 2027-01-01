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

/* One audio context, made on the tap that starts a rest: a phone plays sound only after a tap. First tried for the
   iPhone (Glenn, 31 Dec 2026: "The chime is not playing after the countdown"): Safari's audioSession "transient", and
   an instant of silence played in the tap to unlock the context. That wasn't enough (below). */
let audio = null;
/* Still not heard on his iPhone after that (Glenn, 1 Jan 2027: "Chime on timer still does not work"). Safari mutes
   the page's Web Audio with the silent switch, whatever audioSession asks, but not a media player: so the chime is
   now a short sound file (made here, the same two notes) played by one <audio> player. An iPhone lets a player that
   was started in a tap play again later with no tap, so the tap that starts a rest plays an instant of silence
   through it, and 0:00 plays the chime through the same player. Web Audio is kept only for where the player is
   refused. */
let player = null;
let chimeUrl = null, hushUrl = null, unlocked = false;
function wavUrl(seconds, fill) {
  const rate = 22050, n = Math.max(1, Math.round(rate * seconds));
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, fill(i / rate))) * 32767, true);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
/* The two notes: 880 Hz, then 1318.5 Hz 0.16 s later, each up in 20 ms and fading over about 0.45 s. */
const note = (t, f, d) => { const x = t - d; if (x < 0 || x > 0.5) return 0; const up = Math.min(1, x / 0.02); return Math.sin(2 * Math.PI * f * x) * up * 0.45 * Math.exp(-x * 9); };
const urls = () => {
  if (!chimeUrl) chimeUrl = wavUrl(0.7, (t) => note(t, 880, 0) + note(t, 1318.5, 0.16));
  if (!hushUrl) hushUrl = wavUrl(0.05, () => 0);
};
/* Still silent on his iPhone after the player (Glenn, 1 Jan 2027: "Chime is still not playing"). Three differences from
   Studio's Billy, whose voice his iPhone plays (Studio's src/hooks/useSpeech.js), now gone:
   - The tap also started a Web Audio context and kept it running. On an iPhone a page playing Web Audio is put in the
     "ambient" sound category, which the silent switch mutes, and the chime played while it ran. Web Audio is now made
     only if the player is refused.
   - Billy's element is blessed by any touch on him until it takes (pointerdown, tried again while refused); the chime's
     only by the tap on a rest, once a visit. Now any touch while the log is open does it, until it takes, and again
     after the phone was locked or the app left (iOS can take the sound back then).
   - The chime set currentTime before the file had loaded, which Safari can refuse with an error; the error went to
     the muted Web Audio. It starts from the beginning anyway. */
function player_() {
  urls();
  if (!player) { player = new Audio(); player.preload = "auto"; player.setAttribute("playsinline", ""); }
  return player;
}
export function wake() {
  /* The player, started in the tap with silence. Once taken is enough: each play may pause music from another app. */
  try {
    const el = player_();
    if (!unlocked && el.paused) {
      el.src = hushUrl;
      const p = el.play();
      if (p?.then) p.then(() => { unlocked = true; }, () => {}); else unlocked = true;
    }
  } catch { /* no player here */ }
  return null;
}
/* Web Audio, only where the player can't play. */
function context() {
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    if (!audio || audio.state === "closed") audio = new A();
    if (audio.state !== "running") audio.resume?.();
    const b = audio.createBuffer(1, 1, 22050), src = audio.createBufferSource();
    src.buffer = b; src.connect(audio.destination); src.start(0);
    return audio;
  } catch { return null; }
}
/* The chime: through the player, or where that is refused, Web Audio. */
export function chime() {
  const webAudio = () => {
    try {
      const a = audio && audio.state !== "closed" ? audio : context();
      if (!a) return;
      if (a.state !== "running" && a.resume) { a.resume().then(() => notes(a), () => notes(a)); return; }
      notes(a);
    } catch { /* no sound here */ }
  };
  try {
    const el = player_();
    el.src = chimeUrl;
    const p = el.play();
    if (p?.then) p.then(() => { unlocked = true; }, webAudio);
  } catch { webAudio(); }
}
/* Leaving the app or locking the phone: the next touch blesses the player again. */
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") unlocked = false; });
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
    /* Turned on, it chimes once, so you hear what it will sound like (and the tap blesses the player). */
    if (on) chime();
  };
  /* Any touch while the chime is on blesses the player until it takes, as Billy's does. */
  useEffect(() => {
    if (!ring) return undefined;
    const touch = () => { if (!unlocked) wake(); };
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
    return () => { window.removeEventListener("pointerdown", touch); window.removeEventListener("keydown", touch); };
  }, [ring]);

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
