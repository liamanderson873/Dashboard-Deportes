"use client";

import { motion as m } from "motion/react";
import Link from "@/components/Link";
import type { ReactNode } from "react";
import type { ClubVars } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { useMotionOn } from "./immersive/kit";

/** A row that travels to its new place when the order changes. */
export function MovingRow({ club, children }: { club?: ClubVars; children: ReactNode }) {
  const motion = useMotionOn();
  return (
    <m.tr layout={motion ? "position" : false} transition={{ duration: 0.45, ease: [0.3, 0.7, 0.2, 1] }} style={club as Record<string, string> | undefined}>
      {children}
    </m.tr>
  );
}

/** Place, badge, name and a second line: who the row is about. */
export function WhoCell({ rank, badge, href, name, note }: { rank?: number; badge?: ReactNode; href: string; name: string; note?: ReactNode }) {
  return (
    <th scope="row" className="tabla-who">
      <div>
        {rank !== undefined && <b className="tabla-rank" data-top={rank <= 3 || undefined}>{rank}</b>}
        {badge}
        <span>
          <Link href={href}>{name}</Link>
          {note && <small>{note}</small>}
        </span>
      </div>
    </th>
  );
}

/** One figure. In the ordered column it carries a bar in the club's colour; elsewhere, the higher the greener. */
export function FigureCell({ value, max, sorted = false, warn = false, title, children }: {
  value: number | null | undefined; max: number; sorted?: boolean; warn?: boolean; title?: string; children: ReactNode;
}) {
  const share = value != null && max > 0 ? Math.max(0, value / max) : 0;
  return (
    <td className={sorted ? "num tabla-figure is-sorted" : "num tabla-figure"} data-warn={warn || undefined} title={title} style={vars({ "--v": Number(share.toFixed(3)) })}>
      {sorted ? <div><i aria-hidden="true" /><b>{children}</b></div> : children}
    </td>
  );
}

/** Column title that orders the table when it can. */
export function SortHead({ label, sort, onSort, name }: { label: string; sort?: "ascending" | "descending"; onSort?: () => void; name?: string }) {
  return (
    <th scope="col" className="tabla-num" aria-sort={sort}>
      {onSort ? <button type="button" className="table-sort" aria-label={name} onClick={onSort}>{label}</button> : label}
    </th>
  );
}
