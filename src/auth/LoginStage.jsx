import React from "react";
import { CoachLockup } from "./CoachLockup";
import { HexBackdrop } from "./HexBackdrop";

/**
 * The top of the sign-in card: a drawing of Coach at work, as Studio's
 * LoginStage draws a member's membership (its src/auth/LoginStage.jsx).
 * TRAINABILITY® COACH in one row at the top, 40px high, then a client's
 * program lifts into place and draws itself, once, in about three seconds:
 * Oliver's strength block, its sessions dropping in one after another and
 * the block's sessions filling to 9 of 12, ticked; then "Gustav logged a new
 * 1RM" comes up under it, in the main button's Cerulean, under the fade at
 * the foot. Then it stays still. Studio's three names: Oliver, Gustav and
 * Rafael (Glenn, 25 Dec 2026). On Coach's hexagon field: a pale sky ground at
 * half strength in light, deep blue in dark. Theme colours only; a drawing,
 * hidden from screen readers; nothing moves with motion reduced (the CSS in
 * index.css, "the sign-in").
 */
const TICK = <svg width="10" height="10" viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6 9.6 3.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function LoginStage() {
  return (
    <div className="ls-stage" aria-hidden="true" data-login-stage="">
      <div className="ls-hex"><HexBackdrop /></div>
      <div className="ls-brand"><CoachLockup layout="row-trainability-coach" label="" style={{ height: 40, width: "auto", maxWidth: "calc(100% - 32px)" }} /></div>
      <div className="ls-day">
        <div className="ls-head"><span>Oliver · Strength block</span><span className="ls-week">Week 3</span></div>
        <div className="ls-slot ls-booked ls-s1"><b>Mon</b>Back squat 5 × 5</div>
        <div className="ls-slot ls-booked ls-s2"><b>Wed</b>Bench press · Rafael</div>
        <div className="ls-slot ls-s3"><b>Sessions</b><span className="ls-bar"><i /></span><span className="ls-pts">9 of 12</span>
          <span className="ls-tick">{TICK}</span></div>
      </div>
      <div className="ls-note">Gustav logged a new 1RM</div>
      <div className="ls-fade" />
    </div>
  );
}
