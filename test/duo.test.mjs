/* The iPhone Duo (lib/duo.js; Studio's lib/desk-fits.js and constants.js): known by its outer screen's 466 x 678,
   which screen by the window; and the media queries index.css writes out kept the same as the ones the tab bar reads. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SIDE_RAIL, DUO_OUTER, DUO_INNER_SIDE, DUO_INNER_UPRIGHT, isDuo, duoOpen, duoOuter } from "../src/lib/duo.js";

function screenAs({ screen, win, coarse = true }) {
  globalThis.window = {
    screen: { width: screen[0], height: screen[1] },
    innerWidth: win[0], innerHeight: win[1],
    matchMedia: (q) => ({ matches: q === "(pointer: coarse)" ? coarse : false }),
  };
}

test("the Duo is its outer screen's size, open or shut, and the window says which screen", () => {
  screenAs({ screen: [466, 678], win: [382, 640] });
  assert.equal(isDuo(), true); assert.equal(duoOuter(), true); assert.equal(duoOpen(), false);
  screenAs({ screen: [466, 678], win: [669, 951] });
  assert.equal(duoOpen(), true); assert.equal(duoOuter(), false);
  screenAs({ screen: [678, 466], win: [951, 543] });
  assert.equal(duoOpen(), true);
  screenAs({ screen: [390, 844], win: [390, 844] });
  assert.equal(isDuo(), false);
  screenAs({ screen: [466, 678], win: [466, 678], coarse: false });
  assert.equal(isDuo(), false, "a computer's window that size is not a Duo");
  delete globalThis.window;
});

test("index.css carries the same queries as lib/duo.js", () => {
  const css = fs.readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  for (const [name, q] of Object.entries({ SIDE_RAIL, DUO_OUTER, DUO_INNER_SIDE, DUO_INNER_UPRIGHT })) {
    assert.ok(css.includes(q), `${name} is in index.css as written in lib/duo.js`);
  }
  assert.ok(!css.includes("@media (orientation: landscape) and (max-height: 500px) {"), "the old phone-only rail query is gone");
  const nav = fs.readFileSync(new URL("../src/chrome/BottomNav.jsx", import.meta.url), "utf8");
  assert.match(nav, /import \{ SIDE_RAIL \} from "\.\.\/lib\/duo"/);
});

test("on the Duo, /me is pinned to the screen like the app, so the clock's patch stays on the clock", () => {
  const css = fs.readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  /* Since 1.0.354 /me wears the app's frame (.cx-app-shell), so the shell's pinning covers it; no rules of its own. */
  assert.match(css, /html\.cx-duo-sb:has\(\.cx-app-shell\) body \{ height: 100%; overflow: hidden;/);
  assert.doesNotMatch(css, /\.cx-me[ {>]/, "no /me-only page rules left");
  /* 1.0.355: with the page pinned, the column itself scrolls at every width, or the Duo shut (under 640px) can't move. */
  assert.match(css, /html\.cx-duo-sb \.cx-app-scroll \{ flex: 1; min-height: 0; overflow-y: auto;/);
});

test("the clock's patch shows only while the page reaches under the status bar", () => {
  const css = fs.readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  assert.match(css, /html\.cx-duo-sb:not\(\.cx-duo-under\) \.cx-duo-clock \{ display: none !important; \}/);
  const js = fs.readFileSync(new URL("../src/lib/duo-status.js", import.meta.url), "utf8");
  assert.match(js, /height:env\(safe-area-inset-top, 0px\)/);
  assert.match(js, /classList\.toggle\("cx-duo-under", inset > 0\)/);
});
