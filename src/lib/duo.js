/*
 * The iPhone Duo, Studio's way (its lib/desk-fits.js and constants.js; docs/DUO.md there, with the sources). Glenn,
 * 26 Dec 2026: "We might have to do all the updates we did for the iPhone duo screen like we did for Studio here too".
 *
 * Safari on the Duo says only "iPhone", and hides the fold. What it does say: `screen` is the outer screen's
 * 466 × 678 points, open or shut, and no other iPhone is that size; the window is the screen in use, 382–466 wide shut,
 * 669 × 951 open (about 951 × 543 on its side). Studio's figures, measured by others on the device and checked on
 * Glenn's Duo with Studio's `?screen`.
 *
 * The media queries are written out again in src/index.css (plain CSS can't read these); test/duo.test.mjs keeps the
 * two the same.
 */

/* A phone on its side (Studio's PHONE_LANDSCAPE). */
export const PHONE_LANDSCAPE = "(orientation: landscape) and (max-height: 500px)";
/* The Duo shut, upright: its camera bump at the top right, over where the account menu was. */
export const DUO_OUTER = "((pointer: coarse) and (orientation: portrait) and (max-width: 470px) and (min-device-width: 464px) and (max-device-width: 468px) and (min-device-height: 676px) and (max-device-height: 680px))";
/* The Duo open on its side: its camera at the top right too. */
export const DUO_INNER_SIDE = "((pointer: coarse) and (orientation: landscape) and (min-height: 520px) and (min-device-width: 464px) and (max-device-width: 468px) and (min-device-height: 676px) and (max-device-height: 680px))";
/* The Duo open and upright, 669 wide. */
export const DUO_INNER_UPRIGHT = "((pointer: coarse) and (orientation: portrait) and (min-width: 560px) and (min-device-width: 464px) and (max-device-width: 468px) and (min-device-height: 676px) and (max-device-height: 680px))";
/* Where the tab bar is a rail at the bottom right (Studio's SIDE_RAIL): a phone on its side; a touch screen upright
   560–700 wide (the open Duo; no handset is over 440 and an iPad mini is 744); the Duo shut; and a touch screen on its
   side up to 1000 × 700 (the open Duo, 951 × 543). */
export const SIDE_RAIL = `((${PHONE_LANDSCAPE})`
  + " or ((pointer: coarse) and (orientation: portrait) and (min-width: 560px) and (max-width: 700px))"
  + ` or ${DUO_OUTER}`
  + " or ((pointer: coarse) and (orientation: landscape) and (max-width: 1000px) and (max-height: 700px)))";

const DUO_SCREEN = [466, 678];
const touched = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;
export function isDuo() {
  if (!touched()) return false;
  const w = window.screen?.width || 0, h = window.screen?.height || 0;
  return Math.abs(Math.min(w, h) - DUO_SCREEN[0]) <= 2 && Math.abs(Math.max(w, h) - DUO_SCREEN[1]) <= 2;
}
/* Open: the window is the inner screen, its shorter side 520 or more (543 on its side). Shut it is 466 at most. */
const DUO_OPEN_SIDE = 520;
export function duoOpen() {
  return isDuo() && Math.min(window.innerWidth, window.innerHeight) >= DUO_OPEN_SIDE;
}
export function duoOuter() {
  return isDuo() && !duoOpen();
}
