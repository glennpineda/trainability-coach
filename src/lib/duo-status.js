/*
 * The iPhone Duo's status bar, Studio's (its lib/duo-status.js; Glenn on his Duo, 18 and 20 Dec 2026). With the status
 * bar kept above the page (`default`, index.html), a Home Screen app on the Duo keeps an empty band across the top
 * after it is turned upright and back on its side, which the page can't draw into (a WebKit fault others report). On
 * the Duo only, the app draws under the status bar instead (`black-translucent`, which iOS reads when the app is added
 * to the Home Screen, so it is set here before that: remove the app and add it again after this change), and keeps
 * clear of it: the header already pads by the top inset. iOS then draws the clock and wifi in white, so they sit on a
 * small black patch traced from iOS's own pill round them (index.css, .cx-duo-clock). Every other device keeps
 * `default`.
 */
import { isDuo } from "./duo";

if (typeof window !== "undefined" && isDuo()) {
  const tag = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (tag) tag.setAttribute("content", "black-translucent");
  document.documentElement.classList.add("cx-duo-sb");
  const put = () => {
    if (document.querySelector(".cx-duo-clock")) return;
    const patch = document.createElement("div");
    patch.className = "cx-duo-clock";
    patch.setAttribute("aria-hidden", "true");
    document.body.appendChild(patch);
  };
  if (document.body) put(); else window.addEventListener("DOMContentLoaded", put, { once: true });
}
