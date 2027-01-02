import React, { useCallback, useEffect, useRef, useState } from "react";
import { scrollPageTo } from "./lib/scroll";
import { House, Users, ClipboardList, MessageCircle, FoldHorizontal, UnfoldHorizontal } from "lucide-react";
import { SettingsTab } from "./tabs/SettingsTab";
import { usePush } from "./hooks/usePush";
import { Header } from "./chrome/Header";
import { DriftingHexes } from "./chrome/DriftingHexes";
import { HexBackdrop } from "./auth/HexBackdrop";
import { BottomNav } from "./chrome/BottomNav";
import { HomeTab } from "./tabs/HomeTab";
import { ComingSoonTab } from "./tabs/ComingSoonTab";
import { ClientsTab } from "./tabs/ClientsTab";
import { EquipmentTab } from "./tabs/EquipmentTab";
import { ExercisesTab } from "./tabs/ExercisesTab";
import { ReviewTab } from "./tabs/ReviewTab";
import { InstallationTab } from "./tabs/InstallationTab";
import { ProgramsTab } from "./tabs/ProgramsTab";
import { MessagesTab } from "./tabs/MessagesTab";
import { PasskeyAsk } from "./chrome/Passkeys";
import { IconGradient } from "./chrome/IconGradient";
import { apiRequest } from "./lib/api";
import { useClients } from "./hooks/useClients";
import { useBilly } from "./hooks/useBilly";
import { SECTIONS } from "./tabs/sections";
import { usePoll } from "./hooks/usePoll";
import { useUnits } from "./hooks/useUnits";
import { LiveWorkout } from "./programs/LiveWorkout";

const TABS = [
  /* Studio's name for its first tab (Glenn, 25 Dec 2026: "At a glance heading"). */
  { id: "home", label: "At a glance", icon: House },
  { id: "clients", label: "Clients", icon: Users },
  { id: "programs", label: "Programs", icon: ClipboardList },
  { id: "messages", label: "Messages", icon: MessageCircle },
];
/* Pages with no button on the bar, opened from elsewhere: Settings, and for the
   Primary Master Review Coach IQ and Installation, from the account menu; My
   equipment and My exercises from Settings. */
/* No Messages for a Coach account: clients read them on Trainability's own
   page, which it has no part in until linked (Run 1, U-10). */
/* Messages is for a linked account's clients, and Billy's row is first in it (Glenn, 25 Dec 2026), so an account not
   linked has it too where Billy is here. */
/* Messages for everybody since their clients kept in Coach read them on /me (review phase 6). */
/* A personal account (someone who trains themselves; Glenn, 2 Jan 2027: "Yes, trainers and personal accounts") has no
   clients: At a glance, Programs and Messages (Billy's row). */
const tabsFor = (user) => (user?.kind === "personal" ? TABS.filter(t => t.id !== "clients") : TABS);
const PAGES = ["settings", "equipment", "exercises", "review", "installation"];
const PRIMARY_PAGES = ["review", "installation"];
const KEY = "coach-tab";

/* As Studio decides it (its isPrimaryMaster); the server checks again. */
const isPrimaryMaster = (user) => !!user?.isPrimary && user?.role === "master";

/* Signed in: the header, the tab on screen, and the bar along the bottom.
   The tab is remembered for this browser tab only, so a reload stays put.
   The client list is held here, so Home can count it and the Clients tab
   opens on it without waiting, and asked for again on a change of tab
   so it never sits stale, but not more than every 30 seconds: it was asked
   for on every tap of the bar (Run 1, O-13). */
export function Shell({ user, onLogout, onSignedOut, chooseLook, chooseWide, onUser }) {
  const [liveUnits] = useUnits();
  const [tab, setTab] = useState(() => {
    /* Only a page this person may open: Review and Installation are the
       Primary Master's, and somebody else signing in on the same tab was
       left on an empty page (Run 1, B-3). */
    const mayOpen = (t) => tabsFor(user, true).some(x => x.id === t) || (PAGES.includes(t) && (!PRIMARY_PAGES.includes(t) || isPrimaryMaster(user)));
    try { const t = sessionStorage.getItem(KEY); return mayOpen(t) ? t : "home"; } catch { return "home"; }
  });
  useEffect(() => { try { sessionStorage.setItem(KEY, tab); } catch { /* not kept */ } }, [tab]);
  const clients = useClients(onSignedOut);
  /* A personal account's programs are its own record's (the hidden "You", server/index.js /self): made on arrival, as
     At a glance makes it, so Programs has it even opened first. */
  useEffect(() => {
    if (user.kind !== "personal") return;
    apiRequest("GET", "/self").then(() => clients.refresh()).catch(() => {});
  }, [user.kind, user.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const { refresh } = clients;
  /* When each was last asked for on a change of tab. */
  const asked = useRef({ clients: 0, unread: 0 });
  const due = (what) => {
    if (Date.now() - asked.current[what] < 30 * 1000) return false;
    asked.current[what] = Date.now();
    return true;
  };
  useEffect(() => { if (due("clients")) refresh(); }, [tab, refresh]);
  const billy = useBilly(onSignedOut, clients.clients || []);
  /* Messages from clients not yet read, on the Messages button (Studio's
     count on a tab), asked on a change of tab (at most every 30 seconds) and
     every minute. Not on opening Messages, which asks for them itself and
     says the count (onUnread): it was asked twice (O-13). */
  const [unread, setUnread] = useState(0);
  const askUnread = useCallback(() => apiRequest("GET", "/messages").then(d => setUnread(d.unread || 0)).catch(() => {}), []);
  useEffect(() => { if (tab !== "messages" && due("unread")) askUnread(); }, [tab, askUnread]);
  /* Every minute while Coach is in sight (hooks/usePoll.js; Run 1, O-4). */
  usePoll(askUnread, 60 * 1000);
  const open = (id) => { setTab(id); scrollPageTo({ top: 0 }); };
  /* Notifications for this device (hooks/usePush.js), read once: the account menu's list and Settings' line. */
  const pushing = usePush(user.id);
  /* Payouts, opened on Settings on coming back from Stripe's form (?payouts=return or refresh) and once after signing
     up; the account menu opened it before Settings was a page (27 Dec 2026). */
  const [settingsStart, setSettingsStart] = useState(() => {
    try {
      const back = new URLSearchParams(window.location.search).get("payouts");
      if (back === "return" || back === "refresh") return { payouts: { back } };
      if (sessionStorage.getItem("coach-payouts-welcome")) return { payouts: { welcome: true } };
    } catch { /* nothing to open */ }
    return null;
  });
  useEffect(() => {
    if (!settingsStart) return;
    try {
      sessionStorage.removeItem("coach-payouts-welcome");
      const url = new URL(window.location.href);
      if (url.searchParams.has("payouts")) { url.searchParams.delete("payouts"); window.history.replaceState(null, "", url.pathname + url.search + url.hash); }
    } catch { /* the address stays as it was */ }
    setTab("settings");
  }, []);
  /* A notification tapped (public/push-sw.js): its address says where, such
     as /?open=messages&client=… for a client's message. Opened from scratch
     the address is the page's own, read once and tidied away; with Coach
     already open, the worker says it in a message instead. The Messages tab
     is started again so it opens on that conversation. */
  const [opened, setOpened] = useState(0);
  const goTo = useCallback((href) => {
    let at;
    try { at = new URL(href, window.location.origin); } catch { return; }
    const where = at.searchParams.get("open");
    /* A library answer (Glenn, 30 Dec 2026): My exercises, where it says what happened. */
    if (where === "exercises") { open("exercises"); return; }
    if (where !== "messages") return;
    const client = at.searchParams.get("client");
    try { client ? sessionStorage.setItem("coach-thread", client) : sessionStorage.removeItem("coach-thread"); } catch { /* not kept */ }
    setOpened(n => n + 1);
    open("messages");
  }, []);
  /* A program sent from its page (Run 1, U-8): its client's conversation
     opened, with the program waiting in the composer (MessagesTab). */
  const sendProgram = useCallback((clientId, program) => {
    try {
      sessionStorage.setItem("coach-thread", clientId);
      sessionStorage.setItem("coach-attach-program", JSON.stringify({ clientId, id: program.id, name: program.name }));
    } catch { /* not kept */ }
    setOpened(n => n + 1);
    open("messages");
  }, []);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("open")) {
      goTo(window.location.href);
      window.history.replaceState(null, "", "/");
    }
    /* A path from the trainer's summary (server/trainer-summary.js; Studio's Coach card opens COACH_ORIGIN + its url):
       /messages, /clients/<id>, or /clients with a list (?noprogram=1, ?habits=slipping and the rest). Read once, through
       sign-in if need be (the address waits on the sign-in page), and tidied away. */
    const path = window.location.pathname.replace(/\/+$/, "");
    const one = /^\/clients\/([^/]+)$/.exec(path);
    if (path === "/messages" || path === "/clients" || one) {
      const q = new URLSearchParams(window.location.search);
      window.history.replaceState(null, "", "/");
      if (path === "/messages") { try { sessionStorage.removeItem("coach-thread"); } catch { /* not kept */ } setOpened(n => n + 1); open("messages"); }
      else if (one) { try { sessionStorage.setItem("coach-client", decodeURIComponent(one[1])); } catch { /* not kept */ } open("clients"); }
      else {
        const key = ["asks", "ended", "ending", "noprogram"].find(k => q.get(k) === "1") || (q.get("habits") === "slipping" ? "habits" : null);
        try { key ? sessionStorage.setItem("coach-clients-show", key) : sessionStorage.removeItem("coach-clients-show"); } catch { /* not kept */ }
        open("clients");
      }
    }
    const heard = (e) => { if (e.data?.type === "push-open") goTo(e.data.url); };
    navigator.serviceWorker?.addEventListener("message", heard);
    return () => navigator.serviceWorker?.removeEventListener("message", heard);
  }, [goTo]);
  /* From Today: a client's program, opened in Programs, or the client,
     opened out in Clients. */
  const openProgram = (id) => { try { sessionStorage.setItem("coach-program", id); } catch { /* not kept */ } open("programs"); };
  const openClient = (id) => { try { sessionStorage.setItem("coach-client", id); } catch { /* not kept */ } open("clients"); };
  /* A new program for a client, started from their page (Run 1, U-9). */
  /* A client's conversation, from their page (Run 1, I-9). */
  const messageClient = (c) => {
    try { sessionStorage.setItem("coach-thread", c.id); sessionStorage.removeItem("coach-attach-program"); } catch { /* not kept */ }
    setOpened(n => n + 1);
    open("messages");
  };
  const newProgramFor = (c) => { try { sessionStorage.setItem("coach-new-program", c.id); sessionStorage.removeItem("coach-program"); } catch { /* not kept */ } open("programs"); };

  /* Studio's app shell (its App.jsx, .iw-app-shell; Glenn, 19 Oct 2026:
     "Studio has this panel with rounded borders that encapsulates all the
     content of the app, can we do the same here?"): from a small tablet up,
     the whole app is one rounded card floating on the sign-in screen's field,
     the page scrolling inside it and the tab bar at its foot. On a phone it
     is the whole screen, as it was (src/index.css, "app shell"). */
  const wide = !!user?.wideScreen;
  return (
    <div className={`cx-root${wide ? " cx-wide" : ""}`}>
      <div className="cx-app-backdrop" aria-hidden="true" style={{ background: "var(--ground)" }}><HexBackdrop /></div>
      {/* Face ID or a fingerprint, offered once on this device after a password (chrome/Passkeys.jsx). */}
      <PasskeyAsk userId={user.id} />
      {/* The icons' gradient where the theme has one (Black's greys; chrome/IconGradient.jsx). */}
      <IconGradient />
      {/* Studio's wide screen (its App.jsx; Glenn, 19 Oct 2026): the app takes
          the window, with the same ground at its sides as above and below it.
          The button hangs off the panel's right side, half way down, and is
          drawn only where the window is wider than the panel can be
          (index.css, .cx-wide-btn). Its holder has no width, so the panel
          stays in the middle. Kept with the person: shared with Studio. */}
      {chooseWide && (
        <span className="cx-wide-at"><button type="button" className="cx-wide-btn" onClick={() => chooseWide(!wide)} aria-pressed={wide}
          aria-label={wide ? "Leave wide screen" : "Wide screen"} title={wide ? "Leave wide screen" : "Wide screen"}>
          {wide ? <FoldHorizontal size={22} aria-hidden="true" /> : <UnfoldHorizontal size={22} aria-hidden="true" />}
        </button></span>
      )}
      <div className="cx-app-shell">
      {/* Studio's drifting hexagons, in Coach's blues, behind every page
          (Glenn, 18 Oct 2026), held to the window (on a phone) or the card as
          Studio's sign-in screen holds them; at full strength behind the
          header and the tab bar, a share of that behind the page, as Studio's
          are (bodyShare 0.75). */}
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}>
        <DriftingHexes bodyShare={0.75} />
      </div>
      <div className="cx-app-scroll">
      <Header user={user} onLogout={onLogout} billy={billy} onOpen={open} push={pushing.push} pushState={pushing.pushState} setPushState={pushing.setPushState} />
      {/* Room at the end for the bar floating over it; over the hexagons. */}
      <main className="pb-32 relative z-[1]">
        {tab === "home" && <HomeTab canDraft={!!billy?.available} user={user} personal={user.kind === "personal"} onOpen={open} clients={clients.clients} onClientsChanged={clients.refresh} unread={unread} onOpenProgram={openProgram} onOpenClient={openClient} onMessage={messageClient} onSignedOut={onSignedOut} />}
        {tab === "clients" && <ClientsTab {...clients} onSignedOut={onSignedOut} onOpenProgram={openProgram} onNewProgram={newProgramFor}
          onMessage={messageClient} me={user.name} />}
        {tab === "programs" && <ProgramsTab personal={user.kind === "personal"} clients={clients.clients} billy={billy} onSignedOut={onSignedOut} onSend={sendProgram} />}
        {tab === "messages" && <MessagesTab key={opened} clients={clients.clients} onSignedOut={onSignedOut} onUnread={setUnread} billy={billy} />}
        {tab === "settings" && <SettingsTab user={user} onLogout={onLogout} onUser={onUser} onOpen={open} chooseLook={chooseLook} {...pushing}
          start={settingsStart} onStarted={() => setSettingsStart(null)} />}
        {tab === "equipment" && <EquipmentTab onSignedOut={onSignedOut} />}
        {tab === "exercises" && <ExercisesTab onSignedOut={onSignedOut} />}
        {tab === "review" && isPrimaryMaster(user) && <ReviewTab onSignedOut={onSignedOut} />}
        {tab === "installation" && isPrimaryMaster(user) && <InstallationTab onSignedOut={onSignedOut} />}
        {SECTIONS[tab] && !SECTIONS[tab].built && <ComingSoonTab section={SECTIONS[tab]} />}
      </main>
      </div>
      <BottomNav tabs={tabsFor(user, billy.available).map(t => (t.id === "messages" ? { ...t, count: unread, countWord: "new" } : t))} activeTab={tab} onChange={open} />
      {/* The workout on-going, from any page (Glenn, 30 Dec 2026): a card over the bottom bar back to its log. */}
      <LiveWorkout load={(l) => apiRequest("GET", `/programs/${l.programId}`)} units={liveUnits} onSignedOut={onSignedOut} owner={user?.id || null}
        bottom="calc(max(10px, calc(env(safe-area-inset-bottom, 0px) - 14px)) + 72px)" />
      </div>
    </div>
  );
}
