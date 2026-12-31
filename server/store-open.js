import { getSetting, setSetting } from "./settings.js";

/*
 * The Program Store's switch (Glenn, 31 Dec 2026: "let's put the program store behind a master switch, allow trainers
 * to add their programs to it for when it is enabled (when I open it), but program store is not visible anywhere
 * publicly"). Closed until the Primary Master opens it, on Settings › Program Store. Closed, trainers still write
 * listings, send them for review and are approved; nothing of the store is shown to clients or anybody not signed in
 * (its pictures included). Kept as the installation's setting `store_open` with who turned it and when.
 */
export async function storeOpen() {
  return (await getSetting("store_open")) === "on";
}

export async function setStoreOpen(on, user) {
  await setSetting("store_open", on ? "on" : "off");
  await setSetting("store_open_by", JSON.stringify({ id: user?.id || "", name: user?.name || "", at: new Date().toISOString(), on: !!on }));
}

export async function storeOpenedBy() {
  try { return JSON.parse((await getSetting("store_open_by")) || "null"); } catch { return null; }
}
