import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, ClipboardCheck, LogOut, Server, Settings, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { NotificationsDialog } from "./NotificationsDialog";
import { VERSION_LABEL } from "../version";
import { Avatar } from "./Avatar";
import { NotificationSheet } from "./NotificationSheet";
import { useRecentNotices } from "../hooks/useRecentNotices";
import { openOwnPage } from "../lib/own-page";

const ROLE = { master: "Master", admin: "Admin", staff: "Front desk", trainer: "Trainer" };

/**
 * You, in the corner: your photo or initials with a chevron, opening a menu
 * with who is signed in, Notifications, Settings, Log out and the version (Studio is in the apps panel under the
 * logo). Coach's first header had it (Glenn liked it and asked for it back, 16 Oct 2026). Studio's short menu since
 * 27 Dec 2026: what it held besides (payouts, Face ID, units, linking, Accessibility, My equipment and My exercises)
 * are lines on the Settings page (tabs/SettingsTab.jsx). Your name shows beside the photo where there is room.
 */
export function AccountMenu({ user, onLogout, onOpen, billy, push, pushState, setPushState, shut = 0, onOpened }) {
  const [open, setOpen] = useState(false);
  const [notifying, setNotifying] = useState(false);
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

  const role = user.isPrimary ? "Primary Master" : user.kind === "personal" ? "Personal" : ROLE[user.role];
  const first = String(user.name || "").trim().split(/\s+/)[0];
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
      {notifying && push && <NotificationsDialog info={push} state={pushState} setState={setPushState} onClose={() => setNotifying(false)} />}
      {push && <NotificationSheet open={notices} onClose={closeNotices} items={recent.items} onSettings={() => setNotifying(true)} />}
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
          {/* Studio's short menu (Glenn, 27 Dec 2026: "Studio's short menu"): Notifications, Settings, and, for the
              Primary Master, Coach's own two; everything else is a line on the Settings page (tabs/SettingsTab.jsx). */}
          {push && (
            <MenuRow close={closeMenu} icon={Bell} label="Notifications" onClick={() => setNotices(true)} data-notices-row="">
              {unseen > 0 && <span className="text-xs font-bold px-1.5 rounded-full flex-none" style={{ background: "var(--fill-cerulean)", color: "#fff" }}>{unseen > 9 ? "9+" : unseen}</span>}
            </MenuRow>
          )}
          {/* Their own /me, the page their clients see, with their own training (Glenn, 28 Dec 2026). */}
          {onOpen && <MenuRow close={closeMenu} icon={UserRound} label="My training page" onClick={() => openOwnPage().catch(() => onOpen("home"))} data-own-page="" />}
          {onOpen && <MenuRow close={closeMenu} icon={Settings} label="Settings" onClick={() => onOpen("settings")} />}
          {/* Passing Coach IQ's library, and this copy of Coach's settings on its server (Studio's Installation): the
              Primary Master's alone. */}
          {onOpen && user.isPrimary && user.role === "master" && <MenuRow close={closeMenu} icon={ClipboardCheck} label="Review Coach IQ" onClick={() => onOpen("review")} />}
          {onOpen && user.isPrimary && user.role === "master" && <MenuRow close={closeMenu} icon={Server} label="Installation" onClick={() => onOpen("installation")} />}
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
