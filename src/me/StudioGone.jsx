import React, { useEffect } from "react";
import { STUDIO_URL } from "../lib/api";
import { DriftingHexes } from "../chrome/DriftingHexes";
import { CoachLockup } from "../auth/CoachLockup";

/**
 * /me/studio without a ticket: what went wrong handing a member over from Studio's member page (server/index.js,
 * studio-handover.js; Studio's Coach prompt 8), in the words Studio asked for, and Back to Studio. The look is
 * OuraLinkPage's, the other page a Studio member lands on in Coach.
 */
const WORDS = {
  gone: ["Link run out", "That link has run out. Open your program again from your member page."],
  unknown: ["Can't open your page", "Studio no longer has you as a member who can use a member page, so Coach can't open yours. Ask the front desk if that's wrong."],
  noemail: ["Can't open your page", "Studio has no email address for you, so Coach can't make your page. Ask the front desk to add one, then try again."],
  down: ["Can't reach Studio", "Coach couldn't ask Studio who you are just now. Go back and try again in a minute."],
};

export function StudioGone() {
  const q = new URLSearchParams(window.location.search);
  const why = ["unknown", "noemail", "down"].find(k => q.get(k)) || "gone";
  const [title, line] = WORDS[why];
  useEffect(() => { document.title = "Trainability Coach"; }, []);
  return (
    <div className="min-h-dvh flex justify-center items-center p-4 relative overflow-hidden" style={{ background: "var(--ground)" }}>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}><DriftingHexes bodyShare={1.3} /></div>
      <div className="w-full max-w-sm relative z-10 cx-card p-7 grid gap-4 text-center" style={{ borderRadius: 20, boxShadow: "0 18px 50px rgba(0,0,0,0.35)" }} data-studio-gone={why}>
        <div className="flex flex-col items-center"><CoachLockup style={{ height: 52, width: "auto" }} /></div>
        <h1 className="cx-display text-2xl">{title}</h1>
        <p className="text-sm" role="alert" style={{ color: "var(--iron)" }}>{line}</p>
        <a className="cx-btn-primary w-full py-2.5 text-base text-center" href={`${STUDIO_URL}me`} data-back-to-studio="">Back to Studio</a>
      </div>
    </div>
  );
}
