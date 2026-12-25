import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, ChevronRight, ClipboardList, Landmark, Link2, MessageCircle, Ruler, X } from "lucide-react";
import { LinkDialog } from "../auth/LinkDialog";
import { PayoutsDialog } from "../chrome/PayoutsDialog";
import { TodayCard } from "./TodayCard";
import { SamePlaces } from "../chrome/SamePlaces";
import { measurementsDue } from "../lib/measures";
import { apiRequest } from "../lib/api";
import { useMySettings } from "../hooks/useUnits";

/*
 * At a glance (Glenn, 25 Dec 2026, reviewing Getting around: "At a glance heading", "Your sessions card", "Needs you
 * now / Follow up", and the section cards taken off: "Take them off"). Studio's At a glance (its TodayTab, 13 Dec
 * 2026's calmer glance) in Coach's colours:
 *
 * - **The heading**, small and kept at the top as the page scrolls: "At a glance · Friday, Dec 25", the day in the
 *   accent; the greeting by name under it.
 * - **Needs you now**, first: something very important or on a tight deadline (Studio's rule, 21 Dec 2026), each a
 *   line that opens it, in a soft amber card. Glenn's four: a client seen today with no program, messages from
 *   clients not read, measurements overdue, and Payouts when Stripe needs something. Nothing: one green line,
 *   "Nothing needs you right now".
 * - **Your sessions** (TodayCard).
 * - **Follow up**: good to know, no deadline. Glenn's four: measurements due within the week, clients with no
 *   program at all, Payouts not started, and linking a Trainability account. Nothing: "Nothing to follow up."
 *
 * The four cards that opened Clients, Programs and Messages are gone: the bottom bar opens each.
 */

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const firstName = (name = "") => name.trim().split(/\s+/)[0] || "there";
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const minutesToLabel = (m) => { const h = Math.floor(m / 60), min = m % 60; return `${h % 12 === 0 ? 12 : h % 12}:${String(min).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };
const fullName = (c) => `${c.firstName || ""} ${c.lastName || ""}`.trim();
const names = (list, n = 3) => (list.length <= n ? list.map(fullName).join(", ") : `${list.slice(0, n).map(fullName).join(", ")} and ${list.length - n} more`);

/* Due within the week, not yet: by the trainer's setting (Settings, every N weeks). */
function dueSoon(c, weeks) {
  if (!weeks || !c || c.archived || !c.lastMeasuredOn || measurementsDue(c, weeks)) return false;
  const days = (Date.now() - Date.parse(`${c.lastMeasuredOn}T00:00:00`)) / 864e5;
  return days >= weeks * 7 - 7;
}
/* Over, by the clock. */
function isOver(a) {
  const end = new Date(`${a.date}T00:00:00`);
  end.setMinutes(a.start + a.duration);
  return Date.now() >= end.getTime();
}

/* One line: its icon, its words, a chevron; a tap opens what it is about (Studio's NeedsNow line). */
function Line({ icon: Icon, words, onClick, tone, first }) {
  return (
    <button type="button" onClick={onClick} data-glance-line=""
      className={`w-full text-left flex items-center gap-2.5 py-2 text-sm ${first ? "" : "border-t"}`}
      style={{ borderColor: tone === "amber" ? "color-mix(in srgb, var(--amber) 20%, transparent)" : "var(--iron-line)" }}>
      <Icon size={15} aria-hidden="true" className="flex-none" style={{ color: tone === "amber" ? "var(--amber)" : "var(--accent)" }} />
      <span className="flex-1 min-w-0">{words}</span>
      <ChevronRight size={15} aria-hidden="true" className="flex-none" style={{ color: "var(--iron)" }} />
    </button>
  );
}

export function HomeTab({ user, onOpen, clients, unread = 0, onOpenProgram, onOpenClient, onSignedOut }) {
  const [linked, setLinked] = useState(() => { try { const v = sessionStorage.getItem("cx-linked"); sessionStorage.removeItem("cx-linked"); return !!v; } catch { return false; } });
  const [asking, setAsking] = useState(false);
  const [paying, setPaying] = useState(false);
  const now = new Date();
  const day = now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  const [{ measureEvery }] = useMySettings();

  /* What the lines are read from: today's sessions (TodayCard), the programs, and Payouts. */
  const [sessions, setSessions] = useState(null);
  const onData = useCallback((d) => setSessions(d), []);
  const [programs, setPrograms] = useState(null);
  const [payout, setPayout] = useState(null);
  useEffect(() => {
    let live = true;
    apiRequest("GET", "/programs").then(r => { if (live) setPrograms(r.programs || []); }).catch(err => { if (err.status === 401) onSignedOut?.(); });
    apiRequest("GET", "/payouts?quick=1").then(r => { if (live) setPayout(r); }).catch(() => {});
    return () => { live = false; };
  }, [onSignedOut, paying]);

  const active = (clients || []).filter(c => !c.archived);
  const withProgram = new Set((programs || []).map(p => p.clientId));
  const todays = sessions?.days?.[0]?.appointments || [];
  const unplanned = todays.filter(a => a.client && a.status !== "cancelled" && !a.program && !isOver(a));
  const overdue = active.filter(c => measurementsDue(c, measureEvery));
  const soon = active.filter(c => dueSoon(c, measureEvery));
  const noProgram = programs ? active.filter(c => !withProgram.has(c.id)) : [];
  const payoutsOn = payout?.configured;

  /* Needs you now. */
  const needs = [
    ...unplanned.map(a => ({ key: `plan-${a.id}`, icon: ClipboardList,
      words: <><strong>{fullName(a.client)}</strong> at {minutesToLabel(a.start)} today has no program yet</>, go: () => onOpenClient(a.client.id) })),
    ...(unread > 0 ? [{ key: "messages", icon: MessageCircle, words: <>{plural(unread, "new message")} from clients</>, go: () => onOpen("messages") }] : []),
    ...(overdue.length ? [{ key: "measure", icon: Ruler,
      words: <>Measurements overdue: {names(overdue)}</>, go: () => (overdue.length === 1 ? onOpenClient(overdue[0].id) : onOpen("clients")) }] : []),
    ...(payoutsOn && payout.status === "needs_info" ? [{ key: "payouts", icon: Landmark, words: <>Stripe needs something from you before it can pay you</>, go: () => setPaying(true) }] : []),
  ];
  /* Follow up. */
  const follow = [
    ...(soon.length ? [{ key: "soon", icon: Ruler, words: <>Measurements due this week: {names(soon)}</>,
      go: () => (soon.length === 1 ? onOpenClient(soon[0].id) : onOpen("clients")) }] : []),
    ...(noProgram.length ? [{ key: "noprogram", icon: ClipboardList, words: <>No program yet: {names(noProgram)}</>,
      go: () => (noProgram.length === 1 ? onOpenClient(noProgram[0].id) : onOpen("programs")) }] : []),
    ...(payoutsOn && payout.status === "not_started" ? [{ key: "payouts-start", icon: Landmark, words: <>Set up Payouts, to be paid for your work in Coach</>, go: () => setPaying(true) }] : []),
    ...(user.needsLink && !linked ? [{ key: "link", icon: Link2, words: <>Link your Trainability account to see your clients and sessions here</>, go: () => setAsking(true) }] : []),
  ];
  const ready = !!programs && (user.coachAccount || !!sessions) && clients !== undefined;

  /* The heading stays at the top as the page scrolls (Studio's StickyTabHead): frosted once the page has moved under it. */
  const headRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    /* The app's own panel scrolls on a computer, the page itself on a phone: either. */
    const scroller = headRef.current?.closest(".cx-app-scroll");
    const check = () => setStuck((scroller?.scrollTop || 0) > 8 || window.scrollY > 8);
    check();
    scroller?.addEventListener("scroll", check, { passive: true });
    window.addEventListener("scroll", check, { passive: true });
    return () => { scroller?.removeEventListener("scroll", check); window.removeEventListener("scroll", check); };
  }, []);

  return (
    <>
      <SamePlaces />
      <div ref={headRef} className={`cx-glance-head${stuck ? " cx-glance-stuck" : ""}`}>
        <div className="max-w-5xl mx-auto px-4">
          <h1 className="text-sm font-medium" style={{ color: "var(--iron)" }}>
            At a glance<span> · </span><span style={{ color: "var(--accent)" }}>{day}</span>
          </h1>
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4 space-y-4">
        <p className="cx-display text-2xl -mt-1">{greeting(now)}, {firstName(user.name)}</p>
        {linked && (
          /* Once, just after Coach was linked to Trainability. */
          <div className="cx-card p-4 flex items-start gap-3" role="status" style={{ borderColor: "var(--accent)" }}>
            <Link2 size={20} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div className="text-sm flex-1">
              <strong className="block">Coach is now linked to your Trainability account.</strong>
              <span style={{ color: "var(--iron)" }}>Your clients and sessions from Trainability Studio show here. Everything you made in Coach is still here.</span>
            </div>
            <button type="button" className="cx-icon-btn" aria-label="Dismiss" onClick={() => setLinked(false)}><X size={16} aria-hidden="true" /></button>
          </div>
        )}
        {ready && (needs.length ? (
          <section className="cx-needs" aria-label="Needs you now" data-needs-card="">
            <div className="text-sm font-semibold flex items-center gap-1.5 pb-1" style={{ color: "var(--amber)" }}>
              <AlertCircle size={14} aria-hidden="true" /> Needs you now
            </div>
            {needs.map((l) => <Line key={l.key} icon={l.icon} words={l.words} onClick={l.go} tone="amber" first={false} />)}
          </section>
        ) : (
          <div className="cx-needs-none" data-needs-now="none">
            <Check size={14} aria-hidden="true" /> Nothing needs you right now
          </div>
        ))}
        {/* A Coach account has no schedule of its own until it is linked. */}
        {!user.coachAccount && <TodayCard onOpenProgram={onOpenProgram} onOpenClient={onOpenClient} onSignedOut={onSignedOut} onData={onData} />}
        {ready && (
          <section className="cx-card cx-panel cx-frost-behind" aria-label="Follow up" data-followup="">
            <div className="px-4 pt-3 flex items-center gap-2">
              <h2 className="text-lg font-semibold">Follow up</h2>
              {follow.length > 0 && <span className="text-sm tabular-nums" style={{ color: "var(--accent)" }}>{follow.length}</span>}
            </div>
            {follow.length
              ? <div className="px-4 pb-2 pt-1">{follow.map((l, i) => <Line key={l.key} icon={l.icon} words={l.words} onClick={l.go} first={i === 0} />)}</div>
              : <div className="px-4 pt-1 pb-3 text-sm" style={{ color: "var(--iron)" }}>Nothing to follow up.</div>}
          </section>
        )}
        {asking && <LinkDialog user={user} onClose={() => setAsking(false)} />}
        {paying && <PayoutsDialog onChanged={setPayout} onClose={() => setPaying(false)} />}
      </div>
    </>
  );
}
