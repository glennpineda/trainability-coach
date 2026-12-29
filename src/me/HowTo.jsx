import React from "react";
import { CircleHelp } from "lucide-react";
import { DialogShell } from "../chrome/DialogShell";
import { stopWords } from "../lib/how-to";

/*
 * How to do it, on /me (Ideas scout, 28 Dec 2026, idea 3; Glenn, 29 Dec 2026, shown the mock-up: "Build it"): the
 * trainer's own note first, then the family's steps, what to feel, and when to stop, from the joints the library
 * says the exercise loads. Words only, and only once Glenn has approved the family's on Review Coach IQ
 * (library.clientHowTo); with none, no link. Studio has no instructions for an exercise to copy.
 */
const muted = { color: "var(--iron)" };
export function HowToLink({ onOpen }) {
  return (
    <button type="button" className="cx-link text-xs mt-0.5" data-how-to="" onClick={onOpen}>
      <CircleHelp size={13} aria-hidden="true" /> How to do it
    </button>
  );
}

export function HowToSheet({ e, dose, trainerFirst, onClose }) {
  const h = e.howTo;
  return (
    <DialogShell title={e.name} onClose={onClose}
      footer={<div className="cx-btn-share"><button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={onClose}>Got it</button></div>}>
      <div className="grid gap-4" data-how-to-sheet="">
        {dose && <p className="text-sm" style={muted}>Today: {dose}</p>}
        {e.note && <p className="cx-note text-sm px-3 py-2.5 cx-wrap"><strong>From {trainerFirst || "you"}:</strong> {e.note}</p>}
        <div>
          <h3 className="font-medium mb-1.5">How to do it</h3>
          <ol className="grid gap-1.5 text-sm" style={{ listStyle: "decimal", paddingLeft: "1.25rem" }}>
            {h.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </div>
        <div>
          <h3 className="font-medium mb-1">What you should feel</h3>
          <p className="text-sm">{h.feel}</p>
        </div>
        <div>
          <h3 className="font-medium mb-1">{trainerFirst ? `Stop and tell ${trainerFirst} if` : "Stop if"}</h3>
          <p className="text-sm">{stopWords(h.joints)}</p>
        </div>
        <p className="text-xs" style={muted}>
          Coach IQ&apos;s words, checked by Trainability.{trainerFirst ? ` Not sure? Ask ${trainerFirst} before you try it.` : ""}
        </p>
      </div>
    </DialogShell>
  );
}
