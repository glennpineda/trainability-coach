import React, { useEffect, useState } from "react";
import { BadgeCheck, ChevronRight, Eye, EyeOff, FileText, MessageSquareWarning } from "lucide-react";
import { apiRequest, API } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { LoadingLine } from "../chrome/LoadingLine";
import { StorePreview, StatusPill, dateWords, money } from "./StoreListing";

/*
 * The Program Store for masters, on Settings (step 3, getting listed; Glenn, 31 Dec 2026: "Masters let them in", "Any
 * master"): the store's switch, the Primary Master's alone ("let's put the program store behind a master switch …
 * not visible anywhere publicly"), the listings waiting for review, those on sale, and the trainers who may list.
 * Studio's Store has no review of its own to copy; the steps are its approvals' (Approve, Ask for changes with a
 * note) and its switches' look.
 */
const muted = { color: "var(--iron)" };
const line = { borderColor: "var(--line)" };

function Switch({ on, label, onChange, busy, data }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} disabled={busy} className="flex items-center gap-2.5 text-sm text-left" onClick={() => onChange(!on)} {...data}>
      <span className={`cx-switch${on ? " cx-switch-on" : ""}`} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export function StoreReviewDialog({ onClose, onSignedOut }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState(null);
  const fail = (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };
  useEffect(() => { apiRequest("GET", "/store/review").then(setData).catch(fail); }, []);

  const send = async (method, path, body, keep) => {
    setBusy(true); setError("");
    try { const out = await apiRequest(method, path, body); keep(out); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };

  if (openId) return <ReviewOne id={openId} onBack={(out) => { if (out) setData(out); setOpenId(null); }} onSignedOut={onSignedOut} />;

  return (
    <DialogShell title="Program Store" onClose={onClose} wide>
      {error && <p className="text-sm mb-3" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {!data ? (!error && <LoadingLine />) : (
        <div className="grid gap-5" data-store-review="">
          <section aria-label="The store" className="grid gap-1.5" data-store-switch="">
            <h3 className="text-sm font-semibold">The store</h3>
            {data.canOpen
              ? <Switch on={data.open} busy={busy} label="Open the Program Store" data={{ "data-store-open": "" }}
                  onChange={(on) => send("PUT", "/store/open", { on }, (o) => setData(d => ({ ...d, open: o.open })))} />
              : <p className="text-sm">{data.open ? "Open." : "Closed."}</p>}
            <p className="text-sm" style={muted}>
              {data.open
                ? "Clients, members and visitors can see the programs listed."
                : `Closed: nobody outside Coach sees it, its pictures included. Trainers can still send programs for review, and those approved go on sale when ${data.canOpen ? "you open it" : "the Primary Master opens it"}.`}
            </p>
          </section>

          <section aria-label="Waiting for review" data-store-waiting="">
            <h3 className="text-sm font-semibold flex items-center gap-2">Waiting for review
              {data.waiting.length > 0 && <span className="tabular-nums" style={{ color: "var(--accent)" }}>{data.waiting.length}</span>}</h3>
            {data.waiting.length === 0
              ? <p className="text-sm mt-1" style={muted}>Nothing waiting. Every master is told when a trainer sends one.</p>
              : <ul className="mt-1 -mx-2">{data.waiting.map(w => (
                  <li key={w.id}>
                    <button type="button" className="w-full text-left px-2 py-2 rounded-lg flex items-center gap-3" onClick={() => setOpenId(w.id)} data-store-waiting-row={w.id}>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium block">{w.name}</span>
                        <span className="text-sm" style={muted}>{w.author} · sent {dateWords(w.sentAt)}{w.again ? " · changes to a listed program" : ""}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" style={muted} />
                    </button>
                  </li>))}
                </ul>}
          </section>

          <section aria-label="On sale" data-store-listed="">
            <h3 className="text-sm font-semibold">On sale</h3>
            {data.listed.length === 0
              ? <p className="text-sm mt-1" style={muted}>No programs listed yet.</p>
              : <ul className="mt-1 grid">{data.listed.map(x => (
                  <li key={x.id} className="py-2 border-t first:border-t-0 flex items-center gap-3" style={line}>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium block">{x.name}</span>
                      <span className="text-sm" style={muted}>{x.author} · listed {dateWords(x.listedAt)}</span>
                    </span>
                    <button type="button" className="cx-btn-row" disabled={busy} onClick={() => send("POST", `/store/review/${x.id}/off`, {}, setData)} data-store-master-off={x.id}>
                      <EyeOff size={15} aria-hidden="true" /> Take it off sale
                    </button>
                  </li>))}
                </ul>}
          </section>

          <StoreSales onSignedOut={onSignedOut} />

          <section aria-label="Trainers who may list" data-store-trainers="">
            <h3 className="text-sm font-semibold">Trainers who may list</h3>
            <p className="text-sm" style={muted}>A trainer sends programs for review only once a master lets them in. Turning it off keeps their programs on sale.</p>
            {data.trainers.length === 0
              ? <p className="text-sm mt-2" style={muted}>No trainer has a template yet.</p>
              : <ul className="mt-2 grid gap-2.5">{data.trainers.map(t => (
                  <li key={t.id} className="grid gap-0.5" data-store-trainer={t.id}>
                    <Switch on={t.mayList} busy={busy} label={t.name} data={{ "data-store-may-list": t.id }}
                      onChange={(on) => send("PUT", `/store/may-list/${encodeURIComponent(t.id)}`, { on }, (o) => setData(d => ({ ...d, trainers: o.trainers })))} />
                    <span className="text-xs pl-12" style={t.askedAt && !t.mayList ? { color: "var(--accent)", fontWeight: 500 } : muted}>
                      {[t.askedAt && !t.mayList ? `Asked to list ${dateWords(t.askedAt)}` : "", `${t.templates} template${t.templates === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                    </span>
                  </li>))}
                </ul>}
          </section>
        </div>
      )}
    </DialogShell>
  );
}

/*
 * Sales (step 5; Glenn, 1 Jan 2027: "Start step 5"): every program got from the store, newest first, and a refund of
 * the whole sale with a reason, Studio's rule for its refunds. Refunded, the copy is hidden from the buyer.
 */
function StoreSales({ onSignedOut }) {
  const [data, setData] = useState(null);
  const [asking, setAsking] = useState(null);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { apiRequest("GET", "/store/sales").then(setData).catch(err => { if (err.status === 401) onSignedOut?.(); else setError(err.message); }); }, []);
  const refund = async () => {
    setBusy(true); setError("");
    try { setData(await apiRequest("POST", `/store/sales/${asking.id}/refund`, { why })); setAsking(null); setWhy(""); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <section aria-label="Sales" data-store-sales="">
      <h3 className="text-sm font-semibold">Sales</h3>
      {data && !data.cards && <p className="text-sm" style={muted}>Free programs only for now: card payments open once Coach's Stripe keys are set on the host.</p>}
      {error && !asking && <p className="text-sm mt-1" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {!data ? (!error && <LoadingLine />) : data.sales.length === 0
        ? <p className="text-sm mt-1" style={muted}>Nobody has got a program yet.</p>
        : <ul className="mt-1 grid">{data.sales.map(x => (
            <li key={x.id} className="py-2 border-t first:border-t-0 flex items-center gap-3" style={line} data-store-sale={x.status}>
              <span className="min-w-0 flex-1">
                <span className="font-medium block">{x.title}</span>
                <span className="text-sm" style={muted}>{[x.buyer || "A client", x.priceCents ? money(x.priceCents) : "Free", dateWords(x.at)].join(" · ")}</span>
                {x.status === "refunded" && <span className="text-xs block" style={muted}>Refunded {dateWords(x.refundedAt)}{x.refundedBy ? ` by ${x.refundedBy}` : ""}{x.refundWhy ? `: ${x.refundWhy}` : ""}</span>}
              </span>
              {x.status === "paid" && x.priceCents > 0 && (
                <button type="button" className="cx-btn-row" onClick={() => { setAsking(x); setError(""); }} data-store-refund={x.id}>Refund</button>
              )}
            </li>))}
          </ul>}
      {asking && (
        <DialogShell title={`Refund ${money(asking.priceCents)}?`} onClose={() => { if (!busy) { setAsking(null); setWhy(""); } }}
          footer={<div className="cx-btn-share">
            <button type="button" className="cx-btn-ember py-2.5 text-sm" disabled={busy || !why.trim()} aria-busy={busy} onClick={refund} data-store-refund-yes="">Refund</button>
            <button type="button" className="cx-quiet py-2.5 text-sm" onClick={() => { setAsking(null); setWhy(""); }} disabled={busy}>Cancel</button>
          </div>}>
          <p className="text-sm" style={muted}>{asking.buyer || "The buyer"} gets back all of {money(asking.priceCents)} for “{asking.title}”, and it's hidden from their page. Their trainer still sees it and what they logged.</p>
          <label className="grid gap-1 mt-3 text-sm">
            <span>Why is it refunded?</span>
            <input className="cx-input" value={why} maxLength={400} onChange={e => setWhy(e.target.value)} autoFocus data-store-refund-why="" />
          </label>
          {error && <p className="text-sm mt-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </DialogShell>
      )}
    </section>
  );
}

/* One listing waiting: what was sent, the author's certificates, and the decision. */
function ReviewOne({ id, onBack, onSignedOut }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState(false);
  const fail = (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };
  useEffect(() => { apiRequest("GET", `/store/review/${id}`).then(setP).catch(fail); }, [id]);
  const decide = async (route, body) => {
    setBusy(true); setError("");
    try { onBack(await apiRequest("POST", `/store/review/${id}/${route}`, body)); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };
  if (preview && p) return <StorePreview p={p} onClose={() => setPreview(false)} />;
  const l = p?.storeListing;
  const footer = p && (asking
    ? <div className="grid gap-2 w-full">
        <label className="text-sm font-semibold" htmlFor="store-changes-note">What should they change?</label>
        <textarea id="store-changes-note" className="cx-input" rows={3} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Say who it isn't for, and add a picture of a session." data-store-note="" />
        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" className="cx-quiet px-3 py-2 text-sm" onClick={() => { setAsking(false); setNote(""); }}>Cancel</button>
          <button type="button" className="cx-btn-primary px-4 py-2 text-sm" disabled={busy || !note.trim()} onClick={() => decide("changes", { note })} data-store-send-changes="">Send to the trainer</button>
        </div>
      </div>
    : <div className="flex flex-wrap gap-2 justify-end w-full">
        <button type="button" className="cx-btn-quiet px-4 py-2 text-sm inline-flex items-center gap-1.5" disabled={busy} onClick={() => setAsking(true)} data-store-ask-changes="">
          <MessageSquareWarning size={15} aria-hidden="true" /> Ask for changes
        </button>
        <button type="button" className="cx-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5" disabled={busy} onClick={() => decide("approve")} data-store-approve="">
          <BadgeCheck size={15} aria-hidden="true" /> Approve
        </button>
      </div>);
  return (
    <DialogShell title={l ? (l.title || p.name) : "Review"} onClose={() => onBack(null)} wide footer={footer}>
      {error && <p className="text-sm mb-3" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {!p ? (!error && <LoadingLine />) : (
        <div className="grid gap-4" data-store-review-one={id}>
          <div className="flex items-center gap-2 flex-wrap">
            <StatusPill status={l.status} />
            <span className="text-sm" style={muted}>{l.author?.name} · sent {dateWords(l.review.at)}{l.listedAt ? " · changes to a listed program" : ""}</span>
          </div>
          {l.review.note && <div className="cx-card p-3 text-sm"><div className="text-xs" style={muted}>Their note</div><p className="mt-1 whitespace-pre-line">{l.review.note}</p></div>}
          <div className="grid gap-1 text-sm">
            <div><b>{l.line}</b></div>
            <div style={muted}>{[l.categories.find(c => c.key === l.category)?.label, l.priceCents != null ? money(l.priceCents) : "", l.facts?.weeks ? `${l.facts.weeks} weeks` : "", l.facts?.daysAWeek ? `${l.facts.daysAWeek} days a week` : ""].filter(Boolean).join(" · ")}</div>
          </div>
          <button type="button" className="text-sm cx-link justify-self-start" onClick={() => setPreview(true)} data-store-review-preview=""><Eye size={15} aria-hidden="true" /> See the listing as buyers will</button>
          <section aria-label="Their certificates" data-store-review-certificates="">
            <h3 className="text-sm font-semibold">Their certificates</h3>
            {p.authorDocuments.length === 0
              ? <p className="text-sm mt-1" style={muted}>None on file. Their listing shows no credentials.</p>
              : <ul className="mt-1 grid gap-1.5">{p.authorDocuments.map(c => (
                  <li key={c.id} className="flex items-center gap-2 text-sm">
                    <FileText size={15} aria-hidden="true" style={{ color: "var(--accent)", flexShrink: 0 }} />
                    <a className="cx-link" href={`${API}/api/store/review/credentials/${c.id}/file`} target="_blank" rel="noreferrer">{c.name}</a>
                    <span style={c.inDate ? muted : { color: "var(--ember)" }}>{c.inDate ? `until ${dateWords(c.expiresOn)}` : `ran out ${dateWords(c.expiresOn)}`}</span>
                  </li>))}
                </ul>}
          </section>
          <p className="text-xs" style={muted}>Approving puts it on sale as it is now. If they change it later, the store keeps this copy until a master approves the changes.</p>
        </div>
      )}
    </DialogShell>
  );
}
