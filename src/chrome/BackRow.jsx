import React from "react";
import { ChevronLeft } from "lucide-react";

/**
 * The way back from a page to its list, Studio's way (its pages: a round icon button with a chevron, ChevronLeft 20,
 * `iw-icon-btn`, labelled for where it goes, beside the page's name): Coach's icon button, which is Studio's (a 32px
 * square, 8px corners, a thin grey edge), its 20px arrow, then where it goes back to in grey: the list's name, not the
 * page's, which is already in its card (Glenn, seeing Studio's way mocked: "But now the title and back kind of
 * duplicates now", then "Use Studio's square arrow with the list name"). Room above it under the header and below it before the page (Glenn, 28 Dec 2026, a
 * screenshot of a program's "All programs" link against the header's border: "The back link on the top left is too
 * close to th header border, we need more margin there, how does Studio deal with back buttons? Maybe we should copy
 * what it does and do a sweep on Coach"). Used by every page that goes back to a list: a client's record, a program,
 * a book.
 */
export function BackRow({ to, label, onBack }) {
  return (
    <div className="flex items-center gap-2 pt-4 pb-1" data-back-row="">
      <button type="button" className="cx-icon-btn flex-none" aria-label={label} title="Back" onClick={onBack}><ChevronLeft size={20} aria-hidden="true" /></button>
      <span className="text-sm" style={{ color: "var(--iron)" }}>{to}</span>
    </div>
  );
}
