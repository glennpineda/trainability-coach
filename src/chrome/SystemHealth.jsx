import React, { useEffect, useState } from "react";
import { Copy, HeartPulse, Loader2, RefreshCw } from "lucide-react";
import { apiRequest } from "../lib/api";
import { ConfirmDialog } from "./ConfirmDialog";
import { DialogShell } from "./DialogShell";

/**
 * System health, on Installation (Glenn, 27 Dec 2026: "Something that checked everything like Studio does?", then
 * "All of it"): Studio's (src/components/SystemHealth.jsx, under Business › Diagnostics there), for what Coach depends
 * on: hosting, the database, the files folder, email, texts, Stripe, Billy, notifications and Studio. Green, amber or
 * red, each with when it last worked and why it didn't. The same verdicts, without the detail, answer
 * /api/health/all for a monitor on another server. On the page, not in a dialog, since Installation is its page.
 */

/* Each area's name, in Studio's names where Studio has the same thing. */
const AREAS = [
  ["hosting", "Hosting"],
  ["database", "Database"],
  ["files", "Files folder"],
  ["email", "Email"],
  ["texts", "Texts"],
  ["payouts", "Stripe"],
  ["billy", "Billy"],
  ["notifications", "Notifications"],
  ["garmin", "Garmin"],
  ["studio", "Trainability Studio"],
  ["watcher", "Watched from outside"],
];

/* Studio's ago (OutsideServices.jsx). */
export function ago(iso, now = Date.now()) {
  if (!iso) return null;
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
}
const when = (iso) => (iso ? ago(iso) : "never");

/* Studio's Dot: green, amber or red. */
const Dot = ({ ok, warn = false }) => (
  <span aria-hidden="true" data-dot={!ok ? "bad" : warn ? "warn" : "ok"}
    style={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, background: !ok ? "var(--ember)" : warn ? "var(--amber)" : "var(--moss)" }} />
);

const lastSent = (a, verb = "Last sent") => `${verb} ${when(a.lastOkAt)}`
  + (a.lastFailedAt ? ` · last failed ${when(a.lastFailedAt)}${a.failingNow && a.reason ? `: ${a.reason}` : ""}` : "");

/* The one line under an area's name. */
function detail(key, a) {
  if (a.used === false) return "Not used here";
  switch (key) {
    case "hosting":
      return `Up ${a.uptimeSeconds < 3600 ? `${Math.max(1, Math.round(a.uptimeSeconds / 60))} min` : a.uptimeSeconds < 172800 ? `${Math.round(a.uptimeSeconds / 3600)} h` : `${Math.round(a.uptimeSeconds / 86400)} days`} · ${a.memoryMb} MB in use`
        + (a.diskFreeMb != null ? ` · ${a.diskFreeMb.toLocaleString()} MB free for files` : "");
    case "database":
      return a.ok ? `Answering in ${a.ms} ms` : `Not answering: ${a.error}`;
    case "files":
      if (a.unusable) return `The folder named, ${a.unusable}, can't be written to: Coach is using its own choice`;
      if (!a.ok) return `Can't be written to (${a.error})`;
      return a.made ? "Can be written to" : "Can be written to · made when the first file is saved";
    case "email":
      if (!a.configured) return "Not set up on this server";
      if (a.off) return "Switched off on this server";
      return lastSent(a);
    case "texts":
      if (a.off) return "Switched off on this server";
      return lastSent(a);
    case "payouts": return lastSent(a, "Last answered");
    case "billy": return lastSent(a, "Last answered");
    case "notifications": return lastSent(a);
    case "garmin":
      if (!a.keys) return "The push token is set, but not the app's keys (GARMIN_CLIENT_ID, GARMIN_CLIENT_SECRET)";
      if (!a.pushToken) return "The app's keys are set, but not GARMIN_PUSH_TOKEN (24 characters or more): what the watches send is refused";
      return a.lastOkAt ? `Keys and push token set · last sent something ${when(a.lastOkAt)}` : "Keys and push token set · nothing sent yet: Garmin sends once someone has connected a watch";
    case "studio": return lastSent(a, "Last answered");
    case "watcher":
      return a.lastAt
        ? `Last checked from outside ${when(a.lastAt)}${a.warn ? " — nothing has asked in 3 hours" : ""}`
        : "Nothing outside has checked Coach yet — a monitor asking /api/health/all does";
    default: return "";
  }
}

/* Fine, but never once heard from: no dot, as an unused service has none (Studio's unheard). */
function unheard(key, a) {
  if (!a.ok) return false;
  return ["email", "texts", "payouts", "billy", "notifications", "studio"].includes(key) && !a.lastOkAt && !a.lastFailedAt;
}

/* The watcher key's questions, Studio's words for Coach (Studio's KEY_ASK). */
const KEY_ASK = {
  make: {
    title: "Make a watcher key?",
    words: "From then on, only calls that carry the key count as the watcher. Put it in your monitor straight away, or Watched from outside turns amber after 3 hours. The key is shown once.",
    yes: "Make the key", no: "Dismiss", danger: false,
  },
  renew: {
    title: "Make a new key?",
    words: "The key in use now stops counting at once. Put the new one in your monitor. The new key is shown once.",
    yes: "Make a new key", no: "Keep this one", danger: true,
  },
  remove: {
    title: "Take the key away?",
    words: "Every visit to the health check counts as the watcher again, as it did before there was a key.",
    yes: "Take it away", no: "Keep it", danger: true,
  },
};

function CopyThis({ label, text }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-1">
      <div className="text-xs" style={{ color: "var(--iron)" }}>{label}</div>
      <div className="flex items-start gap-2">
        <code className="flex-1 min-w-0 break-all text-xs rounded-lg p-2" style={{ background: "var(--ghost-fill)" }}>{text}</code>
        <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm inline-flex items-center gap-1.5 flex-none"
          onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}>
          <Copy size={14} aria-hidden="true" /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

export function SystemHealth({ onSignedOut }) {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [turn, setTurn] = useState(0);
  const [loading, setLoading] = useState(false);
  const [keyAsk, setKeyAsk] = useState(null);
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState("");
  const [made, setMade] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiRequest("GET", "/system-health")
      .then(h => { if (alive) { setHealth(h); setError(""); } })
      .catch(err => { if (!alive) return; if (err.status === 401) onSignedOut?.(); else setError(err.message || "Could not check the system."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [turn, onSignedOut]);

  const shown = health ? AREAS.filter(([k]) => health.areas[k]) : [];
  const bad = shown.filter(([k]) => !health.areas[k].ok).map(([, n]) => n);
  const warn = shown.filter(([k]) => health.areas[k].ok && health.areas[k].warn).map(([, n]) => n);

  const doKey = async () => {
    setKeyBusy(true); setKeyError("");
    try {
      const out = keyAsk === "remove" ? await apiRequest("DELETE", "/system-health/watcher-key") : await apiRequest("POST", "/system-health/watcher-key");
      setKeyAsk(null);
      if (out?.key) setMade(out); else setTurn(t => t + 1);
    } catch (err) { setKeyError(err.message || "That didn't go through. Try again."); }
    finally { setKeyBusy(false); }
  };

  return (
    <section className="cx-card p-4 mb-4" data-system-health="">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold flex items-center gap-2">
          <HeartPulse size={18} style={{ color: "var(--accent)" }} aria-hidden="true" /> System health
        </h2>
        <button type="button" className="cx-icon-btn" aria-label="Check again" disabled={loading} onClick={() => setTurn(t => t + 1)}>
          {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
        </button>
      </div>
      <p className="text-sm mt-1 mb-3" style={{ color: "var(--iron)" }}>
        Everything Coach depends on, from the last time each was used — nothing here is sent or charged to check it.
        {health ? ` Version ${health.version}.` : ""}
      </p>

      {!health && !error && <p className="text-sm" style={{ color: "var(--iron)" }}>Checking…</p>}
      {error && <p className="text-sm" style={{ color: "var(--ember)" }}>{error}</p>}

      {health && (
        <>
          <p className="text-sm font-semibold flex items-center gap-1.5 mb-2" data-health-summary=""
            style={{ color: bad.length ? "var(--ember)" : warn.length ? "var(--amber)" : "var(--moss)" }}>
            <Dot ok={!bad.length} warn={!!warn.length} />
            {bad.length ? `Needs a look: ${bad.join(", ")}` : warn.length ? `Worth a look: ${warn.join(", ")}` : "Everything is working"}
          </p>
          <ul className="grid gap-2 sm:grid-cols-2 items-start">
            {shown.map(([k, name]) => {
              const a = health.areas[k];
              const idle = a.used === false || unheard(k, a);
              return (
                <li key={k} className="rounded-lg px-3 py-2.5 text-sm border" style={{ borderColor: "var(--iron-line)" }} data-health-area={k}>
                  <div className="flex items-center gap-1.5 font-semibold" style={{ color: a.ok ? (a.warn ? "var(--amber)" : "var(--ink)") : "var(--ember)" }}>
                    {!idle && <Dot ok={a.ok} warn={!!a.warn} />}
                    {name}
                  </div>
                  <div style={{ color: a.ok ? "var(--iron)" : "var(--ember)" }}>{detail(k, a)}</div>
                  {k === "watcher" && (
                    <div className="mt-2 grid gap-1.5">
                      <div><span className="font-semibold">Watcher key</span>
                        <span style={{ color: "var(--iron)" }}> · {a.keyed ? "Only the watcher's own calls count" : "Every visit counts as the watcher"}</span></div>
                      <div className="flex flex-wrap gap-2">
                        {a.keyed ? (
                          <>
                            <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" onClick={() => setKeyAsk("renew")}>Make a new key</button>
                            <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" onClick={() => setKeyAsk("remove")}>Take it away</button>
                          </>
                        ) : (
                          <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" onClick={() => setKeyAsk("make")}>Make a key</button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {keyAsk && (
        <ConfirmDialog title={KEY_ASK[keyAsk].title} yes={keyBusy ? "Working…" : KEY_ASK[keyAsk].yes} no={KEY_ASK[keyAsk].no}
          danger={KEY_ASK[keyAsk].danger} busy={keyBusy} onYes={doKey} onNo={() => { setKeyAsk(null); setKeyError(""); }}>
          {KEY_ASK[keyAsk].words}
          {keyError && <span className="block mt-2" style={{ color: "var(--ember)" }}>{keyError}</span>}
        </ConfirmDialog>
      )}
      {made && (
        <DialogShell title="The watcher key" onClose={() => { setMade(null); setTurn(t => t + 1); }}
          footer={<button type="button" className="cx-btn-primary w-full py-2 text-base" onClick={() => { setMade(null); setTurn(t => t + 1); }}>OK</button>}>
          <div className="grid gap-3 text-base">
            <p>Copy it now: it isn&apos;t shown again. If it is lost, make a new one.</p>
            <CopyThis label="The key" text={made.key} />
            <CopyThis label="Your monitor's address" text={made.allUrl} />
          </div>
        </DialogShell>
      )}
    </section>
  );
}
