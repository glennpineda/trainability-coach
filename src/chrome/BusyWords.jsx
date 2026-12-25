import React from "react";
import { Loader2 } from "lucide-react";

/* Studio's BusyWords (components/primitives.jsx; its CONTRIBUTING, "Busy is
   not disabled"): a button's words while its request is on its way, with the
   turning circle before them. The button wears aria-busy too. */
export function BusyWords({ children }) {
  return (
    <>
      <Loader2 size={16} className="animate-spin inline-block flex-none mr-1.5 align-[-3px]" aria-hidden="true" />
      {children}
    </>
  );
}
