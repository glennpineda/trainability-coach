import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import badgeLight from "../assets/coach-badge-light.svg";
import { BADGE, LAYOUTS, LETTERING, LOCKUP_COLORS } from "../lockups";

/**
 * The growth rings intro, played over the app straight after somebody signs
 * in (Glenn, 25 Dec 2026: "Also, the intro animation is not here, the new
 * studio growing rings"). Studio's StudioIntro and introRings.js (its
 * src/components; Glenn's, 20–23 Dec 2026), copied in Coach's colours: one
 * SVG animated by SMIL, so it fits any screen, three seconds long.
 *
 * 1. 0–0.7 s: Coach's badge grows in on Coach's light ground, with
 *    TRAINABILITY® COACH fading in under it (Studio's display screens' copy,
 *    which puts its badge and lockup in the same places).
 * 2. 0.5–1.6 s: copies of the hexagon open out from it, pale sky to navy,
 *    until the screen is navy; the lettering turns to its dark colours.
 * 3. 2–2.8 s: the navy lifts onto the person's own theme (its --paper), and
 *    the rings break apart, shrinking, turning and drifting to land faint in
 *    the drifting hexagons' own colours (--hex-1…4), so the last frame is the
 *    app's own ground.
 *
 * As in Studio's: at every sign-in (21 Dec 2026: "We should see it every time
 * we login again"); a tap, a click, Esc or **Skip** ends it; never with motion
 * reduced (Accessibility's Motion, or the device's). Studio plays it where a
 * master has switched it on; Coach has no such setting and always plays it.
 * Drawn in a root of its own, so the app swapping screens underneath doesn't
 * restart it.
 */
export const RINGS_SECONDS = 3;
const FADE_MS = 450;

/* Coach's ramp, palest to darkest: its Sky and Cerulean between a pale sky and Navy. */
const NAVY = "#172A3A", DEEP = "#0B5C8A", CERULEAN = "#007BA7", SKY = "#4FA8DC", PALE = "#A9D6EF", START = "#F3F7FA";
const IN = 'calcMode="spline" keyTimes="0;1" keySplines=".6 0 .2 1"';
const OUTE = 'calcMode="spline" keyTimes="0;1" keySplines=".15 0 0 1"';
const CX = 500, CY = 470;
const SPLIT = 2.0, LAND = 0.8;
/* The field draws at .05–.12: the landed shapes in the middle of that. */
const REST_ALPHA = 0.09;
/* Studio's hexagon, in a 240 square (its introFilm.js P.OUT). */
const HEX = "M144.5 13.9L203.6 44.2A53.8 53.8 0 0 1 232.9 92.1L232.9 147.9A53.8 53.8 0 0 1 203.6 195.8L144.5 226.1A53.8 53.8 0 0 1 95.5 226.1L36.4 195.8A53.8 53.8 0 0 1 7.1 147.9L7.1 92.1A53.8 53.8 0 0 1 36.4 44.2L95.5 13.9A53.8 53.8 0 0 1 144.5 13.9Z";

/* Each ring: colour, how far it opens, where it lands, its size there, how much it turns, which theme tone it takes. */
const RINGS = [
  [PALE, 3.2, [230, 240], 1.15, -18, 1],
  [SKY, 5.2, [790, 310], 1.5, 12, 2],
  [CERULEAN, 7.6, [340, 800], 1.3, 24, 3],
  [DEEP, 10.5, [830, 790], 0.85, -10, 1],
  [NAVY, 14, [570, 160], 0.7, 30, 0],
];
const SMALL = [[[120, 520], 0.45, 3], [[690, 560], 0.35, 1], [[420, 400], 0.3, 2], [[910, 130], 0.5, 1],
  [[600, 950], 0.4, 3], [[70, 890], 0.55, 2], [[960, 520], 0.4, 0]];

/** The theme's ground and the drifting hexagons' four tones (DriftingHexes.jsx reads the same). */
function themeColours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  const dark = document.documentElement.dataset.scheme === "dark";
  const fallback = dark ? ["#4FA8DC", "#7EC3EA", "#2E8BC0", "#6E9EE0"] : ["#007BA7", "#4FA8DC", "#0B5C8A", "#3D7BC4"];
  const tones = ["--hex-1", "--hex-2", "--hex-3", "--hex-4"].map((t, i) => v(t) || fallback[i]);
  return { ground: v("--paper") || (dark ? "#0E1C28" : START), tones };
}

const f2 = (n) => n.toFixed(2);

function ring([col, big, [tx, ty], rest, turn, tone], i) {
  const at = SPLIT + i * 0.05;
  return `<g transform="translate(${CX} ${CY})">
  <animateTransform attributeName="transform" type="translate" values="${CX} ${CY};${tx} ${ty}" begin="${f2(at)}s" dur="${LAND}s" fill="freeze" ${OUTE}/>
  <g><animateTransform attributeName="transform" type="rotate" values="0;${turn}" begin="${SPLIT}s" dur="${LAND + 0.4}s" fill="freeze" ${OUTE}/>
  <g transform="scale(0)">
    <animateTransform attributeName="transform" type="scale" values="0;${big}" begin="${f2(0.5 + i * 0.12)}s" dur="1.1s" fill="freeze" ${IN}/>
    <animateTransform attributeName="transform" type="scale" values="${big};${rest}" begin="${f2(at)}s" dur="${LAND}s" fill="freeze" ${OUTE}/>
    <path d="${HEX}" transform="translate(-120 -120)" fill="${col}">
      <animate data-tone="${tone}" attributeName="fill" to="${col}" begin="${SPLIT}s" dur="${LAND}s" fill="freeze"/>
      <animate attributeName="fill-opacity" values="1;${REST_ALPHA}" begin="${f2(SPLIT + 0.1)}s" dur=".45s" fill="freeze"/>
    </path>
  </g></g></g>`;
}

function small([[tx, ty], rest, tone], i) {
  const at = SPLIT + 0.1 + i * 0.04;
  return `<g transform="translate(${CX} ${CY})">
  <animateTransform attributeName="transform" type="translate" values="${CX} ${CY};${tx} ${ty}" begin="${f2(at)}s" dur="${LAND}s" fill="freeze" ${OUTE}/>
  <g transform="scale(0)"><animateTransform attributeName="transform" type="scale" values="0;${rest}" begin="${f2(at)}s" dur="${LAND}s" fill="freeze" ${OUTE}/>
    <path data-tone="${tone}" d="${HEX}" transform="translate(-120 -120) rotate(${i * 17} 120 120)" fill-opacity="${REST_ALPHA}"/></g></g>`;
}

/* The badge, about a quarter of the square wide, and TRAINABILITY® COACH under
   it from the stacked lockup (lockups.js), in the badge's own units as Studio's
   screens draw TRAINABILITY® STUDIO under theirs. */
const BADGE_W = 230;
const LETTER_SCALE = 0.85;
function mark() {
  const k = BADGE_W / BADGE.width;
  const { runs } = LAYOUTS["stacked-trainability-coach"];
  const at = [BADGE.width / 2 - 116 * LETTER_SCALE, 250 - 268 * LETTER_SCALE];
  const letters = runs.map(([run, x, y, s]) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="${LETTERING[run]}" fill="${LOCKUP_COLORS.light[run]}">
      <animate attributeName="fill" to="${LOCKUP_COLORS.dark[run]}" begin="1.2s" dur=".3s" fill="freeze"/></path>`).join("");
  return `<g transform="translate(${CX} ${CY})"><g transform="scale(.6)">
    <animateTransform attributeName="transform" type="scale" values=".6;1" begin="0s" dur=".7s" fill="freeze" ${IN}/>
    <g transform="scale(${f2(k)}) translate(${f2(-BADGE.width / 2)} ${f2(-BADGE.height / 2)})">
      <g opacity="0"><animate attributeName="opacity" to="1" begin="0s" dur=".45s" fill="freeze"/>
        <image href="${badgeLight}" x="0" y="0" width="${BADGE.width}" height="${BADGE.height}"/></g>
      <g opacity="0"><animate attributeName="opacity" to="1" begin=".5s" dur=".4s" fill="freeze"/>
        <g transform="translate(${f2(at[0])} ${f2(at[1])}) scale(${LETTER_SCALE})">${letters}</g></g>
    </g>
  </g></g>`;
}

function ringsSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" aria-hidden="true">
<rect width="100%" height="100%" fill="${START}"><set data-ground="" attributeName="fill" to="${START}" begin="1.7s" fill="freeze"/></rect>
<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
  <rect x="-2000" y="-2000" width="5000" height="5000" fill="${NAVY}" opacity="0">
    <set attributeName="opacity" to="1" begin="1.6s" fill="freeze"/>
    <animate attributeName="opacity" values="1;0" begin="${SPLIT}s" dur=".4s" fill="freeze"/></rect>
  ${RINGS.map(ring).join("\n")}
  ${SMALL.map(small).join("\n")}
</svg>
<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" overflow="visible"><g>
  <animate attributeName="opacity" to="0" begin="1.8s" dur=".4s" fill="freeze"/>
  ${mark()}
</g></svg>
</svg>`;
}

/* The ending in the person's theme: the ground the navy lifts onto, and each landing shape's tone. */
function retheme(svg, { ground, tones } = themeColours()) {
  svg.querySelector("[data-ground]")?.setAttribute("to", ground);
  svg.querySelectorAll("animate[data-tone]").forEach(a => a.setAttribute("to", tones[Number(a.dataset.tone) % tones.length]));
  svg.querySelectorAll("path[data-tone]").forEach(p => p.setAttribute("fill", tones[Number(p.dataset.tone) % tones.length]));
}

function CoachIntro({ onDone }) {
  const ref = useRef(null);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    setTimeout(() => onDone?.(), FADE_MS);
  };
  /* Its colours from the theme now, and again just before the break, when the
     account's own look has usually arrived; then over at three seconds. */
  useEffect(() => {
    const svg = ref.current?.querySelector("svg");
    if (svg) retheme(svg);
    const again = setTimeout(() => { if (svg) retheme(svg); }, 1500);
    const over = setTimeout(finish, RINGS_SECONDS * 1000);
    const onKey = (e) => { if (e.key === "Escape") finish(); };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(again); clearTimeout(over); window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div role="presentation" data-coach-intro="" onClick={finish}
      style={{ position: "fixed", inset: 0, zIndex: 9999, background: START, opacity: leaving ? 0 : 1, transition: `opacity ${FADE_MS}ms ease`, cursor: "pointer" }}>
      <div ref={ref} role="img" aria-label="Trainability Coach intro animation" style={{ position: "absolute", inset: 0 }}
        dangerouslySetInnerHTML={{ __html: ringsSvg() }} />
      <button type="button" onClick={(e) => { e.stopPropagation(); finish(); }}
        style={{
          position: "absolute", right: 20, bottom: "calc(20px + env(safe-area-inset-bottom))",
          minHeight: 44, padding: "0 18px", borderRadius: 22, border: "1px solid rgba(255,255,255,.35)",
          background: "rgba(23,42,58,.55)", color: "#fff", font: "500 14px Roboto, system-ui, sans-serif",
        }}>Skip</button>
    </div>
  );
}

/* Motion reduced: Accessibility's Motion, or the device's where it is Same as
   device (lib/look.js sets data-still from both; Full overrides the device). */
const still = () => document.documentElement.hasAttribute("data-still");

/** Play the intro over whatever is on screen. False where it isn't: one already playing, or motion reduced. */
let playing = false;
export function playCoachIntro() {
  if (playing || still()) return false;
  playing = true;
  const host = document.createElement("div");
  /* Marked, so what waits its turn behind the intro (Face ID's offer, Passkeys.jsx) can see it. */
  host.setAttribute("data-coach-intro", "");
  document.body.appendChild(host);
  const root = createRoot(host);
  root.render(<CoachIntro onDone={() => { playing = false; root.unmount(); host.remove(); }} />);
  return true;
}
