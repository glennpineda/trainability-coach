import React from "react";
import { ChevronRight } from "lucide-react";

/* A part of Coach on Home, drawn as Studio's card button (its CONTRIBUTING.md,
   "Card buttons and accordions are rounded and shaded"): a rounded, shaded,
   frosted box with an icon, the title, one line under it and a chevron.
   `badge` is the line under a part that has a figure to show (the Clients
   card's count, Messages' new ones); the others say what they hold. */
export function ComingSoonCard({ section, onOpen, badge }) {
  const { icon: Icon, title, body } = section;
  const Tag = onOpen ? "button" : "div";
  const line = section.built ? (badge || body) : body;
  return (
    <Tag type={onOpen ? "button" : undefined} onClick={onOpen}
      className={`cx-soft cx-frost p-4 flex items-center gap-3 w-full text-left${onOpen ? " cx-card-press" : ""}`}>
      <span className="flex-none w-10 h-10 rounded-[10px] flex items-center justify-center" style={{ background: "var(--accent-soft)" }}>
        <Icon size={20} style={{ color: "var(--accent)" }} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 block">
        <span className="block font-semibold text-base">{title}</span>
        {/* --ink-soft, not --iron: the frost lets a hexagon through behind
            the words, and iron fell under 4.5:1 there. */}
        <span className="block text-sm mt-0.5" style={{ color: "var(--ink-soft)" }}>{line}</span>
        {!section.built && <span className="block text-xs mt-1" style={{ color: "var(--ink-soft)" }}>Coming soon</span>}
      </span>
      {onOpen && <ChevronRight size={18} className="flex-none" style={{ color: "var(--iron)" }} aria-hidden="true" />}
    </Tag>
  );
}
