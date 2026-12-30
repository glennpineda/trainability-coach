import React, { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { LogSession } from "./LogSession";
import { Toast } from "../chrome/Toast";
import { readLive, patchLive, onLive, OPEN_EVENT, elapsedText } from "../lib/live-workout";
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
export function LiveWorkout({ self = false, load, units = "imperial", onSaved, onSignedOut, bottom = "1rem" }) {
  const [live, setLive] = useState(() => readLive());
  const [now, setNow] = useState(() => Date.now());
  const [opened, setOpened] = useState(null);       // { program, day }
  const [toast, setToast] = useState(null);
  const toastGone = useCallback(() => setToast(null), []);

  /* Nothing is on screen as the app opens: a log left open when the app was closed shows as the card. */
  useEffect(() => { patchLive({ open: false }); setLive(readLive()); }, []);
  useEffect(() => onLive(() => setLive(readLive())), []);
  const mine = live && !!live.self === !!self ? live : null;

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
    if (!l || !!l.self !== !!self) return;
    try {
      const program = await load(l);
      const day = program?.days?.find(d => d.id === l.dayId);
      if (day) setOpened({ program, day });
      else setToast({ message: "That program's day isn't there any more.", id: Date.now() });
    } catch (err) {
      if (err?.status === 401) onSignedOut?.();
      else setToast({ message: err?.status ? err.message : "Couldn't reach Coach. Check your connection and try again.", id: Date.now() });
    }
  }, [load, self, onSignedOut]);
  useEffect(() => {
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, [open]);

  return (
    <>
      {mine && !mine.open && !opened && (
        <button type="button" onClick={open} data-live-card=""
          aria-label={`Workout on-going: ${mine.dayName}${mine.clientName && !self ? `, ${mine.clientName}` : ""}, ${elapsedText(now - mine.since)}. Go back to it`}
          className="fixed left-0 right-0 mx-auto w-[calc(100%-20px)] max-w-md flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left"
          style={{ bottom, zIndex: 31, background: "var(--fill-cerulean)", color: "#fff", boxShadow: "0 10px 28px -8px rgba(0,0,0,.45)" }}>
          <span className="cx-live-dot" style={{ background: "#B8F0B2" }} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs" style={{ opacity: 0.9 }}>Workout on-going</span>
            <span className="block text-[15px] font-medium truncate">{mine.dayName}{mine.clientName && !self ? ` · ${mine.clientName.split(" ")[0]}` : ""}</span>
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
