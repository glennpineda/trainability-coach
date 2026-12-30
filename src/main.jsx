import React from "react";
import { createRoot } from "react-dom/client";
/* Before anything renders: the browser's install offer fires once, early, and
   is gone for anybody who starts listening later. See lib/install.js. */
import "./lib/install";
/* The iPhone Duo (Studio's): its status bar, and ?screen to see what a screen says. */
import "./lib/duo-status";
import "./lib/screen-readout";
import App from "./App";
import { MePage } from "./me/MePage";
import { LinkDone } from "./auth/LinkDone";
import { OuraLinkPage } from "./oura/OuraLinkPage";
import { StudioGone } from "./me/StudioGone";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {/* A client's own page (me/MePage.jsx): its own sign-in, never the trainer's. */}
    {/^\/me\/?$/.test(window.location.pathname) ? <MePage />
      /* A hand-over from Studio's member page that didn't work (me/StudioGone.jsx). */
      : /^\/me\/studio\/?$/.test(window.location.pathname) ? <StudioGone />
      /* Back from Studio's Link Coach page (auth/LinkDone.jsx). */
      : window.location.pathname === "/link/done" ? <LinkDone />
      /* A link a trainer sent to connect an Oura ring (oura/OuraLinkPage.jsx). */
      : window.location.pathname === "/oura" ? <OuraLinkPage />
      : <App />}
  </React.StrictMode>
);
