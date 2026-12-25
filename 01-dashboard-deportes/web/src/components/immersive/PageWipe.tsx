"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

/** A coloured sheet crosses the screen when the page changes, never on the first load. */
export function PageWipe() {
  const pathname = usePathname();
  const [last, setLast] = useState(pathname);
  const [moves, setMoves] = useState(0);
  if (pathname !== last) {
    setLast(pathname);
    setMoves(moves + 1);
  }
  return moves > 0 && pathname !== "/" ? <div key={moves} className="mk-wipe" aria-hidden="true" /> : null;
}
