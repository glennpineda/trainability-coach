import React, { useEffect, useState } from "react";

/**
 * While a screen waits for its first answer (Glenn, 28 Dec 2026, a recording of At a glance taking about five
 * seconds: "can we optimize this or at least show and animation while it's loading? Maybe something that build upon
 * the growing rings animation?"): the intro's growth rings (CoachIntro.jsx) in small, Studio's hexagon opening out
 * from a solid one again and again, in the drifting hexagons' four tones, so it sits in every theme. Shown only after
 * a quarter of a second, so a quick answer never flashes it. With motion reduced, the rings stand still.
 */
const HEX = "M144.5 13.9L203.6 44.2A53.8 53.8 0 0 1 232.9 92.1L232.9 147.9A53.8 53.8 0 0 1 203.6 195.8L144.5 226.1A53.8 53.8 0 0 1 95.5 226.1L36.4 195.8A53.8 53.8 0 0 1 7.1 147.9L7.1 92.1A53.8 53.8 0 0 1 36.4 44.2L95.5 13.9A53.8 53.8 0 0 1 144.5 13.9Z";
const RINGS = 4;

export function LoadingRings({ words = "Loading", size = 132, fill = false }) {
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShown(true), 250); return () => clearTimeout(t); }, []);
  return (
    <div role="status" aria-live="polite" className={`cx-loading-rings${fill ? " cx-loading-fill" : ""}`} data-loading-rings="" style={{ opacity: shown ? 1 : 0 }}>
      <svg viewBox="0 0 240 240" width={size} height={size} aria-hidden="true">
        {Array.from({ length: RINGS }, (_, i) => (
          <path key={i} d={HEX} className="cx-loading-ring" style={{ fill: `var(--hex-${i + 1}, var(--accent))`, animationDelay: `${(i * 2.4) / RINGS}s`, "--still-scale": 0.45 + i * 0.17, "--still-alpha": 0.32 - i * 0.07 }} />
        ))}
        <path d={HEX} className="cx-loading-core" />
      </svg>
      <span className="text-sm" style={{ color: "var(--iron)" }}>{words}</span>
    </div>
  );
}
