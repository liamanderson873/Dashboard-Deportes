"use client";

import Link from "@/components/Link";
import { useState } from "react";
import { vars } from "@/lib/css-vars";
import { thousands, decimal, shirtName } from "@/lib/es-format";
import type { Shape } from "@/lib/lineup";
import { positionLabel } from "@/lib/players-es";
import { Shirt } from "./Shirt";

export type ElevenPlayer = {
  id: number; name: string; position: string | null; minutes: number; matches: number;
  goals: number | null; assists: number | null; shots: number | null; keyPasses: number | null; recoveries: number | null; saves: number | null; xg: number | null;
};
const known = (v: number | null | undefined) => (v == null ? "—" : thousands(v));

/** Where each player stands: `x` from left to right, `y` from the own goal up. Lines come from right to left. */
function spots(lines: Shape["lines"]) {
  return lines.flatMap((line, i) => line.map(({ id, starts }, k) => {
    const wide = line.length === 1 ? 0 : 1 - (2 * k) / (line.length - 1);
    const reach = [0, 0, 0.17, 0.27, 0.34, 0.385][line.length] ?? 0.4;
    // Full-backs and wingers stand a little ahead of their line.
    return { id, starts, keeper: i === 0, x: 0.5 + wide * reach, y: 0.075 + (i / (lines.length - 1)) * 0.8 + (line.length > 2 ? wide * wide * 0.035 : 0) };
  }));
}

/** The formations the club has really started with. Changing one walks the players to their new place. */
export function ElevenPitch({ shapes, players, color, trim, base }: { shapes: Shape[]; players: ElevenPlayer[]; color: string | null; trim: string | null; base: string }) {
  const [formation, setFormation] = useState(shapes[0]?.formation);
  const [picked, setPicked] = useState<number | null>(null);
  const shape = shapes.find((s) => s.formation === formation) ?? shapes[0];
  if (!shape) return null;
  const info = new Map(players.map((p) => [p.id, p]));
  const placed = spots(shape.lines), total = shapes.reduce((sum, s) => sum + s.matches, 0);
  const best = [...placed].sort((a, b) => (info.get(b.id)?.goals ?? 0) - (info.get(a.id)?.goals ?? 0))[0];
  const spot = placed.find((p) => p.id === picked) ?? best, player = info.get(spot.id)!;
  const figures: [string, string][] = [
    ["Minutos", thousands(player.minutes)],
    ["Partidos", String(player.matches)],
    ...(player.position === "G"
      ? [["Paradas", known(player.saves)], ["Recuperaciones", known(player.recoveries)]] as [string, string][]
      : [["Goles", known(player.goals)], ["Asistencias", known(player.assists)], ["Tiros", known(player.shots)],
        ["xG", player.xg === null ? "—" : decimal(player.xg, 1)], ["Pases clave", known(player.keyPasses)], ["Recuperaciones", known(player.recoveries)]] as [string, string][]),
  ];
  return (
    <div className="ficha-eleven">
      <div className="ficha-shapes" role="group" aria-label="Formación">
        {shapes.map((s) => (
          <button key={s.formation} type="button" aria-pressed={s === shape} onClick={() => setFormation(s.formation)}>
            <svg viewBox="0 0 40 52" aria-hidden="true">
              <path d="M1 1h38v50H1zM11 51v-9h18v9M1 1" />
              {spots(s.lines).map((p) => <circle key={p.id} cx={2 + p.x * 36} cy={49 - p.y * 48} r="2.300" />)}
            </svg>
            <span><b>{s.formation}</b>{s.matches} de {total} partidos</span>
          </button>
        ))}
      </div>
      <div className="ficha-eleven-grass">
        <svg viewBox="0 0 68 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M.3 0v59.700h67.400V0M13.840 59.700V43.200h40.320v16.500M24.840 59.700v-5.500h18.320v5.500M26.700 43.200a9.150 9.150 0 0 1 14.600 0M24.850 0a9.150 9.150 0 0 0 18.300 0" />
        </svg>
        {/* In a fixed order, so the browser moves each shirt instead of redrawing it. */}
        {[...placed].sort((a, b) => a.id - b.id).map((p) => {
          const name = info.get(p.id)!.name;
          return (
            <button key={p.id} type="button" aria-pressed={p === spot} style={vars({ "--x": p.x, "--y": p.y })} onClick={() => setPicked(p.id)}>
              <Shirt color={p.keeper ? "#e0b400" : color} trim={p.keeper ? "#121418" : trim} />
              <b>{shirtName(name)}</b>
              <span className="mk-hidden-text">{name}</span>
            </button>
          );
        })}
      </div>
      <div className="ficha-eleven-pick" aria-live="polite">
        <span>{positionLabel(player.position)}</span>
        <h3>{player.name}</h3>
        <p>Titular en {spot.starts} de {shape.matches} {shape.matches === 1 ? "partido" : "partidos"} con {shape.formation}</p>
        <dl>{figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <Link className="mk-btn mk-btn-solid" href={`${base}/jugador/${player.id}`}>Abrir su ficha</Link>
      </div>
    </div>
  );
}
