import React, { useCallback, useEffect, useState } from "react";
import { Accessibility, Bell, BookOpen, Dumbbell, KeyRound, Landmark, Link2, MailPlus, Pencil, Ruler, Store } from "lucide-react";
import { apiRequest } from "../lib/api";
import { formatPhone } from "../lib/people";
import { lookOf, lookSummary } from "../lib/look";
import { useMySettings } from "../hooks/useUnits";
import { Avatar } from "../chrome/Avatar";
import { DialogShell, GroupHead } from "../chrome/DialogShell";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { Toast } from "../chrome/Toast";
import { SettingsGroup, SettingsLine, SubjectRule } from "../chrome/SettingsParts";
import { SettingsDialog } from "../chrome/SettingsDialog";
import { PayoutsDialog, STATUS_WORDS } from "../chrome/PayoutsDialog";
import { AccessibilityDialog } from "../chrome/AccessibilityDialog";
import { NotificationsDialog } from "../chrome/NotificationsDialog";
import { FaceIdGroup } from "../chrome/Passkeys";
import { LinkDialog } from "../auth/LinkDialog";
import { TabHeading } from "./TabHeading";
import { StoreProfileDialog } from "../programs/StoreProfile";
import { StoreReviewDialog } from "../programs/StoreReview";
import { InvitationsDialog } from "../chrome/Invitations";

/*
 * Settings, Studio's page (its tabs/ProfileTab.jsx; Glenn, 27 Dec 2026: "Let's design the profile settings like Studio
 * and clean up the account menu", then "A page, Studio's", "Studio's short menu" and "Name, email, phone"): who you are
 * on a profile card at the top (Studio's: the face large in a ring, the name, the role, email and phone, then Edit and
 * Log out, Log out asked first), a rule, then the lines under headings by what they do, each opening what the account
 * menu opened before (Studio's groups: Money, Sign in, … App; Coach's own Coaching where Studio has Schedule).
 */
const ROLE = { master: "Master", admin: "Admin", staff: "Front desk", trainer: "Trainer" };
const lab = (name, el) => <label className="grid gap-1 min-w-0 text-[13px]" style={{ color: "var(--iron)", gridTemplateColumns: "minmax(0, 1fr)" }}>{name}{el}</label>;

export function SettingsTab({ user, onLogout, onUser, onOpen, chooseLook, push, pushState, setPushState, start = null, onStarted }) {
  const [open, setOpen] = useState(null);       // profile | account | link | units | payouts | notifications | look | store
  const [leaving, setLeaving] = useState(false);
  const [toast, setToast] = useState(null);
  const toastGone = useCallback(() => setToast(null), []);
  const say = (message) => setToast({ id: Date.now(), message });
  const [payout, setPayout] = useState(null);
  const [payWith, setPayWith] = useState({});
  const [{ units, measureEvery, programEvery, retestEvery, onlyCurrent }] = useMySettings();
  useEffect(() => {
    let live = true;
    if (user.kind !== "personal") apiRequest("GET", "/payouts?quick=1").then(got => { if (live) setPayout(got); }).catch(() => {});
    return () => { live = false; };
  }, [user.id]);
  /* Payouts opened on arriving here from Stripe's form or after signing up (Shell's `start`). */
  useEffect(() => {
    if (!start?.payouts) return;
    setPayWith(start.payouts); setOpen("payouts"); onStarted?.();
  }, [start]);
  const shut = useCallback(() => { setOpen(null); setPayWith({}); }, []);
  /* Masters: the Program Store's review and switch (step 3; Glenn, 31 Dec 2026), with what waits on the line. */
  const master = user.role === "master";
  const [store, setStore] = useState(null);
  useEffect(() => {
    if (!master || open) return;
    let live = true;
    apiRequest("GET", "/store/review").then(got => { if (live) setStore(got); }).catch(() => {});
    return () => { live = false; };
  }, [master, open]);

  /* Invitations (chrome/Invitations.jsx): a master's, or a trainer's once Installation allows it; the server says. */
  const [invites, setInvites] = useState(null);
  useEffect(() => {
    if (open) return;
    let live = true;
    apiRequest("GET", "/invitations").then(got => { if (live) setInvites(got); }).catch(() => {});
    return () => { live = false; };
  }, [open, user.id]);
  const waiting = invites?.invitations?.filter(i => i.state === "waiting").length || 0;

  /* A personal account (Glenn, 2 Jan 2027): no Payouts, Trainability link or Store profile, which are a trainer's. */
  const personal = user.kind === "personal";
  const role = user.isPrimary ? "Primary Master" : personal ? "Personal" : ROLE[user.role] || "Trainer";
  const contact = [user.email, user.phone && formatPhone(user.phone)].filter(Boolean);
  const pay = payout && STATUS_WORDS[payout.status];

  return (
    <div className="max-w-5xl mx-auto px-4" data-settings-page="">
      <TabHeading>Settings</TabHeading>

      {/* Who you are, as a profile card (Studio's, 25 Oct 2026): the face large in a ring, the name, the role, how to
          reach you, and a soft hexagon of Coach's blues in the corner; Edit and Log out under the words. */}
      <section className="cx-soft cx-frost relative p-4 sm:p-5" style={{ overflow: "clip" }} aria-label="Your profile" data-profile-card="">
        <svg aria-hidden="true" className="absolute pointer-events-none" width="170" height="170" viewBox="-100 -100 200 200"
          style={{ top: -62, right: -48, opacity: 0.24, transform: "rotate(14deg)" }}>
          <defs>
            <linearGradient id="cx-profile-hex" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="var(--sky)" />
              <stop offset="1" stopColor="var(--fill-cerulean)" />
            </linearGradient>
          </defs>
          <polygon points="0,-80 69.3,-40 69.3,40 0,80 -69.3,40 -69.3,-40" fill="url(#cx-profile-hex)" stroke="url(#cx-profile-hex)" strokeWidth="18" strokeLinejoin="round" />
        </svg>
        <div className="relative flex items-start gap-4">
          <div className="rounded-full p-1 flex-none" style={{ background: "var(--chalk)", boxShadow: "var(--soft-shadow)" }}>
            <Avatar user={user} size={80} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xl font-semibold break-words">{user.name}</div>
            <div className="text-sm font-semibold break-words" style={{ color: "var(--ink-soft)" }}>{role}</div>
            <div className="text-sm mt-2 break-words" style={{ color: "var(--iron)" }}>
              {contact.map((x, i) => <React.Fragment key={i}>{i > 0 && " · "}<span style={{ whiteSpace: i > 0 ? "nowrap" : undefined }}>{x}</span></React.Fragment>)}
              {!contact.length && "No contact details yet"}
            </div>
          </div>
        </div>
        <div className="relative grid grid-flow-col auto-cols-fr gap-2 mt-4 sm:mt-3 sm:flex sm:pl-[104px]">
          <button type="button" onClick={() => setOpen("profile")} className="cx-btn-quiet min-w-0 whitespace-nowrap px-1 sm:px-4 py-2 text-sm">Edit</button>
          <button type="button" onClick={() => setLeaving(true)} className="cx-btn-quiet min-w-0 whitespace-nowrap px-1 sm:px-4 py-2 text-sm">Log out</button>
        </div>
      </section>

      <SubjectRule />

      {!personal && (
        <SettingsGroup title="Money">
          <SettingsLine title="Payouts" icon={Landmark} onClick={() => setOpen("payouts")}
            status={pay ? pay.label : "How you're paid for your work"}
            on={payout && payout.status !== "not_started" ? payout.status === "payouts_on" : undefined}
            problem={payout?.status === "needs_info"} />
        </SettingsGroup>
      )}

      <SettingsGroup title="Sign in">
        <SettingsLine title="Account" icon={KeyRound} status="Password, Face ID or fingerprint" onClick={() => setOpen("account")} />
        {!personal && <SettingsLine title="Trainability account" icon={Link2} onClick={() => setOpen("link")}
          status={user.studioLinked ? "Linked to Trainability Studio" : "Not linked"} on={!!user.studioLinked} />}
      </SettingsGroup>

      <SettingsGroup title={personal ? "Training" : "Coaching"}>
        <SettingsLine title="Units and measurements" icon={Ruler} onClick={() => setOpen("units")}
          status={`${units === "metric" ? "Metric" : "Imperial"} · measurements ${measureEvery ? `every ${measureEvery} wk` : "off"} · new program ${programEvery ? `every ${programEvery} wk` : "off"} · retest ${retestEvery ? `every ${retestEvery} wk` : "off"}${onlyCurrent ? " · clients see only the current program" : ""}`} />
        {onOpen && <SettingsLine title="My equipment" icon={Dumbbell} status="Your places and what they have" onClick={() => onOpen("equipment")} />}
        {onOpen && <SettingsLine title="My exercises" icon={BookOpen} status="Your own exercises and the names you use" onClick={() => onOpen("exercises")} />}
        {!personal && <SettingsLine title="Store profile" icon={Store} status="Who you are on the Program Store" onClick={() => setOpen("store")} data-settings-store="" />}
      </SettingsGroup>

      {master && (
        <SettingsGroup title="Business">
          <SettingsLine title="Program Store" icon={Store} onClick={() => setOpen("store-review")} data-settings-store-review=""
            status={!store ? "Reviews, who may list, open or closed" : [store.waiting.length ? `${store.waiting.length} waiting for review` : "Nothing waiting", store.open ? "open" : "closed"].join(" · ")}
            problem={!!store?.waiting.length} />
        </SettingsGroup>
      )}

      {invites?.may && (
        <SettingsGroup title="People">
          <SettingsLine title="Invitations" icon={MailPlus} onClick={() => setOpen("invites")} data-settings-invites=""
            status={waiting ? `${waiting} waiting to join` : "Invite someone to make a Coach account"} />
        </SettingsGroup>
      )}

      <SettingsGroup title="Messages">
        {push && <SettingsLine title="Notifications" icon={Bell} onClick={() => setOpen("notifications")}
          status={pushState.on ? "On on this device" : "Off on this device"} on={!!pushState.on} />}
      </SettingsGroup>

      <SettingsGroup title="App">
        {chooseLook && <SettingsLine title="Accessibility" icon={Accessibility} status={lookSummary(lookOf(user))} onClick={() => setOpen("look")} />}
      </SettingsGroup>

      {open === "profile" && <ProfileDialog user={user} onClose={shut} onSaved={(u) => { onUser(u); shut(); say("Profile saved."); }} />}
      {open === "account" && <AccountDialog user={user} onClose={shut} onSaved={() => { shut(); say("Password updated."); }} />}
      {open === "link" && <LinkDialog user={user} onClose={shut} />}
      {open === "units" && <SettingsDialog onClose={shut} />}
      {open === "payouts" && <PayoutsDialog welcome={!!payWith.welcome} back={payWith.back || null} onChanged={setPayout} onClose={shut} />}
      {open === "notifications" && push && <NotificationsDialog info={push} state={pushState} setState={setPushState} onClose={shut} />}
      {open === "store-review" && master && <StoreReviewDialog onClose={shut} />}
      {open === "store" && <StoreProfileDialog onClose={shut} onSaved={() => { shut(); say("Store profile saved."); }} />}
      {open === "invites" && invites?.may && <InvitationsDialog me={user} onClose={shut} onSent={say} />}
      {open === "look" && chooseLook && <AccessibilityDialog user={user} chooseLook={chooseLook} onClose={shut} />}
      {leaving && (
        <ConfirmDialog title="Log out?" yes="Log out" no="Dismiss" danger={false} onYes={() => { setLeaving(false); onLogout(); }} onNo={() => setLeaving(false)}>
          You&rsquo;ll need to sign in again to use the app on this device.
        </ConfirmDialog>
      )}
      <Toast toast={toast} onGone={toastGone} />
    </div>
  );
}

/* Studio's Profile dialog, the person's half: name, email and phone, Save changes. */
function ProfileDialog({ user, onClose, onSaved }) {
  const [f, setF] = useState({ name: user.name || "", email: user.email || "", phone: user.phone || "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const input = (k, props = {}) => (
    <input className="cx-input" value={f[k]} onChange={e => { setF(d => ({ ...d, [k]: e.target.value })); setError(null); }}
      aria-invalid={error?.field === k || undefined} style={{ color: "var(--ink)", ...(error?.field === k ? { borderColor: "var(--ember)" } : {}) }} {...props} />
  );
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { const { user: saved } = await apiRequest("POST", "/auth/profile", f); onSaved(saved); }
    catch (err) { setError({ message: err.message, field: err.data?.field }); }
    finally { setBusy(false); }
  };
  const moving = f.email.trim().toLowerCase() !== String(user.email || "").toLowerCase();
  return (
    <DialogShell as="form" onSubmit={save} onClose={onClose} title="Profile"
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy}>{busy ? "Saving…" : "Save changes"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-3" data-profile-form="">
        {lab("Name", input("name", { required: true, maxLength: 120, autoComplete: "name" }))}
        {lab("Email", input("email", { required: true, type: "email", maxLength: 190, autoComplete: "email" }))}
        {moving && <p className="text-xs -mt-1" style={{ color: "var(--iron)" }}>You&rsquo;ll sign in with the new one. Your old address is told it changed.</p>}
        {lab("Phone", input("phone", { type: "tel", maxLength: 40, autoComplete: "tel" }))}
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error.message}</p>}
      </div>
    </DialogShell>
  );
}

/* Studio's Account dialog, your own: the password (Current, New, Confirm, Update password), and Face ID or a
   fingerprint under it ("put it where we set our password", 15 Dec 2026 there). */
const PASSWORD_MIN = 8;
function AccountDialog({ user, onClose, onSaved }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = !!current && next.length >= PASSWORD_MIN && next === again;
  const wrong = !current ? "Type your current password." : next.length < PASSWORD_MIN ? `New password must be at least ${PASSWORD_MIN} characters.` : "Passwords don't match.";
  const box = (v, set, props) => (
    <input type="password" className="cx-input" value={v} onChange={e => { set(e.target.value); setError(""); }} style={{ color: "var(--ink)" }} {...props} />
  );
  const update = async () => {
    setTouched(true);
    if (!valid) return;
    setBusy(true); setError("");
    try { await apiRequest("POST", "/auth/password", { currentPassword: current, newPassword: next }); onSaved(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <DialogShell title="Account" onClose={onClose}>
      <div className="grid gap-5 text-base">
        <section className="grid gap-3" aria-label="Password" data-password-group="">
          <GroupHead>Password</GroupHead>
          {lab("Current password", box(current, setCurrent, { autoComplete: "current-password" }))}
          {lab("New password", box(next, setNext, { autoComplete: "new-password", placeholder: `At least ${PASSWORD_MIN} characters` }))}
          {lab("Confirm new password", box(again, setAgain, { autoComplete: "new-password", onKeyDown: e => { if (e.key === "Enter") update(); } }))}
          {(touched && !valid) || error ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error || wrong}</p> : null}
          <button type="button" onClick={update} disabled={busy} aria-busy={busy} className="cx-btn-primary w-full py-2 text-base">{busy ? "Saving…" : "Update password"}</button>
        </section>
        <FaceIdGroup userId={user.id} />
      </div>
    </DialogShell>
  );
}
