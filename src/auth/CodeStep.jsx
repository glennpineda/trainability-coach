import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../lib/api";

/**
 * One more step: Studio's NewBrowserCode (its src/auth/NewBrowserCode.jsx and
 * server/passkeys.js; Glenn, 25 Dec 2026: "I have no place to put that code
 * in"). An admin or master who has set up Face ID or a fingerprint in Studio,
 * typing their password on a browser they haven't used, types the code just
 * sent to them. Studio's words and limits: six digits, signed in as the sixth
 * is typed, Send another code, and Type your password again once the code has
 * run out. Face ID itself stays Studio's (Coach can't use a passkey made for
 * Studio's address).
 *
 * `step`: `{ ticket, to, by }`, from Studio's answer to the password.
 * `onIn(answer)`: Studio's answer to the code, `{ user, linked?, samePlaces? }`.
 * `link`: the account menu's Link your Trainability account, so Coach links
 * the signed-in Coach account once the code is right.
 */
export function CodeStep({ step, remember = false, link = false, onIn, onBack, compact = false }) {
  const [to, setTo] = useState({ to: step.to, by: step.by });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [again, setAgain] = useState(false);
  const [over, setOver] = useState(false);
  const box = useRef(null);
  /* The box is shut while the server looks, which drops the cursor: back in it for the next try. */
  useEffect(() => { if (!busy && problem) box.current?.focus(); }, [busy, problem]);
  useEffect(() => { if (code.length === 6 && !busy && !over) finish(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const unreachable = (err) => err.status >= 500 || err.status === undefined;
  async function finish() {
    setBusy("in"); setProblem(""); setAgain(false);
    try {
      const answer = await apiRequest("POST", "/auth/login-code", { ticket: step.ticket, code, remember, ...(link ? { link: true } : {}) });
      await onIn(answer);
    } catch (err) {
      setProblem(unreachable(err) ? "Couldn't reach Trainability. Check your connection and try again." : err.message);
      setCode("");
      if (err.code === "sign_in_code_over") setOver(true);
      setBusy("");
    }
  }
  async function send() {
    setBusy("again"); setProblem(""); setAgain(false);
    try { const r = await apiRequest("POST", "/auth/login-code/again", { ticket: step.ticket }); setTo(r); setAgain(true); setCode(""); }
    catch (err) {
      setProblem(unreachable(err) ? "Couldn't reach Trainability. Check your connection and try again." : err.message);
      if (err.code === "sign_in_code_over") setOver(true);
    } finally { setBusy(""); }
  }

  return (
    <div className={`grid gap-3 text-base ${compact ? "" : "pt-4"}`} data-new-browser="">
      {compact
        ? <h3 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>One more step</h3>
        : <h1 className="cx-display text-2xl" style={{ color: "var(--ink)" }}>One more step</h1>}
      <p className="text-sm" style={{ color: "var(--ink-soft)" }}>
        You haven&apos;t signed in on this browser before. We&apos;ve {to.by === "text" ? "texted" : "emailed"} a 6-digit code to <strong>{to.to}</strong>.
      </p>
      {!over && (
        <label className="grid gap-1.5">
          <span className="text-sm font-semibold" style={{ color: "var(--ink)" }}>Code</span>
          <input ref={box} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric" autoComplete="one-time-code" autoFocus disabled={!!busy} aria-label="Code"
            className="ls-field text-center tracking-[0.4em] text-xl" />
        </label>
      )}
      {problem && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{problem}</p>}
      {again && <p className="text-sm" role="status" style={{ color: "var(--moss)" }}>Another one is on its way. Only the newest works.</p>}
      {over ? (
        <button type="button" onClick={onBack} className="cx-btn-primary w-full text-base font-semibold" style={{ height: 50, borderRadius: 12 }}>Type your password again</button>
      ) : (
        <button type="button" onClick={finish} disabled={code.length !== 6 || !!busy} aria-busy={busy === "in"}
          className="cx-btn-primary w-full text-base font-semibold flex items-center justify-center gap-2" style={{ height: 50, borderRadius: 12 }}>
          {busy === "in" ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Logging in…</> : "Log in"}
        </button>
      )}
      {!over && <button type="button" onClick={send} disabled={!!busy} className="cx-quiet w-full text-sm">{busy === "again" ? "Sending…" : "Send another code"}</button>}
      {!over && <button type="button" onClick={onBack} disabled={!!busy} className="cx-quiet w-full text-sm">Back</button>}
    </div>
  );
}
