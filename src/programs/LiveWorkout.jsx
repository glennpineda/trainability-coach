import React, { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { LogSession } from "./LogSession";
import { Toast } from "../chrome/Toast";
import { readLive, patchLive, onLive, OPEN_EVENT, elapsedText, resumeOnArrival, takeResume } from "../lib/live-workout";
import { openOwnPage } from "../lib/own-page";
import { chime } from "./RestBar";

/**
 * The workout going on, on every page (Glenn, 30 Dec 2026: "if the user clicks to something else on the app, lets
 * have a card sticky on the bottom of the screen that can take them back to the workout logging. Show the timer on
 * this card and something that indicates that's it's on-going"; then, of the mock-up, "Remove the back to it and just
 * show a chevron on the right"). Shown when its log is put away (the log's ⌄), above the bottom bar; tapping it opens
 * the log again where it was left. A rest that runs out while it's away still chimes. Mounted once, by the app
 * (Shell.jsx) and by /me (MePage.jsx), each for its own logs (`self`).
 *
 *   load(live)  the program the workout is from, as the log takes it
 *   onSaved     after it is ended from here: (out, day)
 *   bottom      how far up from the foot of the screen it sits (clear of the bottom bar)
 */
/* Where the bar is (Studio's useNavBox, InSession.jsx; Glenn, 2 Jan 2027: the on-going card at the bottom, never over
   the bar): along the bottom, the card sits just above it and as wide; as the rail at the bottom right, beside it,
   its foot level with the rail's. Null where there is none: the card keeps its own place. */
function useNavBox() {
  const [box, setBox] = useState(null);
  useEffect(() => {
    let ro = null, wrap = null;
    const read = () => {
      const w = document.querySelector(".cx-navslot .cx-navwrap");
      if (w !== wrap) { ro?.disconnect(); wrap = w; if (w && typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(read); ro.observe(w); } }
      const r = w?.getBoundingClientRect();
      const next = !w || !r.width ? null
        : r.width < r.height ? { rail: true, right: Math.round(window.innerWidth - r.left + 8), bottom: Math.round(window.innerHeight - r.bottom) }
        : { left: Math.round(r.left), width: Math.round(r.width), bottom: Math.round(window.innerHeight - r.top + 8) };
      setBox(b => (JSON.stringify(b) === JSON.stringify(next) ? b : next));
    };
    read();
    window.addEventListener("resize", read);
    const t = setInterval(read, 2000);
    return () => { window.removeEventListener("resize", read); clearInterval(t); ro?.disconnect(); };
  }, []);
  return box;
}

export function LiveWorkout({ self = false, load, units = "imperial", onSaved, onSignedOut, bottom = "1rem" }) {
  const [live, setLive] = useState(() => readLive());
  const nav = useNavBox();
  const [now, setNow] = useState(() => Date.now());
  const [opened, setOpened] = useState(null);       // { program, day }
  const [toast, setToast] = useState(null);
  const toastGone = useCallback(() => setToast(null), []);

  /* Nothing is on screen as the app opens: a log left open when the app was closed shows as the card. */
  useEffect(() => { patchLive({ open: false }); setLive(readLive()); }, []);
  useEffect(() => onLive(() => setLive(readLive())), []);
  /* The app shows your own workout too, started on your own page (Glenn, 30 Dec 2026: "when I have an ongoing workout
     (like this one) we should have that sticky card we created earlier already showing"); tapping it takes you there. */
  const mine = live && (!!live.self === !!self || (!self && live.self)) ? live : null;

  useEffect(() => {
    if (!mine) return undefined;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const l = readLive();
      /* The rest, run out while the log is away: chimed here (not for one long over). */
      if (l && !l.open && l.restEnd && t >= l.restEnd) {
        if (t - l.restEnd < 5000) { chime(); try { navigator.vibrate?.(200); } catch { /* none */ } }
        patchLive({ restEnd: null, restLength: 0 });
      }
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [!!mine]);  // eslint-disable-line react-hooks/exhaustive-deps

  const open = useCallback(async () => {
    const l = readLive();
    if (!l) return;
    try {
      if (l.self && !self) { resumeOnArrival(); await openOwnPage(); return; }
      if (!!l.self !== !!self) return;
      const program = await load(l);
      const day = program?.days?.find(d => d.id === l.dayId);
      if (day) setOpened({ program, day });
      else setToast({ message: "That program's day isn't there any more.", id: Date.now() });
    } catch (err) {
      if (err?.status === 401) onSignedOut?.();
      else setToast({ message: err?.status ? err.message : "Couldn't reach Coach. Check your connection and try again.", id: Date.now() });
    }
  }, [load, self, onSignedOut]);
  /* Arrived from the app's card or Resume workout: open the log straight away. */
  useEffect(() => { if (self && takeResume() && readLive()?.self) open(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, [open]);

  return (
    <>
      {mine && !mine.open && !opened && (
        <button type="button" onClick={open} data-live-card=""
          aria-label={`Workout on-going: ${mine.dayName}${mine.clientName && !mine.self ? `, ${mine.clientName}` : ""}, ${elapsedText(now - mine.since)}. Resume workout`}
          className={`cx-live-card fixed flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left${nav ? "" : " left-0 right-0 mx-auto w-[calc(100%-20px)] max-w-md"}`}
          style={{ ...(nav?.rail ? { left: 10, right: nav.right, bottom: nav.bottom } : nav ? { left: nav.left, width: nav.width, bottom: nav.bottom } : { bottom }), zIndex: 31, background: "var(--fill-cerulean)", color: "#fff", boxShadow: "0 10px 28px -8px rgba(0,0,0,.45)" }}>
          <span className="cx-live-dot" style={{ background: "#B8F0B2" }} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs" style={{ opacity: 0.9 }}>Workout on-going</span>
            <span className="block text-[15px] font-medium truncate">{mine.dayName}{mine.clientName && !mine.self ? ` · ${mine.clientName.split(" ")[0]}` : ""}</span>
            {mine.total > 0 && <span className="block text-xs" style={{ opacity: 0.85 }}>{mine.done || 0} of {mine.total} exercises done</span>}
          </span>
          <span className="text-[22px] font-medium tabular-nums flex-none" data-live-card-clock="">{elapsedText(now - mine.since)}</span>
          <ChevronRight size={20} className="flex-none -ml-1" aria-hidden="true" />
        </button>
      )}
      {opened && (
        <LogSession self={self} program={opened.program} day={opened.day} units={units} onSignedOut={onSignedOut}
          onClose={() => setOpened(null)}
          onSaved={(out, day) => { setOpened(null); setToast({ message: `${day?.name || "Session"} logged.`, id: Date.now() }); onSaved?.(out, day); }} />
      )}
      <Toast toast={toast} onGone={toastGone} />
    </>
  );
}
