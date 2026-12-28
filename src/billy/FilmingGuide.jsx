import React, { useEffect, useRef, useState } from "react";
import { Clock, Gauge, Ruler, Shirt, Smartphone, Sun, UserCheck, Users } from "lucide-react";
import { DialogShell } from "../chrome/DialogShell";

/*
 * How to film a set so Billy can read it (Glenn, 28 Dec 2026: "When clicking the form check button, let's show a
 * dialog some best practices and how to shoot a video so that it's easier for Billy to read and see. Maybe have an
 * animation, how far the camera should be, how long the video should be etc.. just anything that will help produce
 * the best result as possible."). Studio has no filming guide, so this is Coach's own.
 *
 * It opens first each time Check a lift does, until "Don't show this again" is ticked (kept on this device), and
 * again from "How to film it" in the form. The tips follow what the tracker needs (src/lib/lift-measure.js,
 * lift-video.js): the whole body in every frame, a still phone, normal speed (each rep is timed), up to 90 s.
 *
 * The animation: the room from the side (the phone on a stand at hip height, about 3 m away, a person squatting),
 * and beside it what the phone's screen should show, head to feet. Side on and Front on swap both. Still for people
 * who ask for less motion.
 */

const HIDE = "cx-lift-guide-hide";
export const guideHidden = () => { try { return localStorage.getItem(HIDE) === "1"; } catch { return false; } };
const hideGuide = (on) => { try { if (on) localStorage.setItem(HIDE, "1"); else localStorage.removeItem(HIDE); } catch { /* private mode */ } };

const rad = (d) => (d * Math.PI) / 180;
const SHIN = 40, THIGH = 40, TORSO = 48, HEAD = 8;

/* A body side on, facing `s` (1 right, -1 left), squatting to depth d (0 standing, 1 the bottom), feet at (x, y). */
function profile(x, y, d, s) {
  const a1 = rad(32 * d), a2 = rad(88 * d), a3 = rad(42 * d);
  const ankle = [x, y];
  const knee = [ankle[0] + SHIN * Math.sin(a1) * s, ankle[1] - SHIN * Math.cos(a1)];
  const hip = [knee[0] - THIGH * Math.sin(a2) * s, knee[1] - THIGH * Math.cos(a2)];
  const sh = [hip[0] + TORSO * Math.sin(a3) * s, hip[1] - TORSO * Math.cos(a3)];
  const head = [sh[0] + (HEAD + 4) * Math.sin(a3) * s, sh[1] - (HEAD + 4) * Math.cos(a3)];
  const elbow = [sh[0] + 6 * s, sh[1] + 16];
  const hand = [sh[0] + 14 * s, sh[1] + 6];
  return {
    lines: [[ankle, [x + 13 * s, y]], [[x - 4 * s, y], ankle], [ankle, knee], [knee, hip], [hip, sh], [sh, elbow], [elbow, hand]],
    joints: [knee, hip, sh, elbow],
    head, weight: [hand[0] + 3 * s, hand[1]],
  };
}

/* A body front on: feet apart, the knees tracking out over the toes, the hips dropping. */
function front(x, y, d) {
  const a1 = rad(32 * d), a2 = rad(88 * d), a3 = rad(30 * d);
  const kneeY = y - SHIN * Math.cos(a1);
  const hipY = kneeY - THIGH * Math.cos(a2);
  const shY = hipY - TORSO * Math.cos(a3);
  const head = [x, shY - HEAD - 4];
  const L = (k) => ({ ankle: [x + 13 * k, y], knee: [x + (14 + 10 * d) * k, kneeY], hip: [x + 8 * k, hipY], sh: [x + 15 * k, shY] });
  const l = L(-1), r = L(1);
  const elbowY = shY + 15, handY = shY + 9;
  return {
    lines: [
      [l.ankle, l.knee], [l.knee, l.hip], [r.ankle, r.knee], [r.knee, r.hip], [l.hip, r.hip], [l.hip, l.sh], [r.hip, r.sh], [l.sh, r.sh],
      [l.sh, [x - 10, elbowY]], [[x - 10, elbowY], [x - 2, handY]], [r.sh, [x + 10, elbowY]], [[x + 10, elbowY], [x + 2, handY]],
      [[l.ankle[0] - 3, y], [l.ankle[0] + 2, y]], [[r.ankle[0] - 2, y], [r.ankle[0] + 3, y]],
    ],
    joints: [l.knee, r.knee, l.hip, r.hip, l.sh, r.sh],
    head, weight: [x, handY + 1],
  };
}

function Body({ pose, scale = 1, tx = 0, ty = 0, lines = true }) {
  return (
    <g transform={`translate(${tx} ${ty}) scale(${scale})`} strokeLinecap="round" strokeLinejoin="round">
      {pose.lines.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--ink)" strokeWidth={4.5 / scale} />)}
      {lines && pose.lines.map(([a, b], i) => <line key={`c${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--fill-cerulean)" strokeWidth={1.6 / scale} />)}
      {lines && pose.joints.map((j, i) => <circle key={i} cx={j[0]} cy={j[1]} r={2.4 / scale} fill="#fff" stroke="var(--fill-cerulean)" strokeWidth={1 / scale} />)}
      <circle cx={pose.head[0]} cy={pose.head[1]} r={HEAD} fill="var(--chalk)" stroke="var(--ink)" strokeWidth={2.5 / scale} />
      <rect x={pose.weight[0] - 4} y={pose.weight[1] - 5} width={8} height={10} rx={2} fill="var(--iron)" />
    </g>
  );
}

/* Depth through a rep, 0 → 1 → 0 over three seconds, eased; still (part way down) for less motion. */
function useDepth() {
  const [d, setD] = useState(0.55);
  const still = useRef(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (still.current) return undefined;
    let raf = 0; const t0 = performance.now();
    const tick = (t) => {
      const p = ((t - t0) / 3200) % 1;
      setD(p < 0.12 ? 0 : (1 - Math.cos(((p - 0.12) / 0.88) * 2 * Math.PI)) / 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return d;
}

/* The room from the side, and what the phone sees. Side on: the person stands across the phone's view, so from the
   room's side they face us; front on: they face the phone. */
export function FilmingPicture({ view }) {
  const d = useDepth();
  const floor = 150, phoneX = 34, personX = 228, hipH = 62;
  const room = view === "side" ? front(personX, floor, d) : profile(personX, floor, d, -1);
  const screen = view === "side" ? profile(0, 0, d, -1) : front(0, 0, d);
  const label = { fontSize: 10, fill: "var(--iron)", fontFamily: "inherit" };
  return (
    <svg viewBox="0 0 400 178" className="w-full h-auto" role="img"
      aria-label={`The phone on a stand at hip height, about 3 metres (10 feet) away, filming the person ${view === "side" ? "from the side" : "from the front"}; its screen shows the whole body, head to feet.`}>
      {/* The room. */}
      <line x1="8" y1={floor} x2="290" y2={floor} stroke="var(--iron-line)" strokeWidth="2" />
      {/* The phone's view: from the lens, opening to the person's head and feet. */}
      <path d={`M${phoneX + 4} ${floor - hipH} L${personX + 10} ${floor - 150} L${personX + 10} ${floor + 4} Z`} fill="var(--fill-cerulean)" opacity="0.08" />
      <line x1={phoneX + 4} y1={floor - hipH} x2={personX + 10} y2={floor - 150} stroke="var(--fill-cerulean)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
      <line x1={phoneX + 4} y1={floor - hipH} x2={personX + 10} y2={floor + 4} stroke="var(--fill-cerulean)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
      {/* The stand and the phone, at hip height. */}
      <line x1={phoneX} y1={floor - hipH + 8} x2={phoneX} y2={floor} stroke="var(--iron)" strokeWidth="2" />
      <line x1={phoneX} y1={floor} x2={phoneX - 9} y2={floor} stroke="var(--iron)" strokeWidth="2" />
      <line x1={phoneX} y1={floor} x2={phoneX + 9} y2={floor} stroke="var(--iron)" strokeWidth="2" />
      <rect x={phoneX - 3} y={floor - hipH - 9} width="7" height="18" rx="2" fill="var(--fill-cerulean)" />
      <text x={phoneX - 2} y={floor - hipH - 16} style={label}>Hip height</text>
      {/* The distance. */}
      <line x1={phoneX + 6} y1={floor + 14} x2={personX - 6} y2={floor + 14} stroke="var(--iron)" strokeWidth="1" markerStart="url(#cx-arr)" markerEnd="url(#cx-arr)" />
      <text x={(phoneX + personX) / 2} y={floor + 26} textAnchor="middle" style={{ ...label, fontWeight: 600, fill: "var(--ink)" }}>About 3 m (10 ft)</text>
      <defs>
        <marker id="cx-arr" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 Z" fill="var(--iron)" />
        </marker>
      </defs>
      <Body pose={room} lines={false} />
      {/* What the phone's screen shows: the whole body, a little room above and below. */}
      <g transform="translate(314 8)">
        <rect x="0" y="0" width="78" height="150" rx="12" fill="var(--ink)" />
        <rect x="5" y="9" width="68" height="132" rx="4" fill="var(--chalk)" />
        <line x1="10" y1="128" x2="68" y2="128" stroke="var(--iron-line)" strokeWidth="1.5" />
        <Body pose={screen} tx={39} ty={128} scale={0.78} />
        <text x="39" y="168" textAnchor="middle" style={label}>Head to feet</text>
      </g>
    </svg>
  );
}

const TIPS = [
  [Smartphone, "Keep the phone still, at hip height.", "Lean it on something or use a stand. Don't zoom, pan or follow them."],
  [Ruler, "About 3 m (10 ft) away, the whole body in the frame.", "Head to feet in every rep, with a little room above and below. For a lunge, the whole stride."],
  [Clock, "Film one set, start to finish.", "Start before the first rep and stop after the last. 3 to 8 reps is plenty; up to a minute and a half."],
  [Gauge, "Normal speed.", "Not slow motion or time-lapse: Billy times each rep."],
  [Sun, "Light on them.", "Not a bright window behind them: a dark outline hides the joints."],
  [Shirt, "Fitted clothes, if they can.", "Baggy clothes hide the knees and hips."],
  [Users, "Only them in the frame.", "Nobody walking behind, and a plain background helps."],
];

export function FilmingGuide({ view: startView = "side", views = ["side", "front"], onGo, onClose }) {
  const [view, setView] = useState(views.includes(startView) ? startView : views[0]);
  const [hide, setHide] = useState(guideHidden());
  return (
    <DialogShell title="How to film it" onClose={onClose} footer={
      <div className="cx-btn-share">
        <button type="button" className="cx-btn-primary py-2.5 text-sm" data-lift-guide-go="" onClick={() => { hideGuide(hide); onGo(); }}>Got it</button>
        <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
      </div>
    }>
      <div className="grid gap-3 text-sm">
        <p style={{ color: "var(--iron)" }}>A good video makes a good check. Billy only sees what the phone can track, so a minute setting up pays off.</p>
        {views.length > 1 && (
          <div className="flex gap-1.5" role="group" aria-label="Which way">
            {views.map(v => (
              <button key={v} type="button" aria-pressed={view === v} className="px-3 py-1.5 rounded-full text-xs"
                style={view === v ? { background: "var(--fill-cerulean)", color: "#fff" } : { background: "var(--chalk)", color: "var(--ink)", boxShadow: "inset 0 0 0 1px var(--iron-line)" }}
                onClick={() => setView(v)}>{v === "side" ? "Side on" : "Front on"}</button>
            ))}
          </div>
        )}
        <div className="rounded-xl p-2" style={{ background: "var(--paper)", boxShadow: "inset 0 0 0 1px var(--iron-line)" }}>
          <FilmingPicture view={view} />
        </div>
        <p className="text-xs" style={{ color: "var(--iron)" }}>
          {view === "side"
            ? "Side on shows depth, lean and the bar's path. A hinge, a row or a push-up needs side on."
            : "Front on shows the knees caving in and the hips shifting sideways. Film it straight on, not from an angle."}
        </p>
        <ul className="grid gap-2.5">
          {TIPS.map(([Icon, head, more]) => (
            <li key={head} className="flex gap-2.5">
              <Icon size={18} className="flex-none mt-0.5" style={{ color: "var(--fill-cerulean)" }} aria-hidden="true" />
              <span><strong className="font-medium">{head}</strong> <span style={{ color: "var(--iron)" }}>{more}</span></span>
            </li>
          ))}
          <li className="flex gap-2.5">
            <UserCheck size={18} className="flex-none mt-0.5" style={{ color: "var(--fill-cerulean)" }} aria-hidden="true" />
            <span><strong className="font-medium">Ask them first.</strong> <span style={{ color: "var(--iron)" }}>The video stays on this phone; only the stills and Billy&apos;s notes are kept.</span></span>
          </li>
        </ul>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} /> Don&apos;t show this again
        </label>
      </div>
    </DialogShell>
  );
}
