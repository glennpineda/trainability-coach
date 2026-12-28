import React, { useEffect, useRef, useState } from "react";
import { CoachLockup } from "./CoachLockup";
import { HexBackdrop } from "./HexBackdrop";

/**
 * The top of the sign-in card: drawings of Coach at work, as Studio's LoginStage draws a member's day (its
 * src/auth/LoginStage.jsx: four views in one card, each sliding in from the right, its rows dropping in and ticked,
 * then sliding away to the left; the four loop). Glenn, 28 Dec 2026: "can we create animations for the login screen
 * like we did for studio, for these: 1. Program designed 2. Measurements 3. Form check 4. coach IQ".
 *
 * 1. Program designed: Oliver's new program, three exercises dropping in, the last one booked and ticked, then
 *    "Sent to Oliver".
 * 2. Measurements: Gustav's weight, waist and body fat since October, each with how much it came down.
 * 3. Form check: Rafael's back squat, side on, the barbell's plate on his shoulders and the joints Billy tracks, two
 *    reps; then depth, knees and back ticked.
 * 4. Coach IQ: Oliver's next week, the squat up 10 lb, the bench as it was, and a lighter week planned.
 *
 * TRAINABILITY® COACH in one row at the top, 40px high. Studio's three names: Oliver, Gustav and Rafael. Each view
 * shows for 6.6 seconds; the four take 26.4 and start again, the first sliding in like the rest from the second time.
 * On Coach's hexagon field, in the theme's own colours; a drawing, hidden from screen readers. With motion reduced,
 * only the first view, drawn and still (index.css, "the sign-in").
 */
const TICK = <svg width="10" height="10" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6 9.6 3.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const VIEW_S = 6.6;
const LOOP_MS = 4 * VIEW_S * 1000;
const at = (s) => `${s.toFixed(2)}s`;

/* Each view's own timing: in at its start (the first rises instead, its first time), out 6.6 s later. */
const viewStyle = (i, again) => (i === 0 && !again ? { animationDelay: `.25s, ${at(VIEW_S - 0.6)}` } : { animationDelay: `${at(i * VIEW_S - (i ? 0.6 : 0))}, ${at((i + 1) * VIEW_S - 0.6)}` });
const drop = (s) => ({ animationDelay: at(s) });

/* The squat, side on, facing right, in a 72 × 108 box: standing, then down below parallel, then up, twice. */
const STAND = { head: [43, 12], shoulder: [37, 26], hip: [36, 57], knee: [39, 79], ankle: [36, 100] };
const DOWN = { head: [53, 39], shoulder: [45, 50], hip: [22, 72], knee: [47, 73], ankle: [36, 100] };
const JOINTS = ["shoulder", "hip", "knee", "ankle"];
const SQUAT_S = 1.5;
/* The line from the head through the joints to the ankle: a neck, the back, the thigh, the shin. */
const pts = (pose) => ["head", ...JOINTS].map(j => pose[j].join(",")).join(" ");
const vals = (f) => [STAND, DOWN, STAND].map(f).join(";");
const SMIL = `dur="${SQUAT_S}s" repeatCount="2" begin="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .35 1;.45 0 .35 1"`;
function squatSvg() {
  const dot = (j) => `<circle r="3.2" cx="${STAND[j][0]}" cy="${STAND[j][1]}" class="ls-joint">
    <animate attributeName="cx" values="${vals(p => p[j][0])}" ${SMIL}/><animate attributeName="cy" values="${vals(p => p[j][1])}" ${SMIL}/></circle>`;
  return `<svg viewBox="0 0 72 108" width="72" height="108">
  <line x1="8" y1="103" x2="64" y2="103" class="ls-floor"/>
  <circle r="6.5" cx="${STAND.shoulder[0] - 3}" cy="${STAND.shoulder[1]}" class="ls-plate">
    <animate attributeName="cx" values="${vals(p => p.shoulder[0] - 3)}" ${SMIL}/><animate attributeName="cy" values="${vals(p => p.shoulder[1])}" ${SMIL}/></circle>
  <polyline points="${pts(STAND)}" class="ls-bone"><animate attributeName="points" values="${vals(pts)}" ${SMIL}/></polyline>
  <circle r="6" cx="${STAND.head[0]}" cy="${STAND.head[1]}" class="ls-headdot">
    <animate attributeName="cx" values="${vals(p => p.head[0])}" ${SMIL}/><animate attributeName="cy" values="${vals(p => p.head[1])}" ${SMIL}/></circle>
  ${JOINTS.map(dot).join("")}
</svg>`;
}

export function LoginStage() {
  const [round, setRound] = useState(0);
  const squat = useRef(null);
  const still = () => typeof document !== "undefined" && document.documentElement.hasAttribute("data-still");
  useEffect(() => {
    if (still()) return undefined;
    const t = setInterval(() => setRound(n => n + 1), LOOP_MS);
    return () => clearInterval(t);
  }, []);
  /* The squat starts once its view is in, every round. */
  useEffect(() => {
    if (still()) return undefined;
    const t = setTimeout(() => squat.current?.querySelectorAll("animate").forEach(a => a.beginElement?.()), (2 * VIEW_S + 0.3) * 1000);
    return () => clearTimeout(t);
  }, [round]);
  const again = round > 0;
  const S = (i) => i * VIEW_S;
  return (
    <div className="ls-stage" aria-hidden="true" data-login-stage="">
      <div className="ls-hex"><HexBackdrop /></div>
      <div className="ls-brand"><CoachLockup layout="row-trainability-coach" label="" style={{ height: 40, width: "auto", maxWidth: "calc(100% - 32px)" }} /></div>
      <div key={round} className="ls-views">
        {/* 1. Program designed. */}
        <div className={`ls-day ls-view ls-v1${again ? " ls-again" : ""}`} style={viewStyle(0, again)} data-login-view="program">
          <div className="ls-head"><span>Oliver · New program</span><span className="ls-week">4 weeks</span></div>
          <div className="ls-slot ls-booked ls-in" style={drop(S(0) + 0.65)}><b>Mon</b>Back squat 5 × 5</div>
          <div className="ls-slot ls-booked ls-in" style={drop(S(0) + 0.95)}><b>Mon</b>Romanian deadlift 3 × 8</div>
          <div className="ls-slot ls-in ls-books" style={{ animationDelay: `${at(S(0) + 1.25)}, ${at(S(0) + 1.9)}` }}><b>Wed</b>Bench press 4 × 6
            <span className="ls-tick" style={drop(S(0) + 2.35)}>{TICK}</span></div>
        </div>
        {/* 2. Measurements. */}
        <div className="ls-day ls-view" style={viewStyle(1)} data-login-view="measurements">
          <div className="ls-head"><span>Gustav · Measurements</span><span className="ls-soft">Since Oct</span></div>
          {[["Weight", "181.6 lb", "−3.5"], ["Waist", "33.0 in", "−1.2"], ["Body fat", "18.2%", "−2.1"]].map(([what, now, down], i) => (
            <div key={what} className="ls-slot ls-visit ls-in ls-wide" style={drop(S(1) + 0.45 + i * 0.3)}><b>{what}</b>{now}
              <span className="ls-down" style={drop(S(1) + 1.5 + i * 0.25)}>{down}</span></div>
          ))}
        </div>
        {/* 3. Form check: the joints Billy tracks. */}
        <div className="ls-day ls-view" style={viewStyle(2)} data-login-view="form">
          <div className="ls-head"><span>Rafael · Form check</span><span className="ls-soft">Back squat</span></div>
          <div className="ls-form-row">
            <div className="ls-figure" ref={squat} dangerouslySetInnerHTML={{ __html: squatSvg() }} />
            <div className="ls-checks">
              {["Depth", "Knees", "Back"].map((what, i) => (
                <div key={what} className="ls-slot ls-in ls-books" style={{ animationDelay: `${at(S(2) + 0.45 + i * 0.2)}, ${at(S(2) + 3.4 + i * 0.3)}` }}>{what}
                  <span className="ls-tick" style={drop(S(2) + 3.7 + i * 0.3)}>{TICK}</span></div>
              ))}
            </div>
          </div>
        </div>
        {/* 4. Coach IQ. */}
        <div className="ls-day ls-view" style={viewStyle(3)} data-login-view="iq">
          <div className="ls-head"><span>Coach IQ · Oliver</span><span className="ls-soft">Next week</span></div>
          <div className="ls-slot ls-visit ls-in ls-wide" style={drop(S(3) + 0.45)}><b>Back squat</b>235 lb
            <span className="ls-up" style={drop(S(3) + 1.5)}>+10</span></div>
          <div className="ls-slot ls-visit ls-in ls-wide" style={drop(S(3) + 0.75)}><b>Bench press</b>165 lb
            <span className="ls-same" style={drop(S(3) + 1.75)}>Same</span></div>
          <div className="ls-slot ls-in ls-books ls-wide" style={{ animationDelay: `${at(S(3) + 1.05)}, ${at(S(3) + 2.4)}` }}><b>Week 4</b>A lighter week
            <span className="ls-tick" style={drop(S(3) + 2.85)}>{TICK}</span></div>
        </div>

        {/* Each view's pill under its card, in with it and out with it. */}
        <div className="ls-note" style={{ animationDelay: `${at(S(0) + 2.6)}, ${at(S(0) + VIEW_S - 0.6)}` }}>Sent to Oliver</div>
        <div className="ls-note" style={{ animationDelay: `${at(S(1) + 2.5)}, ${at(S(1) + VIEW_S - 0.6)}` }}>Gustav is down 3.5 lb</div>
        <div className="ls-note" style={{ animationDelay: `${at(S(2) + 4.6)}, ${at(S(2) + VIEW_S - 0.6)}` }}>Billy checked 2 reps</div>
        <div className="ls-note" style={{ animationDelay: `${at(S(3) + 3.1)}, ${at(S(3) + VIEW_S - 0.6)}` }}>Next week planned</div>
      </div>
      <div className="ls-fade" />
    </div>
  );
}
