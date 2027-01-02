import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, Camera, HeartPulse, ChevronLeft, ClipboardList, FileBarChart, Paperclip, PenSquare, PenLine, Image as ImageIcon, Ruler, Search, Send, X, RefreshCw } from "lucide-react";
import { todayIso as localDay } from "../lib/date";
import { apiRequest } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { TabHeading } from "./TabHeading";
import { uploadAttachment, fileUrl } from "../messages/upload";
import { rowsOf } from "../lib/measures";
import { describe, titleOf } from "../lib/fitness-tests";
import { Face } from "../clients/Face";
import { usePoll } from "../hooks/usePoll";
import { LoadingLine, EmptyState } from "../chrome/LoadingLine";
import { AssistantMark } from "../billy/AssistantMark";
import { BillyPanel, hasAnswer, billyMood } from "../billy/Billy";
import { BusyWords } from "../chrome/BusyWords";
import { NotificationsDialog, currentSubscription } from "../chrome/NotificationsDialog";

/* A mouse and keyboard, for the ↵ beside Send (Studio's `KEYBOARD`). */
const KEYBOARD = typeof window !== "undefined" && !!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;

/*
 * Messages (Glenn, 18 Oct 2026: "Let's do messages now, apart from basic
 * messaging, we should be able to attach pictures, videos, workout programs,
 * and even measurements (we are adding in the future)"). The trainer's
 * side: their conversations, newest first, and one client's opened, with a
 * box to write in and a paperclip for a picture or video, a program, and
 * measurements (a set from the client's details). The client reads and answers on Studio's
 * client page; Coach keeps the messages (server/messages.js).
 *
 * Studio has no messaging to copy. The bubbles are Billy's panel's (the
 * trainer's own words in the accent's pale fill, on the right), the send
 * button and paperclip are his, and the bottom bar's count is Studio's.
 */

const STORE = "coach-thread";
const initials = (c) => `${(c.firstName || c.clientName || "")[0] || ""}${(c.lastName || (c.clientName || "").split(" ")[1] || "")[0] || ""}`.toUpperCase();
export const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
function when(iso) {
  const d = new Date(iso);
  if (sameDay(d, Date.now())) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
export const dayLine = (iso) => (sameDay(iso, Date.now()) ? "Today"
  : sameDay(iso, Date.now() - 864e5) ? "Yesterday"
  : new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }));
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* Their photo from Studio, else their initials: white on Cerulean, as on
   Clients, so a person looks the same on both pages (calm look). */
function Initials({ who, size = 40 }) {
  return (
    <Face photoUrl={who.photoUrl} size={size}>
      <span className={`flex-none rounded-full flex items-center justify-center font-semibold ${size < 36 ? "text-xs" : "text-sm"}`}
        style={{ width: size, height: size, background: "var(--fill-cerulean)", color: "#fff" }} aria-hidden="true">
        {initials(who)}
      </span>
    </Face>
  );
}

/* What the list says of the last message. */
function lastLine(c) {
  if (!c.last) return "";
  const words = c.last.text || (c.last.attachments ? plural(c.last.attachments, "attachment") : "");
  return c.last.authorKind === "trainer" ? `You: ${words}` : words;
}

/* Billy's row, first in the list (Studio's ChatPanel `BillyRow`; Glenn, 25 Dec 2026, reviewing Getting around:
   "Billy into Messages"): his face, with the mood it has, and what he is. */
function BillyRow({ billy, on, onOpen }) {
  const waiting = hasAnswer(billy);
  return (
    <button type="button" onClick={onOpen} data-billy-row="" className="w-full text-left px-4 py-3 flex items-center gap-3 border-b"
      style={{ borderColor: "var(--iron-line)", background: on ? "var(--accent-soft)" : "transparent" }}>
      <span className="relative flex-none inline-flex items-center justify-center" style={{ width: 40, height: 40 }}>
        <AssistantMark size={40} id="billy-row" mood={billyMood(billy)} />
        {!on && waiting && <span className="cx-billy-dot" aria-hidden="true" />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-medium truncate">Billy</span>
        <span className="block text-sm truncate" style={{ color: "var(--iron)" }}>
          {billy.asking ? "Looking…" : waiting ? "His answer is still here" : "Automated assistant · 24/7"}
        </span>
      </span>
    </button>
  );
}

/* The head of a conversation in the panel: back (not where the list is beside it), then who it is with. */
function PaneHead({ wide, onBack, children }) {
  return (
    <div className="flex-none flex items-center gap-2 px-3 py-2.5 border-b" style={{ borderColor: "var(--iron-line)" }}>
      {!wide && <button type="button" className="cx-icon-btn cx-icon-bare" aria-label="All messages" title="Back" onClick={onBack}><ChevronLeft size={22} aria-hidden="true" /></button>}
      {children}
    </div>
  );
}

/* His conversation, opened from his row: his panel, its box at the foot (Studio's `BillyThread`). */
function BillyThread({ billy, wide, onBack }) {
  return (
    <>
      <PaneHead wide={wide} onBack={onBack}><h2 className="cx-display text-lg truncate">Billy</h2></PaneHead>
      <BillyPanel billy={billy} inline />
    </>
  );
}

const LIST_EVERY_MS = 10_000;    // Studio's ChatPanel
const THREAD_EVERY_MS = 4_000;

export function MessagesTab({ clients, onSignedOut, onUnread, billy }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(() => { try { return sessionStorage.getItem(STORE) || null; } catch { return null; } });
  const [picking, setPicking] = useState(false);
  useEffect(() => { try { open ? sessionStorage.setItem(STORE, open) : sessionStorage.removeItem(STORE); } catch { /* not kept */ } }, [open]);
  /* Billy kept open from before, once he isn't here: the list (review phase 5). */
  useEffect(() => { if (open === "billy" && billy && !billy.available) setOpen(null); }, [open, billy]);

  /* The newest 50 until Show older (Studio's Run 31, O-2); a list that hasn't changed is left as it is, so no row is
     drawn again every 10 seconds. */
  const [older, setOlder] = useState(false);
  const was = useRef("");
  const load = useCallback(() => {
    apiRequest("GET", `/messages${older ? "?older=1" : ""}`)
      .then(d => {
        const text = JSON.stringify(d);
        if (text !== was.current) { was.current = text; setList(d); }
        setError(""); onUnread?.(d.unread || 0);
      })
      .catch(err => {
        if (err.status === 401) return onSignedOut?.();
        setError(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : "Your messages couldn't be loaded. Try again in a minute.");
      });
  }, [onSignedOut, onUnread, older]);
  useEffect(() => { load(); }, [load]);
  /* His panel from the header folds away here, where he has his own row. */
  const putBillyAway = billy?.setOpen;
  useEffect(() => { putBillyAway?.(false); }, [putBillyAway]);
  usePoll(load, LIST_EVERY_MS);

  /* Side by side where the panel is wide enough (Studio's, 720px; Glenn, 3 Nov 2026); otherwise the list, then the
     conversation, with a way back. */
  const panel = useRef(null);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const el = panel.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const see = new ResizeObserver(() => setWide(el.clientWidth >= 720));
    see.observe(el);
    return () => see.disconnect();
  }, []);

  const billyOn = open === "billy" && !!billy?.available;
  const shown = billyOn || (open && open !== "billy");
  const available = list?.available;

  return (
    <div className="max-w-5xl mx-auto px-4">
      <div className="flex items-center justify-between gap-3">
        <TabHeading>Messages</TabHeading>
        {available && (
          <button type="button" className="cx-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5" onClick={() => setPicking(true)}>
            <PenSquare size={16} aria-hidden="true" /> New message
          </button>
        )}
      </div>
      {picking && <PickClient clients={clients} onPick={(id) => { setPicking(false); setOpen(id); }} onClose={() => setPicking(false)} />}
      {/* The frosted frame of the Clients list, holding the list and the conversation (Studio's Chat panel). */}
      {/* Its height (index.css .cx-messages-panel): the page between the heading and the bottom bar, as Studio's Chat
          panel is a card of its own height with the list and the conversation scrolling inside it. */}
      <div ref={panel} className="cx-card cx-panel cx-frost-behind overflow-hidden flex cx-messages-panel" data-messages-panel="" data-wide={wide ? "" : undefined}>
        <div className={`${shown && !wide ? "hidden" : "flex"} flex-col min-h-0 ${wide ? "w-80 flex-none border-r" : "w-full"}`} style={{ borderColor: "var(--iron-line)" }}>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {billy?.available && <BillyRow billy={billy} on={billyOn && wide} onOpen={() => setOpen("billy")} />}
            {error ? (
              <div className="p-6 text-center">
                <p className="text-sm" style={{ color: "var(--ember)" }}>{error}</p>
                <button type="button" onClick={() => { setList(null); load(); }} className="cx-btn-row mt-3"><RefreshCw size={16} aria-hidden="true" /> Try again</button>
              </div>
            ) : !list ? (
              <LoadingLine className="py-8 justify-center">Finding your messages…</LoadingLine>
            ) : !available ? (
              <EmptyState>
                Your clients read messages on Trainability&apos;s client page. Once your Coach account is linked to your Trainability account
                and your clients are moved there, you can write to them here.
              </EmptyState>
            ) : list.conversations.length === 0 ? (
              <EmptyState>No messages yet. Tap <strong>New message</strong> to write to a client.</EmptyState>
            ) : list.conversations.map(c => (
              <button key={c.id} type="button" onClick={() => setOpen(c.clientId)} data-conversation={c.clientId}
                className="w-full text-left px-4 py-3 flex items-center gap-3 border-b"
                style={{ borderColor: "var(--iron-line)", background: wide && open === c.clientId ? "var(--accent-soft)" : "transparent" }}>
                <Initials who={c} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    {/* Unread in bold, as Studio's. */}
                    <span className={`truncate ${c.unread ? "font-bold" : "font-medium"}`}>{c.clientName}</span>
                    <span className="text-xs flex-none" style={{ color: c.unread ? "var(--accent)" : "var(--iron)" }}>{when(c.lastAt)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm truncate" style={{ color: c.unread ? "var(--ink)" : "var(--iron)" }}>{lastLine(c)}</span>
                    {c.unread > 0 && (
                      <span className="flex-none text-[11px] font-semibold rounded-full px-1.5 min-w-[18px] h-[18px] inline-flex items-center justify-center"
                        style={{ background: "var(--fill-cerulean)", color: "#fff" }} aria-label={`${c.unread} new`}>{c.unread > 9 ? "9+" : c.unread}</span>
                    )}
                  </span>
                </span>
              </button>
            ))}
            {list?.more && !older && (
              <div className="p-3">
                <button type="button" className="cx-btn-quiet w-full py-2 text-sm" onClick={() => setOlder(true)}>Show older</button>
              </div>
            )}
          </div>
          {available && <MessageAlerts />}
        </div>
        <div className={`${shown || wide ? "flex" : "hidden"} flex-1 min-w-0 flex-col min-h-0`}>
          {billyOn ? <BillyThread billy={billy} wide={wide} onBack={() => setOpen(null)} />
            : shown ? <Thread key={open} clientId={open} clients={clients} wide={wide} canDraft={!!billy?.available} onBack={() => setOpen(null)} onSignedOut={onSignedOut} onRead={load} />
            : <div className="m-auto p-6"><EmptyState>Pick a conversation, or tap <strong>New message</strong>.</EmptyState></div>}
        </div>
      </div>
    </div>
  );
}

/**
 * Their Messages notification, held at the foot of the list (Studio's ChatPanel `ChatAlerts`; Glenn, 3 Nov 2026:
 * "have the communication setting for it at the bottom (sticky)"): what it is on this device now, and Change for the
 * Notifications box the account menu opens. Not where this server has no notifications, or they offer no messages.
 */
function MessageAlerts() {
  const [push, setPush] = useState(null);
  const [state, setState] = useState({ on: false, kinds: [] });
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const got = await apiRequest("GET", "/push");
        if (!live || !got.publicKey || !got.kinds?.some(k => k.kind === "client_message")) return;
        const sub = await currentSubscription().catch(() => null);
        if (sub) { const found = await apiRequest("POST", "/push/lookup", { endpoint: sub.endpoint }); if (live) setState(found); }
        if (live) setPush(got);
      } catch { /* no row is the right answer to a server that can't say */ }
    })();
    return () => { live = false; };
  }, []);
  if (!push) return null;
  const on = state.on && state.kinds.includes("client_message");
  const words = on ? "Notification" : state.on ? "Off: the count in Messages alone" : "Count only: off on this device";
  return (
    <div className="flex-none flex items-center gap-2 px-3 py-2 border-t" data-message-alerts="" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)" }}>
      <Bell size={16} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />
      <span className="flex-1 min-w-0 text-sm">
        <span className="font-medium">Messages from clients</span>
        <span className="block text-xs" style={{ color: "var(--iron)" }}>{words}</span>
      </span>
      <button type="button" className="cx-btn-quiet px-3 py-1 text-sm flex-none" onClick={() => setChanging(true)}>Change</button>
      {changing && <NotificationsDialog info={push} state={state} setState={setState} onClose={() => setChanging(false)} />}
    </div>
  );
}

/* Who to write to: the trainer's active clients, searchable. */
function PickClient({ clients, onPick, onClose }) {
  const [q, setQ] = useState("");
  const active = (clients || []).filter(c => !c.archived);
  const shown = active.filter(c => `${c.firstName} ${c.lastName}`.toLowerCase().includes(q.trim().toLowerCase()));
  /* A dialog, as Studio's searchable person picker opens: the search at
     the top and the clients under it (calm look), in place of a box that
     pushed the conversations down. */
  return (
    <DialogShell title="New message" onClose={onClose}>
      <label className="relative block mb-3">
        <span className="sr-only">Search clients</span>
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--iron)" }} aria-hidden="true" />
        <input autoFocus type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Write to…" className="cx-input" style={{ paddingLeft: "2.4rem" }} />
      </label>
      <div className="rounded-[10px] border overflow-hidden" style={{ borderColor: "var(--iron-line)" }}>
        {shown.length === 0 && (clients === undefined ? <LoadingLine className="p-4 justify-center" />
          : <p className="p-4 text-sm text-center" style={{ color: "var(--iron)" }}>No client by that name.</p>)}
        {shown.map(c => (
          <button key={c.id} type="button" onClick={() => onPick(c.id)} className="w-full text-left px-4 py-2.5 flex items-center gap-3 border-t first:border-t-0" style={{ borderColor: "var(--iron-line)" }}>
            <Initials who={c} size={32} />
            <span className="font-medium">{c.firstName} {c.lastName}</span>
          </button>
        ))}
      </div>
    </DialogShell>
  );
}

/* ------------------------------------------------------------ one conversation */

/* A sent thing's card: to its printed page for the trainer; for a client on /me (`plain`), the card alone. */
function Sent({ id, plain, children, ...rest }) {
  return plain ? <div {...rest}>{children}</div> : <a href={`/print/sent/${id}`} target="_blank" rel="noreferrer" {...rest}>{children}</a>;
}

/* `forClient`: on the client's own page (review phase 6), its files by their addresses there. */
export function Attachment({ a, forClient = false }) {
  const src = forClient ? a.url : fileUrl(a.id);
  if (a.kind === "picture") {
    return (
      <a href={src} target="_blank" rel="noreferrer" className="block">
        <img src={src} alt={a.name || "A picture"} loading="lazy" className="rounded-xl block max-w-full"
          style={{ width: 240, aspectRatio: a.width && a.height ? `${a.width} / ${a.height}` : undefined, objectFit: "cover", background: "var(--ghost-fill)" }} />
      </a>
    );
  }
  if (a.kind === "video") {
    return (
      <video controls playsInline preload="none" poster={a.still || undefined} src={src} className="rounded-xl block max-w-full"
        style={{ width: 260, aspectRatio: a.width && a.height ? `${a.width} / ${a.height}` : "16 / 9", background: "#000" }} />
    );
  }
  if (a.kind === "program") {
    return (
      <Sent id={a.id} plain={forClient}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 border text-left" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)", width: 260, maxWidth: "100%" }}>
        <span className="flex-none w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--accent-soft)" }}>
          <ClipboardList size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-medium truncate" style={{ color: "var(--ink)" }}>{a.program?.name || a.name}</span>
          <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>
            {[a.program?.goalLabel, a.program?.kindLabel, a.program ? plural(a.program.days, "day") : null].filter(Boolean).join(" · ")}
          </span>
        </span>
      </Sent>
    );
  }
  if (a.kind === "measurements") {
    const d = a.measurements || {};
    /* The first three a client looks for, after the height: weight, BMI, body fat. */
    const shown = rowsOf(d.values, null, d.units, { heightCm: d.heightCm ?? null, sex: d.sex ?? null }).filter(r => r.key !== "height").slice(0, 3).map(r => `${r.label} ${r.text}`);
    return (
      <Sent id={a.id} plain={forClient}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 border text-left" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)", width: 260, maxWidth: "100%" }}>
        <span className="flex-none w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--accent-soft)" }}>
          <Ruler size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-medium truncate" style={{ color: "var(--ink)" }}>Measurements{d.takenOn ? ` · ${shortDate(d.takenOn)}` : ""}</span>
          <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>{shown.join(" · ")}</span>
        </span>
      </Sent>
    );
  }
  if (a.kind === "photos") {
    const d = a.photos || {};
    const sets = d.sets || [];
    /* Hidden since the client stopped agreeing to photos (Run 1, A-14). */
    if (d.hidden) return (
      <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 border" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)", width: 260, maxWidth: "100%" }}>
        <span className="flex-none w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--ghost-fill)" }}>
          <Camera size={18} style={{ color: "var(--iron)" }} aria-hidden="true" />
        </span>
        <span className="min-w-0 text-xs" style={{ color: "var(--iron)" }}>
          <span className="block font-medium text-sm">Progress photos hidden</span>
          {d.clientName ? d.clientName.split(" ")[0] : "The client"} no longer agrees to progress photos.
        </span>
      </div>
    );
    return (
      <Sent id={a.id} plain={forClient}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 border text-left" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)", width: 260, maxWidth: "100%" }}>
        <span className="flex-none flex gap-1">
          {sets.map((x, n) => { const first = x.photos?.front || Object.values(x.photos || {})[0]; return first
            ? <img key={n} src={first} alt="" className="w-9 h-12 rounded-md object-cover" style={{ background: "var(--ghost-fill)" }} />
            : <span key={n} className="w-9 h-12 rounded-md flex items-center justify-center" style={{ background: "var(--accent-soft)" }}><Camera size={16} style={{ color: "var(--accent)" }} aria-hidden="true" /></span>; })}
        </span>
        <span className="min-w-0">
          <span className="block font-medium truncate" style={{ color: "var(--ink)" }}>Progress photos</span>
          <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>{sets.map(x => shortDate(x.takenOn)).join(" and ")}{sets.length > 1 ? ", compared" : ""}</span>
        </span>
      </Sent>
    );
  }
  if (a.kind === "report") {
    const d = a.report || {};
    const parts = [d.measurements && "measurements", d.tests?.length && `${d.tests.length} test${d.tests.length === 1 ? "" : "s"}`, d.photos && (d.photos.hidden ? "photos hidden" : "photos")].filter(Boolean);
    return (
      <Sent id={a.id} plain={forClient}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 border text-left" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)", width: 260, maxWidth: "100%" }}>
        <span className="flex-none w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--accent-soft)" }}>
          <FileBarChart size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-medium truncate" style={{ color: "var(--ink)" }}>Progress report{d.madeOn ? ` · ${shortDate(d.madeOn)}` : ""}</span>
          <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>{parts.join(", ")}</span>
        </span>
      </Sent>
    );
  }
  if (a.kind === "test") {
    const d = a.test || {};
    const shown = d.kind ? describe(d, d.units) : null;
    return (
      <Sent id={a.id} plain={forClient}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 border text-left" style={{ borderColor: "var(--iron-line)", background: "var(--chalk)", width: 260, maxWidth: "100%" }}>
        <span className="flex-none w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--accent-soft)" }}>
          <HeartPulse size={18} style={{ color: "var(--accent)" }} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-medium truncate" style={{ color: "var(--ink)" }}>{d.kind ? titleOf(d, { short: true }) : "Fitness test"}{d.takenOn ? ` · ${shortDate(d.takenOn)}` : ""}</span>
          <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>{shown ? [shown.text, shown.rating].filter(Boolean).join(" · ") : ""}</span>
        </span>
      </Sent>
    );
  }
  return null;
}

const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short" });
const setDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

/* The time of a message or of its reading: the time today, else the day and the time (Studio's `timeOf`). */
export function timeOf(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return sameDay(d, Date.now()) ? t : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${t}`;
}

/* One message: who and when above the first of a run (Studio's grouping: the same person within 5 minutes shares one
   line), its attachments and words, and "Read 2:14 PM" under the newest of the trainer's the client has read. */
export function Bubble({ m, mine, run, read, forClient = false, theirName = "" }) {
  return (
    <div className={`flex flex-col gap-1.5 ${run ? "mt-1" : "mt-3"} ${mine ? "items-end" : "items-start"}`} data-message={m.id}>
      {!run && <span className="text-xs px-1" style={{ color: "var(--iron)" }}>{mine ? "You" : m.authorName || theirName || "Them"} · {new Date(m.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>}
      {m.attachments.map(a => <Attachment key={a.id} a={a} forClient={forClient} />)}
      {m.text && <div className={mine ? "cx-msg-mine" : "cx-msg-theirs"}>{m.text}</div>}
      {read && <span className="text-xs px-1" data-read="" style={{ color: "var(--iron)" }}>Read {timeOf(read)}</span>}
    </div>
  );
}

function Thread({ clientId, clients, wide, onBack, onSignedOut, onRead, canDraft = false }) {
  const [t, setT] = useState(null);
  const [error, setError] = useState("");
  const scroller = useRef(null);
  const atEnd = useRef(true);
  const lastSeen = useRef(null);
  /* After the first read, only what came since the last message it has (Studio's Run 31, O-3); whole after a send. */
  const load = useCallback((whole = false) => apiRequest("GET", `/messages/${encodeURIComponent(clientId)}${whole !== true && lastSeen.current ? `?after=${encodeURIComponent(lastSeen.current)}` : ""}`)
    .then(d => {
      setT(g => (d.since && g ? { ...d, messages: [...g.messages, ...d.messages.filter(m => !g.messages.some(x => x.id === m.id))] } : d));
      setError("");
      const last = d.messages[d.messages.length - 1]?.id || (d.since ? lastSeen.current : null);
      lastSeen.current = last;
      /* The list (and the tab's red number) asked again only when this reading took some away (Run 1, O-4). */
      if (d.wasUnread) onRead?.();
    })
    .catch(err => {
      if (err.status === 401) return onSignedOut?.();
      if (err.status === 404) return setError("That client isn't on your list.");
      setError("Messages couldn't be loaded. Try again in a minute.");
    }), [clientId, onSignedOut, onRead]);
  useEffect(() => { load(true); }, [load]);
  usePoll(load, THREAD_EVERY_MS);
  /* Down to the newest only for somebody already at the foot: reading back up isn't pulled away (Studio's). */
  const count = t?.messages.length || 0;
  useEffect(() => { const el = scroller.current; if (el && atEnd.current) el.scrollTop = el.scrollHeight; }, [count]);

  const fromList = (clients || []).find(c => c.id === clientId);
  const name = t?.client ? `${t.client.firstName} ${t.client.lastName}`.trim() : fromList ? `${fromList.firstName} ${fromList.lastName}` : "";
  const first = t?.client?.firstName || fromList?.firstName || "them";

  return (
    <>
      <PaneHead wide={wide} onBack={onBack}>
        {name && <Initials who={t?.client || fromList || {}} size={32} />}
        <h2 className="cx-display text-lg truncate">{name}</h2>
      </PaneHead>
      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto px-3 pb-3" data-thread=""
        onScroll={e => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
        {error ? <p className="p-4 text-sm text-center" style={{ color: "var(--ember)" }}>{error}</p>
          : !t ? <LoadingLine className="py-8 justify-center" />
          : t.messages.length === 0 ? <EmptyState>No messages with {first} yet. Write the first one below; {first} is emailed to say it&apos;s there.</EmptyState>
          : t.messages.map((m, i) => {
            const prev = t.messages[i - 1];
            const newDay = !prev || !sameDay(prev.at, m.at);
            const run = !newDay && prev.authorKind === m.authorKind && Date.parse(m.at) - Date.parse(prev.at) < 5 * 60_000;
            return (
              <React.Fragment key={m.id}>
                {newDay && <div className="text-xs text-center mt-3" style={{ color: "var(--iron)" }}>{dayLine(m.at)}</div>}
                <Bubble m={m} mine={m.authorKind === "trainer"} run={run} read={t.seen?.messageId === m.id ? t.seen.at : null} />
              </React.Fragment>
            );
          })}
      </div>
      {t && <Composer clientId={clientId} first={first} untold={t.untold} canDraft={canDraft} onSent={(out) => { atEnd.current = true; setT(g => ({ ...g, ...out })); lastSeen.current = out.messages?.[out.messages.length - 1]?.id || lastSeen.current; }} />}
    </>
  );
}

/* The box at the foot: words, and what is attached waiting to go. */
/* "Sam's sessions and goal, and your last messages" (message-draft.js `from`). */
function fromWords(first, from) {
  const theirs = from.filter(f => f !== "your last messages");
  const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] || "");
  const own = theirs.length ? `${first}'s ${list(theirs)}` : "";
  const msgs = from.includes("your last messages") ? "your last messages" : "";
  return [own, msgs].filter(Boolean).join(own && msgs ? ", and " : "") || `what ${first}'s record holds`;
}

function Composer({ clientId, first, untold, onSent, canDraft = false }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState([]);   // { key, kind, name, progress, att, error, preview }
  const [menu, setMenu] = useState(null);   // null | "menu" | "programs"
  const [programs, setPrograms] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const pick = useRef(null);
  const box = useRef(null);
  const menuRef = useRef(null);
  const busy = items.some(x => !x.att && !x.error);
  /* Write it for me (server/message-draft.js; Ideas scout, 2 Jan 2027, idea 2): Studio's pen from its Billy calls, a
     draft in the box to change, sent only by Send. Part of the paid Personal Trainer Assistant: off for the free tier
     once there is one. Words the trainer typed are never written over. */
  const [drafting, setDrafting] = useState(false);
  const [drafted, setDrafted] = useState(null); // { text, from }
  async function writeIt(why = "") {
    if (text.trim() && text !== drafted?.text) { setError("Billy's draft would replace what you've written. Clear the box first."); return; }
    setDrafting(true); setError("");
    try {
      const out = await apiRequest("POST", `/messages/${clientId}/draft`, { why, today: localDay() });
      setText(out.text); setDrafted(out);
      setTimeout(() => box.current?.focus(), 0);
    } catch (err) { setError(err.status ? err.message : "Couldn't reach Coach. Check your connection and try again."); }
    finally { setDrafting(false); }
  }
  /* The pen on Gone quiet (At a glance): this conversation opens with a draft, once. */
  useEffect(() => {
    if (!canDraft) return;
    let want = null;
    try { want = JSON.parse(sessionStorage.getItem("coach-draft") || "null"); sessionStorage.removeItem("coach-draft"); } catch { /* not kept */ }
    if (want?.clientId === clientId) writeIt(want.why || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, canDraft]);
  /* The attach menu closes on Escape and on a tap outside it (review phase 5). */
  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); setMenu(null); } };
    const onDown = (e) => { if (!menuRef.current?.contains(e.target)) setMenu(null); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); document.removeEventListener("touchstart", onDown); };
  }, [menu]);
  useEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`; } }, [text]);
  const ready = items.filter(x => x.att);

  const update = (key, patch) => setItems(xs => xs.map(x => (x.key === key ? { ...x, ...patch } : x)));
  /* A program sent from its page (Designer's Send; Run 1, U-8): attached at
     once, once, if it is this client's. */
  useEffect(() => {
    let want = null;
    try { want = JSON.parse(sessionStorage.getItem("coach-attach-program") || "null"); sessionStorage.removeItem("coach-attach-program"); } catch { /* not kept */ }
    if (want?.id && want.clientId === clientId) attachProgram(want);
  }, [clientId]);
  function choose(e) {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    setMenu(null);
    for (const file of files) {
      const key = `${Date.now()}-${Math.random()}`;
      const video = file.type.startsWith("video/");
      const preview = !video && file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
      setItems(xs => [...xs, { key, kind: video ? "video" : "picture", name: file.name, progress: 0, preview }]);
      uploadAttachment(file, (p) => update(key, { progress: p }))
        .then(att => update(key, { att, progress: 1 }))
        .catch(err => update(key, { error: err.message || "That didn't upload." }));
    }
  }
  function openPrograms() {
    setMenu("programs");
    apiRequest("GET", "/programs").then(d => setPrograms((d.programs || []).filter(p => p.clientId === clientId))).catch(() => setPrograms([]));
  }
  async function attachProgram(p) {
    setMenu(null);
    const key = `${Date.now()}-${p.id}`;
    setItems(xs => [...xs, { key, kind: "program", name: p.name, progress: 0 }]);
    try { update(key, { att: await apiRequest("POST", "/attachments/program", { programId: p.id }), progress: 1 }); }
    catch (err) { update(key, { error: err.message }); }
  }
  /* The client's measurements, newest first, to attach one set. */
  const [sets, setSets] = useState(null);
  function openMeasurements() {
    setMenu("measurements");
    apiRequest("GET", `/clients/${encodeURIComponent(clientId)}/measurements`).then(d => setSets(d.measurements || [])).catch(() => setSets([]));
  }
  async function attachMeasurements(set) {
    setMenu(null);
    const key = `${Date.now()}-${set.id}`;
    setItems(xs => [...xs, { key, kind: "measurements", name: `Measurements, ${setDate(set.takenOn)}`, progress: 0 }]);
    try { update(key, { att: await apiRequest("POST", "/attachments/measurements", { measurementId: set.id }), progress: 1 }); }
    catch (err) { update(key, { error: err.message }); }
  }
  /* The client's fitness test results, newest first, to attach one. */
  const [tests, setTests] = useState(null);
  const [testUnits, setTestUnits] = useState("imperial");
  function openTests() {
    setMenu("tests");
    apiRequest("GET", `/clients/${encodeURIComponent(clientId)}/tests`).then(d => { setTests(d.tests || []); setTestUnits(d.units || "imperial"); }).catch(() => setTests([]));
  }
  async function attachTest(t) {
    setMenu(null);
    const key = `${Date.now()}-${t.id}`;
    setItems(xs => [...xs, { key, kind: "test", name: `${titleOf(t, { short: true })}, ${setDate(t.takenOn)}`, progress: 0 }]);
    try { update(key, { att: await apiRequest("POST", "/attachments/test", { testId: t.id }), progress: 1 }); }
    catch (err) { update(key, { error: err.message }); }
  }
  /* The client's progress photos: one day, then another to compare it with, or none. */
  const [photoSets, setPhotoSets] = useState(null);
  const [photoFirst, setPhotoFirst] = useState(null);
  function openPhotos() {
    setMenu("photos"); setPhotoFirst(null);
    apiRequest("GET", `/clients/${encodeURIComponent(clientId)}/progress-photos`).then(d => setPhotoSets(d.consent ? d.sets || [] : [])).catch(() => setPhotoSets([]));
  }
  async function attachPhotos(set, other) {
    setMenu(null);
    const key = `${Date.now()}-${set.id}`;
    const dates = [set, other].filter(Boolean).map(x => x.takenOn).sort().map(setDate).join(" and ");
    setItems(xs => [...xs, { key, kind: "photos", name: `Progress photos, ${dates}`, progress: 0 }]);
    try { update(key, { att: await apiRequest("POST", "/attachments/photos", { setId: set.id, compareId: other?.id }), progress: 1 }); }
    catch (err) { update(key, { error: err.message }); }
  }
  /* Everything at once, first to latest (Run 1, I-13). */
  async function attachReport() {
    setMenu(null);
    const key = `${Date.now()}-report`;
    setItems(xs => [...xs, { key, kind: "report", name: "Progress report", progress: 0 }]);
    try { update(key, { att: await apiRequest("POST", "/attachments/report", { clientId }), progress: 1 }); }
    catch (err) { update(key, { error: err.message }); }
  }
  /* Taken off before sending: gone from the server too, files and all
     (Run 1, O-6); one still uploading is swept a day on. */
  const remove = (key) => {
    const x = items.find(y => y.key === key);
    if (x?.att?.id) apiRequest("DELETE", `/attachments/${x.att.id}`).catch(() => {});
    setItems(xs => { const y = xs.find(z => z.key === key); if (y?.preview) URL.revokeObjectURL(y.preview); return xs.filter(z => z.key !== key); });
  };

  async function send(e) {
    e?.preventDefault();
    if (sending || busy || (!text.trim() && !ready.length)) return;
    setSending(true); setError("");
    try {
      const out = await apiRequest("POST", `/messages/${encodeURIComponent(clientId)}`, { text, attachments: ready.map(x => x.att.id) });
      items.forEach(x => x.preview && URL.revokeObjectURL(x.preview));
      setText(""); setItems([]); setDrafted(null);
      onSent(out);
      box.current?.focus();
    } catch (err) {
      setError(err.message || "That didn't send. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={send} className="flex-none relative p-3 border-t" style={{ borderColor: "var(--iron-line)" }} data-composer="">
      {error && <p className="text-sm mb-2" style={{ color: "var(--ember)" }}>{error}</p>}
      {items.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {items.map(x => (
            <span key={x.key} className="cx-billy-file">
              {x.preview ? <img src={x.preview} alt="" className="w-8 h-8 rounded-md object-cover flex-none" />
                : <span className="w-8 h-8 rounded-md flex items-center justify-center flex-none" style={{ background: "var(--accent-soft)" }}>
                    {x.kind === "program" ? <ClipboardList size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
                      : x.kind === "measurements" ? <Ruler size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
                      : x.kind === "test" ? <HeartPulse size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
                      : x.kind === "photos" ? <Camera size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
                      : x.kind === "report" ? <FileBarChart size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
                      : <ImageIcon size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />}
                  </span>}
              <span className="min-w-0">
                <span className="block truncate max-w-[10rem]">{x.name || (x.kind === "video" ? "Video" : "Picture")}</span>
                <span className="block text-[11px]" style={{ color: x.error ? "var(--ember)" : "var(--iron)" }}>
                  {x.error || (x.att ? ({ program: "Program", measurements: "Measurements", test: "Fitness test", photos: "Progress photos", report: "Progress report", video: "Video" }[x.kind] || "Picture") : `Uploading ${Math.round(x.progress * 100)}%`)}
                </span>
              </span>
              <button type="button" className="cx-icon-btn" aria-label={`Remove ${x.name}`} onClick={() => remove(x.key)}><X size={14} aria-hidden="true" /></button>
            </span>
          ))}
        </div>
      )}
      {canDraft && (
        <div className="flex justify-end mb-1.5">
          <button type="button" className="cx-link text-sm" disabled={drafting || sending} onClick={() => writeIt("")} data-write-it="">
            <PenLine size={14} aria-hidden="true" />{drafting ? <BusyWords>Writing…</BusyWords> : drafted ? "Write it again" : "Write it for me"}
          </button>
        </div>
      )}
      {/* Studio's box (ChatPanel `Box`): the words, then the paperclip and Send in a row at its foot. Enter sends, on a
          phone too; Shift and Enter is a new line. */}
      <div className="cx-msg-box" onClick={() => box.current?.focus()}>
        <input ref={pick} type="file" accept="image/*,video/*" multiple className="hidden" onChange={choose} />
        <textarea ref={box} rows={1} value={text} maxLength={4000}
          onChange={e => { setText(e.target.value); setError(""); }}
          onKeyDown={e => { if (e.key !== "Enter" || e.shiftKey) return; e.preventDefault(); send(e); }}
          placeholder={`Message ${first}`} aria-label={`Message ${first}`} className="cx-msg-field" />
        <div className="flex items-center justify-end gap-1.5">
          <button type="button" className="cx-icon-btn" aria-label="Attach" title="Attach" aria-expanded={!!menu}
            onClick={e => { e.stopPropagation(); setMenu(m => (m ? null : "menu")); }}>
            <Paperclip size={18} aria-hidden="true" />
          </button>
          <button type="submit" onClick={e => e.stopPropagation()} aria-keyshortcuts="Enter" className="cx-btn-primary text-sm px-3 py-1.5 inline-flex items-center gap-1"
            disabled={sending || busy || (!text.trim() && !ready.length)}>
            {sending ? <BusyWords>Sending…</BusyWords> : <>Send{KEYBOARD ? <span className="ml-1 text-[11px] opacity-75" aria-hidden="true">↵</span> : <Send size={14} aria-hidden="true" />}</>}
          </button>
        </div>
      </div>
      {drafted && text === drafted.text && (
        <div data-drafted="" className="text-xs mt-1.5" style={{ color: "var(--iron)" }}>
          Drafted by Billy from {fromWords(first, drafted.from)}. Change it as you like: it goes only when you tap Send.
        </div>
      )}
      {/* Who won't be told of it (Studio's `untoldLine`; Glenn, 17 Nov 2026: "Build all three"): only whether, not why. */}
      {untold && (
        <div data-untold="" className="text-xs mt-1.5 flex items-start gap-1.5" style={{ color: "var(--iron)" }}>
          <BellOff size={13} className="flex-none mt-px" aria-hidden="true" />{first} won&rsquo;t be told. It waits on {first}&rsquo;s page.
        </div>
      )}
      {menu && (
        <div ref={menuRef} className="absolute right-3 bottom-full mb-2 cx-card p-1.5 w-72 z-10 max-h-[60vh] overflow-y-auto" role="menu">
          {menu === "menu" ? (
            <>
              <MenuItem icon={ImageIcon} label="Picture or video" onClick={() => pick.current?.click()} />
              <MenuItem icon={ClipboardList} label="Program" onClick={openPrograms} />
              <MenuItem icon={Ruler} label="Measurements" onClick={openMeasurements} />
              <MenuItem icon={HeartPulse} label="Fitness test" onClick={openTests} />
              <MenuItem icon={Camera} label="Progress photos" onClick={openPhotos} />
              <MenuItem icon={FileBarChart} label="Progress report" note="First to latest" onClick={attachReport} />
            </>
          ) : menu === "photos" ? (
            <>
              <div className="px-2.5 py-1.5 text-xs font-medium" style={{ color: "var(--iron)" }}>
                {photoFirst ? `Compare ${setDate(photoFirst.takenOn)} with…` : `${first}'s progress photos`}
              </div>
              {photoSets === null ? <LoadingLine className="px-2.5 py-2" />
                : photoSets.length === 0 ? <p className="px-2.5 py-2 text-sm" style={{ color: "var(--iron)" }}>No progress photos of {first} yet. Take them on the Clients page.</p>
                : !photoFirst ? photoSets.map(x => <MenuItem key={x.id} icon={Camera} label={setDate(x.takenOn)} note={`Taken by ${x.mine ? "you" : x.takenBy}`} onClick={() => (photoSets.length > 1 ? setPhotoFirst(x) : attachPhotos(x))} />)
                : (
                  <>
                    <MenuItem icon={Camera} label="Just this day" note="Send it on its own" onClick={() => attachPhotos(photoFirst)} />
                    {photoSets.filter(x => x.id !== photoFirst.id).map(x => <MenuItem key={x.id} icon={Camera} label={setDate(x.takenOn)} note="Side by side" onClick={() => attachPhotos(photoFirst, x)} />)}
                  </>
                )}
            </>
          ) : menu === "tests" ? (
            <>
              <div className="px-2.5 py-1.5 text-xs font-medium" style={{ color: "var(--iron)" }}>{first}&apos;s fitness tests</div>
              {tests === null ? <LoadingLine className="px-2.5 py-2" />
                : tests.length === 0 ? <p className="px-2.5 py-2 text-sm" style={{ color: "var(--iron)" }}>No fitness tests for {first} yet. Add them on the Clients page.</p>
                : tests.map(t => { const d = describe(t, testUnits); return <MenuItem key={t.id} icon={HeartPulse} label={`${titleOf(t, { short: true })} · ${setDate(t.takenOn)}`} note={[d.text, d.rating].filter(Boolean).join(" · ")} onClick={() => attachTest(t)} />; })}
            </>
          ) : menu === "measurements" ? (
            <>
              <div className="px-2.5 py-1.5 text-xs font-medium" style={{ color: "var(--iron)" }}>{first}&apos;s measurements</div>
              {sets === null ? <LoadingLine className="px-2.5 py-2" />
                : sets.length === 0 ? <p className="px-2.5 py-2 text-sm" style={{ color: "var(--iron)" }}>No measurements for {first} yet. Add them on the Clients page.</p>
                : sets.map(m => <MenuItem key={m.id} icon={Ruler} label={setDate(m.takenOn)} note={`Taken by ${m.mine ? "you" : m.takenBy}`} onClick={() => attachMeasurements(m)} />)}
            </>
          ) : (
            <>
              <div className="px-2.5 py-1.5 text-xs font-medium" style={{ color: "var(--iron)" }}>{first}&apos;s programs</div>
              {programs === null ? <LoadingLine className="px-2.5 py-2" />
                : programs.length === 0 ? <p className="px-2.5 py-2 text-sm" style={{ color: "var(--iron)" }}>No programs for {first} yet.</p>
                : programs.map(p => <MenuItem key={p.id} icon={ClipboardList} label={p.name} note={`${p.goalLabel} · ${plural(p.days, "day")}`} onClick={() => attachProgram(p)} />)}
            </>
          )}
        </div>
      )}
    </form>
  );
}

function MenuItem({ icon: Icon, label, note, onClick, disabled = false }) {
  return (
    <button type="button" role="menuitem" disabled={disabled} onClick={onClick}
      className="w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-3 hover:bg-[var(--ghost-fill)] disabled:hover:bg-transparent"
      style={disabled ? { opacity: 0.55 } : undefined}>
      <Icon size={18} className="flex-none" style={{ color: "var(--accent)" }} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium truncate">{label}</span>
        {note && <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>{note}</span>}
      </span>
    </button>
  );
}
