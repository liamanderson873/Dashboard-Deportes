"use client";

import { motion as m } from "motion/react";
import { useState } from "react";
import { decimal } from "@/lib/es-format";
import { percentile, RANK_MINUTES, type Aggregate, type Metric, type Rank } from "@/lib/player-analytics";
import type { PlayerShot } from "@/lib/queries/immersive";
import { instant, useMotionOn } from "./kit";

/** Every shot of a player on the attacking half, goal on top. */
export function ShotMap({ shots, detail = false }: { shots: PlayerShot[]; detail?: boolean }) {
  const motion = useMotionOn();
  const [picked, setPicked] = useState<PlayerShot | null>(null);
  const ordered = [...shots].sort((a, b) => a[2] - b[2]);
  const goals = shots.filter((s) => s[2]).length;
  return (
    <figure className="mk-shot-map">
      <svg viewBox="0 -2.4 68 40.4" role="img" aria-label={`Mapa de ${shots.length} remates, ${goals} goles`}>
        <g fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth=".35">
          <path d="M0 38V0H68V38M13.84 0V16.5H54.16V0M24.84 0V5.5H43.16V0M26.7 16.5a9.15 9.15 0 0 0 14.6 0" />
          <path d="M30.34 0V-1.9H37.66V0" strokeWidth=".6" />
        </g>
        {ordered.map((s, i) => {
          const goal = s[2] === 1, chosen = picked === s;
          return (
            <m.circle
              key={i}
              cx={s[0] + 34}
              cy={s[1]}
              fill={goal ? "#ffd35a" : "#fff"}
              fillOpacity={goal ? 1 : 0.5}
              stroke={chosen ? "#121418" : goal ? "#5d4300" : "none"}
              strokeWidth={chosen ? 0.5 : 0.2}
              initial={motion ? { r: 0 } : false}
              animate={{ r: 0.65 + Math.sqrt(s[3] ?? 0.05) * (goal ? 2 : 1.7) }}
              transition={motion ? { delay: 0.1 + Math.min(i, 80) * 0.006, duration: 0.3 } : instant}
              {...(detail ? { onPointerEnter: () => setPicked(s), onClick: () => setPicked(s), pointerEvents: "all" } : {})}
            />
          );
        })}
      </svg>
      {detail && (
        <figcaption>
          {picked ? (
            <>
              <b>{picked[2] ? "Gol" : "Remate"}</b> desde {decimal(Math.hypot(picked[0], picked[1]), 0)} metros
              {picked[3] === null ? ", sin xG disponible." : `, ${decimal(picked[3])} xG.`}
            </>
          ) : (
            <>
              <i style={{ background: "#ffd35a" }} />{goals} {goals === 1 ? "gol" : "goles"}
              <i style={{ background: "#fff" }} />{shots.length - goals} remates sin gol. Cuanto más grande, más fácil era.
            </>
          )}
        </figcaption>
      )}
    </figure>
  );
}

type Axes = readonly (readonly [string, Metric])[];
const FIELD: Axes = [
  ["Goles", "goals"], ["Remates", "shots"], ["Pases clave", "keyPasses"], ["Asist. esperadas", "xa"],
  ["Regates", "dribbles"], ["Duelos", "duelsWon"], ["Recuperaciones", "recoveries"],
];
const KEEPER: Axes = [
  ["Paradas", "saves"], ["En el área", "shotsInsideSaved"], ["Por alto", "highClaims"], ["De puños", "punches"],
  ["Pases", "completedPasses"], ["Pases largos", "completedLongBalls"], ["Recuperaciones", "recoveries"],
];
export const SERIES = ["#a8163f", "#2a5fc4", "#b86e00"] as const;

/** Percentile per 90 minutes against players of the same position. Unknown values are left out of the shape's claim. */
export function Radar({ rows, cohort = [], ranks, color }: { rows: Aggregate[]; cohort?: Aggregate[]; ranks?: Record<Metric, Rank>; color?: string }) {
  const motion = useMotionOn();
  const axes = rows[0].player.position === "G" ? KEEPER : FIELD;
  const at = (i: number, r: number) => {
    const angle = (i / axes.length) * 2 * Math.PI - Math.PI / 2;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };
  const shape = (radius: (i: number) => number) =>
    `M${axes.map((_, i) => at(i, radius(i)).map((v) => v.toFixed(1)).join(" ")).join("L")}Z`;
  const values = rows.map((row) => axes.map(([, metric]) => (ranks ? ranks[metric] : percentile(row, cohort, metric, RANK_MINUTES))?.value ?? null));
  const text = (v: number | null) => (v === null ? "sin dato" : String(Math.round(v)));
  return (
    <svg
      className="mk-radar"
      viewBox="-206 -132 412 262"
      role="img"
      aria-label={rows.map((row, j) => `${row.player.name}: ${axes.map(([label], i) => `${label} ${text(values[j][i])}`).join(", ")}`).join(". ")}
    >
      <g fill="none" stroke="#c3ccc6">
        {[25, 50, 75, 100].map((r) => <path key={r} d={shape(() => r)} strokeWidth={r === 50 ? 1.6 : 0.8} />)}
        {axes.map((_, i) => {
          const [x, y] = at(i, 100);
          return <path key={i} d={`M0 0L${x.toFixed(1)} ${y.toFixed(1)}`} strokeWidth=".6" />;
        })}
      </g>
      {rows.map((row, j) => (
        <m.path
          key={`${j}-${row.player.id}`}
          fill={color ?? SERIES[j]}
          fillOpacity={rows.length > 1 ? 0.13 : 0.22}
          stroke={color ?? SERIES[j]}
          strokeWidth="2.6"
          strokeLinejoin="round"
          initial={motion ? { d: shape(() => 4) } : false}
          animate={{ d: shape((i) => Math.max(4, values[j][i] ?? 0)) }}
          transition={motion ? { type: "spring", stiffness: 120, damping: 17, delay: 0.1 + j * 0.1 } : instant}
        />
      ))}
      {axes.map(([label], i) => {
        const [x, y] = at(i, 113);
        const single = rows.length === 1;
        return (
          <text
            key={label}
            x={x.toFixed(1)}
            y={(y + (i || !single ? 4 : -9)).toFixed(1)}
            textAnchor={Math.abs(x) < 20 ? "middle" : x > 0 ? "start" : "end"}
            fontSize="12"
            fontWeight="600"
            fill="#3b463f"
          >
            {label}
            {single && (
              <tspan x={x.toFixed(1)} dy="1.1em" fontWeight="800" fill="#16201a">
                {values[0][i] === null ? "—" : Math.round(values[0][i]!)}
              </tspan>
            )}
          </text>
        );
      })}
    </svg>
  );
}
