import React from "react";
import { Accessibility, Bell, ScanFace } from "lucide-react";
import { lookOf, lookSummary, DEFAULT_LOOK } from "../lib/look";
import { mePasskeyHere } from "../lib/passkeys";
import { SettingsGroup, SettingsLine, SubjectRule } from "../chrome/SettingsParts";

/*
 * Settings on /me (Glenn, 1 Jan 2027: "Can we also have profile settings here like on Studio? Call the item on the
 * account menu “Settings”. Move accessibility and the face Id settings there"). Studio's member Settings (its
 * ClientPage.jsx, the "details" tab the account menu's Settings opens): who they are on a card, then Your settings as
 * lines; laid out as Coach's own Settings (tabs/SettingsTab.jsx), its profile card, rule and groups. Their details are
 * their trainer's to change here, so the card says so instead of offering Edit.
 */
const initialsOf = (c) => `${(c.firstName || "?")[0]}${(c.lastName || "")[0] || ""}`.toUpperCase();

export function MeSettings({ me, push, pushState, canFace, onNotifications, onFaceId, onLook, onOut }) {
  const c = me.client;
  const who = me.self ? "Your own training" : me.trainerName ? `Trained by ${me.trainerName}` : "Your page";
  return (
    <div data-me-settings-page="">
      <h1 className="cx-display text-2xl mb-3">Settings</h1>
      <section className="cx-soft cx-frost relative p-4 sm:p-5" style={{ overflow: "clip" }} aria-label="Your profile" data-me-profile="">
        <svg aria-hidden="true" className="absolute pointer-events-none" width="170" height="170" viewBox="-100 -100 200 200"
          style={{ top: -62, right: -48, opacity: 0.24, transform: "rotate(14deg)" }}>
          <defs>
            <linearGradient id="cx-me-profile-hex" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="var(--sky)" />
              <stop offset="1" stopColor="var(--fill-cerulean)" />
            </linearGradient>
          </defs>
          <polygon points="0,-80 69.3,-40 69.3,40 0,80 -69.3,40 -69.3,-40" fill="url(#cx-me-profile-hex)" stroke="url(#cx-me-profile-hex)" strokeWidth="18" strokeLinejoin="round" />
        </svg>
        <div className="relative flex items-start gap-4">
          <div className="rounded-full p-1 flex-none" style={{ background: "var(--chalk)", boxShadow: "var(--soft-shadow)" }}>
            <span className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-semibold" style={{ background: "var(--fill-cerulean)", color: "#fff" }}>{initialsOf(c)}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xl font-semibold break-words">{c.firstName} {c.lastName}</div>
            <div className="text-sm font-semibold break-words" style={{ color: "var(--ink-soft)" }}>{who}</div>
            <div className="text-sm mt-2 break-words" style={{ color: "var(--iron)" }}>{c.email}</div>
          </div>
        </div>
        <p className="relative text-xs mt-3 sm:pl-[104px]" style={{ color: "var(--iron)" }}>
          {me.self ? "Your name and email come from Settings in Coach." : `Your details, as ${me.trainerName || "your trainer"} has them. To change them, send ${me.trainerName ? me.trainerName.split(" ")[0] : "them"} a message.`}
        </p>
        <div className="relative grid grid-flow-col auto-cols-fr gap-2 mt-3 sm:flex sm:pl-[104px]">
          <button type="button" onClick={onOut} className="cx-btn-quiet min-w-0 whitespace-nowrap px-1 sm:px-4 py-2 text-sm">Log out</button>
        </div>
      </section>

      <SubjectRule />

      <SettingsGroup title="Sign in">
        {canFace && <SettingsLine title="Face ID or fingerprint" icon={ScanFace} onClick={onFaceId} data-me-settings-face=""
          status={mePasskeyHere() ? "On on this device" : "Sign in without a code on this device"} on={mePasskeyHere() ? true : undefined} />}
      </SettingsGroup>

      <SettingsGroup title="Messages">
        {push && <SettingsLine title="Notifications" icon={Bell} onClick={onNotifications}
          status={pushState?.on ? "On on this device" : "Off on this device"} on={!!pushState?.on} />}
      </SettingsGroup>

      <SettingsGroup title="App">
        <SettingsLine title="Accessibility" icon={Accessibility} status={lookSummary(lookOf({ ...DEFAULT_LOOK, ...(me.look || {}) }))} onClick={onLook} data-me-settings-look="" />
      </SettingsGroup>
    </div>
  );
}
