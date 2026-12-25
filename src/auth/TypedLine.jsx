import React, { useEffect, useState } from "react";

/**
 * The sign-in headline's first line, typed, as Studio's (its
 * src/auth/TypedLine.jsx; Glenn there, 17 Nov 2026: "type a sentence, short
 * pause, slowly 'untype' the letters, then the second sentence ... After the
 * last sentence, lets pause a little longer"). Each line is typed, held, taken
 * back a letter at a time and the next typed; the last is held longer, then it
 * starts again. What every line starts with ("Your ") stays put. Once the last
 * line is typed it pours into Cerulean from the top down, on through the line
 * under it ("All in one place.") in deep blue, is held, drains back up the same
 * way, and only then is taken back (.cx-typed-wet, index.css). One line tall
 * throughout, so nothing under it moves. A screen reader hears the last line
 * alone; with motion reduced (data-still: Accessibility's Motion, or the
 * device's) the last line simply stands and nothing pours.
 *
 * Coach's lines (Glenn, 25 Dec 2026: Glenn picks the final lines).
 */
export const TYPED_LINES = ["Your clients.", "Your programs.", "Your progress.", "Your training."];
export const TYPE_MS = 75;        // a letter typed
export const UNTYPE_MS = 60;      // a letter taken back
export const HOLD_MS = 1300;      // a line held, typed out
export const LAST_HOLD_MS = 4500; // the last line held, before it all starts again
export const START_MS = 400;      // before the first letter
export const FLOOD_AFTER_MS = 600; // the last line typed, then this, then it pours
export const POUR_MS = 1000;       // the fall over both lines, and the drain back

/** What every line starts with, to the last space: "Your " for these. */
export function sharedStart(lines) {
  let n = 0;
  while (lines.every(l => l[n] !== undefined && l[n] === lines[0][n])) n += 1;
  const cut = lines[0].slice(0, n).lastIndexOf(" ");
  return cut < 0 ? "" : lines[0].slice(0, cut + 1);
}

/* Held still: Coach's own answer (data-still on <html>, src/lib/look.js). */
function useStill() {
  const read = () => typeof document !== "undefined" && document.documentElement.hasAttribute("data-still");
  const [still, setStill] = useState(read);
  useEffect(() => {
    const watch = new MutationObserver(() => setStill(read()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-still"] });
    return () => watch.disconnect();
  }, []);
  return still;
}

export function TypedLine({ lines = TYPED_LINES, under = "", className = "", style, underStyle }) {
  const still = useStill();
  const last = lines[lines.length - 1];
  const keep = sharedStart(lines).length;
  const [shown, setShown] = useState(still ? last : last.slice(0, keep));
  const [wet, setWet] = useState(""); // "" | "pour" | "drain"

  useEffect(() => {
    if (still) { setShown(last); setWet(""); return undefined; }
    let line = 0, n = keep, backing = false, timer = null, pour = null;
    const step = () => {
      const text = lines[line];
      if (!backing) {
        if (n < text.length) { n += 1; setShown(text.slice(0, n)); timer = setTimeout(step, TYPE_MS); return; }
        backing = true;
        if (line !== lines.length - 1) { timer = setTimeout(step, HOLD_MS); return; }
        pour = setTimeout(() => setWet("pour"), FLOOD_AFTER_MS);
        timer = setTimeout(() => {
          setWet("drain");
          timer = setTimeout(() => { setWet(""); step(); }, POUR_MS + 150);
        }, LAST_HOLD_MS);
        return;
      }
      if (n > keep) { n -= 1; setShown(text.slice(0, n)); timer = setTimeout(step, UNTYPE_MS); return; }
      backing = false; line = (line + 1) % lines.length;
      timer = setTimeout(step, TYPE_MS * 3);
    };
    setShown(lines[0].slice(0, keep)); setWet("");
    timer = setTimeout(step, START_MS);
    return () => { clearTimeout(timer); clearTimeout(pour); };
  }, [still, lines, last, keep]);

  const wetClass = wet ? `cx-typed-wet${wet === "drain" ? " cx-typed-drain" : ""}` : undefined;
  return (
    <>
      <span className={`block ${className}`} style={{ ...style, whiteSpace: "nowrap" }} aria-label={last} role="text">
        <span aria-hidden="true">
          <span className={wetClass} style={{ "--typed-base": style?.color || "currentColor", "--typed-at": "0s", "--typed-back": ".5s" }}>{shown || "\u200b"}</span>
          {!still && <span className="cx-typed-caret" />}
        </span>
      </span>
      {under && (
        <span className="block" style={{ ...underStyle, whiteSpace: "nowrap" }}>
          <span className={wetClass} style={{ "--typed-base": underStyle?.color || "var(--ink)", "--typed-wet": "var(--pour-deep)", "--typed-at": ".5s", "--typed-back": "0s" }}>{under}</span>
        </span>
      )}
    </>
  );
}
