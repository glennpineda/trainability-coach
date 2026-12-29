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
  /* iOS doesn't always draw the app under the status bar (Glenn's Duo, 29 Dec 2026, build 1.0.249: "The bump is still
     there": the status bar was its own black band above the page, so the page began below the clock and the patch,
     21px down the page, sat on the header). The patch is shown only while the page really reaches under the status
     bar, which is when the top inset isn't 0. */
  const under = () => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top, 0px)";
    document.body.appendChild(probe);
    const inset = probe.getBoundingClientRect().height;
    probe.remove();
    document.documentElement.classList.toggle("cx-duo-under", inset > 0);
  };
  const start = () => { put(); under(); window.addEventListener("resize", under); window.addEventListener("orientationchange", () => setTimeout(under, 300)); };
  if (document.body) start(); else window.addEventListener("DOMContentLoaded", start, { once: true });
}
