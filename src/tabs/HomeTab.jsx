import React, { useState } from "react";
import { LinkDialog } from "../auth/LinkDialog";
import { Link2, X } from "lucide-react";
import { SECTIONS } from "./sections";
import { ComingSoonCard } from "./ComingSoonCard";
import { TodayCard } from "./TodayCard";
import { SamePlaces } from "../chrome/SamePlaces";
import { measurementsDue } from "../lib/measures";
import { useMySettings } from "../hooks/useUnits";

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const firstName = (name = "") => name.trim().split(/\s+/)[0] || "there";

/* On the Clients card: how many, once the list has come, and how many are
   due for measurements (Run 1, I-1). */
function clientCount(clients, weeks) {
  if (clients === undefined) return undefined;
  const n = clients.filter(c => !c.archived).length;
  const due = clients.filter(c => measurementsDue(c, weeks)).length;
  return `${n} active client${n === 1 ? "" : "s"}${due ? ` · ${due} due for measurements` : ""}`;
}

/* Where Coach opens: the date, a greeting by name, the day's sessions
   (TodayCard), and a card for each of the other parts of Coach, opening its
   own tab. */
export function HomeTab({ user, onOpen, clients, unread = 0, onOpenProgram, onOpenClient, onSignedOut }) {
  const [linked, setLinked] = useState(() => { try { const v = sessionStorage.getItem("cx-linked"); sessionStorage.removeItem("cx-linked"); return !!v; } catch { return false; } });
  const [asking, setAsking] = useState(false);
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const [{ measureEvery }] = useMySettings();
  return (
    <>
      <SamePlaces />
      {/* The date and a greeting by name, on the page itself. It stood on a
          cerulean band until Studio's calm look (Glenn, 25 Dec 2026: "All of
          them"), as Studio's At a glance heading has no band. A tab's title,
          24px, in sentence case. */}
      <div className="max-w-5xl mx-auto px-4">
        <header className="pt-6 pb-4">
          <p className="text-sm" style={{ color: "var(--iron)" }}>{today}</p>
          <h1 className="cx-display text-3xl mt-0.5">{greeting()}, {firstName(user.name)}</h1>
        </header>
        {linked && (
          /* Once, just after a Coach account was joined to its Trainability
             account (stage three). */
          <div className="cx-card p-4 mb-4 flex items-start gap-3" role="status" style={{ borderColor: "var(--accent)" }}>
            <Link2 size={20} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div className="text-sm flex-1">
              <strong className="block">Coach is now linked to your Trainability account.</strong>
              <span style={{ color: "var(--iron)" }}>Your clients and sessions from Trainability Studio show here. Everything you made in Coach is still here.</span>
            </div>
            <button type="button" className="cx-icon-btn" aria-label="Dismiss" onClick={() => setLinked(false)}><X size={16} aria-hidden="true" /></button>
          </div>
        )}
        {user.needsLink && !linked && (
          /* A Trainability trainer whose Coach account isn't linked (yet, or
             any more: unlinked at Studio): their clients and sessions are
             Studio's, so Home asks until they link (25 Dec 2026). */
          <div className="cx-card p-4 mb-4 flex items-start gap-3" role="status" style={{ borderColor: "var(--accent)" }}>
            <Link2 size={20} className="flex-none mt-0.5" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div className="text-sm flex-1 grid gap-2">
              <div>
                <strong className="block">Link your Trainability account</strong>
                <span style={{ color: "var(--iron)" }}>Your clients and sessions are kept in Trainability Studio. Link once to see them here.</span>
              </div>
              <div><button type="button" className="cx-btn-primary px-4 py-2 text-sm" onClick={() => setAsking(true)}>Link your account</button></div>
            </div>
          </div>
        )}
        {asking && <LinkDialog user={user} onClose={() => setAsking(false)} />}
        {/* A Coach account has no schedule and no messages to clients (both
            come through Trainability), so neither card shows for it until it
            is linked (Run 1, U-10; Glenn, 19 Oct 2026: "Hide them"). */}
        {!user.coachAccount && <TodayCard onOpenProgram={onOpenProgram} onOpenClient={onOpenClient} onSignedOut={onSignedOut} />}
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(SECTIONS).filter(([id]) => id !== "today" && !(user.coachAccount && id === "messages")).map(([id, section]) => (
            <ComingSoonCard key={id} section={section} onOpen={() => onOpen(id)}
              badge={id === "clients" ? clientCount(clients, measureEvery) : id === "messages" && unread ? `${unread} new` : undefined} />
          ))}
        </div>
      </div>
    </>
  );
}
