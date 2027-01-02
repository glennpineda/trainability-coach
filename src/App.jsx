import React, { useCallback, useEffect, useState } from "react";
import { playCoachIntro } from "./chrome/CoachIntro";
import { applyLook, lookOf, rememberLook } from "./lib/look";
import { useAuth } from "./hooks/useAuth";
import { LoginScreen } from "./auth/LoginScreen";
import { Shell } from "./Shell";
import { PrintProgram } from "./programs/PrintProgram";
import { ForcedPasswordScreen } from "./auth/ForcedPasswordScreen";
import { SignInAgain } from "./auth/SignInAgain";
import { LinkStudio } from "./auth/LinkStudio";
import { OwnPageGo } from "./me/OwnPageGo";

export default function App() {
  const { user, offline, expired, login, signedIn, signup, logout, signedOut, passwordChosen, chooseLook, chooseWide, profileSaved } = useAuth();
  /* Their Accessibility on the page, and kept for the next time this browser
     opens it (index.html puts it on first). Nobody signed in: the device's
     own. Untouched while the first answer is on its way, since index.html
     has already put on the last one. */
  /* Linking started from Studio (auth/LinkStudio.jsx): after sign-in, before Coach itself. */
  const [linking, setLinking] = useState(() => /^\/link\/studio\/?$/.test(window.location.pathname));
  const linkedHome = useCallback(() => setLinking(false), []);
  /* Their own training, from Studio's Coach card (me/OwnPageGo.jsx): after sign-in too. */
  const [training, setTraining] = useState(() => /^\/training\/?$/.test(window.location.pathname));
  const trainingDone = useCallback(() => setTraining(false), []);
  const look = lookOf(user);
  const lookKey = JSON.stringify(look);
  useEffect(() => {
    if (user === undefined) return;
    applyLook(look);
    rememberLook(look);
  }, [user === undefined, lookKey]);

  /* The first answer from /auth/me. Brief, and on the sign-in screen's own
     color, so nothing flashes between here and whichever screen comes next. */
  if (user === undefined) {
    return <div className="min-h-dvh" style={{ background: "var(--ground)" }} />;
  }
  /* Signed in on the sign-in screen, by the password or its code: the growth
     rings over the wait for their account (CoachIntro.jsx), as Studio's
     signIn plays its intro. Not on a reload, nor on Sign in again. */
  if (!user) return <LoginScreen onLogin={async (...a) => { const u = await login(...a); playCoachIntro(); return u; }}
    onSignedIn={(answer) => { playCoachIntro(); return signedIn(answer); }} onSignup={signup} offline={offline} />;
  /* Signed in with a temporary password: their own first, as Studio does. */
  if (user.mustChangePassword) return <ForcedPasswordScreen user={user} onDone={passwordChosen} onLogout={logout} />;
  if (linking) return <LinkStudio user={user} onHome={linkedHome} />;
  if (training) return <OwnPageGo onCoach={trainingDone} />;
  /* A program printed for the client, in its own tab (programs/PrintProgram.jsx). */
  const print = /^\/print\/program\/([a-z0-9]+)$/.exec(window.location.pathname);
  if (print) return <PrintProgram id={print[1]} />;
  /* A program as it was sent in a message (MessagesTab), printed the same way. */
  const sent = /^\/print\/sent\/([a-z0-9]+)$/.exec(window.location.pathname);
  if (sent) return <PrintProgram sent={sent[1]} />;
  /* Keyed by who it is: signed in again as somebody else starts afresh; as
     the same person, everything on screen is as it was. */
  return (
    <>
      <Shell key={user.id} user={user} onLogout={logout} onSignedOut={signedOut} chooseLook={chooseLook} chooseWide={chooseWide} onUser={profileSaved} />
      {expired && <SignInAgain user={user} onLogin={login} onSignedIn={signedIn} onLogout={logout} />}
    </>
  );
}
