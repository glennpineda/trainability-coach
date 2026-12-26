import React from "react";

/* Studio's icon-gradient.jsx: a gradient drawn once per page, hidden, which an icon's line takes as its stroke where the
   palette says so (look.css, --icon-stroke; Black's light to dark grey). In the icons' own 24-unit grid
   (userSpaceOnUse) rather than each line's box, so straight lines, whose box has no width, are drawn too. */
export const IconGradient = () => (
  <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
    <defs>
      <linearGradient id="cx-icon-gradient" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
        <stop offset="0" style={{ stopColor: "var(--icon-from, var(--accent))" }} />
        <stop offset="1" style={{ stopColor: "var(--icon-to, var(--accent))" }} />
      </linearGradient>
    </defs>
  </svg>
);
