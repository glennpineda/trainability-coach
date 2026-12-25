import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

/* Studio's FoldGroup (components/primitives.jsx; Glenn, 20 Nov 2026 there:
   "Yes as drawn"): fields used now and then, folded under a line that says
   what is in them, as Clients' More about them. */
export function Fold({ title, said, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border rounded-xl" style={{ borderColor: "var(--iron-line)" }} data-fold="">
      <button type="button" className="w-full flex items-center gap-2 px-3 py-2.5 text-left" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="text-[15px] font-semibold flex-none" style={{ color: "var(--ink)" }}>{title}</span>
        <span className="text-xs truncate flex-1 text-right" style={{ color: "var(--iron)" }}>{said}</span>
        <ChevronDown size={16} className="flex-none transition-transform" style={{ color: "var(--iron)", transform: open ? "rotate(180deg)" : "none" }} aria-hidden="true" />
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>
  );
}
