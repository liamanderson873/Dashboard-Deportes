import type { ReactNode } from "react";

/**
 * The centre of a match plate: the result in scoreboard figures on a dark
 * block, as in a TV caption, or (pending) the kick-off time on a quiet one.
 * Used by Results, the head-to-head list and the team page.
 */
export function ScorePill({
  children,
  pending = false,
}: {
  children: ReactNode;
  pending?: boolean;
}) {
  return (
    <span
      className={`inline-flex min-h-10 min-w-[4.75rem] items-center justify-center px-3 py-1.5 text-center ${
        pending
          ? "num bg-surface-2 text-xs leading-tight text-muted"
          : "score bg-ink text-[1.5rem] text-on-ink"
      }`}
    >
      {children}
    </span>
  );
}
