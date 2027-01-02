import React, { useEffect, useState } from "react";
import { KeyRound, Loader2, ScanFace, UserPlus, UserRound } from "lucide-react";
import { canPasskey, offerAfterPassword, passkeyHere, signInWithPasskey } from "../lib/passkeys";
import { DriftingHexes } from "../chrome/DriftingHexes";
import { LoginStage } from "./LoginStage";
import { TypedLine } from "./TypedLine";
import { apiRequest, STUDIO_URL } from "../lib/api";
import { CodeStep } from "./CodeStep";
import { InstallBanner } from "./InstallBanner";
import { countryList, guessCountry } from "../lib/countries";
import { Select } from "../chrome/Picker";
import { KindChoice } from "../chrome/Invitations";

/* Which kind of account, asked first when making one (Glenn, 2 Jan 2027: "Yes, trainers and personal accounts"). */
const SIGNUP_KINDS = [
  { key: "trainer", label: "I'm a trainer", about: "I design programs for clients" },
  { key: "personal", label: "I train myself", about: "I plan and log my own workouts" },
];

/* As on Studio's screen: a name typed without an @ is taken as a studio
   address, since on a phone the @ is a keyboard switch away. */
const STUDIO_DOMAIN = "trainabilitystudio.com";
const withStudioDomain = (typed) => {
  const t = typed.trim();
  return t && !t.includes("@") ? `${t}@${STUDIO_DOMAIN}` : t;
};

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium mb-1" style={{ color: "var(--ink-soft)" }}>{label}</span>
      {children}
    </label>
  );
}

/**
 * One sign-in screen for everybody, as Studio's (its auth/LoginScreen.jsx;
 * Glenn, 17 Oct 2026: "make the login screen identical to Studio, checking
 * email first as we will eventually let clients login here"). The email is
 * asked first, and Studio's server says which way in it takes
 * (/api/auth/door, relayed): a team account's password, or the code a client
 * or member signs in with, answered the same for an address nobody has, so the
 * screen can't be used to learn who is a client.
 *
 * Coach's own accounts (Glenn, 18 Oct 2026) come in here too: an email with
 * a Coach account goes to the same password step ("coach"), checked on
 * Coach's server; any other email that isn't a team account is offered a
 * Coach account, or, for a client, their own page: Coach's /me for a client
 * a Coach trainer keeps (phase 3), Studio's for everybody else. This screen never sees a hash, and a wrong email and
 * a wrong password get the same answer by design.
 */
export function LoginScreen({ onLogin, onSignedIn, onSignup, offline }) {
  const [mode, setMode] = useState("email"); // email | password | client | signup | forgot
  /* A Coach account's temporary password works in Coach only (Run 1, M-8). */
  const [coachAccount, setCoachAccount] = useState(false);
  /* A Trainability trainer's first sign-in to Coach on its own (server: "move"): their Trainability password, once. */
  const [moving, setMoving] = useState(false);
  /* On Trainability's team and a member or client too, on the same email (Studio's door, `also`): their own page is Studio's, by code. */
  const [also, setAlso] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  /* Where they live: how they are paid follows from it (server/payouts.js). */
  const [country, setCountry] = useState(guessCountry);
  const [remember, setRemember] = useState(false);
  /* Studio's one more step: the code it has just sent (CodeStep.jsx). */
  const [step, setStep] = useState(null);
  const [error, setError] = useState("");
  const [moved, setMoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetResult, setResetResult] = useState(null);
  /* Face ID or a fingerprint (lib/passkeys.js; Glenn, 25 Dec 2026), Studio's way: beside the email box only on a
     device it was set up on, since a device with none would only be told so; on the password step for whoever has one. */
  /* Whether the sign-in page may make new accounts (Installation's switch; the door says), and an invitation's link,
     `/?invite=` (server/invitations.js): who it is for, from whom, and the kind; it opens straight on Create account. */
  const [signupOpen, setSignupOpen] = useState(true);
  const [invite, setInvite] = useState(null);
  const [kind, setKind] = useState("");
  const accountKind = invite?.kind || kind;
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("invite");
    if (!token) return;
    let live = true;
    apiRequest("GET", `/auth/invite/${encodeURIComponent(token)}`)
      .then(got => { if (!live) return; setInvite({ ...got, token }); setEmail(got.email); setName(got.name || ""); setMode("signup"); })
      .catch(err => { if (live) setError(err.status === 410 ? err.message : "Couldn't open your invitation. Check your connection and try again."); });
    return () => { live = false; };
  }, []);
  const [device, setDevice] = useState(false);      // this device can
  const [theirs, setTheirs] = useState(false);      // the account typed has one
  const [checking, setChecking] = useState(false);
  useEffect(() => { let live = true; canPasskey().then(v => { if (live) setDevice(v); }); return () => { live = false; }; }, []);
  async function usePasskey() {
    if (checking) return;
    setChecking(true); setError("");
    try { onSignedIn(await signInWithPasskey(remember)); }
    catch (err) {
      /* Closing the device's own box says nothing went wrong, because nothing did. */
      if (err.code !== "passkey_closed") setError(err.message);
      setChecking(false);
    }
  }

  /* Which way in this email takes. */
  async function handleContinue(e) {
    e.preventDefault();
    if (busy) return;
    const address = withStudioDomain(email);
    if (address !== email) setEmail(address);
    setError(""); setMoved(false);
    if (!/^\S+@\S+\.\S+$/.test(address)) { setError("Type your email address first."); return; }
    setBusy(true);
    try {
      const out = await apiRequest("POST", "/auth/door", { email: address });
      /* A Coach account ("coach") signs in with its password; a Trainability
         trainer without one yet ("move") with their Trainability password,
         once; anybody else may make a Coach account. */
      setMoving(out.door === "move");
      setAlso(out.door === "move" && out.also === true);
      setCoachAccount(out.door === "coach");
      setTheirs(out.passkey === true);
      setSignupOpen(out.signupOpen !== false);
      setMode(out.door === "move" || out.door === "coach" ? "password" : "client");
    } catch (err) {
      setError(err.status >= 500 || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : err.message || "That didn't work. Try again.");
    } finally { setBusy(false); }
  }

  async function handleLogin(e) {
    e.preventDefault();
    if (busy) return;
    setError(""); setMoved(false);
    if (!password) { setError("Type your password."); return; }
    setBusy(true);
    try {
      /* Signed in by the password: Face ID is offered once the app is up (chrome/Passkeys.jsx). */
      offerAfterPassword();
      await onLogin(email, password, remember);
    } catch (err) {
      try { sessionStorage.removeItem("cx-passkey-offer"); } catch { /* not kept */ }
      /* Not a failure: an account from the old app has just been emailed a
         temporary password by Studio's server. */
      if (err.code === "password_migrated") { setMoved(true); setPassword(""); }
      /* Not a failure either: the password was right, and Studio has sent a code (CodeStep.jsx). */
      else if (err.code === "sign_in_code" && err.data?.step) { setStep(err.data.step); setMode("code"); }
      else if (err.status >= 500 || err.status === undefined) setError("Couldn't reach Trainability. Check your connection and try again.");
      else setError(err.message || "That email and password don't match.");
      setBusy(false);
    }
  }

  /* A Coach account for a trainer who isn't on Trainability's team. */
  async function handleSignup(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!accountKind) { setError("Choose which you are: a trainer, or training yourself."); return; }
    if (!name.trim()) { setError("Type your name."); return; }
    if (password.length < 8) { setError("Your password needs at least 8 characters."); return; }
    if (!country) { setError("Choose your country of residence."); return; }
    setBusy(true);
    try {
      await onSignup(name.trim(), email, password, remember, country, invite?.token || null, accountKind);
    } catch (err) {
      setError(err.status >= 500 || err.status === undefined ? "Couldn't reach Trainability. Check your connection and try again." : err.message || "Your account couldn't be made. Try again.");
      setBusy(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    const address = withStudioDomain(email);
    if (!address) return;
    setBusy(true);
    try {
      const out = await apiRequest("POST", "/auth/forgot-password", { email: address });
      setResetResult({ ok: true, message: out.message });
    } catch (err) {
      setResetResult({ ok: false, message: err.message || "That could not be sent." });
    } finally { setBusy(false); }
  }

  function backToEmail() {
    if (invite) { setInvite(null); try { window.history.replaceState(null, "", "/"); } catch { /* left */ } }
    setMode("email"); setPassword(""); setName(""); setError(""); setMoved(false); setMoving(false); setAlso(false); }
  function backToLogin() { setMode("password"); setResetResult(null); setError(""); }

  /* Studio's sign-in, in Coach's colours (its auth/LoginScreen.jsx and
     LoginStage.jsx; Glenn, 25 Dec 2026): one card in the middle of the app's
     own ground, --paper with the drifting hexagons held to the window, a
     drawing of Coach at work at its top, then the words and the sign-in.
     Nothing scrolls. On a phone the card is the screen (index.css, "the
     sign-in"). It was a stacked lockup on a white card over the cerulean
     field, with "You belong here." in twenty languages under it. */
  return (
    <div className="relative" style={{ background: "var(--paper)" }}>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
        <DriftingHexes bodyShare={0.75} />
      </div>
      <div className="ls-wrap">
      <div className="ls-col">
      <div className="ls-card">
        <LoginStage />
        <div className="ls-form">

          {offline && (
            <div className="text-sm rounded-lg p-3 mb-4" style={{ background: "var(--ember-soft)", color: "var(--ember)" }}>
              Trainability isn&apos;t answering right now, so signing in may not work. Try again in a minute.
            </div>
          )}

          {mode === "email" ? (
            <form onSubmit={handleContinue} noValidate className="text-base">
              <h1 className="font-extrabold" style={{ fontSize: 30, lineHeight: 1.08, letterSpacing: "-0.02em", color: "var(--ink)", margin: "16px 0 22px" }}>
                {/* Typed, a line at a time (TypedLine.jsx), as Studio's. */}
                <TypedLine style={{ color: "var(--iron)" }} under="All in one place." />
              </h1>
              {/* Back from "Use a different email", the old address is kept, as Studio keeps it, but
                  chosen, so typing replaces it rather than adding to it (Run 1, M-7). */}
              <label htmlFor="login-email" className="block text-sm font-semibold mb-1.5" style={{ color: "var(--ink)" }}>Email</label>
              <input id="login-email" type="email" className="ls-field" value={email} onChange={e => setEmail(e.target.value)}
                autoComplete="username" autoFocus placeholder="you@example.com" aria-describedby="login-email-help"
                onFocus={e => e.target.select()} />
              {/* Who it's for: anybody may make a Coach account, and a Trainability trainer signs in with Trainability's email. */}
              <p id="login-email-help" className="text-[13px] mt-1.5 mb-3" style={{ color: "var(--iron)" }}>
                Anyone can have a Coach account. If you train at Trainability, use the email you use there.
              </p>
              {error && <div role="alert" className="text-sm mb-3" style={{ color: "var(--ember)" }}>{error}</div>}
              <button type="submit" disabled={busy} aria-busy={busy} className="cx-btn-primary w-full text-base font-semibold flex items-center justify-center gap-2" style={{ height: 50, borderRadius: 12 }}>
                {busy ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> One moment…</> : "Continue"}
              </button>
              <div className="flex items-center gap-2.5 my-4 text-xs" style={{ color: "var(--iron)" }} aria-hidden="true">
                <span className="flex-1 border-t" />or<span className="flex-1 border-t" />
              </div>
              {/* Face ID or a fingerprint, where it was set up on this device (Studio's: its sign-in, 15 Dec 2026). */}
              {device && passkeyHere() && (
                <button type="button" onClick={usePasskey} disabled={checking} aria-busy={checking} data-use-passkey="" className="ls-other mb-2.5">
                  {checking ? <><Loader2 size={17} className="animate-spin flex-none" aria-hidden="true" /> One moment…</> : <><ScanFace size={17} className="flex-none" aria-hidden="true" /> Use Face ID or fingerprint</>}
                </button>
              )}
              {/* Coach's other way in: a member of Trainability goes to their own page in Studio. */}
              {/* Its words on one line (Glenn, 28 Dec 2026: "Can we just keep this as "Training with Trainability?" to keep the
                  button text on one row"); a screen reader still hears where it goes. */}
              <a href={`${STUDIO_URL}me`} className="ls-other" aria-label="Training with Trainability? Open my member page">
                <UserRound size={17} className="flex-none" aria-hidden="true" /> Training with Trainability?
              </a>
            </form>
          ) : mode === "client" ? (
            <div className="space-y-3 pt-4">
              {/* Not a team account or a Coach account: a trainer new to
                  Coach, or a client or member, or an address nobody has.
                  Studio answers those alike, and so does this: a trainer
                  makes a Coach account; a client goes to their own page. */}
              <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
                There&apos;s no Coach account for {email} yet.
              </p>
              {signupOpen ? (
                <>
                  <p className="text-sm" style={{ color: "var(--iron)" }}>
                    Make your Coach account now, as a trainer or to train yourself. It&apos;s free.
                  </p>
                  <button type="button" onClick={() => { setMode("signup"); setError(""); }} className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2">
                    <UserPlus size={18} aria-hidden="true" /> Create a Coach account
                  </button>
                </>
              ) : (
                <p className="text-sm" style={{ color: "var(--iron)" }} data-signup-closed="">
                  New Coach accounts are by invitation only for now. If someone has invited you, open the link in their email.
                </p>
              )}
              {/* A client: their trainer's app decides which page is theirs,
                  and nothing here may say which (phase 3, Coach's own /me). */}
              <p className="text-sm pt-1" style={{ color: "var(--iron)" }}>
                Training as a client? Your trainer keeps you in Coach or in Studio.
              </p>
              <a href={`/me#email=${encodeURIComponent(email)}`} className="cx-btn-row w-full justify-center">
                <UserRound size={16} className="shrink-0" aria-hidden="true" /> My page in Coach
              </a>
              <a href={`${STUDIO_URL}me`} className="cx-btn-row w-full justify-center">
                <UserRound size={16} className="shrink-0" aria-hidden="true" /> My page in Studio
              </a>
              <button type="button" onClick={backToEmail} className="cx-quiet w-full text-sm">Use a different email</button>
            </div>
          ) : mode === "signup" ? (
            <form onSubmit={handleSignup} className="space-y-4 pt-4" noValidate>
              <p className="text-sm font-semibold" style={{ color: "var(--accent)" }}>Create your Coach account</p>
              {invite && (
                <p className="text-sm -mt-2" style={{ color: "var(--ink-soft)" }} data-invited="">
                  {invite.from || "A Trainability trainer"} invited you{invite.kind === "personal" ? " to train with Coach" : " as a trainer"}.
                </p>
              )}
              {!invite && (
                <div className="block" data-signup-kind="">
                  <span className="block text-sm font-medium mb-1" style={{ color: "var(--ink-soft)" }}>Which are you?</span>
                  <KindChoice items={SIGNUP_KINDS} value={kind} onChange={(k) => { setKind(k); setError(""); }} label="Which are you?" />
                </div>
              )}
              <Field label="Your name">
                <input className="cx-input" value={name} onChange={e => setName(e.target.value)} autoFocus={!!invite} autoComplete="name" maxLength={120} />
              </Field>
              <Field label="Email">
                <input type="email" className="cx-input" value={email} readOnly autoComplete="username" style={{ color: "var(--iron)" }} />
              </Field>
              <Field label="Choose a password">
                <input type="password" className="cx-input" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" />
              </Field>
              <p className="text-xs -mt-2" style={{ color: "var(--iron)" }}>At least 8 characters.</p>
              <Field label="Country of residence">
                <Select className="cx-input" value={country} onChange={e => setCountry(e.target.value)} autoComplete="country" style={{ color: "var(--ink)" }}>
                  <option value="">Choose…</option>
                  {countryList().map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </Select>
              </Field>
              <p className="text-xs -mt-2" style={{ color: "var(--iron)" }}>{accountKind === "personal" ? "Where you live." : "Where you live and pay tax. It decides how you are paid."}</p>
              <label className="flex items-center gap-2 text-sm select-none" style={{ color: "var(--iron)" }}>
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                  className="w-4 h-4" style={{ accentColor: "var(--cerulean)" }} />
                Keep me logged in
              </label>
              {error && <div role="alert" className="text-sm" style={{ color: "var(--ember)" }}>{error}</div>}
              <button type="submit" disabled={busy} aria-busy={busy} className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2">
                {busy ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> One moment…</> : "Create account"}
              </button>
              <button type="button" onClick={backToEmail} className="cx-quiet w-full text-sm">Use a different email</button>
            </form>
          ) : mode === "code" && step ? (
            <CodeStep step={step} remember={remember} onIn={onSignedIn}
              onBack={() => { setStep(null); setPassword(""); setMode("password"); }} />
          ) : mode === "password" ? (
            <form onSubmit={handleLogin} className="space-y-4 pt-4" noValidate>
              {moving && (
                /* Coach on its own (25 Dec 2026): the first time, their
                   Trainability password makes their Coach account. */
                <div className="text-sm rounded-lg p-3" style={{ background: "var(--accent-soft)", color: "var(--ink-soft)" }}>
                  <strong className="block" style={{ color: "var(--ink)" }}>First time in the new Coach?</strong>
                  Log in with your Trainability password. It becomes your Coach password too, and everything you made in Coach stays yours.
                </div>
              )}
              <Field label="Email">
                {/* Kept as a field so a password manager fills and saves the pair; changing it starts again. */}
                <input type="email" className="cx-input" value={email} readOnly autoComplete="username" style={{ color: "var(--iron)" }} />
              </Field>
              <Field label="Password">
                <input type="password" className="cx-input" value={password} autoFocus
                  onChange={e => { setPassword(e.target.value); setMoved(false); }} autoComplete="current-password" />
              </Field>

              {moved && (
                <div className="text-sm rounded-lg p-3" style={{ background: "var(--accent-soft)", color: "var(--ink-soft)" }}>
                  <strong className="block" style={{ color: "var(--ink)" }}>Check your email.</strong>
                  This account came over from the old app, so its old password doesn&apos;t work here.
                  A temporary one is on its way — sign in with that, then choose your own.
                </div>
              )}

              <label className="flex items-center gap-2 text-sm select-none" style={{ color: "var(--iron)" }}>
                <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                  className="w-4 h-4" style={{ accentColor: "var(--cerulean)" }} />
                Keep me logged in
              </label>

              {error && <div role="alert" className="text-sm" style={{ color: "var(--ember)" }}>{error}</div>}

              <button type="submit" disabled={busy} aria-busy={busy} className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2">
                {busy ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Signing in…</> : "Log in"}
              </button>
              {/* The account has Face ID or a fingerprint somewhere (the door's `passkey`), as Studio's password step. */}
              {device && theirs && (
                <button type="button" onClick={usePasskey} disabled={checking} aria-busy={checking} data-use-passkey="" className="cx-btn-quiet w-full py-2 text-base flex items-center justify-center gap-2">
                  {checking ? <><Loader2 size={17} className="animate-spin" aria-hidden="true" /> One moment…</> : <><ScanFace size={17} className="flex-none" aria-hidden="true" /> Use Face ID or fingerprint</>}
                </button>
              )}
              <div className="text-center">
                <button type="button" onClick={() => { setMode("forgot"); setError(""); }} className="cx-link text-sm">
                  <KeyRound size={15} aria-hidden="true" /> Forgot password?
                </button>
              </div>
              {/* On the team, and a member or a client too on the same email: their own page is Studio's, by
                  code, as Studio's password step offers (Glenn, 25 Dec 2026, reviewing Getting in: "Member page link"). */}
              {also && (
                <div className="text-center">
                  <a href={`${STUDIO_URL}me`} className="cx-link text-sm">
                    <UserRound size={15} aria-hidden="true" /> Open my member page instead
                  </a>
                </div>
              )}
              <button type="button" onClick={backToEmail} className="cx-quiet w-full text-sm">Use a different email</button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4 pt-4" noValidate>
              {!resetResult ? (
                <>
                  <p className="text-sm" style={{ color: "var(--iron)" }}>
                    Enter your account email and we&apos;ll send a temporary password to it.{coachAccount ? "" : " It works in Studio and Coach."}
                  </p>
                  <Field label="Email">
                    <input type="email" className="cx-input" value={email} onChange={e => setEmail(e.target.value)} autoFocus autoComplete="username" />
                  </Field>
                  <button type="submit" disabled={!email.trim() || busy} aria-busy={busy} className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2">
                    {busy ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Sending…</> : "Send temporary password"}
                  </button>
                  <button type="button" onClick={backToLogin} className="cx-quiet w-full text-sm">Back to login</button>
                </>
              ) : (
                <>
                  <div className="text-sm" style={{ color: resetResult.ok ? "var(--moss)" : "var(--ember)" }}>{resetResult.message}</div>
                  {resetResult.ok && (
                    <div className="text-sm" style={{ color: "var(--iron)" }}>
                      It may take a minute to arrive. Check the junk folder before trying again — each attempt replaces the last password sent.
                    </div>
                  )}
                  {/* ui-exception: primary because it is the only action in this state (Studio's own exception) */}
                  <button type="button" onClick={backToLogin} className="cx-btn-primary w-full text-base font-semibold" style={{ height: 50, borderRadius: 12 }}>Back to login</button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
      </div>
      </div>
      <InstallBanner />
    </div>
  );
}
