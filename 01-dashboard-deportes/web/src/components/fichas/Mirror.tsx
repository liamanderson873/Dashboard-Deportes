import type { ReactNode } from "react";
import { vars } from "@/lib/css-vars";

type Side = { name: string; color: string | null; logo?: ReactNode };
export type MirrorRow = {
  label: string;
  left: number | null;
  right: number | null;
  /** What to write when the plain number is not enough. */
  leftText?: ReactNode;
  rightText?: ReactNode;
};
const plain = (v: number | null) => (v === null ? "—" : v.toLocaleString("es-ES", { maximumFractionDigits: 1 }));

/** Two sides face to face: each figure grows outwards from the shared label. */
export function Mirror({ left, right, rows }: { left: Side; right: Side; rows: MirrorRow[] }) {
  return (
    <div className="ficha-mirror" style={vars({ "--left": left.color ?? "#5d6b63", "--right": right.color ?? "#8c9a92" })}>
      <p className="ficha-mirror-heads"><b>{left.logo}{left.name}</b><b>{right.name}{right.logo}</b></p>
      <ul>
        {rows.map((row) => {
          const top = Math.max(Math.abs(row.left ?? 0), Math.abs(row.right ?? 0)) || 1;
          return (
            <li key={row.label}>
              <span className="ficha-mirror-label">{row.label}</span>
              {([["left", row.left, row.leftText], ["right", row.right, row.rightText]] as const).map(([side, value, text]) => (
                <span key={side} className={`ficha-mirror-${side}`}>
                  <strong>{text ?? plain(value)}</strong><i style={vars({ "--w": Math.abs(value ?? 0) / top })} />
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
