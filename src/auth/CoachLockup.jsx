import React from "react";
import badgeLight from "../assets/coach-badge-light.svg";
import badgeDark from "../assets/coach-badge-dark.svg";
import { BADGE, LAYOUTS, LETTERING, LOCKUP_COLORS } from "../lockups";
import { useScheme } from "../hooks/useScheme";

/* The badge and TRAINABILITY® COACH, drawn from src/lockups.js (Studio's
   StudioLockupArt): `layout` is "horizontal-trainability-coach" (TRAINABILITY®
   over COACH beside the badge), "row-trainability-coach" (one line, the
   sign-in) or "stacked-trainability-coach" (the kit's stacked one). Its
   colours follow the page, light or dark as it is (useScheme), which may be
   chosen rather than the device's. Size it with a height and width "auto". */
export function CoachLockup({ layout = "horizontal-trainability-coach", className = "", style, label = "Trainability Coach" }) {
  const scheme = useScheme() === "dark" ? "dark" : "light";
  const { box, runs } = LAYOUTS[layout];
  const color = LOCKUP_COLORS[scheme];
  return (
    <svg viewBox={box.join(" ")} className={className} style={style} role={label ? "img" : undefined}
      aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      <image href={scheme === "dark" ? badgeDark : badgeLight} x="0" y="0" width={BADGE.width} height={BADGE.height} />
      {runs.map(([run, x, y, k]) => (
        <path key={run} transform={`translate(${x} ${y}) scale(${k})`} d={LETTERING[run]} fill={color[run]} />
      ))}
    </svg>
  );
}
