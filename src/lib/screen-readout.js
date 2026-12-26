/*
 * What this screen tells the browser, over the page, at any address with ?screen on it: Studio's (its
 * lib/screen-readout.js, made for the iPhone Duo, whose sizes aren't published and which has no simulator). So the
 * Duo rules (lib/duo.js) can be checked on a real one. Nothing is sent anywhere; it reads the screen and draws a box,
 * live as the phone turns or folds. Signed in or not, on the app and on /me.
 */
import { SIDE_RAIL, isDuo, duoOuter } from "./duo";

function insets() {
  const el = document.createElement("div");
  el.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.appendChild(el);
  const cs = getComputedStyle(el);
  const r = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(v => Math.round(parseFloat(v) || 0));
  el.remove();
  return r;
}

function lines() {
  const [t, r, b, l] = insets();
  const angle = window.screen?.orientation?.angle ?? window.orientation;
  const seg = window.visualViewport?.segments?.length ?? "none";
  const yes = (v) => (v ? "yes" : "no");
  return [
    ["Window", `${window.innerWidth} × ${window.innerHeight}`],
    ["Screen", `${window.screen?.width} × ${window.screen?.height}`],
    ["Pixel ratio", String(window.devicePixelRatio)],
    ["Safe area", `top ${t} · right ${r} · bottom ${b} · left ${l}`],
    ["Turned", `${angle ?? "?"}°`],
    ["Touch", yes(window.matchMedia?.("(pointer: coarse)").matches)],
    ["Fold segments", String(seg)],
    ["iPhone Duo", isDuo() ? (duoOuter() ? "yes, outer screen" : "yes, inner screen") : "no"],
    ["Home Screen app", yes(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone)],
    ["Side tab bar", yes(window.matchMedia?.(SIDE_RAIL).matches)],
  ];
}

export function showScreenReadout() {
  const box = document.createElement("div");
  box.setAttribute("data-screen-readout", "");
  box.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;"
    + "background:#172A3A;color:#fff;font:14px/1.45 Roboto,system-ui,sans-serif;padding:14px 16px;border-radius:14px;"
    + "box-shadow:0 8px 30px rgba(0,0,0,.45);min-width:260px;max-width:92vw";
  let stop = () => {};
  const draw = () => {
    box.innerHTML = "";
    const h = document.createElement("div");
    h.textContent = "This screen";
    h.style.cssText = "font-weight:500;font-size:16px;margin-bottom:6px";
    box.appendChild(h);
    for (const [k, v] of lines()) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;justify-content:space-between;gap:16px";
      const a = document.createElement("span"); a.textContent = k; a.style.opacity = "0.7";
      const b = document.createElement("span"); b.textContent = v; b.style.fontVariantNumeric = "tabular-nums";
      row.append(a, b);
      box.appendChild(row);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Close";
    close.style.cssText = "margin-top:10px;width:100%;padding:10px;border-radius:10px;border:0;background:#007BA7;color:#fff;font:inherit;font-weight:500";
    close.onclick = () => { box.remove(); stop(); };
    box.appendChild(close);
  };
  const later = () => { draw(); setTimeout(draw, 600); };
  stop = () => {
    window.removeEventListener("resize", later);
    window.removeEventListener("orientationchange", later);
  };
  window.addEventListener("resize", later);
  window.addEventListener("orientationchange", later);
  const put = () => { document.body.appendChild(box); draw(); };
  if (document.body) put(); else window.addEventListener("DOMContentLoaded", put, { once: true });
}

if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("screen")) {
  setTimeout(showScreenReadout, 800);
}
