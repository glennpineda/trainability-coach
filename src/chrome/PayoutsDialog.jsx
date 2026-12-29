import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRightLeft, ExternalLink, Loader2, RefreshCw, ShieldCheck, ListChecks, FileSignature, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { countryList, countryName, guessCountry } from "../lib/countries";
import { Select } from "./Picker";

/*
 * Payouts, from the account menu (server/payouts.js; Glenn, 9 Nov 2026:
 * "every trainer sets up payouts when they join"). Opened once on its own
 * after signing up, and on coming back from Stripe's form. The words are
 * Studio's own payouts section's (its PayoutsSection.jsx): Set up payouts,
 * Opening Stripe…, Finish setup, Refresh status, Open Stripe dashboard.
 *
 * Four states, kept in step with Stripe by its webhooks: Not started, Needs
 * info, Verified, Payouts on. Paid work waits for Verified (the server's
 * requirePayoutsReady), so setting up later is always offered.
 */

export const STATUS_WORDS = {
  not_started: { label: "Not started", color: "var(--iron)", soft: "var(--ghost-fill)" },
  needs_info: { label: "Needs info", color: "#8A5A00", soft: "#FFF4D6" },
  verified: { label: "Verified", color: "var(--accent)", soft: "var(--accent-soft)" },
  payouts_on: { label: "Payouts on", color: "var(--moss)", soft: "var(--moss-soft)" },
};

export function StatusTag({ status }) {
  const w = STATUS_WORDS[status] || STATUS_WORDS.not_started;
  return <span className="text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: w.soft, color: w.color }}>{w.label}</span>;
}

const muted = { color: "var(--iron)" };

export function PayoutsDialog({ onClose, welcome = false, back = null, onChanged }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [country, setCountry] = useState("");
  const [signing, setSigning] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try { const got = await apiRequest("GET", "/payouts"); setP(got); onChanged?.(got); setCountry(c => c || got.country || guessCountry()); }
    catch (err) { setError(err.message || "Payouts couldn't be read. Try again."); }
  }, [onChanged]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  /* Stripe's hosted form, in this tab: a fresh link each time, as they are single-use. */
  const toStripe = async () => {
    setBusy("stripe"); setError("");
    try { const { url } = await apiRequest("POST", "/payouts/start", { country }); window.location.assign(url); }
    catch (err) { setError(err.message || "Couldn't open Stripe. Try again."); setBusy(null); }
  };
  const dashboard = async () => {
    setBusy("dashboard"); setError("");
    try { const { url } = await apiRequest("POST", "/payouts/dashboard"); window.open(url, "_blank", "noopener"); }
    catch (err) { setError(err.message || "Couldn't open Stripe. Try again."); }
    finally { setBusy(null); }
  };
  const refresh = async () => { setBusy("refresh"); await load(); setBusy(null); };

  const status = p?.status || "not_started";
  const contractor = p?.contractor;
  const needsCountry = status === "not_started" && !p?.country;

  return createPortal(
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ zIndex: 50, background: "rgba(0,0,0,0.4)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Payouts" className="cx-card w-full sm:max-w-lg p-5 grid gap-4 overflow-y-auto" style={{ maxHeight: "90dvh" }}>
        {/* DialogShell's head (Studio's DialogHeader): the title and an × over a hairline. */}
        <div className="flex items-center gap-3 -mx-5 -mt-5 px-5 py-4 border-b" style={{ borderColor: "var(--iron-line)" }}>
          <h2 className="cx-display text-xl flex-1">{signing ? "Form W-8BEN" : welcome ? "Set up payouts" : "Payouts"}</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close"><X size={16} aria-hidden="true" /></button>
        </div>

        {signing ? (
          <W8Form onCancel={() => setSigning(false)} onSigned={(got) => { setP(got); onChanged?.(got); setSigning(false); }} />
        ) : !p ? (
          error ? <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>
            : <p className="text-sm inline-flex items-center gap-2" style={muted}><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Reading your payouts…</p>
        ) : (
          <>
            {welcome && status === "not_started" && (
              <p className="text-sm">Welcome to Coach. Set up payouts now so you can be paid for paid work in Coach, or later from Settings.</p>
            )}
            {back === "refresh" && <p className="text-sm" style={muted}>That Stripe link had run out. Tap Finish setup to carry on where you were.</p>}

            <div className="flex items-center gap-2 flex-wrap">
              <StatusTag status={status} />
              {contractor && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--ghost-fill)", color: "var(--ink-soft)" }}>Contractor · paid by Trainability</span>}
              {p.country && <span className="text-xs" style={muted}>{countryName(p.country)}</span>}
            </div>

            {!p.configured && (
              <p className="text-sm" style={muted}>Payouts aren't set up on this copy of Coach yet, so nothing can be connected for now.</p>
            )}

            {status === "not_started" && p.configured && (
              <>
                <div className="flex items-start gap-2 text-sm">
                  <ArrowRightLeft size={16} className="flex-none mt-0.5" style={muted} aria-hidden="true" />
                  <span>Connect where you're paid. Stripe asks for your details and your bank on its own secure form; Coach never sees them. You can take paid work once Stripe has checked them.</span>
                </div>
                {needsCountry && (
                  <label className="grid gap-1 text-sm">
                    <span className="font-medium">Country of residence</span>
                    <Select className="cx-input" value={country} onChange={e => setCountry(e.target.value)} style={{ color: "var(--ink)" }}>
                      <option value="">Choose…</option>
                      {countryList().map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                    </Select>
                    <span className="text-xs" style={muted}>Where you live and pay tax. It decides how you are paid.</span>
                  </label>
                )}
              </>
            )}

            {status === "needs_info" && (
              <div className="grid gap-2 text-sm">
                {p.due?.length > 0 && <p>Stripe needs {p.due.length === 1 ? "one more detail" : `${p.due.length} more details`} from you before payouts can start.</p>}
                {contractor && !p.w8ben?.signed && (
                  <p>{p.w8ben?.expired ? "Your W-8BEN has run out." : "As a contractor paid by Trainability from outside the U.S., you sign a Form W-8BEN before your first payout."}</p>
                )}
              </div>
            )}

            {status === "verified" && (
              <p className="text-sm" style={muted}>Stripe has your details and is checking them. This usually takes a few minutes. You can take paid work now.</p>
            )}

            {status === "payouts_on" && (
              <div className="flex items-center gap-2 text-sm">
                <ShieldCheck size={16} style={{ color: "var(--moss)" }} aria-hidden="true" />
                <span>{contractor ? "Trainability can pay you." : "Payments for your paid work go to your bank account."}</span>
              </div>
            )}

            {contractor && p.w8ben?.signed && (
              <p className="text-xs" style={muted}>W-8BEN signed {new Date(p.w8ben.signedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}, good until {new Date(`${p.w8ben.expiresOn}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.</p>
            )}

            {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}

            <div className="grid gap-2">
              {status === "not_started" && p.configured && (
                <button type="button" className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2" disabled={!!busy || !country} aria-busy={busy === "stripe"} onClick={toStripe}>
                  {busy === "stripe" ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Opening Stripe…</> : "Set up payouts"}
                </button>
              )}
              {status === "needs_info" && p.due?.length > 0 && (
                <button type="button" className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2" disabled={!!busy} aria-busy={busy === "stripe"} onClick={toStripe}>
                  {busy === "stripe" ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Opening Stripe…</> : <><ListChecks size={18} aria-hidden="true" /> Finish setup</>}
                </button>
              )}
              {contractor && !p.w8ben?.signed && (
                <button type="button" className={`${status === "needs_info" && !p.due?.length ? "cx-btn-primary" : "cx-btn-quiet"} w-full py-2.5 text-base flex items-center justify-center gap-2`} disabled={!!busy} onClick={() => setSigning(true)}>
                  <FileSignature size={18} aria-hidden="true" /> Sign your W-8BEN
                </button>
              )}
              {(status === "verified" || status === "needs_info") && (
                <button type="button" className="cx-link text-sm justify-self-start" disabled={!!busy} onClick={refresh}>
                  <RefreshCw size={15} aria-hidden="true" /> {busy === "refresh" ? "Checking…" : "Refresh status"}
                </button>
              )}
              {status === "payouts_on" && p.kind === "merchant" && (
                <button type="button" className="cx-link text-sm justify-self-start" disabled={!!busy} onClick={dashboard}>
                  <ExternalLink size={15} aria-hidden="true" /> Open Stripe dashboard
                </button>
              )}
              {status !== "payouts_on" && (
                <button type="button" className="cx-quiet w-full text-sm" onClick={onClose}>Set up later</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* --------------------------------------------------------- the W-8BEN */

/**
 * Form W-8BEN, e-signed (server/w8ben.js): the IRS form's lines, in order,
 * with its own numbers, so it reads as the form does; signed by typing the
 * same name as line 1 and ticking the certification.
 */
function W8Form({ onCancel, onSigned }) {
  const [text, setText] = useState(null);
  const blank = { line1: "", city: "", postal: "", country: "" };
  const [f, setF] = useState({ name: "", citizenship: "", residence: { ...blank }, mailingSame: true, mailing: { ...blank },
    usTin: "", foreignTin: "", noForeignTin: false, reference: "", dateOfBirth: "", treatyOn: false,
    treaty: { country: "", article: "", rate: "", income: "", explanation: "" }, signature: "", certified: false, capacity: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { apiRequest("GET", "/payouts/w8ben").then(setText).catch(err => setError(err.message)); }, []);
  const set = (k, v) => setF(d => ({ ...d, [k]: v }));
  const setIn = (k, sub, v) => setF(d => ({ ...d, [k]: { ...d[k], [sub]: v } }));
  const countries = countryList();
  const pick = (value, onChange, label) => (
    <Select className="cx-input" value={value} onChange={e => onChange(e.target.value)} aria-label={label} style={{ color: "var(--ink)" }}>
      <option value="">Choose…</option>
      {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
    </Select>
  );
  const field = (label, el, hint) => <label className="grid gap-1 text-sm"><span className="font-medium">{label}</span>{el}{hint && <span className="text-xs" style={muted}>{hint}</span>}</label>;
  const address = (k) => (
    <div className="grid gap-2">
      <input className="cx-input" placeholder="Street, apartment or suite" value={f[k].line1} onChange={e => setIn(k, "line1", e.target.value)} maxLength={200} />
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <input className="cx-input" placeholder="City, state or province" value={f[k].city} onChange={e => setIn(k, "city", e.target.value)} maxLength={120} />
        <input className="cx-input" placeholder="Postal code" value={f[k].postal} onChange={e => setIn(k, "postal", e.target.value)} maxLength={30} />
      </div>
      {pick(f[k].country, (v) => setIn(k, "country", v), "Country")}
    </div>
  );
  const sign = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const got = await apiRequest("POST", "/payouts/w8ben", {
        name: f.name, citizenship: f.citizenship, residence: f.residence, mailing: f.mailingSame ? null : f.mailing,
        usTin: f.usTin, foreignTin: f.noForeignTin ? "" : f.foreignTin, noForeignTin: f.noForeignTin, reference: f.reference,
        dateOfBirth: f.dateOfBirth, treaty: f.treatyOn ? f.treaty : null, signature: f.signature, certified: f.certified, capacity: f.capacity,
      });
      onSigned(got);
    } catch (err) { setError(err.message || "The form couldn't be signed. Try again."); setBusy(false); }
  };
  if (text && !text.ready) return <p className="text-sm" style={muted}>Tax forms can't be signed on this copy of Coach yet. Trainability will be in touch.</p>;
  return (
    <form className="grid gap-4" onSubmit={sign} noValidate>
      <p className="text-xs" style={muted}>Certificate of Foreign Status of Beneficial Owner for United States Tax Withholding and Reporting (Individuals). Kept encrypted; Trainability gives it to whoever pays you, as the form says.</p>
      <div className="text-sm font-semibold">Part I · Identification of beneficial owner</div>
      {field("1  Name of individual who is the beneficial owner", <input className="cx-input" value={f.name} onChange={e => set("name", e.target.value)} maxLength={120} autoComplete="name" />)}
      {field("2  Country of citizenship", pick(f.citizenship, (v) => set("citizenship", v), "Country of citizenship"))}
      {field("3  Permanent residence address", address("residence"), "Not a P.O. box or in-care-of address.")}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.mailingSame} onChange={e => set("mailingSame", e.target.checked)} style={{ accentColor: "var(--cerulean)" }} /> 4  Mailing address is the same</label>
      {!f.mailingSame && field("4  Mailing address", address("mailing"))}
      {field("5  U.S. taxpayer identification number (SSN or ITIN), if required", <input className="cx-input" value={f.usTin} onChange={e => set("usTin", e.target.value)} maxLength={20} />, "Most people leave this empty.")}
      {field("6a  Foreign tax identifying number", <input className="cx-input" value={f.foreignTin} onChange={e => set("foreignTin", e.target.value)} maxLength={40} disabled={f.noForeignTin} />)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.noForeignTin} onChange={e => set("noForeignTin", e.target.checked)} style={{ accentColor: "var(--cerulean)" }} /> 6b  A foreign tax identifying number isn't legally required</label>
      {field("7  Reference number (optional)", <input className="cx-input" value={f.reference} onChange={e => set("reference", e.target.value)} maxLength={60} />)}
      {field("8  Date of birth", <input type="date" className="cx-input" value={f.dateOfBirth} onChange={e => set("dateOfBirth", e.target.value)} />)}

      <div className="text-sm font-semibold">Part II · Claim of tax treaty benefits <span className="font-normal" style={muted}>(optional)</span></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.treatyOn} onChange={e => set("treatyOn", e.target.checked)} style={{ accentColor: "var(--cerulean)" }} /> I claim treaty benefits</label>
      {f.treatyOn && (
        <div className="grid gap-2">
          {field("9  Resident of (country) within the meaning of the income tax treaty", pick(f.treaty.country, (v) => setIn("treaty", "country", v), "Treaty country"))}
          <div className="grid grid-cols-2 gap-2">
            {field("10  Article and paragraph", <input className="cx-input" value={f.treaty.article} onChange={e => setIn("treaty", "article", e.target.value)} maxLength={30} />)}
            {field("Rate of withholding (%)", <input className="cx-input" value={f.treaty.rate} onChange={e => setIn("treaty", "rate", e.target.value)} maxLength={10} />)}
          </div>
          {field("Type of income", <input className="cx-input" value={f.treaty.income} onChange={e => setIn("treaty", "income", e.target.value)} maxLength={120} />)}
          {field("Additional conditions", <textarea className="cx-input text-sm" rows={2} value={f.treaty.explanation} onChange={e => setIn("treaty", "explanation", e.target.value)} maxLength={500} />)}
        </div>
      )}

      <div className="text-sm font-semibold">Part III · Certification</div>
      {text && (
        <div className="text-xs grid gap-1" style={{ color: "var(--ink-soft)" }}>
          <p>{text.perjury} I further certify under penalties of perjury that:</p>
          <ul className="list-disc pl-5 grid gap-0.5">{text.certification.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.certified} onChange={e => set("certified", e.target.checked)} style={{ accentColor: "var(--cerulean)" }} /> I certify all of the above.</label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.capacity} onChange={e => set("capacity", e.target.checked)} style={{ accentColor: "var(--cerulean)" }} /> {text?.capacity || "I certify that I have the capacity to sign for the person identified on line 1 of this form."}</label>
      {field("Signature: type your name as on line 1", <input className="cx-input" value={f.signature} onChange={e => set("signature", e.target.value)} maxLength={120} style={{ fontStyle: "italic" }} />, `Dated ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.`)}
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      <button type="submit" className="cx-btn-primary w-full py-2.5 text-base flex items-center justify-center gap-2" disabled={busy} aria-busy={busy}>
        {busy ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" /> Signing…</> : <><FileSignature size={18} aria-hidden="true" /> Sign the form</>}
      </button>
      <button type="button" className="cx-quiet w-full text-sm" onClick={onCancel}>Back</button>
    </form>
  );
}
