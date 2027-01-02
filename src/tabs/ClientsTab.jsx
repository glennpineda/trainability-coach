import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackRow } from "../chrome/BackRow";
import { scrollPageTo } from "../lib/scroll";
import { Search, X, Info, ChevronRight, ChevronDown, Mail, Phone, Cake, CalendarCheck, CalendarClock, UserPlus, Users, RefreshCw, Plus, Archive, ArchiveRestore,
  UserRound, ClipboardList, Ruler, Camera, Timer, History, Siren, Apple } from "lucide-react";
import { fullName, clientInitials, longDate, birthday, plural } from "../clients/format";
import { WeeklyCheckin } from "../clients/WeeklyCheckin";
import { FirstAnswers } from "../clients/FirstAnswers";
import { Limitations } from "../clients/Limitations";
import { Measurements } from "../clients/Measurements";
import { Nutrition } from "../clients/Nutrition";
import { ProgressPhotos } from "../clients/ProgressPhotos";
import { FitnessTests } from "../clients/FitnessTests";
import { Reminders } from "../clients/Reminders";
import { SessionNumbers } from "../clients/SessionNumbers";
import { OuraSection } from "../oura/OuraSection";
import { ReadinessChip } from "../oura/OuraParts";
import { apiRequest } from "../lib/api";
import { ClientPrograms } from "../clients/ClientPrograms";
import { Timeline } from "../clients/Timeline";
import { Reach } from "../clients/Reach";
import { Face } from "../clients/Face";
import { useMySettings } from "../hooks/useUnits";
import { Toast } from "../chrome/Toast";
import { NoticeDialog } from "../chrome/NoticeDialog";
import { SearchBox, PickBar, BulkConfirm, useStuck } from "../chrome/ListParts";
import { DialogShell, GroupHead } from "../chrome/DialogShell";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { SegRow } from "../chrome/SegRow";
import { SuggestInput, GENDER_SUGGESTIONS, GENDER_MAX, PRONOUN_SUGGESTIONS, PRONOUNS_MAX, lowercase } from "../clients/SuggestInput";
import { formatPhone } from "../lib/people";
import { LoadingLine, EmptyState } from "../chrome/LoadingLine";
import { measurementsDue, testsDue } from "../lib/measures";
import { todayIso } from "../lib/date";
import { nextLine, needRank, isInactive, timeWords } from "../lib/client-next";

/* What "Last session" says under a name, where the schedule wasn't read
   (a Coach account's client): the date, or that there has not been one. */
function lastLine(c) {
  if (c.lastSessionOn) return `Last session ${longDate(c.lastSessionOn)}`;
  if (c.latestSessionOn) return `First session booked for ${longDate(c.latestSessionOn)}`;
  return "No sessions yet";
}

/* A session booked after the last one, so still to come. */
const nextBooked = (c) => (c.next?.date || (c.latestSessionOn && c.latestSessionOn !== c.lastSessionOn ? c.latestSessionOn : null));

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Icon size={18} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-xs" style={{ color: "var(--iron)" }}>{label}</div>
        <div className="text-sm break-words">{children}</div>
      </div>
    </div>
  );
}

/* Their face, or their initials on a disc. */
function Disc({ c, size = 40 }) {
  return (
    <Face photoUrl={c.photoUrl} size={size}>
      <span className="rounded-full flex-none flex items-center justify-center font-semibold text-white"
        style={{ width: size, height: size, fontSize: size >= 56 ? "1.1rem" : "0.875rem", background: c.archived ? "#5B6B78" : "var(--fill-cerulean)" }} aria-hidden="true">
        {clientInitials(c)}
      </span>
    </Face>
  );
}

/* One line on the list: the face, the name, and under it what is next
   (Studio's client-next, Phase 3: *Next Tue 7 AM*, or in amber *Nothing
   booked · last trained Dec 2*) and, when it's time, that measurements are
   due (Glenn, 19 Oct 2026). A tap opens the client's page; the button at its
   end reaches them (Studio's ReachCard on every row, 2 Dec 2026). Picking
   several, a tick box instead. */
function ClientRow({ client: c, due, testDue = false, readiness = null, today, onOpen, on = false, onMessage, picking = false, picked = false, onPickOne }) {
  const next = nextLine(c, today);
  const line = (
    <span className="block text-xs" style={{ color: "var(--iron)" }}>
      {next ? <span style={next.amber ? { color: "var(--amber-text, var(--amber))" } : undefined}>{next.text}</span> : lastLine(c)}
      {due && <> · <span className="font-medium" style={{ color: "var(--accent)" }}>Measurements due</span></>}
      {testDue && <> · <span className="font-medium" style={{ color: "var(--accent)" }} data-tests-due="">Tests due</span></>}
      {/* This morning's readiness, recovery or HRV, for a client who connected a tracker (28 and 29 Dec 2026). */}
      {readiness && <> · <ReadinessChip r={readiness} /></>}
    </span>
  );
  const name = (
    <span className="block font-semibold truncate">
      {fullName(c)}
      {c.pronouns && <span className="font-normal text-xs ml-1.5" style={{ color: "var(--iron)" }}>({c.pronouns})</span>}
    </span>
  );
  if (picking) {
    return (
      <li className="cx-client-row">
        <label className="w-full flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[var(--ghost-fill)]">
          <input type="checkbox" className="cx-tick flex-none" checked={picked} onChange={onPickOne} />
          <Disc c={c} />
          <span className="min-w-0 flex-1">{name}{line}</span>
        </label>
      </li>
    );
  }
  return (
    <li className="cx-client-row flex items-center" style={on ? { background: "var(--accent-soft)" } : undefined}>
      <button type="button" onClick={onOpen} aria-current={on ? "true" : undefined}
        className="min-w-0 flex-1 flex items-center gap-3 pl-4 pr-1 py-3 text-left hover:bg-[var(--ghost-fill)] transition-colors self-stretch">
        <Disc c={c} />
        <span className="min-w-0 flex-1">{name}{line}</span>
      </button>
      <span className="pr-2"><Reach client={c} onMessage={onMessage} /></span>
    </li>
  );
}

/* A client's photo, big, when their face is tapped (Studio's Avatar `zoom`;
   Glenn, 4 Dec 2026 there: "Yes, your picks"). */
function BigFace({ c, onClose }) {
  return (
    <DialogShell title={fullName(c)} onClose={onClose}>
      <img src={c.photoUrl} alt={`${fullName(c)}'s photo`} className="w-full rounded-xl object-cover" style={{ maxHeight: "70dvh", background: "var(--ghost-fill)" }} />
    </DialogShell>
  );
}

/* The client's tabs, each with its icon: Studio's icon tabs (Glenn, 3 Dec
   2026 there), every name while they all fit, else the open one named.
   Timeline last, as Studio's (Phase 3, 25 Dec 2026). */
const CLIENT_TABS = [
  { key: "details", label: "Details", icon: UserRound },
  /* Their programs (Run 1, U-9; Glenn, 19 Oct 2026: "Fifth tab: Programs",
     then "Programs should be ordered right after details"). */
  { key: "programs", label: "Programs", icon: ClipboardList },
  /* Daily targets and habits (Nutrition.jsx; Glenn, 29 Dec 2026: "Build it"), after Programs, as the mock-up had it. */
  { key: "nutrition", label: "Nutrition", icon: Apple },
  { key: "measurements", label: "Measurements", icon: Ruler },
  { key: "photos", label: "Photos", icon: Camera },
  { key: "tests", label: "Tests", icon: Timer },
  { key: "timeline", label: "Timeline", icon: History },
];

/*
 * A client, opened from the list (Glenn, 19 Oct 2026: "each client item on
 * client tab, when clicked, should open its own dialog containing all the
 * content sections in its own tab in a tab band"), in place of the list, with
 * the back arrow. Since Phase 3 (25 Dec 2026), Studio's Profile card at the
 * top (its ClientsTab, SettingsLine `lead`): their face, which opens big;
 * their name, email and phone, and an amber "No emergency contact on file"
 * where there's none (Glenn, 15 Nov 2026 there); the whole card opens Edit
 * client, and the button beside it reaches them. Archive is at the foot of
 * Details, one tap, as Studio's (nothing is lost, and it is one tap back).
 */
function ClientView({ client: c, onBack, onSignedOut, onEdit, onArchive, busy, onMeasured, onOpenProgram, onNewProgram, onMessage, me }) {
  /* Opened from At a glance's Time to look back: on Programs, where the goal is (coach-client-tab, taken once). */
  const [tab, setTab] = useState(() => { try { const t = sessionStorage.getItem("coach-client-tab"); sessionStorage.removeItem("coach-client-tab"); return t === "programs" ? t : "details"; } catch { return "details"; } });
  /* Each part, once opened, stays as it is behind the others, rather than
     being read again on every tap of the band (Run 1, O-12). Fitness tests
     starts again after a measurement changes, for the latest weight it
     fills in; the Timeline each time it is opened. */
  const [seen, setSeen] = useState(() => new Set(["details", tab]));
  /* From the first answers (FirstAnswers.jsx): a limitation added, or the goal editor opened with their words. */
  const [limitsAt, setLimitsAt] = useState(0);
  const [goalStart, setGoalStart] = useState(null);
  const [measured, setMeasured] = useState(0);
  const [photosNow, setPhotosNow] = useState(0);
  const [timelineAt, setTimelineAt] = useState(0);
  const [zoom, setZoom] = useState(false);
  const pick = (key) => { setTab(key); setSeen(s => (s.has(key) ? s : new Set([...s, key]))); if (key === "timeline") setTimelineAt(n => n + 1); };
  const part = (key, el) => seen.has(key) && <div hidden={tab !== key}>{el}</div>;
  const next = nextBooked(c);
  useEffect(() => { scrollPageTo({ top: 0 }); }, [c.id]);
  const contact = [c.email, c.phone && formatPhone(c.phone)].filter(Boolean).join(" · ");
  return (
    <div className="max-w-5xl mx-auto px-4">
      <div className="pb-1"><BackRow to="Clients" label="All clients" onBack={onBack} /></div>
      {/* Who they are, on the card that opens their details to change. */}
      <div className="cx-card cx-panel cx-frost-behind mb-3 flex items-center gap-3 p-3 sm:p-4" data-client-card="">
        {c.photoUrl ? (
          <button type="button" className="flex-none rounded-full" aria-label={`See ${c.firstName || fullName(c)}'s photo`} onClick={() => setZoom(true)}><Disc c={c} size={56} /></button>
        ) : <Disc c={c} size={56} />}
        <button type="button" className="min-w-0 flex-1 text-left flex items-center gap-2" onClick={onEdit ? () => onEdit(c) : undefined} disabled={!onEdit || busy}
          aria-label={onEdit ? `Edit ${fullName(c)}'s details` : undefined}>
          <span className="min-w-0 flex-1">
            <h1 className="cx-display text-xl truncate">
              {fullName(c)}
              {c.pronouns && <span className="font-normal text-sm ml-1.5" style={{ color: "var(--iron)" }}>({c.pronouns})</span>}
            </h1>
            <span className="block text-xs truncate" style={{ color: "var(--iron)" }}>{contact || "No contact details yet"}</span>
            {c.archived && <span className="block text-xs" style={{ color: "var(--iron)" }}>Archived</span>}
            {c.self && <span className="block text-xs" style={{ color: "var(--iron)" }}>Your own training. Only you see it; your details come from Settings.</span>}
            {!c.emergencyContact && !c.archived && !c.self && <span className="block text-xs" style={{ color: "var(--amber-text, var(--amber))" }}>No emergency contact on file</span>}
          </span>
          {onEdit && <ChevronRight size={18} className="flex-none" style={{ color: "var(--iron)" }} aria-hidden="true" />}
        </button>
        {!c.self && <Reach client={c} onMessage={onMessage} size={18} />}
      </div>
      {zoom && <BigFace c={c} onClose={() => setZoom(false)} />}
      {/* One card with the tabs at its top, as Studio's client page (its
          TabbedCard with the bar inside). */}
      <div className="cx-card cx-panel cx-frost-behind">
      <div className="cx-record-bar sm:px-4 sm:pt-4">
      <SegRow fit className="cx-seg-small" label={`${c.firstName || "Client"}'s record`} value={tab} onPick={pick} panelId="client-panel" idOf={(key) => `client-tab-${key}`}
        items={CLIENT_TABS} />
      </div>
      <div id="client-panel" role="tabpanel" aria-labelledby={`client-tab-${tab}`} className="p-4 sm:p-5">
        {part("details", (
          <div className="grid sm:grid-cols-2 gap-x-6">
            <Detail icon={Mail} label="Email">
              {c.email ? <a href={`mailto:${c.email}`} className="cx-link">{c.email}</a> : <span style={{ color: "var(--iron)" }}>Not given</span>}
            </Detail>
            <Detail icon={Phone} label="Phone">
              {c.phone ? <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="cx-link">{formatPhone(c.phone)}</a> : <span style={{ color: "var(--iron)" }}>Not given</span>}
            </Detail>
            {/* Your own record (Glenn, 28 Dec 2026): what is about a client of yours isn't shown for you. */}
            {!c.self && (<>
            <Detail icon={Siren} label="Emergency contact">
              {c.emergencyContact || <span style={{ color: "var(--amber-text, var(--amber))" }}>None on file</span>}
            </Detail>
            </>)}
            <Detail icon={Cake} label="Birthday">
              {birthday(c.dateOfBirth) || <span style={{ color: "var(--iron)" }}>Not given</span>}
            </Detail>
            {!c.self && (<>
            <Detail icon={UserPlus} label="Your client since">
              {c.since ? longDate(c.since, true) : <span style={{ color: "var(--iron)" }}>Not known</span>}
            </Detail>
            <Detail icon={CalendarCheck} label="Last session">
              {c.lastSessionOn ? longDate(c.lastSessionOn, true) : <span style={{ color: "var(--iron)" }}>None yet</span>}
            </Detail>
            <Detail icon={CalendarClock} label="Next booked">
              {next ? `${longDate(next, true)}${c.next?.start != null ? `, ${timeWords(c.next.start)}` : ""}` : <span style={{ color: "var(--iron)" }}>Nothing booked</span>}
            </Detail>
            </>)}
            {c.sharedWith > 0 && (
              <Detail icon={Users} label="Shared">
                Also trains with {plural(c.sharedWith, "other trainer")}
              </Detail>
            )}
            {!c.self && !c.archived && (
              <FirstAnswers client={c} onSignedOut={onSignedOut} onAddLimitation={() => setLimitsAt(n => n + 1)}
                onSetGoal={(words) => { setGoalStart({ words, at: Date.now() }); pick("programs"); }}
                onUseInProgram={(a) => { try { sessionStorage.setItem("coach-new-program-answers", JSON.stringify({ clientId: c.id, days: a.days || null, where: a.where, equipment: a.equipment || "", goal: a.goal || "" })); } catch { /* not kept */ } onNewProgram?.(c); }} />
            )}
            {!c.self && !c.archived && <WeeklyCheckin client={c} onSignedOut={onSignedOut} />}
            <Limitations key={limitsAt} clientId={c.id} onSignedOut={onSignedOut} />
            {!c.archived && <Reminders client={c} onChanged={onMeasured} onSignedOut={onSignedOut} />}
            {/* Archive at the foot, quiet, one tap and no question: nothing is
                lost and it is one tap back (Studio's record, Glenn, 15 Nov
                2026 there; Phase 3, 25 Dec 2026: "Archive at the foot"). */}
            {onArchive && (
              <div className="sm:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 mt-1 border-t" style={{ borderColor: "var(--iron-line)" }}>
                {c.archived
                  ? <button type="button" className="cx-btn-quiet px-3 py-2 text-sm inline-flex items-center gap-1.5" onClick={() => onArchive(c, false)} disabled={busy}><ArchiveRestore size={15} aria-hidden="true" /> Put back on my client list</button>
                  : <button type="button" className="cx-btn-quiet px-3 py-2 text-sm inline-flex items-center gap-1.5" title="Archive: no longer training with me" onClick={() => onArchive(c, true)} disabled={busy} data-archive-client=""><Archive size={15} aria-hidden="true" /> Archive</button>}
              </div>
            )}
          </div>
        ))}
        {part("measurements", <Measurements clientId={c.id} onSignedOut={onSignedOut} onChanged={(...a) => { setMeasured(n => n + 1); onMeasured?.(...a); }}
          onTakePhotos={() => { setPhotosNow(n => n + 1); pick("photos"); }}
          sex={{ female: "female", male: "male" }[String(c.gender || "").toLowerCase()] || null} inTab />)}
        {part("photos", <ProgressPhotos client={c} onSignedOut={onSignedOut} start={photosNow} inTab />)}
        {part("tests", <>
          <FitnessTests key={measured} client={c} onSignedOut={onSignedOut} inTab />
          {/* Under Fitness tests: what Studio's trainers wrote on their Studio sessions, and Studio's new bests. */}
          <SessionNumbers client={c} onSignedOut={onSignedOut} />
          {!c.archived && <OuraSection client={c} onSignedOut={onSignedOut} />}
        </>)}
        {part("programs", <ClientPrograms client={c} goalStart={goalStart} onSignedOut={onSignedOut} onOpenProgram={onOpenProgram} onNewProgram={onNewProgram} />)}
        {part("nutrition", <Nutrition client={c} onSignedOut={onSignedOut} />)}
        {part("timeline", <Timeline key={timelineAt} client={c} onSignedOut={onSignedOut} me={me} />)}
      </div>
      </div>
    </div>
  );
}

/* Email first, before Add client's form: Studio's EmailFirst (its
   components/EmailFirst.jsx; Glenn, 28 Sep 2026 there: "ask the user to
   enter the email first to check if the person already exists"). Somebody
   on this trainer's list is offered as themselves (open, or put back); one
   of Trainability's clients is offered to link; nobody, and the form opens
   with the email in it. */
function EmailFirst({ lookup, onClose, onOpen, onPutBack, onLink, children }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState(null);
  const [cleared, setCleared] = useState(null);
  const bad = email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ? "That email address is not complete." : null;
  const check = async () => {
    const typed = email.trim().toLowerCase();
    if (!typed || bad) return;
    setBusy(true); setError("");
    try {
      const { client } = await lookup(typed);
      if (client) setFound(client); else setCleared(typed);
    } catch (err) {
      setError(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : err.message || "Couldn't check that email.");
    } finally { setBusy(false); }
  };
  if (cleared !== null) return children(cleared);
  if (found) {
    const name = `${found.firstName} ${found.lastName}`.trim();
    const act = async (fn) => { setBusy(true); setError(""); try { await fn(); } catch (err) { setError(err.message || "That didn't work. Try again."); setBusy(false); } };
    const actions = found.mine
      ? (found.archived
        ? [{ label: "Put back on my client list", go: () => act(() => onPutBack(found)) }]
        : [{ label: "Open their record", go: () => onOpen(found) }])
      : [{ label: "Link to your client list", go: () => act(() => onLink(email.trim().toLowerCase())) }];
    return (
      <DialogShell title="Already here" onClose={onClose}>
        <div className="grid gap-3">
          <div className="border rounded-xl p-3" style={{ borderColor: "var(--iron-line)" }}>
            <div className="font-semibold">{name}</div>
            <div className="text-sm" style={{ color: "var(--iron)" }}>
              {found.mine ? (found.archived ? "Archived from your client list" : "Already on your client list") : "Already a client of Trainability's"}
            </div>
          </div>
          {!found.mine && (
            <p className="text-sm" style={{ color: "var(--iron)" }}>
              Link them to your client list instead of adding them again: one record, with their history and details as they are.
            </p>
          )}
          <div className="grid gap-2">
            {actions.map(a => <button key={a.label} type="button" className="cx-btn-primary py-2.5 text-sm" disabled={busy} onClick={a.go}>{a.label}</button>)}
            <button type="button" className="cx-quiet py-2 text-sm" disabled={busy} onClick={() => { setFound(null); setError(""); }}>Use a different email</button>
          </div>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </div>
      </DialogShell>
    );
  }
  return (
    <DialogShell as="form" title="Add client" onClose={onClose} onSubmit={(e) => { e.preventDefault(); check(); }}
      footer={<button type="submit" className="cx-btn-primary w-full py-2.5 text-sm" disabled={busy || !email.trim() || !!bad}>{busy ? "Checking…" : "Continue"}</button>}>
      <div className="grid gap-2">
        <p className="text-sm" style={{ color: "var(--iron)" }}>Their email first, so we can see whether they're already here.</p>
        <label className="grid gap-1 text-[13px]" style={{ color: "var(--iron)" }} htmlFor="email-first">Email</label>
        <input id="email-first" className="cx-input" style={{ color: "var(--ink)" }} type="email" inputMode="email" autoComplete="off" autoFocus maxLength={190}
          value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} />
        {bad && <p className="text-sm" style={{ color: "var(--ember)" }}>{bad}</p>}
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
  );
}

/* Adding a client, or changing one's details: Studio's four things a client
   must have (first and last name, email, phone), their emergency contact
   (Studio's "For their training", Phase 3), a birthday, and gender and
   pronouns folded under More about them (Studio's FoldGroup, Glenn, 20 Nov
   2026 there: "Yes as drawn"). Kept in Studio without the trainer having to
   know it (Glenn, 18 Oct 2026: "this is seemless and they don't need to know
   where it's stored"). Closing with something typed asks first (Studio's
   DiscardDialog). */
const FIELDS = ["firstName", "lastName", "email", "phone", "emergencyContact", "dateOfBirth", "gender", "pronouns"];
function ClientForm({ initial, email = "", onAdd, onDone, onCancel }) {
  const editing = !!initial;
  const [f, setF] = useState(() => {
    const blank = Object.fromEntries(FIELDS.map(k => [k, ""]));
    return initial ? { ...blank, ...Object.fromEntries(FIELDS.map(k => [k, initial[k] || ""])) } : { ...blank, email };
  });
  const [opened] = useState(() => JSON.stringify(f));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const [more, setMore] = useState(false);
  const set = (k) => (e) => setF(d => ({ ...d, [k]: e.target.value }));
  const close = () => (JSON.stringify(f) !== opened ? setAsking(true) : onCancel());
  /* Studio's Field: the label at 13px in --iron over its box. */
  const lab = (name, el) => <label className="grid gap-1 min-w-0 text-[13px]" style={{ color: "var(--iron)", gridTemplateColumns: "minmax(0, 1fr)" }}>{name}{el}</label>;
  const input = (k, props = {}) => <input className="cx-input" value={f[k]} onChange={set(k)} style={{ color: "var(--ink)" }} {...props} />;
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      onDone(await onAdd(f), `${f.firstName.trim()} ${f.lastName.trim()}`.trim());
    } catch (err) {
      setError(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : err.message || (editing ? "Those changes couldn't be saved. Try again." : "That client couldn't be added. Try again."));
    } finally { setBusy(false); }
  };
  const moreSaid = [f.gender.trim(), f.pronouns.trim()].filter(Boolean).join(" · ") || "Gender, Pronouns: not given";
  return (
    <>
    <DialogShell as="form" onSubmit={save} onClose={close} title={editing ? "Edit client" : "Add client"}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy}>{busy ? "Saving…" : (editing ? "Save changes" : "Save client")}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={close}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-4">
        <section className="grid gap-3">
          <GroupHead>Who they are</GroupHead>
          <div className="grid sm:grid-cols-2 gap-3">
            {lab("First name", input("firstName", { required: true, maxLength: 90, autoComplete: "off", autoFocus: !editing }))}
            {lab("Last name", input("lastName", { required: true, maxLength: 90, autoComplete: "off" }))}
            {lab("Email", input("email", { required: true, type: "email", maxLength: 190, autoComplete: "off" }))}
            {lab("Phone", input("phone", { required: true, type: "tel", maxLength: 40, autoComplete: "off" }))}
          </div>
        </section>
        <section className="grid gap-3">
          <GroupHead>For their training</GroupHead>
          <div className="grid sm:grid-cols-2 gap-3">
            {lab("Emergency contact", input("emergencyContact", { maxLength: 190, autoComplete: "off", placeholder: "Name (relation) · phone" }))}
            {lab("Birthday", input("dateOfBirth", { type: "date" }))}
          </div>
        </section>
        {/* Gender and pronouns folded, what they say on the fold's line. */}
        <section className="border rounded-xl" style={{ borderColor: "var(--iron-line)" }}>
          <button type="button" className="w-full flex items-center gap-2 px-3 py-2.5 text-left" aria-expanded={more} onClick={() => setMore(m => !m)}>
            <span className="text-[15px] font-semibold flex-none" style={{ color: "var(--ink)" }}>More about them</span>
            <span className="text-xs truncate flex-1 text-right" style={{ color: "var(--iron)" }}>{moreSaid}</span>
            <ChevronDown size={16} className="flex-none transition-transform" style={{ color: "var(--iron)", transform: more ? "rotate(180deg)" : "none" }} aria-hidden="true" />
          </button>
          {more && (
            <div className="grid grid-cols-2 gap-3 px-3 pb-3">
              {lab("Gender", <SuggestInput value={f.gender} onChange={(v) => setF(d => ({ ...d, gender: v }))} suggestions={GENDER_SUGGESTIONS} maxLength={GENDER_MAX} />)}
              {lab("Pronouns", <SuggestInput value={f.pronouns} onChange={(v) => setF(d => ({ ...d, pronouns: v }))} suggestions={PRONOUN_SUGGESTIONS} maxLength={PRONOUNS_MAX} transform={lowercase} />)}
            </div>
          )}
        </section>
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
    {asking && (
      <ConfirmDialog title="Discard what you've changed?" yes="Discard" no="Keep editing"
        onYes={() => { setAsking(false); onCancel(); }} onNo={() => setAsking(false)}>
        None of it has been saved, so closing now loses it.
      </ConfirmDialog>
    )}
    </>
  );
}

/* What the trainer is told once a client is added, by what Studio did: a
   toast for the short ones; a notice with OK when the person on the list is
   somebody already ours, since the name typed may not be theirs (Run 1, U-4). */
const ADDED = {
  added: (n) => ({ toast: `${n} added.` }),
  back: (n) => ({ toast: `${n} is back on your list.` }),
  linked: (n) => ({ title: "Already a client of ours", text: `${n} was already a client of ours, with that email, so they're on your list now.` }),
  already: (n) => ({ title: "Already on your list", text: `${n} is already on your list, with that email.` }),
};

/* The Clients tab: everyone on this trainer's own list, kept in Studio and
   read from there (useClients): added, changed, archived and put back here,
   with nothing on the page saying where they are kept. */
/* A linked Coach account's clients, still kept in Coach, offered a move into
   Trainability, said plainly because it changes who can see them (Glenn, 18
   Oct 2026: "someone that creates an account on Coach doesn't necessarily
   have to be part of the business on Studio"). Not now hides it until the
   page is opened again. */
function MoveOffer({ count, move }) {
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState(false);
  const [result, setResult] = useState(null);
  /* What the move did: a dialog with OK, since it can name who stayed and
     why (Studio's rule: anything longer than "X added" is a dialog). */
  if (result) {
    return (
      <NoticeDialog title={result.moved ? `${plural(result.moved, "client")} moved` : "No clients were moved"} onClose={() => setResult(null)}>
        <p>{result.moved ? `${plural(result.moved, "client")} moved to Trainability.` : "Nobody was moved to Trainability."}</p>
        {result.kept?.length > 0 && (
          <>
            <p style={{ color: "var(--iron)" }}>These stayed as they are, so only you can see them:</p>
            <ul className="list-disc pl-5" style={{ color: "var(--iron)" }}>
              {result.kept.map(k => <li key={k.name}><span style={{ color: "var(--ink)" }}>{k.name}</span>: {k.why}</li>)}
            </ul>
          </>
        )}
      </NoticeDialog>
    );
  }
  if (!count || later) return null;
  const go = async () => {
    setBusy(true);
    try { setResult(await move()); }
    catch (err) { setResult({ moved: 0, kept: [{ name: "Your clients", why: err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Try again in a minute." : err.message }] }); }
    finally { setBusy(false); }
  };
  /* The app offering something: Studio's pale note (iw-note), the action and
     its way out sharing one row. */
  return (
    <div className="cx-note p-4 mb-4 grid gap-3">
      <p className="text-sm">
        <strong>{plural(count, "client")} from your Coach account {count === 1 ? "isn't" : "aren't"} in Trainability yet.</strong>{" "}
        Move them there? Trainability (the business) will be able to see them, as it sees all its clients. Until then, only you can.
      </p>
      <div className="cx-btn-share">
        <button type="button" className="cx-btn-primary py-2 text-sm" disabled={busy} onClick={go}>{busy ? "Moving…" : "Move them to Trainability"}</button>
        <button type="button" className="cx-quiet py-2 text-sm" disabled={busy} onClick={() => setLater(true)}>Not now</button>
      </div>
    </div>
  );
}

/* What each list is, behind the (i) at the end of the tabs (Studio's InfoNote
   "What this list is", Phase 3). */
const LIST_NOTES = {
  active: "Trained in the last 10 weeks, or added in the last two.",
  inactive: "Not trained in 10+ weeks.",
  due: "Time to measure or retest them, by your Measurements every and Retest every.",
  archived: "No longer training with you.",
};

/* The Inactive nudge's Not now: put off for 30 days on this device. */
const NUDGE_KEY = "coach-inactive-nudge-until";
const ORDER_KEY = "coach-clients-order";
/* A list from the trainer's summary (server/trainer-summary.js), opened from its link, such as Studio's Coach card
   (/clients?noprogram=1; Shell.jsx keeps which in coach-clients-show): only the clients on it, until Show everyone. */
const SHOW_LABELS = { asks: "Program changes asked for", ended: "Programs that have ended", ending: "Programs ending this week",
  noprogram: "Clients with no program", habits: "Habits slipping" };

export function ClientsTab({ clients, error, retry, refresh, add, edit, archive, toMove, move, onSignedOut, onOpenProgram, onNewProgram, onMessage, lookup, me }) {
  const [{ measureEvery, retestEvery }] = useMySettings();
  const today = todayIso();
  const [query, setQuery] = useState("");
  const [which, setWhich] = useState("active");
  /* The client open: already, when Today sent the trainer here. */
  const [openId, setOpenId] = useState(() => { try { const id = sessionStorage.getItem("coach-client"); sessionStorage.removeItem("coach-client"); return id || null; } catch { return null; } });
  const [adding, setAdding] = useState(false);   // true, or the client whose details are being changed
  const [showing, setShowing] = useState(() => { try { const k = sessionStorage.getItem("coach-clients-show"); sessionStorage.removeItem("coach-clients-show"); return SHOW_LABELS[k] ? { key: k } : null; } catch { return null; } });
  useEffect(() => {
    if (!showing || showing.ids) return undefined;
    let live = true;
    apiRequest("GET", `/summary?today=${todayIso()}`)
      .then(r => { if (live) setShowing(s => s && ({ ...s, ids: (r.lists || []).find(l => l.key === s.key)?.ids || [] })); })
      .catch(err => { if (err.status === 401) onSignedOut?.(); else if (live) setShowing(null); });
    return () => { live = false; };
  }, [showing, onSignedOut]);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(false);
  /* A to Z, or Needs doing first (Studio's AI-2), remembered on this device. */
  const [needsFirst, setNeedsFirst] = useState(() => { try { return localStorage.getItem(ORDER_KEY) === "needs"; } catch { return false; } });
  const orderBy = (on) => { setNeedsFirst(on); try { localStorage.setItem(ORDER_KEY, on ? "needs" : "az"); } catch { /* private mode */ } };
  /* Picking several (Studio's PickBar): which list, and who. */
  const [picking, setPicking] = useState(null);
  const [picked, setPicked] = useState([]);
  const [confirming, setConfirming] = useState(null);   // { kind: "archive" | "restore", ids }
  const [nudgeOff, setNudgeOff] = useState(() => { try { return (localStorage.getItem(NUDGE_KEY) || "") > today; } catch { return false; } });
  /* An outcome shown over whichever is on screen, the list or the client's
     page that opens after adding or saving: a toast, or a notice with OK. */
  const [toast, setToast] = useState(null);
  const [notice, setNotice] = useState(null);
  const toastGone = useCallback(() => setToast(null), []);
  /* The heading stays put as the list scrolls (Studio's StickyTabHead),
     frosted once it has something under it. */
  const headRef = useRef(null);
  const stuck = useStuck(headRef, openId);

  const afterSave = (out, typed) => {
    const c = (out.clients || []).find(x => x.id === out.clientId);
    const name = c ? fullName(c) : typed;
    const said = adding === true ? (ADDED[out.done] || ADDED.added)(name) : { toast: `${name}'s details saved.` };
    if (said.toast) setToast({ message: said.toast, id: Date.now() });
    else {
      const other = typed && name.toLowerCase() !== typed.toLowerCase();
      setNotice({ title: said.title, lines: [said.text, ...(other ? [`The name you typed, ${typed}, wasn't used: that email is ${name}'s.`] : [])] });
    }
    setAdding(false); setQuery(""); setWhich(c?.archived ? "archived" : "active"); setOpenId(out.clientId);
  };
  const outcome = (
    <>
      <Toast toast={toast} onGone={toastGone} />
      {/* Adding a client (the email first), or changing one's details: a
          dialog over whichever is on screen, the list or the client's page. */}
      {adding === true && (
        <EmailFirst lookup={lookup} onClose={() => setAdding(false)}
          onOpen={(c) => { setAdding(false); setWhich("active"); setOpenId(c.id); }}
          onPutBack={async (c) => { await archive(c.id, false); setAdding(false); setToast({ message: `${c.firstName || fullName(c)} is back on your list.`, id: Date.now() }); setWhich("active"); setOpenId(c.id); }}
          onLink={async (email) => afterSave(await add({ email, linkOnly: true }), "")}>
          {(email) => <ClientForm key="new" email={email} onAdd={add} onCancel={() => setAdding(false)} onDone={afterSave} />}
        </EmailFirst>
      )}
      {adding && adding !== true && (
        <ClientForm key={adding.id} initial={adding} onAdd={(fields) => edit(adding.id, fields)} onCancel={() => setAdding(false)} onDone={afterSave} />
      )}
      {notice && <NoticeDialog title={notice.title} onClose={() => setNotice(null)}>{notice.lines.map(l => <p key={l}>{l}</p>)}</NoticeDialog>}
    </>
  );
  const archiveOne = async (c, on) => {
    setBusy(true); setSaid("");
    try {
      await archive(c.id, on);
      setToast({ message: on ? `${c.firstName || fullName(c)} archived.` : `${c.firstName || fullName(c)} is back on your list.`, id: Date.now() });
      /* Back to the Active list either way: where somebody put back now is,
         and where the trainer was before archiving. */
      setWhich("active"); setOpenId(null);
    } catch (err) {
      setSaid(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : err.message);
    } finally { setBusy(false); }
  };
  /* Several at once, one after another; who couldn't be done is said. */
  const runBulk = async ({ kind, ids }) => {
    setBusy(true); setSaid("");
    const failed = [];
    for (const id of ids) {
      try { await archive(id, kind === "archive"); } catch { failed.push(id); }
    }
    setBusy(false); setConfirming(null); setPicking(null); setPicked([]);
    const done = ids.length - failed.length;
    if (failed.length) {
      const names = failed.map(id => fullName((clients || []).find(c => c.id === id) || {}));
      setNotice({ title: kind === "archive" ? "Not all were archived" : "Not all were put back", lines: [`${plural(done, "client")} done. These couldn't be, just now: ${names.join(", ")}. Try them again in a minute.`] });
    } else setToast({ message: kind === "archive" ? `${plural(done, "client")} archived.` : `${plural(done, "client")} put back.`, id: Date.now() });
    if (kind === "restore") setWhich("active");
  };

  /* Never the trainer's own record (Glenn, 28 Dec 2026: "I don't want to have a client as myself, so if we can somewhat
     hide that"): it opens from At a glance's Your training, and only there. */
  const all = useMemo(() => (clients || []).filter(c => !c.self), [clients]);
  /* This morning's, for those who connected a tracker (Oura's readiness, WHOOP's recovery, a Fitbit's HRV): asked once the list is in. */
  const [readiness, setReadiness] = useState({});
  const readyKey = all.filter(c => !c.archived).map(c => c.id).join(",");
  useEffect(() => {
    if (!readyKey) return undefined;
    let live = true;
    let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* the server's */ }
    apiRequest("GET", `/trackers/today?clients=${encodeURIComponent(readyKey)}&tz=${encodeURIComponent(tz)}`)
      .then(r => { if (live) setReadiness(r.readiness || {}); }).catch(() => {});
    return () => { live = false; };
  }, [readyKey]);
  const active = useMemo(() => all.filter(c => !c.archived && !isInactive(c, today)), [all, today]);
  const inactive = useMemo(() => all.filter(c => !c.archived && isInactive(c, today)), [all, today]);
  const archived = useMemo(() => all.filter(c => c.archived), [all]);
  const due = useMemo(() => all.filter(c => !c.archived && (measurementsDue(c, measureEvery) || testsDue(c, retestEvery))), [all, measureEvery, retestEvery]);
  const lists = { active, inactive, due, archived };
  const tabs = [{ key: "active", label: "Active", figure: active.length },
    ...(inactive.length ? [{ key: "inactive", label: "Inactive", figure: inactive.length }] : []),
    ...(due.length ? [{ key: "due", label: "Due", figure: due.length }] : []),
    ...(archived.length ? [{ key: "archived", label: "Archived", short: "Arch", figure: archived.length }] : [])];
  /* A list that has emptied (the last one put back) falls back to Active. */
  const on = tabs.some(t => t.key === which) ? which : "active";
  const list = lists[on];
  /* The client whose page is open, from the list as it now stands. */
  const open = (clients || []).find(c => c.id === openId) || null;
  const ordered = useMemo(() => {
    if (!needsFirst || on !== "active") return list;
    return [...list].map((c, n) => ({ c, n, r: needRank(c, measurementsDue(c, measureEvery) || testsDue(c, retestEvery)) })).sort((a, b) => a.r - b.r || a.n - b.n).map(x => x.c);
  }, [list, needsFirst, on, measureEvery, retestEvery]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (showing) return showing.ids ? all.filter(c => !c.archived && showing.ids.includes(c.id)) : [];
    if (!q) return ordered;
    const digits = q.replace(/\D/g, "");
    return ordered.filter(c =>
      fullName(c).toLowerCase().includes(q)
      || String(c.email || "").toLowerCase().includes(q)
      || (digits.length >= 3 && String(c.phone || "").replace(/\D/g, "").includes(digits)));
  }, [ordered, query, showing, all]);
  const pickTab = (k) => { setWhich(k); setPicking(null); setPicked([]); setInfo(false); };

  /* The one strip above a list's rows, picking or not (Studio's PickBar). */
  const pickBar = (beside) => !beside && archive && shown.length > 0 && (
    <PickBar total={shown.length} count={(n) => plural(n, "client")} picking={picking === on} picked={picked.length} archived={on === "archived"}
      onStart={() => { setPicking(on); setPicked([]); }} onAll={() => setPicked(picked.length === shown.length ? [] : shown.map(c => c.id))}
      onStop={() => { setPicking(null); setPicked([]); }} onAct={() => setConfirming({ kind: on === "archived" ? "restore" : "archive", ids: picked })} />
  );

  /* The Inactive nudge on Active (Studio's InactiveClientsNudge): Review them
     opens Inactive with everyone picked, ready to archive. */
  const nudge = !openId && on === "active" && inactive.length > 0 && !nudgeOff && archive && (
    <div className="cx-note p-4 mb-3 grid gap-2" data-inactive-nudge="">
      <p className="text-sm"><strong>{inactive.length === 1 ? "A client you have not trained in months" : `${inactive.length} clients you have not trained in months`}</strong></p>
      <p className="text-sm" style={{ color: "var(--iron)" }}>
        Archive {inactive.length === 1 ? "them if they have" : "the ones who have"} stopped: they come off your list and keep everything they ever had, and you can put {inactive.length === 1 ? "them" : "any of them"} back at any time.
      </p>
      <div className="cx-btn-share">
        <button type="button" className="cx-btn-quiet py-2 text-sm" onClick={() => { setWhich("inactive"); setPicking("inactive"); setPicked(inactive.map(c => c.id)); }}>Review them</button>
        <button type="button" className="cx-quiet py-2 text-sm" onClick={() => {
          const until = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
          try { localStorage.setItem(NUDGE_KEY, until); } catch { /* private mode */ }
          setNudgeOff(true);
        }}>Not now</button>
      </div>
    </div>
  );

  /* The search, the tabs and the list: the page, or, in wide screen beside
     an open client, its left column (Run 1, I-11). */
  const finder = (beside) => (
    <>
      {showing ? (
        <div className="cx-card p-3 mb-3 flex items-center gap-3" data-clients-showing={showing.key}>
          <p className="text-sm flex-1 min-w-0"><strong>{SHOW_LABELS[showing.key]}</strong>{showing.ids && <span style={{ color: "var(--iron)" }}> · {showing.ids.length}</span>}</p>
          <button type="button" className="cx-link text-sm flex-none" onClick={() => setShowing(null)} data-clients-show-all="">Show everyone</button>
        </div>
      ) : <SearchBox id={beside ? "client-search-side" : "client-search"} label="Search clients" value={query} onChange={setQuery} placeholder="Search by name, email or phone" />}
      {!beside && !showing && nudge}
      {/* One card with the tabs at its top, Studio's TabbedCard with its
          pills, and the (i) at the row's end (infoAtEnd). A tab with nobody
          in it isn't shown (Active always is). */}
      <div className="cx-card cx-panel cx-frost-behind overflow-hidden">
        {clients !== undefined && !error && !showing && (
          <div className="p-3 border-b grid gap-2" style={{ borderColor: "var(--iron-line)" }}>
            <SegRow className="cx-seg-small" label="Which clients" value={on} items={tabs} onPick={(k) => { pickTab(k); if (!beside) setOpenId(null); }} />
            {/* Studio's InfoNote, "What this list is": under the tabs rather
                than at their end, so four names fit a phone whole. */}
            <div className="px-1 text-xs" style={{ color: "var(--iron)" }}>
              <button type="button" className="cx-link inline-flex items-center gap-1 text-xs" aria-expanded={info} onClick={() => setInfo(i => !i)}>
                <Info size={13} aria-hidden="true" /> What this list is
              </button>
              {info && <span className="block mt-1" data-list-note="">{LIST_NOTES[on]}</span>}
            </div>
            {/* A to Z, or Needs doing first (Studio's AI-2): on Active, where
                there is a schedule to tell by. */}
            {!beside && on === "active" && active.length > 1 && active.some(c => "next" in c) && (
              <div className="flex gap-2" role="group" aria-label="Order" data-clients-order="">
                {[[false, "A to Z"], [true, "Needs doing first"]].map(([v, label]) => (
                  <button key={label} type="button" onClick={() => orderBy(v)} aria-pressed={needsFirst === v}
                    className={`flex-1 py-1.5 text-sm rounded-lg border ${needsFirst === v ? "cx-chip-on" : ""}`} style={{ borderColor: "var(--iron-line)", minHeight: 40 }}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {error ? (
          <div className="p-6 text-center">
            <p className="text-sm" style={{ color: "var(--ember)" }}>{error}</p>
            <button onClick={retry} className="cx-btn-row mt-3">
              <RefreshCw size={16} aria-hidden="true" /> Try again
            </button>
          </div>
        ) : clients === undefined ? (
          <LoadingLine className="p-6 justify-center">Loading your clients…</LoadingLine>
        ) : showing && !showing.ids ? (
          <LoadingLine className="p-6 justify-center">Loading…</LoadingLine>
        ) : shown.length === 0 ? (
          <EmptyState>
            {showing ? "No one, right now."
              : query.trim() ? `No one matches “${query.trim()}”.`
              : on === "archived" ? "You have no archived clients."
              : on === "due" ? "No one's measurements are due."
              : on === "inactive" ? "No one is inactive."
              : "No clients yet. Add the first one above."}
          </EmptyState>
        ) : (
          <>
            {pickBar(beside)}
            {/* Two across from a tablet up, Studio's ClientBox (15 Nov 2026);
                one beside an open client. */}
            <ul className={beside ? "cx-client-box" : "cx-client-box cx-client-box-two"}>
              {shown.map(c => (
                <ClientRow key={c.id} client={c} today={today} due={measurementsDue(c, measureEvery)} testDue={testsDue(c, retestEvery)} readiness={readiness[c.id] || null} on={c.id === openId} onOpen={() => setOpenId(c.id)} onMessage={onMessage}
                  picking={!beside && picking === on} picked={picked.includes(c.id)} onPickOne={() => setPicked(p => (p.includes(c.id) ? p.filter(x => x !== c.id) : [...p, c.id]))} />
              ))}
            </ul>
          </>
        )}
      </div>
      {confirming && (
        <BulkConfirm title={confirming.kind === "archive" ? "Archive these clients?" : "Put these back?"} busy={busy}
          yes={confirming.kind === "archive" ? `Archive ${confirming.ids.length}` : `Put ${confirming.ids.length} back`}
          onYes={() => runBulk(confirming)} onNo={() => setConfirming(null)}
          text={confirming.kind === "archive"
            ? "They come off your client list and everything of theirs stays: sessions, programs, measurements. Anybody else who trains them keeps them."
            : "They go back on your client list exactly as they were."}
          names={confirming.ids.map(id => fullName(all.find(c => c.id === id) || {}))} />
      )}
    </>
  );

  if (open) {
    return (
      <>
      {outcome}
      <div className="cx-split">
      <nav className="cx-split-list" aria-label="Your clients">{finder(true)}</nav>
      <div className="min-w-0">
      <ClientView key={open.id} client={open} onBack={() => setOpenId(null)} onSignedOut={onSignedOut} busy={busy} onMeasured={refresh} onOpenProgram={onOpenProgram} onNewProgram={onNewProgram} onMessage={onMessage} me={me}
        onEdit={edit && !open.self ? (x) => { setAdding(x); setSaid(""); } : null}
        onArchive={archive && !open.self ? archiveOne : null} />
      {said && <p className="text-sm max-w-5xl mx-auto px-4 mt-2" role="status" style={{ color: "var(--ember)" }}>{said}</p>}
      </div>
      </div>
      </>
    );
  }
  return (
    <div className="max-w-5xl mx-auto px-4">
      {outcome}
      {/* The heading and Add client stay put as the list scrolls (Studio's
          StickyTabHead), each tab's main button on its line (Run 1, D-13). */}
      <div ref={headRef} className={`cx-sticky-head${stuck ? " cx-glance-stuck" : ""}`} data-clients-head="">
        <div className="flex items-center justify-between gap-3">
          <h1 className="cx-display text-2xl">Clients</h1>
          {add && (
            <button type="button" className="cx-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5" onClick={() => { setAdding(true); setSaid(""); }}>
              <Plus size={16} aria-hidden="true" /> Add client
            </button>
          )}
        </div>
        <p className="text-sm mt-1" style={{ color: "var(--iron)" }}>
          {clients === undefined ? "Loading…" : `${plural(active.length, "active client")}${inactive.length ? ` · ${inactive.length} inactive` : ""}`}
        </p>
      </div>
      {said && <p className="text-sm mb-3" role="status" style={{ color: "var(--ember)" }}>{said}</p>}
      {move && <MoveOffer count={toMove} move={move} />}

      {finder(false)}

    </div>
  );
}
