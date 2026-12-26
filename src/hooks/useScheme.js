import { useEffect, useState } from "react";

/**
 * Light or dark as the page is now (data-scheme, src/lib/look.js): the
 * device's, or the one chosen under Accessibility. For pictures that come in
 * a light and a dark version, which a <picture>'s media query can only match
 * to the device.
 */
export function useScheme({ black = false } = {}) {
  /* With black, "black" under the Black theme (data-tone), for the header's silver badge. */
  const read = () => {
    if (typeof document === "undefined") return "light";
    const d = document.documentElement.dataset;
    return black && d.tone === "black" ? "black" : d.scheme === "dark" ? "dark" : "light";
  };
  const [scheme, setScheme] = useState(read);
  useEffect(() => {
    const watch = new MutationObserver(() => setScheme(read()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-scheme", "data-tone"] });
    return () => watch.disconnect();
  }, []);
  return scheme;
}
