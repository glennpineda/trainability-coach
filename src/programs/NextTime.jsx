import React, { useState } from "react";
import { OctagonAlert, Repeat } from "lucide-react";
import { CoachIQIcon } from "../chrome/CoachIQIcon";
import { weightText } from "../lib/one-rm";
import { shownWeight, jointWords } from "../lib/workout-log";
import { ConfirmDialog } from "../chrome/ConfirmDialog";

/**
 * Coach IQ's next time under an exercise in the designer (workout logging,
 * phase 2; src/lib/next-time.js), for the trainer to take or leave (Glenn,
 * 3 Dec 2026: "Trainer accepts"): **Use it** changes the program, **Not
 * now** puts it away until the client's next session is logged. Pain that
 * was bad or came twice offers **Add to limitations**, confirmed first
 * (Glenn: any pain stops progression, 4 or more or twice tells the
 * trainer). The same swap twice offers to put it in the program.
 *
 *   e        the exercise, with `nextTime`, `steadySwap` and `lastTime`
 *   onUse    (body) => PATCH the program's exercise with it
 *   onLimit  ({ text, joints }) => add a limitation for the client
 */
const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(String(iso).slice(0, 4) !== String(new Date().getFullYear()) ? { year: "numeric" } : {}) }); /* the year when not this one (old Studio 2 sessions) */
const KEY = (e) => `coach-next-${e.id}-${e.lastTime?.doneOn || ""}`;
const hidden = (e) => { try { return sessionStorage.getItem(KEY(e)) === "1"; } catch { return false; } };

export function NextTime({ e, units, busy, first, onUse, onLimit }) {
  const [gone, setGone] = useState(() => hidden(e));
  const [asking, setAsking] = useState(false);
  const n = e.nextTime;
  const swap = e.steadySwap;
  if (!n && !swap) return null;
  const unit = units === "metric" ? "kg" : "lb";
  const notNow = () => { try { sessionStorage.setItem(KEY(e), "1"); } catch { /* not kept */ } setGone(true); };

  let what = null, body = null;
  if (n && ["up", "down", "back"].includes(n.action)) { what = weightText(n.weightKg, units); body = { load: `${shownWeight(n.weightKg, units)} ${unit}` }; }
  if (n?.action === "reps") { what = n.reps; body = { reps: n.reps }; }
  if (n?.action === "harder") { what = n.exerciseName; body = { exerciseId: n.exerciseId }; }

  const alert = n?.alert;
  const where = alert?.joints?.length ? alert.joints.map(jointWords).join(alert.joints.length === 2 ? " and " : ", ") : "";
  const limitText = `Pain${where ? ` in the ${where}` : ""} during ${e.name}${alert?.level ? `, ${alert.level} out of 10` : ""}${alert?.doneOn ? ` (${shortDay(alert.doneOn)})` : ""}`;

  return (
    <div className="grid gap-1 mt-1">
      {alert && (
        <div className="rounded-lg px-2.5 py-2 text-xs grid gap-1.5" role="alert" style={{ background: "rgba(196,64,64,0.08)", color: "var(--ember)" }}>
          <span>
            <OctagonAlert size={13} className="inline mr-1 align-[-2px]" aria-hidden="true" />
            {alert.twice ? `${first} has had pain on this two sessions running.` : `${first} rated the pain ${alert.level} out of 10.`} Check with them before the next session, and refer them on if it keeps coming.{alert.limited ? " It is in their limitations." : ""}
          </span>
          {alert.joints?.length > 0 && !alert.limited && (
            <button type="button" className="cx-btn-row justify-self-start" disabled={busy} onClick={() => setAsking(true)}>Add to limitations</button>
          )}
        </div>
      )}
      {n && !gone && (
        <div className="text-xs" style={{ color: n.action === "stall" ? "#B7791F" : "var(--accent)" }}>
          <CoachIQIcon size={12} className="inline mr-1 align-[-1px]" aria-hidden="true" />
          {what ? <><strong>Next time: {what}.</strong> </> : <strong>Coach IQ: </strong>}
          <span style={{ color: "var(--iron)" }}>{n.why}</span>
          {body && (
            <span className="inline-flex gap-3 ml-2 align-middle">
              <button type="button" className="cx-btn-row" disabled={busy} onClick={() => onUse(body)}>Use it</button>
              <button type="button" className="cx-quiet text-xs" onClick={notNow}>Not now</button>
            </span>
          )}
        </div>
      )}
      {swap && (
        <div className="text-xs" style={{ color: "var(--accent)" }}>
          <Repeat size={12} className="inline mr-1 align-[-1px]" aria-hidden="true" />
          <span style={{ color: "var(--iron)" }}>Swapped for {swap.exerciseName} the last {swap.times} times. Put it in the program?</span>
          <button type="button" className="cx-btn-row ml-2" disabled={busy} onClick={() => onUse({ exerciseId: swap.exerciseId })}>Use {swap.exerciseName}</button>
        </div>
      )}
      {asking && (
        <ConfirmDialog title={`Add to ${first}'s limitations?`} yes="Add it" danger={false} busy={busy}
          onNo={() => setAsking(false)}
          onYes={async () => { await onLimit({ text: limitText, joints: alert.joints }); setAsking(false); }}>
          “{limitText}”, keeping away from the {where}. Coach IQ then leaves exercises that load the {where} out of its suggestions and points them out in {first}&apos;s programs. Delete it from Limitations once it has settled.
        </ConfirmDialog>
      )}
    </div>
  );
}
