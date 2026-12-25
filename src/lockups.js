/* Coach's lockups, as Studio keeps its own (its src/lockups.js): the
   lettering's outlines, and where each layout puts them beside the badge, so
   the header, the sign-in, emails and the printed manual all draw from one
   place (Glenn, 25 Dec 2026). The lettering is cut from the logo kit's
   stacked lockup (brand/lockup/coach-lockup-light.svg), each run moved so its
   left edge is at x 0 and its baseline at y 0.

   The badge is the kit's own (brand/badge), 182 × 180, drawn at 0,0 to
   242.67,240: every layout is in that 240-high space, as Studio's are in its
   badge's 240. `box` is the whole lockup's viewBox; each run is
   [lettering, x, y, scale], y being the baseline.

   Colours as the kit's light and dark lockups have them: on light
   TRAINABILITY® Navy and COACH Cerulean; on dark TRAINABILITY® white and
   COACH Sky. The badge stays as it is. Always ®, never ™. */

export const LETTERING = {
  trainability: "M 18.84 -24.35 L 18.84 -19.59 L 12.38 -19.59 L 12.38 0 L 6.45 0 L 6.45 -19.59 L 0 -19.59 L 0 -24.35ZM 39.09 0 L 34.03 -9.19 L 32.61 -9.19 L 32.61 0 L 26.67 0 L 26.67 -24.35 L 36.63 -24.35 Q 39.51 -24.35 41.54 -23.34 Q 43.57 -22.33 44.57 -20.58 Q 45.58 -18.83 45.58 -16.68 Q 45.58 -14.25 44.21 -12.34 Q 42.84 -10.44 40.17 -9.64 L 45.79 0ZM 32.61 -13.39 L 36.28 -13.39 Q 37.91 -13.39 38.73 -14.18 Q 39.54 -14.98 39.54 -16.44 Q 39.54 -17.82 38.73 -18.62 Q 37.91 -19.42 36.28 -19.42 L 32.61 -19.42ZM 69.3 -4.3 L 60.22 -4.3 L 58.76 0 L 52.55 0 L 61.36 -24.35 L 68.23 -24.35 L 77.04 0 L 70.76 0ZM 67.78 -8.88 L 64.76 -17.79 L 61.78 -8.88ZM 90.5 -24.35 L 90.5 0 L 84.57 0 L 84.57 -24.35ZM 121.44 0 L 115.51 0 L 105.59 -15.02 L 105.59 0 L 99.65 0 L 99.65 -24.35 L 105.59 -24.35 L 115.51 -9.26 L 115.51 -24.35 L 121.44 -24.35ZM 145.75 -4.3 L 136.66 -4.3 L 135.21 0 L 129 0 L 137.81 -24.35 L 144.68 -24.35 L 153.49 0 L 147.21 0ZM 144.23 -8.88 L 141.21 -17.79 L 138.22 -8.88ZM 180.44 -6.62 Q 180.44 -3.57 178.3 -1.78 Q 176.17 0 172.36 0 L 161.01 0 L 161.01 -24.35 L 171.97 -24.35 Q 175.69 -24.35 177.78 -22.65 Q 179.88 -20.95 179.88 -18.03 Q 179.88 -15.88 178.76 -14.46 Q 177.63 -13.04 175.76 -12.48 Q 177.87 -12.03 179.15 -10.38 Q 180.44 -8.74 180.44 -6.62ZM 166.94 -14.5 L 170.83 -14.5 Q 172.29 -14.5 173.07 -15.14 Q 173.85 -15.78 173.85 -17.03 Q 173.85 -18.28 173.07 -18.93 Q 172.29 -19.59 170.83 -19.59 L 166.94 -19.59ZM 174.44 -7.42 Q 174.44 -8.7 173.59 -9.43 Q 172.74 -10.16 171.25 -10.16 L 166.94 -10.16 L 166.94 -4.78 L 171.32 -4.78 Q 172.81 -4.78 173.62 -5.46 Q 174.44 -6.14 174.44 -7.42ZM 194.66 -24.35 L 194.66 0 L 188.73 0 L 188.73 -24.35ZM 209.75 -4.57 L 217.52 -4.57 L 217.52 0 L 203.82 0 L 203.82 -24.35 L 209.75 -24.35ZM 231.15 -24.35 L 231.15 0 L 225.22 0 L 225.22 -24.35ZM 257.82 -24.35 L 257.82 -19.59 L 251.37 -19.59 L 251.37 0 L 245.44 0 L 245.44 -19.59 L 238.99 -19.59 L 238.99 -24.35ZM 286.54 -24.35 L 278.11 -8.04 L 278.11 0 L 272.18 0 L 272.18 -8.04 L 263.75 -24.35 L 270.48 -24.35 L 275.2 -14.15 L 279.88 -24.35ZM 308.08 -17.24 Q 308.08 -15.08 307.13 -13.37 Q 306.17 -11.65 304.46 -10.7 Q 302.74 -9.74 300.56 -9.74 Q 298.37 -9.74 296.65 -10.7 Q 294.94 -11.65 293.97 -13.37 Q 292.99 -15.08 292.99 -17.24 Q 292.99 -19.42 293.97 -21.12 Q 294.94 -22.82 296.65 -23.77 Q 298.37 -24.73 300.56 -24.73 Q 302.74 -24.73 304.46 -23.77 Q 306.17 -22.82 307.13 -21.12 Q 308.08 -19.42 308.08 -17.24ZM 306.04 -17.24 Q 306.04 -19.73 304.54 -21.26 Q 303.05 -22.79 300.56 -22.79 Q 298.06 -22.79 296.57 -21.26 Q 295.08 -19.73 295.08 -17.24 Q 295.08 -14.74 296.57 -13.21 Q 298.06 -11.69 300.56 -11.69 Q 303.05 -11.69 304.54 -13.21 Q 306.04 -14.74 306.04 -17.24ZM 302.57 -16.51 L 304.34 -13.66 L 301.49 -13.66 L 300.1 -16.23 L 299.9 -16.23 L 299.9 -13.66 L 297.4 -13.66 L 297.4 -21.02 L 301.25 -21.02 Q 302.46 -21.02 303.19 -20.36 Q 303.92 -19.7 303.92 -18.62 Q 303.92 -17.89 303.56 -17.34 Q 303.19 -16.78 302.57 -16.51ZM 299.86 -17.93 L 300.83 -17.93 Q 301.39 -17.93 301.39 -18.45 Q 301.39 -18.93 300.83 -18.93 L 299.86 -18.93Z",
  coach: "M 39.95 -80.34 Q 54.09 -80.34 64.17 -72.87 Q 74.24 -65.41 77.63 -52.5 L 56.36 -52.5 Q 53.98 -57.48 49.62 -60.09 Q 45.27 -62.69 39.72 -62.69 Q 30.78 -62.69 25.24 -56.47 Q 19.69 -50.24 19.69 -39.83 Q 19.69 -29.42 25.24 -23.2 Q 30.78 -16.97 39.72 -16.97 Q 45.27 -16.97 49.62 -19.58 Q 53.98 -22.18 56.36 -27.16 L 77.63 -27.16 Q 74.24 -14.26 64.17 -6.84 Q 54.09 0.57 39.95 0.57 Q 28.41 0.57 19.3 -4.58 Q 10.19 -9.73 5.1 -18.9 Q 0 -28.06 0 -39.83 Q 0 -51.6 5.1 -60.82 Q 10.19 -70.04 19.3 -75.19 Q 28.41 -80.34 39.95 -80.34ZM 86.23 -39.94 Q 86.23 -51.6 91.72 -60.88 Q 97.21 -70.16 106.54 -75.36 Q 115.88 -80.57 127.08 -80.57 Q 138.29 -80.57 147.62 -75.36 Q 156.96 -70.16 162.33 -60.88 Q 167.71 -51.6 167.71 -39.94 Q 167.71 -28.29 162.28 -18.95 Q 156.84 -9.62 147.56 -4.41 Q 138.29 0.79 127.08 0.79 Q 115.88 0.79 106.54 -4.41 Q 97.21 -9.62 91.72 -18.95 Q 86.23 -28.29 86.23 -39.94ZM 148.02 -39.94 Q 148.02 -50.47 142.3 -56.75 Q 136.59 -63.03 127.08 -63.03 Q 117.46 -63.03 111.75 -56.8 Q 106.04 -50.58 106.04 -39.94 Q 106.04 -29.42 111.75 -23.14 Q 117.46 -16.86 127.08 -16.86 Q 136.59 -16.86 142.3 -23.2 Q 148.02 -29.53 148.02 -39.94ZM 227.91 -14.03 L 198.26 -14.03 L 193.51 0 L 173.25 0 L 201.99 -79.44 L 224.4 -79.44 L 253.14 0 L 232.66 0ZM 222.93 -28.97 L 213.08 -58.05 L 203.35 -28.97ZM 298.52 -80.34 Q 312.67 -80.34 322.74 -72.87 Q 332.81 -65.41 336.2 -52.5 L 314.93 -52.5 Q 312.55 -57.48 308.2 -60.09 Q 303.84 -62.69 298.29 -62.69 Q 289.35 -62.69 283.81 -56.47 Q 278.26 -50.24 278.26 -39.83 Q 278.26 -29.42 283.81 -23.2 Q 289.35 -16.97 298.29 -16.97 Q 303.84 -16.97 308.2 -19.58 Q 312.55 -22.18 314.93 -27.16 L 336.2 -27.16 Q 332.81 -14.26 322.74 -6.84 Q 312.67 0.57 298.52 0.57 Q 286.98 0.57 277.87 -4.58 Q 268.76 -9.73 263.67 -18.9 Q 258.57 -28.06 258.57 -39.83 Q 258.57 -51.6 263.67 -60.82 Q 268.76 -70.04 277.87 -75.19 Q 286.98 -80.34 298.52 -80.34ZM 416.89 -79.44 L 416.89 0 L 397.54 0 L 397.54 -32.7 L 367.43 -32.7 L 367.43 0 L 348.08 0 L 348.08 -79.44 L 367.43 -79.44 L 367.43 -48.32 L 397.54 -48.32 L 397.54 -79.44Z",
};

/* The badge's size in the layouts' space, and the hexagon's own edges in it
   (the kit's badge has a little room round the hexagon). */
export const BADGE = { width: 242.67, height: 240 };

export const LAYOUTS = {
  /* The badge, with TRAINABILITY® over COACH beside it: both lines from the
     same left edge, the pair centred on the badge's height (Studio's
     horizontal-trainability-studio: TRAINABILITY® 25 high, COACH 86, 21.5
     between them, 36 from the hexagon). */
  "horizontal-trainability-coach": {
    box: [8, 2, 715, 236],
    runs: [["trainability", 268, 78.84, 1.035], ["coach", 268, 186.36, 1.0826]],
  },
  /* TRAINABILITY® COACH in one line at one size, centred on the badge's
     middle, a space apart (Studio's row-trainability-studio, its sign-in;
     Glenn there, 17 Nov 2026: "write out trainability wordmark and studio
     (no 3) in one row, then center it"). Capitals 62.9 high, as Studio's. */
  "row-trainability-coach": {
    box: [8, 2, 1430, 236],
    runs: [["trainability", 268, 151.45, 2.583], ["coach", 1103.8, 151.45, 0.7918]],
  },
  /* The kit's own stacked lockup, the badge over TRAINABILITY® over COACH:
     kept only for a place with no width for the others. */
  "stacked-trainability-coach": {
    box: [-68, 0, 375.5, 406],
    runs: [["trainability", -15.84, 305.73, 0.8889], ["coach", -65.36, 402.89, 0.8889]],
  },
};

export const LOCKUP_COLORS = {
  light: { trainability: "#172A3A", coach: "#007BA7" },
  dark: { trainability: "#FFFFFF", coach: "#4FA8DC" },
};

/**
 * The lockup as an SVG string, for what is not React (an email, the printed
 * manual). `mark` is the badge's URL or data URI (the light badge on a light
 * ground, the dark one on dark); `ground` "light" or "dark".
 */
export function lockupSvg({ layout = "horizontal-trainability-coach", ground = "light", mark, title = "Trainability Coach" }) {
  const { box, runs } = LAYOUTS[layout];
  const color = LOCKUP_COLORS[ground];
  const paths = runs.map(([run, x, y, k]) =>
    `<path transform="translate(${x} ${y}) scale(${k})" d="${LETTERING[run]}" fill="${color[run]}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" role="img" aria-label="${title}">`
    + `<image href="${mark}" x="0" y="0" width="${BADGE.width}" height="${BADGE.height}"/>${paths}</svg>`;
}
