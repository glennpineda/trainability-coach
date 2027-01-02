import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DialogShell } from "./DialogShell";

const muted = { color: "var(--iron)" };

/* The two kinds of account (server/invitations.js KINDS), each with what it is for. */
export const KINDS = [
  { key: "trainer", label: "Trainer", about: "Designs programs for clients" },
  { key: "personal", label: "Personal", about: "Trains themselves" },
];
const kindLabel = (k) => (KINDS.find(x => x.key === k) || KINDS[0]).label;
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const STATE = {
  waiting: (i) => [`Waiting · until ${day(i.expiresAt)}`, "var(--accent)"],
  joined: (i) => [`Joined ${day(i.usedAt)}`, "var(--moss)"],
  expired: () => ["Expired", "var(--iron)"],
  cancelled: () => ["Cancelled", "var(--iron)"],
};

/** The choice of kind, the Designer's cards (its "What kind of program"). */
export function KindChoice({ value, onChange, label = "Kind of account", items = KINDS }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={label}>
      {items.map(k => (
        <button key={k.key} type="button" role="radio" aria-checked={value === k.key} onClick={() => onChange(k.key)} data-kind={k.key}
          className="text-left rounded-xl p-3 border"
          style={value === k.key ? { borderColor: "var(--cerulean)", background: "var(--accent-soft)" } : { borderColor: "var(--iron-line)" }}>
          <span className="block font-medium text-sm">{k.label}</span>
          <span className="block text-xs" style={muted}>{k.about}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Invitations (Glenn, 2 Jan 2027: "Can we have a feature to send an "invitation to create an account" as well?"),
 * Studio's emailed sign-up link (its server/signup-links.js) in a Settings dialog: an email, a name if known and the
 * kind of account, Send invitation; then every invitation this person may see (a master's, all), with its state, Send
 * again and Cancel. Who may send is the server's (a master, or a trainer once Installation allows it).
 */
export function InvitationsDialog({ me, onClose, onSent }) {
  const [list, setList] = useState(null);
  const [days, setDays] = useState(14);
  const [f, setF] = useState({ email: "", name: "", kind: "trainer" });
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState("");
  const [error, setError] = useState(null);
  const load = useCallback(() => apiRequest("GET", "/invitations").then(got => { setList(got.invitations || []); if (got.days) setDays(got.days); }).catch(err => setError({ message: err.message })), []);
  useEffect(() => { load(); }, [load]);

  const send = async (e) => {
    e.preventDefault();
    if (!f.email.trim()) { setError({ message: "Type their email address.", field: "email" }); return; }
    setBusy(true); setError(null);
    try {
      const out = await apiRequest("POST", "/invitations", f);
      setF(d => ({ ...d, email: "", name: "" }));
      onSent?.(out.sent ? `Invitation sent to ${out.invitation.email}.` : `Invitation made for ${out.invitation.email}, but the email couldn't be sent.`);
      await load();
    } catch (err) { setError({ message: err.message, field: err.data?.field }); }
    finally { setBusy(false); }
  };
  const act = async (i, what) => {
    setRowBusy(i.id + what); setError(null);
    try {
      const out = await apiRequest("POST", `/invitations/${i.id}/${what}`);
      if (what === "again") onSent?.(out.sent ? `Sent again to ${i.email}.` : `The email to ${i.email} couldn't be sent.`);
      await load();
    } catch (err) { setError({ message: err.message }); }
    finally { setRowBusy(""); }
  };
  const input = (k, props) => (
    <input className="cx-input" value={f[k]} onChange={e => { setF(d => ({ ...d, [k]: e.target.value })); setError(null); }}
      aria-invalid={error?.field === k || undefined} style={{ color: "var(--ink)", ...(error?.field === k ? { borderColor: "var(--ember)" } : {}) }} {...props} />
  );
  const lab = (name, el) => <label className="grid gap-1 min-w-0 text-[13px]" style={muted}>{name}{el}</label>;

  return (
    <DialogShell title="Invitations" onClose={onClose}>
      <form className="grid gap-3" onSubmit={send} noValidate data-invite-form="">
        <p className="text-sm" style={muted}>
          Invite someone to make a Coach account. They get an email with a link that works once, for {days} days.
        </p>
        {lab("Their email", input("email", { type: "email", maxLength: 190, autoComplete: "off", autoFocus: true }))}
        {lab(<span>Their name (optional)</span>, input("name", { maxLength: 120, autoComplete: "off" }))}
        <div className="grid gap-1 text-[13px]" style={muted}>Kind of account<KindChoice value={f.kind} onChange={(kind) => setF(d => ({ ...d, kind }))} /></div>
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error.message}</p>}
        <button type="submit" className="cx-btn-primary py-2.5 text-sm inline-flex items-center justify-center gap-2" disabled={busy} aria-busy={busy}>
          {busy ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Sending…</> : <><Send size={16} aria-hidden="true" /> Send invitation</>}
        </button>
      </form>

      <h3 className="font-semibold text-sm mt-6 mb-2">Sent</h3>
      {!list && <p className="text-sm" style={muted}>Reading…</p>}
      {list && !list.length && <p className="text-sm" style={muted}>No invitations yet.</p>}
      {list && list.length > 0 && (
        <ul className="grid gap-2" data-invite-list="">
          {list.map(i => {
            const [words, color] = STATE[i.state](i);
            return (
              <li key={i.id} className="rounded-xl border p-3 text-sm" style={{ borderColor: "var(--iron-line)" }} data-invite={i.state}>
                <div className="font-medium break-words">{i.name || i.email}</div>
                {i.name && <div className="break-all" style={muted}>{i.email}</div>}
                <div className="text-xs mt-1" style={muted}>
                  {kindLabel(i.kind)} · <span style={{ color }}>{words}</span>{i.by !== me?.id && i.byName ? ` · from ${i.byName}` : ""}
                </div>
                {i.state !== "joined" && (
                  <div className="flex gap-4 mt-2">
                    <button type="button" className="cx-link text-sm" disabled={!!rowBusy} onClick={() => act(i, "again")} data-invite-again="">
                      {rowBusy === i.id + "again" ? "Sending…" : "Send again"}
                    </button>
                    {i.state === "waiting" && (
                      <button type="button" className="cx-link text-sm" disabled={!!rowBusy} onClick={() => act(i, "cancel")} data-invite-cancel="">
                        {rowBusy === i.id + "cancel" ? "Cancelling…" : "Cancel"}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DialogShell>
  );
}
