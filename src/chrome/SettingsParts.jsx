import React from "react";
import { ChevronRight } from "lucide-react";

/*
 * Studio's settings lines and their boxes (its components/primitives.jsx: SettingsLine, LineBody, IconTile,
 * ConfSection, SubjectRule; Glenn, 27 Dec 2026: "Let's design the profile settings like Studio"), in Coach's colours.
 * A group is a heading over one box of lines, two across from 640px; a line is its icon, its name, what it is set to
 * under it, and a chevron, the whole line a button.
 */

/* An icon in Coach's accent, 40px (Studio's iw-icon-tile); Black's grey gradient through --icon-stroke. */
export function IconTile({ icon: Icon, size = 40 }) {
  return (
    <span className="cx-icon-tile flex items-center justify-center flex-none" style={{ width: size, height: size, color: "var(--accent)" }} aria-hidden="true">
      <Icon size={Math.round(size / 2)} />
    </span>
  );
}

/* `on`: a dot, green when true and grey when false, where there is a state to report; `problem` a red one. */
export function SettingsLine({ title, status, icon, on, problem = false, onClick, ...rest }) {
  return (
    <button type="button" onClick={onClick} className="cx-cell w-full p-3 flex items-center justify-between gap-2 text-left" {...rest}>
      <span className="flex items-center gap-3 min-w-0">
        {icon && <IconTile icon={icon} />}
        <span className="min-w-0">
          <span className="block text-base break-words" style={{ color: "var(--ink)" }}>{title}</span>
          {status && (
            <span className="text-xs flex items-start gap-1.5" style={{ color: problem ? "var(--ember)" : on ? "var(--moss)" : "var(--iron)" }}>
              {(problem || on !== undefined) && (
                <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, marginTop: 4,
                  background: problem ? "var(--ember)" : on ? "var(--moss)" : "var(--iron-line)" }} />
              )}
              <span className="min-w-0 break-words">{status}</span>
            </span>
          )}
        </span>
      </span>
      <ChevronRight size={16} aria-hidden="true" style={{ color: problem ? "var(--ember)" : "var(--iron)", flexShrink: 0 }} />
    </button>
  );
}

/* A heading and its box (Studio's ConfSection). Nothing in it, nothing drawn. */
export function SettingsGroup({ title, children }) {
  const lines = React.Children.toArray(children).filter(Boolean);
  if (!lines.length) return null;
  return (
    <section className="mt-6" aria-label={title} data-settings-group={title}>
      <h2 className="text-lg font-semibold mb-2">{title}</h2>
      <div className="cx-conf-rows">{lines}</div>
    </section>
  );
}

/* Between who this is and what they have set (Studio's SubjectRule, in Coach's accent). */
export function SubjectRule() {
  return <div aria-hidden="true" style={{ height: 1, background: "var(--accent)", opacity: 0.35, marginTop: 16, marginBottom: 4 }} />;
}
