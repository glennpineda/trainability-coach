import React from "react";

/* Coach IQ's own mark: a lightbulb with a dumbbell for its filament, strength and the idea in one
   (Glenn, 29 Dec 2026: "a combination of a bicep flex and light bulb … Go with the dumbbell filament").
   Drawn on lucide's grid (24, round 2 px strokes) so it sits beside lucide's icons and takes the same props;
   the bulb is lucide's Lightbulb. */
export function CoachIQIcon({ size = 24, strokeWidth = 2, className = "", ...rest }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={`lucide lucide-coach-iq ${className}`.trim()} {...rest}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M9.5 9h5" />
      <path d="M9.5 7.5v3" />
      <path d="M14.5 7.5v3" />
    </svg>
  );
}
