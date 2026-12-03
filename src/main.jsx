import React from "react";
import { createRoot } from "react-dom/client";
/* Before anything renders: the browser's install offer fires once, early, and
   is gone for anybody who starts listening later. See lib/install.js. */
import "./lib/install";
import App from "./App";
import { MePage } from "./me/MePage";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {/* A client's own page (me/MePage.jsx): its own sign-in, never the trainer's. */}
    {/^\/me\/?$/.test(window.location.pathname) ? <MePage /> : <App />}
  </React.StrictMode>
);
