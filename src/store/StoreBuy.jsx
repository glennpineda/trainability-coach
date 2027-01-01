import React, { useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { DialogShell } from "../chrome/DialogShell";
import { apiRequest } from "../lib/api";
import { money } from "../programs/StoreListing";

/*
 * Getting a program from the Program Store, step 5 (Glenn, 1 Jan 2027: "Start step 5"; docs/PROGRAM-STORE.md "Who buys":
 * "safety first … Is this for you? with the program's Not for list to tick through"). On a client's /me.
 *
 * Free: Is this for you?, then the program is theirs. Paid: the same, then Studio's pay page (its
 * src/public/PayPage.jsx): Stripe's card form in its iframe (the card never reaches Coach), `elements.submit()`, the
 * payment begun on the server, `confirmPayment` with redirect only if the bank asks, then finished on the server. Its
 * words are Studio's: "Card payments aren't working right now. Please try again later." Without Coach's keys, the
 * page says buying opens soon instead.
 */
const muted = { color: "var(--iron)" };
const OUTAGE = "Card payments aren't working right now. Please try again later.";

/* Stripe.js fetched only when a card form opens (Studio's lib/payments.js getStripe). */
const stripes = new Map();
const stripeFor = (key) => {
  if (!stripes.has(key)) stripes.set(key, import("@stripe/stripe-js").then(m => m.loadStripe(key)));
  return stripes.get(key);
};
/* Stripe's iframe can't read CSS variables: Studio's stripeAppearance, with Coach's tokens read off the page. */
function appearance() {
  const css = getComputedStyle(document.documentElement);
  const token = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const primary = token("--accent", "#007BA7");
  return {
    variables: { colorPrimary: primary, colorBackground: token("--chalk", "#F7F8FA"), colorText: token("--ink", "#172A3A"), colorDanger: token("--ember", "#B3261E"),
      fontFamily: "'Roboto', sans-serif", borderRadius: "8px", spacingUnit: "4px" },
    rules: { ".Input": { border: `1px solid ${token("--iron-line", "#D5DAE0")}`, boxShadow: "none" }, ".Input:focus": { border: `1px solid ${primary}`, boxShadow: "none" },
      ".Label": { color: token("--iron", "#5B6B7A"), fontSize: "13px" } },
  };
}

/** The page's button and what follows it. `page` is the store page with `buying`; `onGot(programId)` once it's theirs. */
export function GetProgram({ page, onGot, onSignedOut }) {
  const [open, setOpen] = useState(false);
  const b = page.buying || {};
  const free = page.priceCents === 0;
  if (b.owned) {
    return <span className="text-sm flex items-center gap-1.5" style={{ color: "var(--accent)" }} data-store-owned=""><Check size={16} aria-hidden="true" /> You have this program</span>;
  }
  if (!free && !b.cards) {
    return <span className="text-sm text-right max-w-[12rem]" style={muted} data-store-soon="">Buying opens soon</span>;
  }
  return (
    <>
      <button type="button" className="cx-btn-primary py-2.5 px-5 text-sm" onClick={() => setOpen(true)} data-store-get="">{free ? "Get it free" : "Get the program"}</button>
      {open && <GetDialog page={page} onClose={() => setOpen(false)} onGot={(id) => { setOpen(false); onGot?.(id); }} onSignedOut={onSignedOut} />}
    </>
  );
}

function GetDialog({ page, onClose, onGot, onSignedOut }) {
  const lines = String(page.notFor || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
  const [ticked, setTicked] = useState(lines.map(() => false));
  const [step, setStep] = useState("check");
  const [pay, setPay] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const free = page.priceCents === 0;
  const all = ticked.every(Boolean);
  const fail = (err) => { setBusy(false); if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };

  const go = async () => {
    setBusy(true); setError("");
    try {
      if (free) {
        const out = await apiRequest("POST", `/me/store/programs/${page.id}/get`, { ticked });
        onGot(out.programId);
      } else {
        setStep("pay"); setBusy(false);
      }
    } catch (err) { fail(err); }
  };

  return (
    <DialogShell title={step === "check" ? "Is this for you?" : `Pay ${money(page.priceCents)}`} onClose={busy ? () => {} : onClose}
      footer={step === "check" ? (
        <>
          <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="cx-btn-primary px-4 py-2 text-sm" onClick={go} disabled={!all || busy} data-store-for-me="">
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null} {free ? "Get it free" : "Next"}
          </button>
        </>
      ) : null}>
      {step === "check" ? (
        <div className="grid gap-3" data-store-check="">
          <p className="text-sm">{page.title}, by {page.author?.shownName || "its author"}.</p>
          {lines.length > 0 ? (
            <>
              <p className="text-sm" style={muted}>This program isn't for everyone. Tick each line to say it isn't you:</p>
              <ul className="grid gap-2">
                {lines.map((l, i) => (
                  <li key={i}>
                    <label className="flex items-start gap-2.5 text-sm rounded-lg border px-3 py-2.5 cursor-pointer" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }}>
                      <input type="checkbox" className="mt-0.5 w-5 h-5 flex-none" style={{ accentColor: "var(--accent)" }} checked={ticked[i]}
                        onChange={e => setTicked(t => t.map((x, j) => (j === i ? e.target.checked : x)))} data-store-not-for={i} />
                      <span><span style={muted}>Not me: </span>{l}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="text-xs" style={muted}>If any of these is you, ask your trainer first.</p>
            </>
          ) : <p className="text-sm" style={muted}>If you have an injury or a health condition, ask your trainer before you start.</p>}
          <p className="text-sm">Your trainer will see you've started it, and can change anything that doesn't suit you.</p>
          {!free && <p className="text-xs" style={muted}>{money(page.priceCents)} once, by card. Updates from the author included.</p>}
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </div>
      ) : (
        <CardPay page={page} ticked={ticked} pay={pay} setPay={setPay} onGot={onGot} onCancel={onClose} onSignedOut={onSignedOut} />
      )}
    </DialogShell>
  );
}

/* Stripe's card form (loaded only here, on the pay step). */
function CardPay({ page, ticked, onGot, onCancel, onSignedOut }) {
  const [mods, setMods] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    import("@stripe/react-stripe-js").then(m => alive && setMods(m)).catch(() => alive && setError(OUTAGE));
    return () => { alive = false; };
  }, []);
  if (error) return <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>;
  if (!mods) return <p className="text-sm" style={muted}>One moment…</p>;
  const { Elements } = mods;
  return (
    <Elements stripe={stripeFor(page.buying.key)} options={{ mode: "payment", amount: page.priceCents, currency: "usd", paymentMethodTypes: ["card"], appearance: appearance() }}>
      <CardForm mods={mods} page={page} ticked={ticked} onGot={onGot} onCancel={onCancel} onSignedOut={onSignedOut} />
    </Elements>
  );
}

function CardForm({ mods, page, ticked, onGot, onCancel, onSignedOut }) {
  const { PaymentElement, useElements, useStripe } = mods;
  const stripe = useStripe(), elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const payNow = async () => {
    if (!stripe || !elements) return;
    setBusy(true); setError("");
    try {
      const { error: formError } = await elements.submit();
      if (formError) { setError(formError.message); setBusy(false); return; }
      const start = await apiRequest("POST", `/me/store/programs/${page.id}/get`, { ticked });
      if (start.got) { onGot(start.programId); return; }
      if (start.processing) { setError("Your payment is still going through. It'll be under Your store programs when it does."); setBusy(false); return; }
      const res = await stripe.confirmPayment({ elements, clientSecret: start.clientSecret, redirect: "if_required",
        confirmParams: { return_url: `${window.location.origin}/me?store=${encodeURIComponent(start.saleId)}` } });
      if (res.error) { setError(res.error.message || "Your card wasn't charged. Try again."); setBusy(false); return; }
      const done = await apiRequest("POST", `/me/store/sales/${start.saleId}/finish`);
      if (done.got) onGot(done.programId);
      else { setError("Your payment is still going through. It'll be under Your store programs when it does."); setBusy(false); }
    } catch (err) {
      setBusy(false);
      if (err.status === 401) onSignedOut?.(); else setError(err.message || OUTAGE);
    }
  };
  return (
    <div className="grid gap-3" data-store-pay="">
      <PaymentElement options={{ layout: "tabs", wallets: { applePay: "auto", googlePay: "auto", link: "never" } }}
        onReady={() => setReady(true)} onLoadError={() => setError(OUTAGE)} />
      <p className="text-xs flex items-center gap-1.5" style={muted}><ShieldCheck size={14} aria-hidden="true" /> Your card goes straight to Stripe. Coach never sees it. A receipt is emailed to you.</p>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="cx-btn-primary px-4 py-2 text-sm" onClick={payNow} disabled={!ready || busy} data-store-pay-now="">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null} Pay {money(page.priceCents)}
        </button>
      </div>
    </div>
  );
}

/** Your store programs, on /me: each program got, where it is, and Get it again when its copy is gone. */
export function YourStorePrograms({ onOpen, onSignedOut, refresh = 0 }) {
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const load = () => apiRequest("GET", "/me/store/mine").then(d => setList(d.sales || [])).catch(err => { if (err.status === 401) onSignedOut?.(); else setList([]); });
  useEffect(() => { load(); }, [refresh]);
  if (!list || list.length === 0) return null;
  const again = async (s) => {
    setBusy(s.id); setNote("");
    try { await apiRequest("POST", `/me/store/sales/${s.id}/again`); await load(); setNote(`“${s.title}” is in your programs again.`); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setNote(err.message); }
    setBusy("");
  };
  return (
    <section className="cx-card p-4 grid gap-2" data-store-mine="">
      <h2 className="cx-display text-lg">Your store programs</h2>
      <ul className="grid">
        {list.map((s, i) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 border-t text-sm" style={{ borderColor: i ? "var(--iron-line)" : "transparent" }} data-store-mine-row={s.status}>
            <span className="min-w-0">
              <span className="block font-medium">{s.title}</span>
              <span className="block text-xs" style={muted}>
                {[s.priceCents ? money(s.priceCents) : "Free", new Date(s.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
                  s.status === "refunded" ? "Refunded" : s.copy?.hidden ? "Hidden by your trainer" : s.copy ? "In your programs" : "Not in your programs now"].join(" · ")}
              </span>
            </span>
            {s.canGetAgain ? (
              <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm flex-none" onClick={() => again(s)} disabled={busy === s.id} data-store-again={s.id}>
                {busy === s.id ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null} Get it again
              </button>
            ) : s.copy && !s.copy.hidden && onOpen ? (
              <button type="button" className="cx-link text-sm flex-none" onClick={() => onOpen(s.copy.id)}>Open</button>
            ) : null}
          </li>
        ))}
      </ul>
      {note && <p className="text-sm" role="status" style={muted}>{note}</p>}
      <p className="text-xs" style={muted}>Yours to keep. If your trainer changes, or it leaves your programs, tap Get it again for a fresh copy, free.</p>
    </section>
  );
}
