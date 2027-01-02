import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, BellOff, Target, ChartLine, Check, ChevronDown, ChevronRight, ClipboardList, Moon, Dumbbell, HeartPulse, Landmark, Link2, MessageCircle, Ruler, UserRound, X, Repeat, ScrollText, CalendarCheck, PenLine } from "lucide-react";
import { LinkDialog } from "../auth/LinkDialog";
import { PayoutsDialog } from "../chrome/PayoutsDialog";
import { SamePlaces } from "../chrome/SamePlaces";
import { everyFor, measurementsDue, testsDue, isMuted } from "../lib/measures";
import { endNote, runsWords } from "../lib/program-end";
import { goneQuiet } from "../lib/gone-quiet";
import { apiRequest } from "../lib/api";
import { todayIso as localDay } from "../lib/date";
import { WEEK, ENERGY, SLEEP } from "../lib/checkin";
import { LoadingRings } from "../chrome/LoadingRings";
import { useMySettings } from "../hooks/useUnits";
import { openOwnPage } from "../lib/own-page";
import { MonthBars, liftingWords } from "../clients/Lifting";

/*
 * At a glance (Glenn, 25 Dec 2026, reviewing Getting around: "At a glance heading", "Your sessions card", "Needs you
 * now / Follow up", and the section cards taken off: "Take them off"). Studio's At a glance (its TodayTab, 13 Dec
 * 2026's calmer glance) in Coach's colours:
 *
 * - **The heading**, small and kept at the top as the page scrolls: "At a glance · Friday, Dec 25", the day in the
 *   accent; the greeting by name under it.
 * - **Needs you now**, first: something very important or on a tight deadline (Studio's rule, 21 Dec 2026), each a
 *   line that opens it, in a soft amber card: messages from clients not read, and Payouts when Stripe needs
 *   something. Nothing: one green line, "Nothing needs you right now".
 * - **Your clients** (Glenn, 27 Dec 2026: "Coach is not about schedule. So let's remove the schedule from there. A
 *   card that shows how many clients needs new programs and measurements, in an accordion, when opened shows who
 *   needs it"): two lines, **New program** and **Measurements**, each with how many; a tap opens who, and a name
 *   opens that client. A new program is needed with none, or when the newest has run its length: its own **Runs
 *   for**, else the trainer's **New program every** (Settings, 6 weeks unless changed; Glenn: "None, or 6+ weeks
 *   old", then "Program length, as you recommended"), and from a week before; measurements when overdue by the
 *   client's own **Measurements every**, else the trainer's, or due within the week. They are no longer lines of Needs you now or Follow up
 *   (Glenn: "Yes, only in the card"), nor is a client seen today with no program: Your sessions, the schedule, is
 *   gone from here.
 * - **Follow up**: good to know, no deadline: Payouts not started, and linking a Trainability account. Nothing:
 *   "Nothing to follow up."
 *
 * The four cards that opened Clients, Programs and Messages are gone: the bottom bar opens each.
 */

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const firstName = (name = "") => name.trim().split(/\s+/)[0] || "there";
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const fullName = (c) => `${c.firstName || ""} ${c.lastName || ""}`.trim();

/* Due within the week, not yet: by the trainer's setting (Settings, every N weeks). */
function dueSoon(c, trainerWeeks) {
  const weeks = everyFor(c, trainerWeeks);
  if (!weeks || !c || c.archived || isMuted(c, "measure") || !c.lastMeasuredOn || measurementsDue(c, weeks)) return false;
  const days = (Date.now() - Date.parse(`${c.lastMeasuredOn}T00:00:00`)) / 864e5;
  return days >= weeks * 7 - 7;
}
const weeksSince = (iso) => Math.floor((Date.now() - Date.parse(iso)) / (7 * 864e5));
const weeksWords = (n) => (n < 1 ? "this week" : n === 1 ? "1 week ago" : `${n} weeks ago`);

/*
 * One line of Your clients: what, how many, and a chevron; open, who, each a line that opens them. Studio's Fold
 * (chrome/Fold.jsx) in the card's own rows. Nobody: "None", and nothing to open.
 */
function ClientsFold({ icon: Icon, title, people, first, open, onToggle, onOpenClient, kind, onMute, onMessage, onDraft, footnote }) {
  const n = people.length;
  return (
    <div className={first ? "" : "border-t"} style={{ borderColor: "var(--iron-line)" }} data-clients-fold={kind}>
      <button type="button" className="w-full flex items-center gap-2.5 py-3 text-left" aria-expanded={n ? open : undefined}
        disabled={!n} onClick={onToggle}>
        <Icon size={17} aria-hidden="true" className="flex-none" style={{ color: "var(--accent)" }} />
        <span className="flex-1 min-w-0 text-[15px] font-semibold" style={{ color: "var(--ink)" }}>{title}</span>
        {n ? (
          <span className="text-sm tabular-nums font-semibold px-2 rounded-full" data-count={n}
            style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)", color: "var(--accent)", minWidth: 26, textAlign: "center" }}>{n}</span>
        ) : <span className="text-sm" style={{ color: "var(--iron)" }} data-count="0">None</span>}
        {n > 0 && <ChevronDown size={16} aria-hidden="true" className="flex-none transition-transform"
          style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : "none" }} />}
      </button>
      {open && n > 0 && (
        <ul className="pb-2 -mt-1" data-clients-list={kind}>
          {people.map(({ client, note, late }) => (
            <li key={client.id} className="flex items-center border-t" style={{ borderColor: "var(--iron-line)" }}>
              <button type="button" className="flex-1 min-w-0 flex items-center gap-2 py-2 pl-7 text-left text-sm"
                onClick={() => onOpenClient(client.id)}>
                {/* Gone quiet has two buttons on the row, so its note goes under the name (a phone has no room beside it). */}
                {onMessage ? (
                  <span className="flex-1 min-w-0">
                    <span className="block truncate font-medium" style={{ color: "var(--ink)" }}>{fullName(client)}</span>
                    <span className="block text-xs" style={{ color: late ? "var(--ember)" : "var(--iron)" }}>{note}</span>
                  </span>
                ) : (
                  <>
                    <span className="flex-1 min-w-0 truncate font-medium" style={{ color: "var(--ink)" }}>{client.self ? "You" : fullName(client)}</span>
                    <span className="text-xs flex-none" style={{ color: late ? "var(--ember)" : "var(--iron)" }}>{note}</span>
                  </>
                )}
                <ChevronRight size={15} aria-hidden="true" className="flex-none" style={{ color: "var(--iron)" }} />
              </button>
              {/* Gone quiet: write to them from here (Ideas scout idea 4). */}
              {/* Write it for me (MessagesTab Composer; ideas scout idea 2): their conversation opens with Billy's draft. Part of
                  the paid Personal Trainer Assistant: off for the free tier once there is one. */}
              {onDraft && !client.self && (
                <button type="button" className="cx-icon-btn flex-none ml-1 p-2 rounded-lg" data-draft={kind}
                  aria-label={`Write to ${fullName(client)} for me`} title="Write it for me" onClick={() => onDraft(client)}>
                  <PenLine size={15} aria-hidden="true" style={{ color: "var(--accent)" }} />
                </button>
              )}
              {onMessage && !client.self && (
                <button type="button" className="cx-icon-btn flex-none ml-1 p-2 rounded-lg" data-message={kind}
                  aria-label={`Message ${fullName(client)}`} title="Message them" onClick={() => onMessage(client)}>
                  <MessageCircle size={15} aria-hidden="true" style={{ color: "var(--accent)" }} />
                </button>
              )}
              {/* Mute this reminder for them (28 Dec 2026); it comes back on from their Details. */}
              {onMute && (
                <button type="button" className="cx-icon-btn flex-none ml-1 p-2 rounded-lg" data-mute={kind}
                  aria-label={`Mute ${title} for ${client.self ? "you" : fullName(client)}`} title="Mute this reminder for them"
                  onClick={() => onMute(client, kind)}>
                  <BellOff size={15} aria-hidden="true" style={{ color: "var(--iron)" }} />
                </button>
              )}
            </li>
          ))}
          {footnote && <li className="pl-7 pt-2 text-xs border-t" style={{ borderColor: "var(--iron-line)", color: "var(--iron)" }}>{footnote}</li>}
          {onMute && <li className="pl-7 pt-2 text-xs border-t" style={{ borderColor: "var(--iron-line)", color: "var(--iron)" }}>
            <BellOff size={12} aria-hidden="true" className="inline -mt-0.5" /> mutes it for that client. Turn it back on in their Details, under Reminders.
          </li>}
        </ul>
      )}
    </div>
  );
}

/*
 * Time to look back (clients/Goal.jsx; Studio's prompt of 1 Jan 2027, its step 6): each client whose goal's look-back
 * date has come, with Met it and Not yet, which put it into its history, and Set the next goal, which opens their
 * Programs tab where the goal is. Shown only when there is one.
 */
function LookBackFold({ due, clients, open, onToggle, onOpenClient, onAnswered }) {
  const [busy, setBusy] = useState("");
  const byId = new Map(clients.map(c => [c.id, c]));
  const people = due.filter(d => byId.has(d.clientId));
  if (!people.length) return null;
  const answer = async (d, met) => {
    setBusy(d.clientId);
    try { await apiRequest("POST", `/clients/${d.clientId}/goal/answer`, { met }); onAnswered(d.clientId); } catch { /* left as it was */ } finally { setBusy(""); }
  };
  return (
    <div className="border-t" style={{ borderColor: "var(--iron-line)" }} data-clients-fold="lookback">
      <button type="button" className="w-full flex items-center gap-2.5 py-3 text-left" aria-expanded={open} onClick={onToggle}>
        <Target size={17} aria-hidden="true" className="flex-none" style={{ color: "var(--accent)" }} />
        <span className="flex-1 min-w-0 text-[15px] font-semibold" style={{ color: "var(--ink)" }}>Time to look back</span>
        <span className="text-sm tabular-nums font-semibold px-2 rounded-full" data-count={people.length}
          style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)", color: "var(--accent)", minWidth: 26, textAlign: "center" }}>{people.length}</span>
        <ChevronDown size={16} aria-hidden="true" className="flex-none transition-transform" style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : "none" }} />
      </button>
      {open && (
        <ul className="pb-2 -mt-1" data-clients-list="lookback">
          {people.map(d => {
            const c = byId.get(d.clientId);
            return (
              <li key={d.clientId} className="border-t py-2 pl-7 grid gap-1.5" style={{ borderColor: "var(--iron-line)" }} data-look-back={d.clientId}>
                <button type="button" className="text-left text-sm min-w-0" onClick={() => onOpenClient(d.clientId)}>
                  <span className="block truncate font-medium" style={{ color: "var(--ink)" }}>{c.self ? "You" : fullName(c)}</span>
                  {d.words && <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>&ldquo;{d.words}&rdquo;</span>}
                  {d.target && <span className="block text-xs" style={{ color: d.reached ? "var(--moss)" : "var(--iron)" }}>
                    {d.target}{d.start ? ` · ${d.start} at the start` : ""}{d.now ? ` · ${d.now} now` : ""}{d.reached ? " · reached" : ""}</span>}
                </button>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" disabled={busy === d.clientId} onClick={() => answer(d, true)} data-look-back-met="">Met it</button>
                  <button type="button" className="cx-btn-quiet px-3 py-1.5 text-sm" disabled={busy === d.clientId} onClick={() => answer(d, false)} data-look-back-not-yet="">Not yet</button>
                  <button type="button" className="cx-link text-sm px-1" onClick={() => onOpenClient(d.clientId)}>Set the next goal</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* Check-ins this week (checkins.js; Ideas scout, 2 Jan 2027, idea 3): each client asked, the week, each session's
   soreness, how many of their program's days were logged, or Not yet. */
const said = (list, k) => list.find(([x]) => x === k)?.[1] || "";
function CheckinsFold({ checkins, clients, open, onToggle, onOpenClient }) {
  const byId = new Map(clients.map(c => [c.id, c]));
  const people = checkins.filter(x => byId.has(x.clientId));
  if (!people.length) return null;
  const sent = people.filter(x => x.status === "sent").length;
  return (
    <div className="border-t" style={{ borderColor: "var(--iron-line)" }} data-clients-fold="checkins">
      <button type="button" className="w-full flex items-center gap-2.5 py-3 text-left" aria-expanded={open} onClick={onToggle}>
        <CalendarCheck size={17} aria-hidden="true" className="flex-none" style={{ color: "var(--accent)" }} />
        <span className="flex-1 min-w-0 text-[15px] font-semibold" style={{ color: "var(--ink)" }}>Check-ins this week</span>
        <span className="text-sm tabular-nums font-semibold px-2 rounded-full" data-count={sent}
          style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)", color: "var(--accent)", minWidth: 26, textAlign: "center" }}>{sent} of {people.length}</span>
        <ChevronDown size={16} aria-hidden="true" className="flex-none transition-transform" style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : "none" }} />
      </button>
      {open && (
        <ul className="pb-2 -mt-1" data-clients-list="checkins">
          {people.map(x => {
            const c = byId.get(x.clientId);
            const a = x.answers;
            return (
              <li key={x.clientId} className="border-t" style={{ borderColor: "var(--iron-line)" }} data-checkin-row={x.clientId}>
                <button type="button" className="w-full text-left text-sm py-2 pl-7 grid gap-0.5" onClick={() => onOpenClient(x.clientId)}>
                  <span className="flex items-center gap-2"><span className="flex-1 min-w-0 truncate font-medium" style={{ color: "var(--ink)" }}>{fullName(c)}</span>
                    <span className="text-xs flex-none" style={{ color: x.status === "sent" ? "var(--moss)" : "var(--iron)" }}>{x.status === "sent" ? "Sent" : x.status === "skipped" ? "Skipped" : "Not yet"}</span></span>
                  {a && <span className="block text-xs" style={{ color: "var(--iron)" }}>The week: {said(WEEK, a.week)}{a.energy ? ` · Energy ${said(ENERGY, a.energy).toLowerCase()}` : ""}{a.sleep ? ` · Sleep ${said(SLEEP, a.sleep).toLowerCase()}` : ""}</span>}
                  {a && x.lines.map(l => <span key={l} className="block text-xs" style={{ color: "var(--iron)" }}>{l}</span>)}
                  {a?.note && <span className="block text-xs cx-wrap" style={{ color: "var(--iron)" }}>&ldquo;{a.note}&rdquo;</span>}
                  {x.planned > 0 && <span className="block text-xs" style={{ color: "var(--iron)" }}>{x.plannedLogged} of {x.planned} program days logged{x.notLogged.length ? `: not ${x.notLogged.join(", ")}` : ""}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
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

export function HomeTab({ user, personal = false, onOpen, clients, unread = 0, onOpenClient, onOpenProgram, onSignedOut, onClientsChanged, onMessage, canDraft = false }) {
  const [linked, setLinked] = useState(() => { try { const v = sessionStorage.getItem("cx-linked"); sessionStorage.removeItem("cx-linked"); return !!v; } catch { return false; } });
  const [asking, setAsking] = useState(false);
  const [paying, setPaying] = useState(false);
  const now = new Date();
  const day = now.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const [{ measureEvery, programEvery, retestEvery }] = useMySettings();
  const [opened, setOpened] = useState(null);

  /* What the lines are read from: the programs, and Payouts. */
  const [programs, setPrograms] = useState(null);
  const [payout, setPayout] = useState(null);
  /* Coach IQ's principles waiting for the Primary Master's approval (Glenn, 31 Dec 2026), a line of Follow up. */
  const [waiting, setWaiting] = useState([]);
  /* Goals whose look-back date has come (Time to look back; GET /goals/due). */
  const [lookBacks, setLookBacks] = useState([]);
  useEffect(() => {
    let alive = true;
    apiRequest("GET", "/goals/due").then(d => { if (alive) setLookBacks(d.due || []); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  /* This week's check-ins (GET /checkins/week). */
  const [checkinsWeek, setCheckinsWeek] = useState([]);
  useEffect(() => {
    if (personal) return undefined;
    let alive = true;
    apiRequest("GET", `/checkins/week?today=${localDay()}`).then(d => { if (alive) setCheckinsWeek(d.checkins || []); }).catch(() => {});
    return () => { alive = false; };
  }, [personal]);
  const primary = !!user.isPrimary && user.role === "master";
  useEffect(() => {
    if (!primary) return undefined;
    let live = true;
    apiRequest("GET", "/coach-iq/review").then(r => { if (live) setWaiting(r.principles?.waiting || []); }).catch(() => {});
    return () => { live = false; };
  }, [primary]);
  useEffect(() => {
    let live = true;
    apiRequest("GET", "/programs").then(r => { if (live) setPrograms(r.programs || []); }).catch(err => { if (err.status === 401) onSignedOut?.(); });
    if (!personal) apiRequest("GET", "/payouts?quick=1").then(r => { if (live) setPayout(r); }).catch(() => {});
    return () => { live = false; };
  }, [onSignedOut, paying]);

  /* Their own record (Glenn, 28 Dec 2026: a /me "for a trainer as well", counted "like any client"): made the first
     time Home is opened, and counted with the rest as You. */
  const [mine, setMine] = useState(null);
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    let live = true;
    apiRequest("GET", "/self").then(r => { if (live) setMine(r.client); }).catch(err => { if (err.status === 401) onSignedOut?.(); });
    return () => { live = false; };
  }, [onSignedOut]);
  /* Made just now: the client list read again, so the Programs pickers and their record know it. */
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !mine?.id || !clients || clients.some(c => c.id === mine.id)) return;
    asked.current = true;   // once: never a loop if the list comes back without it
    onClientsChanged?.();
  }, [mine?.id, clients, onClientsChanged]);
  const listed = clients || [];
  /* Your lifting, a line of it in Your training (Lifting.jsx; Glenn, 30 Dec 2026: "as part of their glance"). */
  const [lifting, setLifting] = useState(null);
  useEffect(() => {
    if (!mine?.id) return undefined;
    let live = true;
    apiRequest("GET", `/clients/${mine.id}/sessions`).then(r => { if (live) setLifting(r.lifting ? { ...r.lifting, units: r.units } : null); }).catch(() => {});
    return () => { live = false; };
  }, [mine?.id]);
  const meRec = listed.find(c => c.self) || (mine?.firstName !== undefined ? { ...mine, self: true } : null);
  const active = [...listed.filter(c => !c.self), ...(meRec ? [meRec] : [])].filter(c => !c.archived);
  /* Each client's newest program, by when it was made. */
  const newest = new Map();
  for (const p of programs || []) {
    const had = newest.get(p.clientId);
    if (p.clientId && p.createdAt && (!had || p.createdAt > had.createdAt)) newest.set(p.clientId, p);
  }
  /* Who needs a new program: none, oldest first after them; who needs measuring: overdue first, then this week. */
  const programNeeds = programs ? active.filter(c => !isMuted(c, "program")).map(c => {
    const p = newest.get(c.id);
    if (!p) return { client: c, note: "No program yet", late: true, order: Infinity };
    /* Its own length (Runs for), or the trainer's New program every: ended, or ending within the week. */
    const end = endNote(p, programEvery);
    return end ? { client: c, ...end } : null;
  }).filter(Boolean).sort((a, b) => b.order - a.order || fullName(a.client).localeCompare(fullName(b.client))) : [];
  const measureNeeds = [
    ...active.filter(c => measurementsDue(c, measureEvery)).map(c => ({ client: c, late: true,
      note: c.lastMeasuredOn ? `Last measured ${weeksWords(weeksSince(`${c.lastMeasuredOn}T00:00:00`))}` : "Never measured",
      order: c.lastMeasuredOn ? weeksSince(`${c.lastMeasuredOn}T00:00:00`) : Infinity })).sort((a, b) => b.order - a.order),
    ...active.filter(c => dueSoon(c, measureEvery)).map(c => ({ client: c, note: "Due this week" })),
  ];
  /* Who is due a retest of their fitness tests (Retest every, only when it is on; 28 Dec 2026): longest first. */
  const testNeeds = retestEvery ? active.filter(c => testsDue(c, retestEvery)).map(c => ({ client: c, late: true,
    note: c.lastTestedOn ? `Last tested ${weeksWords(weeksSince(`${c.lastTestedOn}T00:00:00`))}` : "Never tested",
    order: c.lastTestedOn ? weeksSince(`${c.lastTestedOn}T00:00:00`) : Infinity })).sort((a, b) => b.order - a.order) : [];
  /* Gone quiet (Ideas scout idea 4; lib/gone-quiet.js, Studio's Stopped training): longest first. */
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const quietNeeds = programs ? active.map(c => {
    const q = goneQuiet(c, newest.get(c.id), todayIso);
    return q ? { client: c, note: q.note, late: q.late, order: q.days } : null;
  }).filter(Boolean).sort((a, b) => b.order - a.order || fullName(a.client).localeCompare(fullName(b.client))) : [];
  /* One reminder muted for one client (28 Dec 2026): the list asked again, and it is gone from here. */
  const mute = async (client, kind) => {
    try { await apiRequest("PUT", `/clients/${client.id}/reminders`, { kind, muted: true }); onClientsChanged?.(); }
    catch (err) { if (err.status === 401) onSignedOut?.(); }
  };
  /* A personal account is never paid (it has no clients): no Payouts lines. */
  const payoutsOn = payout?.configured && !personal;

  /* Needs you now. */
  const needs = [
    ...(unread > 0 ? [{ key: "messages", icon: MessageCircle, words: <>{plural(unread, "new message")} from clients</>, go: () => onOpen("messages") }] : []),
    ...(payoutsOn && payout.status === "needs_info" ? [{ key: "payouts", icon: Landmark, words: <>Stripe needs something from you before it can pay you</>, go: () => setPaying(true) }] : []),
    /* A yes on a client's health questions, not yet noted (Studio's amber line on Today; FirstAnswers.jsx). */
    ...(clients || []).filter(c => c.healthYes > 0 && onOpenClient).map(c => ({ key: `health-${c.id}`, icon: HeartPulse,
      words: <>{c.firstName || "A client"} answered yes to {plural(c.healthYes, "health question")}: talk with them before training</>, go: () => onOpenClient(c.id) })),
    /* A change a client asked for in their own log (Glenn, 31 Dec 2026), to approve, change or dismiss on the program. */
    ...(programs || []).filter(p => p.asks > 0 && onOpenProgram).map(p => ({ key: `asks-${p.id}`, icon: Repeat,
      words: <>{(p.clientName || "A client").split(" ")[0]} asks to change {p.name}{p.asks > 1 ? ` (${p.asks} changes)` : ""}</>, go: () => onOpenProgram(p.id) })),
  ];
  /* Follow up. */
  const follow = [
    ...(payoutsOn && payout.status === "not_started" ? [{ key: "payouts-start", icon: Landmark, words: <>Set up Payouts, to be paid for your work in Coach</>, go: () => setPaying(true) }] : []),
    ...(waiting.length ? [{ key: "principles", icon: ScrollText,
      words: <>{waiting.length === 1 ? `Coach IQ's ${waiting[0].title} waits` : `${waiting.length} of Coach IQ's principles wait`} for your approval{waiting.some(w => w.open) ? ", with points for you to decide" : ""}</>,
      go: () => { try { sessionStorage.setItem("coach-review-open", "principles"); } catch { /* opens on Exercises */ } onOpen("review"); } }] : []),
    ...(user.needsLink && !linked ? [{ key: "link", icon: Link2, words: <>Link your Trainability account to see your clients and sessions here</>, go: () => setAsking(true) }] : []),
  ];
  const ready = !!programs && clients !== undefined;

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
        {!ready && <LoadingRings fill words="Getting your day ready" />}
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
        {ready && meRec && (() => {
          const p = newest.get(meRec.id);
          const due = measurementsDue(meRec, measureEvery);
          return (
            <section className="cx-card cx-panel cx-frost-behind" aria-label="Your training" data-your-training="">
              <div className="px-4 pt-3 flex items-center gap-2">
                <h2 className="text-lg font-semibold">Your training</h2>
              </div>
              <div className="px-4 pb-1">
                {/* The program itself, not the record (Glenn, 30 Dec 2026: "if we click the program under your training that it
                    takes you directly to the program rather than your profile page"); with none yet, the record to make one. */}
                <Line icon={Dumbbell} first onClick={() => (p && onOpenProgram ? onOpenProgram(p.id) : onOpenClient(meRec.id))}
                  words={p ? <><strong className="font-medium">{p.name}</strong> <span style={{ color: "var(--iron)" }}>· {runsWords(p, programEvery)}</span></> : <span style={{ color: "var(--iron)" }}>{personal ? "No program yet: make one on Programs" : "No program yet: give yourself one, as for a client"}</span>} />
                <Line icon={Ruler} onClick={() => onOpenClient(meRec.id)}
                  words={<span style={{ color: due ? "var(--ember)" : "var(--iron)" }}>{meRec.lastMeasuredOn ? `Measured ${weeksWords(weeksSince(`${meRec.lastMeasuredOn}T00:00:00`))}${due ? ": due" : ""}` : "Never measured"}</span>} />
                {lifting && (() => {
                  const w = liftingWords(lifting, lifting.units);
                  return (
                    <Line icon={ChartLine} onClick={() => onOpenClient(meRec.id)} words={
                      <span className="flex items-center gap-3" data-glance-lifting="">
                        <span className="min-w-0 flex-1">
                          <span className="block"><strong className="text-lg font-medium tabular-nums">{w.number}</strong> <span style={{ color: "var(--iron)" }}>{w.rest}</span></span>
                          {w.head && <span className="block text-[13px] font-medium" style={{ color: "var(--accent)" }}>{w.head}</span>}
                        </span>
                        <span className="flex-none"><MonthBars months={lifting.months} best={lifting.best.key} height={30} gap={4} width={7} /></span>
                      </span>} />
                  );
                })()}
              </div>
              {/* One row, sharing its width (Glenn, 2 Jan 2027: "Let's make those two buttons fit one row. Shorten the button
                  texts if needed on smaller screens"): the short words on a phone. */}
              <div className="px-4 pb-3 pt-1 flex items-center gap-2">
                <button type="button" className="cx-btn-primary flex-1 min-w-0 px-3 py-2 text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap" disabled={opening} aria-busy={opening}
                  onClick={async () => { setOpening(true); try { await openOwnPage(); } catch { setOpening(false); } }} data-own-page-card="" aria-label="My training page">
                  <UserRound size={15} className="flex-none" aria-hidden="true" />
                  {opening ? "Opening…" : <><span className="sm:hidden">My training</span><span className="hidden sm:inline">My training page</span></>}
                </button>
                {/* Your own client record, its programs, measurements, goals and progress: a secondary button, named for what it
                    opens (Glenn, 2 Jan 2027: "Should we make this a secondary button instead of a link? … Should we rename it"). */}
                <button type="button" className="cx-btn-row flex-1 min-w-0 px-3 py-2 text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap" onClick={() => onOpenClient(meRec.id)} data-own-record="" aria-label="My client record">
                  <ClipboardList size={15} className="flex-none" aria-hidden="true" />
                  <span className="sm:hidden">My record</span><span className="hidden sm:inline">My client record</span>
                </button>
              </div>
            </section>
          );
        })()}
        {ready && !personal && (
          <section className="cx-card cx-panel cx-frost-behind" aria-label="Your clients" data-your-clients="">
            <div className="px-4 pt-3 flex items-center gap-2">
              <h2 className="text-lg font-semibold">Your clients</h2>
            </div>
            <div className="px-4 pb-1">
              <ClientsFold kind="program" icon={ClipboardList} title="New program" people={programNeeds} first onMute={mute}
                open={opened === "program"} onToggle={() => setOpened(o => (o === "program" ? null : "program"))} onOpenClient={onOpenClient} />
              <ClientsFold kind="measure" icon={Ruler} title="Measurements" people={measureNeeds} onMute={mute}
                open={opened === "measure"} onToggle={() => setOpened(o => (o === "measure" ? null : "measure"))} onOpenClient={onOpenClient} />
              {retestEvery > 0 && <ClientsFold kind="retest" icon={HeartPulse} title="Fitness tests" people={testNeeds} onMute={mute}
                open={opened === "retest"} onToggle={() => setOpened(o => (o === "retest" ? null : "retest"))} onOpenClient={onOpenClient} />}
              <ClientsFold kind="quiet" icon={Moon} title="Gone quiet" people={quietNeeds} onMute={mute} onMessage={onMessage}
                onDraft={canDraft && onMessage ? (c) => { try { sessionStorage.setItem("coach-draft", JSON.stringify({ clientId: c.id, why: "quiet" })); } catch { /* opens without */ } onMessage(c); } : undefined}
                footnote="A current program and no session logged, by you or them, for 2 weeks. A Studio session counts."
                open={opened === "quiet"} onToggle={() => setOpened(o => (o === "quiet" ? null : "quiet"))} onOpenClient={onOpenClient} />
              <LookBackFold due={lookBacks} clients={clients || []} open={opened === "lookback"} onToggle={() => setOpened(o => (o === "lookback" ? null : "lookback"))}
                onOpenClient={(id) => { try { sessionStorage.setItem("coach-client-tab", "programs"); } catch { /* not kept */ } onOpenClient(id); }}
                onAnswered={(id) => setLookBacks(l => l.filter(x => x.clientId !== id))} />
              <CheckinsFold checkins={checkinsWeek} clients={clients || []} open={opened === "checkins"} onToggle={() => setOpened(o => (o === "checkins" ? null : "checkins"))} onOpenClient={onOpenClient} />
            </div>
          </section>
        )}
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
