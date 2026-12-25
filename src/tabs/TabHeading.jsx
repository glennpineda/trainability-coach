import React from "react";

/* A screen's name at its top, as Studio sets them since its calm look (14 Nov
   2026): sentence case, never capitals, Roboto medium at 24px (its iw-display
   text-2xl). */
export function TabHeading({ children }) {
  return <h1 className="cx-display text-2xl pt-6 pb-4">{children}</h1>;
}
