"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { vars } from "@/lib/css-vars";
import { TeamCrest } from "../TeamCrest";
import { Segmented, useMotionOn } from "../immersive/kit";

export type StripGame = {
  id: string | number;
  /** Rival, venue and day of the match. */
  rival: string;
  meta: string;
  crest: string | null;
  tla: string | null;
  href?: string;
};
type Bar = StripGame & {
  /** Below zero the bar hangs from the line. Null draws an empty slot. */
  value: number | null;
  figure: string;
  tone: "win" | "draw" | "loss" | "own";
  outcome?: string;
};

/** A whole season on one line: one bar per match, and the chosen match written out beside it. */
export function SeasonStrip({ bars, label, mean, children }: { bars: Bar[]; label: string; mean?: { value: number; text: string } | null; children?: ReactNode }) {
  const motion = useMotionOn();
  const [picked, setPicked] = useState<Bar["id"] | null>(null);
  // Hovering only previews: the way to the link beside the bars must not change the choice.
  const [hovered, setHovered] = useState<Bar["id"] | null>(null);
  const track = useRef<HTMLDivElement>(null);
  // On a phone the line is longer than the screen: start at the latest match.
  useEffect(() => { if (track.current) track.current.scrollLeft = track.current.scrollWidth; }, []);
  const chosen = bars.find((b) => b.id === (hovered ?? picked)) ?? bars.at(-1);
  if (!chosen) return null;
  const values = bars.map((b) => b.value ?? 0);
  const top = Math.max(1, ...values), bottom = Math.max(0, ...values.map((v) => -v));
  return (
    <div className="ficha-strip" data-motion={motion}>
      <div className="ficha-strip-pick" data-tone={chosen.tone}>
        {children}
        <TeamCrest crest={chosen.crest} tla={chosen.tla} size={58} />
        <p>
          <span>{chosen.meta}</span>
          <strong>{chosen.rival}</strong>
        </p>
        <p className="ficha-strip-figure"><b>{chosen.figure}</b>{chosen.outcome && <span>{chosen.outcome}</span>}</p>
        {chosen.href && <Link href={chosen.href}>Abrir el partido</Link>}
      </div>
      <div className="ficha-strip-track" ref={track} style={vars({ "--n": bars.length, "--up": top, "--down": bottom })}>
        <ol aria-label={label} onPointerLeave={() => setHovered(null)}>
          {bars.map((b, i) => (
            <li key={b.id}>
              <button
                type="button" data-tone={b.tone} aria-pressed={b === chosen}
                aria-label={`${b.rival}, ${b.meta}: ${b.figure}${b.outcome ? `, ${b.outcome}` : ""}`}
                style={vars({ "--v": Math.abs(b.value ?? 0), "--i": i })} data-below={(b.value ?? 0) < 0 || undefined}
                data-empty={b.value === null || undefined}
                onClick={() => setPicked(b.id)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(b.id); }}
              >
                <i /><TeamCrest crest={b.crest} tla={b.tla} size={20} />
              </button>
            </li>
          ))}
        </ol>
        {mean && <span className="ficha-strip-mean" style={vars({ "--v": mean.value })}><b>{mean.text}</b></span>}
      </div>
    </div>
  );
}

/** The same line for one player, with a choice of what the bars count. */
export function PlayerStrip({ games, metrics, label, chosen, onChoose }: {
  games: (StripGame & { values: Record<string, number | null> })[];
  metrics: readonly (readonly [string, string])[];
  label: string;
  /** When something else on the page chooses too. */
  chosen?: string;
  onChoose?: (metric: string) => void;
}) {
  const [own, setOwn] = useState(metrics[0][0]), metric = chosen ?? own;
  const known = games.flatMap((g) => g.values[metric] ?? []);
  const mean = known.length ? known.reduce((sum, v) => sum + v, 0) / known.length : null;
  const text = (v: number) => v.toLocaleString("es-ES", { maximumFractionDigits: 2 });
  const name = metrics.find(([key]) => key === metric)![1];
  return (
    <>
      <div className="mk ficha-strip-choice"><Segmented label="Qué cuentan las barras" value={metric} onChange={onChoose ?? setOwn} options={metrics} /></div>
      <SeasonStrip
        label={`${label}: ${name.toLowerCase()}`}
        bars={games.map((g) => {
          const value = g.values[metric] ?? null;
          return { ...g, value, tone: "own" as const, figure: value === null ? "—" : text(value), outcome: value === null ? "sin dato" : name.toLowerCase() };
        })}
        mean={mean ? { value: mean, text: `Media ${text(mean)}` } : null}
      />
    </>
  );
}
