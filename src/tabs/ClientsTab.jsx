import React, { useCallback, useEffect, useMemo, useState } from "react";
import { scrollPageTo } from "../lib/scroll";
import { Search, ChevronLeft, ChevronRight, Mail, Phone, Cake, CalendarCheck, CalendarClock, UserPlus, Users, RefreshCw, Plus, Pencil, Archive, ArchiveRestore, MessageCircle } from "lucide-react";
import { fullName, clientInitials, longDate, birthday, plural } from "../clients/format";
import { TabHeading } from "./TabHeading";
import { Limitations } from "../clients/Limitations";
import { Measurements } from "../clients/Measurements";
import { ProgressPhotos } from "../clients/ProgressPhotos";
import { FitnessTests } from "../clients/FitnessTests";
import { ClientPrograms } from "../clients/ClientPrograms";
import { Face } from "../clients/Face";
import { useMySettings } from "../hooks/useUnits";
import { Toast } from "../chrome/Toast";
import { NoticeDialog } from "../chrome/NoticeDialog";
import { DialogShell, GroupHead } from "../chrome/DialogShell";
import { ConfirmDialog } from "../chrome/ConfirmDialog";
import { SegRow } from "../chrome/SegRow";
import { SuggestInput, GENDER_SUGGESTIONS, GENDER_MAX, PRONOUN_SUGGESTIONS, PRONOUNS_MAX, lowercase } from "../clients/SuggestInput";
import { formatPhone } from "../lib/people";
import { LoadingLine, EmptyState } from "../chrome/LoadingLine";
import { measurementsDue } from "../lib/measures";

/* What "Last session" says under a name: the date, or that there has not been
   one. */
function lastLine(c) {
  if (c.lastSessionOn) return `Last session ${longDate(c.lastSessionOn)}`;
  if (c.latestSessionOn) return `First session booked for ${longDate(c.latestSessionOn)}`;
  return "No sessions yet";
}

/* A session booked after the last one, so still to come. */
const nextBooked = (c) => (c.latestSessionOn && c.latestSessionOn !== c.lastSessionOn ? c.latestSessionOn : null);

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


/* One line on the list: the face, the name, and under it the last session
   and, when it's time, that measurements are due (Glenn, 19 Oct 2026). A tap
   opens the client's page. */
function ClientRow({ client: c, due, onOpen, on = false }) {
  return (
    <li className="border-t first:border-t-0" style={{ borderColor: "var(--iron-line)", ...(on ? { background: "var(--accent-soft)" } : {}) }}>
      <button type="button" onClick={onOpen} aria-current={on ? "true" : undefined}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[var(--ghost-fill)] transition-colors">
        <Face photoUrl={c.photoUrl} size={40}>
          <span className="rounded-full flex-none flex items-center justify-center font-semibold text-white w-10 h-10 text-sm"
            style={{ background: c.archived ? "#5B6B78" : "var(--fill-cerulean)" }} aria-hidden="true">
            {clientInitials(c)}
          </span>
        </Face>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold truncate">
            {fullName(c)}
            {c.pronouns && <span className="font-normal text-xs ml-1.5" style={{ color: "var(--iron)" }}>({c.pronouns})</span>}
          </span>
          {/* May wrap to a second line, so "Measurements due" is never cut. */}
          <span className="block text-xs" style={{ color: "var(--iron)" }}>
            {lastLine(c)}
            {due && <> · <span className="font-medium" style={{ color: "var(--accent)" }}>Measurements due</span></>}
          </span>
        </span>
        <ChevronRight size={18} className="flex-none" style={{ color: "var(--iron)" }} aria-hidden="true" />
      </button>
    </li>
  );
}

/* The client's tabs, the long name and the one a phone shows. */
const CLIENT_TABS = [
  ["details", "Details & limitations", "Details"],
  /* Their programs (Run 1, U-9; Glenn, 19 Oct 2026: "Fifth tab: Programs",
     then "Programs should be ordered right after details"). */
  ["programs", "Programs", "Programs"],
  ["measurements", "Measurements", "Measurements"],
  ["photos", "Progress photos", "Photos"],
  ["tests", "Fitness tests", "Tests"],
];

/*
 * A client, opened from the list (Glenn, 19 Oct 2026: "each client item on
 * client tab, when clicked, should open its own dialog containing all the
 * content sections in its own tab in a tab band", then "Make that client
 * dialog fill the whole panel so it's large on desktop view", and "the client
 * dialog's title should be the client's name with a chevron pointing to the
 * left to go back to the client tab"). Studio's client dialog (its
 * ClientsTab.jsx, ClientDetailDialog): the person at the top, then a tab band
 * (its TabbedCard), each tab one part of their record. Here in the Clients
 * tab's own place, in place of the list, headed as a conversation in
 * Messages is: the back arrow, their face and their name. The band is
 * Coach's own segmented row (the list's Active · Archived).
 */
function ClientView({ client: c, onBack, onSignedOut, onEdit, onArchive, busy, onMeasured, onOpenProgram, onNewProgram, onMessage }) {
  const [tab, setTab] = useState("details");
  /* Each part, once opened, stays as it is behind the others, rather than
     being read again on every tap of the band (Run 1, O-12). Fitness tests
     starts again after a measurement changes, for the latest weight it fills in. */
  const [seen, setSeen] = useState(() => new Set(["details"]));
  const [measured, setMeasured] = useState(0);
  const [photosNow, setPhotosNow] = useState(0);
  const pick = (key) => { setTab(key); setSeen(s => (s.has(key) ? s : new Set([...s, key]))); };
  const part = (key, el) => seen.has(key) && <div hidden={tab !== key}>{el}</div>;
  const [asking, setAsking] = useState(false);   // the Archive question open
  const next = nextBooked(c);
  useEffect(() => { scrollPageTo({ top: 0 }); }, [c.id]);
  return (
    <div className="max-w-5xl mx-auto px-4">
      <div className="flex items-center gap-2 pt-4 pb-3">
        <button type="button" className="cx-icon-btn cx-icon-bare flex-none" aria-label="All clients" onClick={onBack}><ChevronLeft size={22} aria-hidden="true" /></button>
        <Face photoUrl={c.photoUrl} size={40}>
          <span className="rounded-full flex-none flex items-center justify-center font-semibold text-white w-10 h-10 text-sm"
            style={{ background: c.archived ? "#5B6B78" : "var(--fill-cerulean)" }} aria-hidden="true">{clientInitials(c)}</span>
        </Face>
        <div className="min-w-0 flex-1">
          <h1 className="cx-display text-xl truncate">{fullName(c)}</h1>
          <div className="text-xs truncate" style={{ color: "var(--iron)" }}>
            {[c.pronouns && `(${c.pronouns})`, lastLine(c), c.archived && "Archived"].filter(Boolean).join(" · ")}
          </div>
        </div>
        {/* Studio's archive: a quiet iron icon at the top right that only
            asks; the red button is in the question (its CONTRIBUTING,
            "Quiet on the row, weighty in the dialog"; Run 1, D-7). */}
        {/* Their conversation, as Studio's client page has its speech bubble
            to reach them (its ReachOut; Run 1, I-9). Not for a client kept
            only in Coach (cli…), whom messages can't reach yet. */}
        {onMessage && !c.archived && !String(c.id).startsWith("cli") && (
          <button type="button" className="cx-icon-btn cx-icon-bare flex-none" aria-label={`Message ${c.firstName || fullName(c)}`} title="Message" onClick={() => onMessage(c)}>
            <MessageCircle size={16} style={{ color: "var(--accent)" }} aria-hidden="true" />
          </button>
        )}
        {onArchive && !c.archived && (
          <button type="button" className="cx-icon-btn cx-icon-bare flex-none" aria-label={`Archive ${fullName(c)}`} title="Archive" onClick={() => setAsking(true)} disabled={busy}>
            <Archive size={16} style={{ color: "var(--iron)" }} aria-hidden="true" />
          </button>
        )}
      </div>
      {asking && (
        <ConfirmDialog title={`Archive ${c.firstName || fullName(c)}?`} yes="Archive" no="Keep them" busy={busy}
          onYes={async () => { await onArchive(c, true); setAsking(false); }} onNo={() => setAsking(false)}>
          They go under Archived, with everything kept, and you can put them back on your list from there.
        </ConfirmDialog>
      )}
      {/* The record's parts: tabs that switch between things, Studio's
          picking look (SegRow; Run 1, D-3). The phone's names below 640px. */}
      {/* One card with the tabs at its top, as Studio's client page (its
          TabbedCard with the bar inside, `barClassName="px-4 pt-4"`): the
          frosted frame of the Clients list, no shadow. */}
      <div className="cx-card cx-panel cx-frost-behind">
      {/* On a phone the bar takes the card's whole width, so the five names
          fit as they did above it. */}
      <div className="cx-record-bar sm:px-4 sm:pt-4">
      <SegRow pick fit className="cx-seg-small" label={`${c.firstName || "Client"}'s record`} value={tab} onPick={pick} panelId="client-panel" idOf={(key) => `client-tab-${key}`}
        items={CLIENT_TABS.map(([key, long, short]) => ({ key, label: <><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{long}</span></> }))} />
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
            <Detail icon={Cake} label="Birthday">
              {birthday(c.dateOfBirth) || <span style={{ color: "var(--iron)" }}>Not given</span>}
            </Detail>
            <Detail icon={UserPlus} label="Your client since">
              {c.since ? longDate(c.since, true) : <span style={{ color: "var(--iron)" }}>Not known</span>}
            </Detail>
            <Detail icon={CalendarCheck} label="Last session">
              {c.lastSessionOn ? longDate(c.lastSessionOn, true) : <span style={{ color: "var(--iron)" }}>None yet</span>}
            </Detail>
            <Detail icon={CalendarClock} label="Next booked">
              {next ? longDate(next, true) : <span style={{ color: "var(--iron)" }}>Nothing booked</span>}
            </Detail>
            {c.sharedWith > 0 && (
              <Detail icon={Users} label="Shared">
                Also trains with {plural(c.sharedWith, "other trainer")}
              </Detail>
            )}
            <Limitations clientId={c.id} onSignedOut={onSignedOut} />
            {(onEdit || (onArchive && c.archived)) && (
              <div className="sm:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 mt-1 border-t" style={{ borderColor: "var(--iron-line)" }}>
                {onEdit && <button type="button" className="cx-btn-row" onClick={() => onEdit(c)} disabled={busy}><Pencil size={15} aria-hidden="true" /> Edit details</button>}
                {onArchive && c.archived && <button type="button" className="text-sm cx-link" onClick={() => onArchive(c, false)} disabled={busy}><ArchiveRestore size={15} aria-hidden="true" /> Put back on my list</button>}
              </div>
            )}
          </div>
        ))}
        {part("measurements", <Measurements clientId={c.id} onSignedOut={onSignedOut} onChanged={(...a) => { setMeasured(n => n + 1); onMeasured?.(...a); }}
          onTakePhotos={() => { setPhotosNow(n => n + 1); pick("photos"); }}
          sex={{ female: "female", male: "male" }[String(c.gender || "").toLowerCase()] || null} inTab />)}
        {part("photos", <ProgressPhotos client={c} onSignedOut={onSignedOut} start={photosNow} inTab />)}
        {part("tests", <FitnessTests key={measured} client={c} onSignedOut={onSignedOut} inTab />)}
        {part("programs", <ClientPrograms client={c} onSignedOut={onSignedOut} onOpenProgram={onOpenProgram} onNewProgram={onNewProgram} />)}
      </div>
      </div>
    </div>
  );
}

/* Adding a client, or changing one's details: Studio's four things a client
   must have (first and last name, email, phone), and a birthday, gender and
   pronouns if known. Kept in Studio without the trainer having to know it (Glenn, 18
   Oct 2026: "this is seemless and they don't need to know where it's
   stored"); somebody already there by the same email goes on this trainer's
   list instead of being made twice (server/index.js, POST /api/clients). */
function ClientForm({ initial, onAdd, onDone, onCancel }) {
  const editing = !!initial;
  const [f, setF] = useState(() => ({ firstName: "", lastName: "", email: "", phone: "", dateOfBirth: "", gender: "", pronouns: "",
    ...(initial ? { firstName: initial.firstName || "", lastName: initial.lastName || "", email: initial.email || "", phone: initial.phone || "", dateOfBirth: initial.dateOfBirth || "", gender: initial.gender || "", pronouns: initial.pronouns || "" } : {}) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF(d => ({ ...d, [k]: e.target.value }));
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
  return (
    /* A dialog, as Studio's Add client (its ClientFormDialog), in place of a
       box that pushed the list down (calm look, 25 Dec 2026). */
    <DialogShell as="form" onSubmit={save} onClose={onCancel} title={editing ? `Edit ${initial.firstName || "client"}'s details` : "Add a client"}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy}>{busy ? (editing ? "Saving…" : "Adding…") : (editing ? "Save" : "Add client")}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onCancel}>Cancel</button>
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
          {!editing && (
            <p className="text-[13px]" style={{ color: "var(--iron)" }}>
              If they're already a client of ours, with this email, they're added to your list instead.
            </p>
          )}
        </section>
        <section className="grid gap-3">
          <GroupHead>About them, if you know</GroupHead>
          <div className="grid sm:grid-cols-2 gap-3">
            {lab("Birthday", input("dateOfBirth", { type: "date" }))}
            <div className="hidden sm:block" />
            {/* Gender and pronouns side by side, as Studio's form has them: a box
                to type in with common choices behind the arrow. */}
            {lab("Gender", <SuggestInput value={f.gender} onChange={(v) => setF(d => ({ ...d, gender: v }))} suggestions={GENDER_SUGGESTIONS} maxLength={GENDER_MAX} />)}
            {lab("Pronouns", <SuggestInput value={f.pronouns} onChange={(v) => setF(d => ({ ...d, pronouns: v }))} suggestions={PRONOUN_SUGGESTIONS} maxLength={PRONOUNS_MAX} transform={lowercase} />)}
          </div>
        </section>
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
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

export function ClientsTab({ clients, error, retry, refresh, add, edit, archive, toMove, move, onSignedOut, onOpenProgram, onNewProgram, onMessage }) {
  const [{ measureEvery }] = useMySettings();
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  /* Only those whose measurements are due (Run 1, I-2). */
  const [dueOnly, setDueOnly] = useState(false);
  /* The client open: already, when Today sent the trainer here. */
  const [openId, setOpenId] = useState(() => { try { const id = sessionStorage.getItem("coach-client"); sessionStorage.removeItem("coach-client"); return id || null; } catch { return null; } });
  const [adding, setAdding] = useState(false);   // true, or the client whose details are being changed
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  /* An outcome shown over whichever is on screen, the list or the client's
     page that opens after adding or saving: a toast, or a notice with OK. */
  const [toast, setToast] = useState(null);
  const [notice, setNotice] = useState(null);
  const toastGone = useCallback(() => setToast(null), []);
  const outcome = (
    <>
      <Toast toast={toast} onGone={toastGone} />
      {/* Adding a client, or changing one's details: a dialog over whichever is
          on screen, the list or the client's page. */}
      {adding && (
        <ClientForm key={adding === true ? "new" : adding.id} initial={adding === true ? null : adding}
          onAdd={adding === true ? add : (fields) => edit(adding.id, fields)} onCancel={() => setAdding(false)}
          onDone={(out, typed) => {
            const c = (out.clients || []).find(x => x.id === out.clientId);
            const name = c ? fullName(c) : typed;
            const said = adding === true ? (ADDED[out.done] || ADDED.added)(name) : { toast: `${name}'s details saved.` };
            if (said.toast) setToast({ message: said.toast, id: Date.now() });
            else {
              const other = typed && name.toLowerCase() !== typed.toLowerCase();
              setNotice({ title: said.title, lines: [said.text, ...(other ? [`The name you typed, ${typed}, wasn't used: that email is ${name}'s.`] : [])] });
            }
            setAdding(false); setQuery(""); setShowArchived(!!c?.archived); setDueOnly(false); setOpenId(out.clientId);
          }} />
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
      setShowArchived(false); setDueOnly(false); setOpenId(null);
    } catch (err) {
      setSaid(err.code === "studio_unreachable" || !err.status ? "Couldn't reach Trainability. Check your connection and try again." : err.message);
    } finally { setBusy(false); }
  };

  const active = useMemo(() => (clients || []).filter(c => !c.archived), [clients]);
  const archived = useMemo(() => (clients || []).filter(c => c.archived), [clients]);
  const due = useMemo(() => active.filter(c => measurementsDue(c, measureEvery)), [active, measureEvery]);
  const list = showArchived && archived.length ? archived : dueOnly && measureEvery && due.length ? due : active;
  /* The client whose dialog is open, from the list as it now stands. */
  const open = (clients || []).find(c => c.id === openId) || null;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    const digits = q.replace(/\D/g, "");
    return list.filter(c =>
      fullName(c).toLowerCase().includes(q)
      || c.email.toLowerCase().includes(q)
      || (digits.length >= 3 && c.phone.replace(/\D/g, "").includes(digits)));
  }, [list, query]);

  const which = showArchived && archived.length ? "archived" : dueOnly && measureEvery && due.length ? "due" : "active";
  const tabs = [{ key: "active", label: "Active", figure: active.length },
    ...(measureEvery && due.length ? [{ key: "due", label: "Due", figure: due.length }] : []),
    ...(archived.length ? [{ key: "archived", label: "Archived", figure: archived.length }] : [])]
    ;
  /* A client open: their page, in place of the list. */
  /* The search, the filter and the list: the page, or, in wide screen beside
     an open client, its left column (Run 1, I-11). */
  const finder = (beside) => (
    <>
      {/* The search on its own line, as Studio's SearchBox above its list. */}
      <label className="relative block mb-3">
        <span className="sr-only">Search clients</span>
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--iron)" }} aria-hidden="true" />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search by name, email or phone" className="cx-input" style={{ paddingLeft: "2.4rem" }} />
      </label>
      {/* One card with the tabs at its top, Studio's TabbedCard: a frame of
          the card's 12px and plain edge, frosted, no shadow. A tab with nobody
          in it isn't shown (Active always is, so there is somewhere to stand). */}
      <div className="cx-card cx-panel cx-frost-behind overflow-hidden">
        {clients !== undefined && !error && tabs.length > 1 && (
          <div className="p-3 border-b" style={{ borderColor: "var(--iron-line)" }}>
            <SegRow label="Which clients" value={which} items={tabs}
              onPick={(k) => { setShowArchived(k === "archived"); setDueOnly(k === "due"); if (!beside) setOpenId(null); }} />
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
        ) : shown.length === 0 ? (
          <EmptyState>
            {query.trim() ? `No one matches “${query.trim()}”.`
              : which === "archived" ? "You have no archived clients."
              : which === "due" ? "No one's measurements are due."
              : "You have no clients yet. Tap Add a client to add your first."}
          </EmptyState>
        ) : (
          <ul>
            {shown.map(c => (
              <ClientRow key={c.id} client={c} due={measurementsDue(c, measureEvery)} on={c.id === openId} onOpen={() => setOpenId(c.id)} />
            ))}
          </ul>
        )}
      </div>
    </>
  );

  if (open) {
    return (
      <>
      {outcome}
      <div className="cx-split">
      <nav className="cx-split-list" aria-label="Your clients">{finder(true)}</nav>
      <div className="min-w-0">
      <ClientView key={open.id} client={open} onBack={() => setOpenId(null)} onSignedOut={onSignedOut} busy={busy} onMeasured={refresh} onOpenProgram={onOpenProgram} onNewProgram={onNewProgram} onMessage={onMessage}
        onEdit={edit ? (x) => { setAdding(x); setSaid(""); } : null}
        onArchive={archive ? archiveOne : null} />
      </div>
      </div>
      </>
    );
  }
  return (
    <div className="max-w-5xl mx-auto px-4">
      {outcome}
      {/* Each tab's main button in one place, on the heading's line at the
          right, the same size (Run 1, D-13). */}
      <div className="flex items-center justify-between gap-3">
        <TabHeading>Clients</TabHeading>
        {add && (
          <button type="button" className="cx-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5" onClick={() => { setAdding(true); setSaid(""); }}>
            <Plus size={16} aria-hidden="true" /> Add a client
          </button>
        )}
      </div>
      <p className="text-sm -mt-2 mb-4" style={{ color: "var(--iron)" }}>
        {clients === undefined ? "Loading…" : plural(active.length, "active client")}
      </p>
      {said && <p className="text-sm mb-3" role="status" style={{ color: "var(--accent)" }}>{said}</p>}
      {move && <MoveOffer count={toMove} move={move} />}

      {finder(false)}

    </div>
  );
}
