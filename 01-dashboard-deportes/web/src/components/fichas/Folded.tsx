"use client";

import { useState, type ReactNode } from "react";

/** Long tables show their first eight rows; the rest is one press away. */
export function Folded({ count, what, children }: { count: number; what: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (count <= 10) return children;
  return (
    <div className="ficha-folded" data-open={open}>
      {children}
      <button type="button" className="mk-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Ver solo los primeros" : `Ver los ${count} ${what}`}
      </button>
    </div>
  );
}
