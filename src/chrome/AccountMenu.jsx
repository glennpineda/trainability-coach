import React, { useCallback, useEffect, useRef, useState } from "react";
import { Accessibility, Bell, ScanFace, Landmark, SlidersHorizontal, BookOpen, ChevronDown, ClipboardCheck, Dumbbell, Link2, LogOut, Settings, ShieldCheck, Sparkles } from "lucide-react";
import { LinkDialog } from "../auth/LinkDialog";
import { FaceIdDialog } from "./Passkeys";
import { AccessibilityDialog } from "./AccessibilityDialog";
import { NotificationsDialog, currentSubscription } from "./NotificationsDialog";
import { apiRequest } from "../lib/api";
import { VERSION_LABEL } from "../version";
import { Avatar } from "./Avatar";
import { SettingsDialog } from "./SettingsDialog";
import { PayoutsDialog, StatusTag } from "./PayoutsDialog";
import { NotificationSheet } from "./NotificationSheet";
import { useRecentNotices } from "../hooks/useRecentNotices";

const ROLE = { master: "Master", admin: "Admin", staff: "Front desk", trainer: "Trainer" };

/**
 * You, in the corner: your photo or initials with a chevron, opening a menu
 * with who is signed in, Log out and the version (Studio is in the apps panel under the logo). Coach's first
 * header had it (Glenn liked it and asked for it back, 16 Oct 2026); it sits
 * after the role badge, and is the one place for these — the tab bar has no
 * Profile. Your name shows beside the photo where there is room.
 */
export function AccountMenu({ user, onLogout, onOpen, billy, chooseLook, shut = 0, onOpened }) {
  const [open, setOpen] = useState(false);
  const [linking, setLinking] = useState(false);
  const [faceId, setFaceId] = useState(false);
  const [looking, setLooking] = useState(false);
  /* Notifications (server/push.js): what the server offers, and whether this
     device is on. No line at all while the server has no push keys, or the
     account has nothing to be told (Studio's way: an On that could never
     work is worse than no row). */
  const [push, setPush] = useState(null);
  const [pushState, setPushState] = useState({ on: false, kinds: [] });
  const [notifying, setNotifying] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const got = await apiRequest("GET", "/push");
        if (!live || !got.publicKey) return;
        const sub = await currentSubscription().catch(() => null);
        if (sub) { const found = await apiRequest("POST", "/push/lookup", { endpoint: sub.endpoint }); if (live) setPushState(found); }
        if (live) setPush(got);
      } catch { /* no line is the right answer to a server that can't say */ }
    })();
    return () => { live = false; };
  }, [user.id]);
  const ref = useRef(null);
  const btnRef = useRef(null);

  /* One or the other, never both (Glenn, 18 Oct 2026: "When the profile menu
     opens, Billy's panel should close, and vice versa"): opening this folds
     Billy up, and Billy opening, however he is opened, closes this. */
  useEffect(() => { if (open) { billy?.setOpen(false); onOpened?.(); } }, [open]);
  /* And the apps panel opening closes this (Header's `shut`). */
  useEffect(() => { if (shut) setOpen(false); }, [shut]);
  useEffect(() => { if (billy?.open) setOpen(false); }, [billy?.open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  /* Payouts (server/payouts.js): the status on the line, read without asking
     Stripe (the dialog asks); opened on its own once after signing up, and on
     coming back from Stripe's form (?payouts=return or refresh). */
  const [payout, setPayout] = useState(null);
  const [paying, setPaying] = useState(() => {
    try {
      const back = new URLSearchParams(window.location.search).get("payouts");
      if (back === "return" || back === "refresh") return { back };
      if (sessionStorage.getItem("coach-payouts-welcome")) return { welcome: true };
    } catch { /* nothing to open */ }
    return null;
  });
  useEffect(() => {
    try {
      sessionStorage.removeItem("coach-payouts-welcome");
      const url = new URL(window.location.href);
      if (url.searchParams.has("payouts")) { url.searchParams.delete("payouts"); window.history.replaceState(null, "", url.pathname + url.search + url.hash); }
    } catch { /* the address stays as it was */ }
    let live = true;
    apiRequest("GET", "/payouts?quick=1").then(got => { if (live) setPayout(got); }).catch(() => {});
    return () => { live = false; };
  }, [user.id]);

  const role = user.isPrimary ? "Primary Master" : ROLE[user.role];
  const first = String(user.name || "").trim().split(/\s+/)[0];
  const [setting, setSetting] = useState(false);
  /* Notifications: the list of what you were sent lately (NotificationSheet; Studio's, Glenn, 25 Dec 2026, reviewing
     Getting around: "Notifications list"), its number on your picture and the row. The push on and off for this
     device, which this row opened before, is at the list's foot. */
  const [notices, setNotices] = useState(false);
  const recent = useRecentNotices({ enabled: !!push, open: notices });
  const unseen = recent.unseen;
  const closeNotices = useCallback(() => setNotices(false), []);
  /* A row closes the menu, then does its thing. */
  const closeMenu = useCallback(() => setOpen(false), []);
  return (
    <div className="relative cx-account" ref={ref}>
      {linking && <LinkDialog user={user} onClose={() => setLinking(false)} />}
      {faceId && <FaceIdDialog userId={user.id} onClose={() => setFaceId(false)} />}
      {notifying && push && <NotificationsDialog info={push} state={pushState} setState={setPushState} onClose={() => setNotifying(false)} />}
      {push && <NotificationSheet open={notices} onClose={closeNotices} items={recent.items} onSettings={() => setNotifying(true)} />}
      {setting && <SettingsDialog onClose={() => setSetting(false)} />}
      {paying && <PayoutsDialog welcome={!!paying.welcome} back={paying.back || null} onChanged={setPayout} onClose={() => setPaying(null)} />}
      {looking && chooseLook && <AccessibilityDialog user={user} chooseLook={chooseLook} onClose={() => setLooking(false)} />}
      <button ref={btnRef} type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu"
        aria-label={`${user.name}: account menu${unseen ? `, ${unseen} new ${unseen === 1 ? "notification" : "notifications"}` : ""}`}
        className="flex items-center gap-1.5 rounded-full pl-0.5 pr-1.5 h-9 transition-colors hover:bg-(--ghost-fill)"
        /* Highlighted for as long as its menu is open, not only under the pointer. */
        style={open ? { background: "var(--ghost-fill)" } : undefined}>
        <span className="relative inline-flex flex-none">
          <Avatar user={user} size={30} />
          {!open && unseen > 0 && <span className="cx-count" aria-hidden="true">{unseen > 9 ? "9+" : unseen}</span>}
        </span>
        {/* The first name where there is room for it (Studio's; Glenn, 25 Dec 2026: "First name on the button"). */}
        <span className="hidden sm:block text-sm font-medium truncate" style={{ maxWidth: "8em", color: "var(--ink)" }}>{first}</span>
        <ChevronDown size={16} style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : undefined, transition: "transform .2s ease" }} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" aria-label="Account" className="cx-card absolute right-0 mt-2 w-64 p-2" style={{ borderRadius: 14, zIndex: 40, background: "var(--badge-open)" }}>
          <div className="px-3 py-2 flex items-center gap-3">
            <Avatar user={user} size={40} />
            <div className="min-w-0">
              <div className="font-semibold truncate">{user.name}</div>
              {/* No email (Studio's, 3 Nov 2026: "no need to put the logged in user's email next to the their picture"). */}
              <RoleBadge user={user} role={role} />
            </div>
          </div>
          <div className="my-1 border-t" />
          {/* The trainer's personal memory: their equipment and their exercises. */}
          {onOpen && <MenuRow close={closeMenu} icon={Dumbbell} label="My equipment" onClick={() => onOpen("equipment")} />}
          {onOpen && <MenuRow close={closeMenu} icon={BookOpen} label="My exercises" onClick={() => onOpen("exercises")} />}
          {/* Passing Coach IQ's library, and this copy of Coach's settings on its server (Studio's Installation): the
              Primary Master's alone. */}
          {onOpen && user.isPrimary && user.role === "master" && <MenuRow close={closeMenu} icon={ClipboardCheck} label="Review Coach IQ" onClick={() => onOpen("review")} />}
          {onOpen && user.isPrimary && user.role === "master" && <MenuRow close={closeMenu} icon={Settings} label="Installation" onClick={() => onOpen("installation")} />}
          {push && (
            <MenuRow close={closeMenu} icon={Bell} label="Notifications" onClick={() => setNotices(true)} data-notices-row="">
              {unseen > 0 && <span className="text-xs font-bold px-1.5 rounded-full flex-none" style={{ background: "var(--fill-cerulean)", color: "#fff" }}>{unseen > 9 ? "9+" : unseen}</span>}
            </MenuRow>
          )}
          {/* Linked to Trainability Studio by a key, or not (auth/LinkDialog.jsx; 25 Dec 2026): the words say which. */}
          <MenuRow close={closeMenu} icon={Link2} label={user.studioLinked ? "Trainability account" : "Link your Trainability account"} onClick={() => setLinking(true)} />
          {/* The trainer's own settings (Glenn, 19 Oct 2026): units, and how often measurements are due. */}
          <MenuRow close={closeMenu} icon={SlidersHorizontal} label="Settings" onClick={() => setSetting(true)} />
          {/* Face ID or a fingerprint (chrome/Passkeys.jsx; Glenn, 25 Dec 2026). */}
          <MenuRow close={closeMenu} icon={ScanFace} label="Face ID or fingerprint" onClick={() => setFaceId(true)} />
          {/* Payouts (Glenn, 9 Nov 2026), with where they stand once started, on the same line. */}
          <MenuRow close={closeMenu} icon={Landmark} label="Payouts" onClick={() => setPaying({})}>
            {payout && payout.status !== "not_started" && <span className="flex-none"><StatusTag status={payout.status} /></span>}
          </MenuRow>
          {/* Studio's Accessibility (its Profile → Accessibility). */}
          {chooseLook && <MenuRow close={closeMenu} icon={Accessibility} label="Accessibility" onClick={() => setLooking(true)} />}
          <div className="my-1 border-t" />
          <MenuRow close={closeMenu} icon={LogOut} label="Log out" onClick={onLogout} />
          <p className="px-3 pt-1 pb-1 text-[11px]" style={{ color: "var(--iron)" }}>Version {VERSION_LABEL}</p>
        </div>
      )}
    </div>
  );
}

/* One line a row, an 18px icon (Studio's iw-acct-row; Glenn, 25 Dec 2026: "One line per row"). */
function MenuRow({ icon: Icon, label, onClick, close, children = null, ...rest }) {
  return (
    <button role="menuitem" type="button" className="cx-acct-row" onClick={() => { close(); onClick(); }} {...rest}>
      <Icon size={18} aria-hidden="true" />
      <span className={`truncate${children ? " flex-1" : ""}`}>{label}</span>
      {children}
    </button>
  );
}

/* The shield that named an admin's or a master's role stood in the header's
   badge row; it is here now, beside the name it describes, as on Studio's
   account menu (Glenn, 18 Oct 2026: "Can you put the badge on the header
   inside the profile menu? See Studio how it's doing it"): rich gold with
   sparkles for the Primary Master, paler gold for a Master, Coach's blue for
   an Admin. Anyone else has the word. */
function RoleBadge({ user, role }) {
  if (!role) return null;
  if (!user.isPrimary && user.role !== "master" && user.role !== "admin") {
    return <div className="text-xs mt-0.5" style={{ color: "var(--accent)" }}>{role}</div>;
  }
  const look = user.isPrimary
    ? { background: "linear-gradient(135deg, var(--gold-light), var(--gold))", color: "var(--gold-deep)" }
    : user.role === "master"
      ? { background: "linear-gradient(135deg, var(--gold-pale-light), var(--gold-pale))", color: "var(--gold-deep)" }
      : { background: "var(--accent-soft)", color: "var(--accent)" };
  return (
    <span className="relative inline-flex items-center gap-1 mt-1 text-xs font-medium"
      style={{ ...look, borderRadius: 8, padding: "2px 8px 2px 6px" }}>
      <ShieldCheck size={14} className="flex-none" aria-hidden="true" />
      {role}
      {user.isPrimary && (
        <Sparkles size={12} aria-hidden="true" className="absolute pointer-events-none"
          style={{ top: -5, right: -5, color: "var(--gold)", filter: "drop-shadow(0 0 2px var(--chalk))" }} />
      )}
    </span>
  );
}
