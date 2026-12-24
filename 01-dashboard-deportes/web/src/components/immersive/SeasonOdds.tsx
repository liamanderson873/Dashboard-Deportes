"use client";

import { useEffect, useState } from "react";
import { share, thousands } from "@/lib/es-format";
import type { SeasonOutlook } from "@/lib/season-outlook";
import { createSimulator, type Outcome } from "@/lib/season-simulator";

export const ODDS_RUNS = 4000;
type Simulation = ReturnType<typeof createSimulator>;

/** Plays the league 4,000 times in short turns, so typing and scrolling stay smooth. */
export function useSeasonOdds(outlook: SeasonOutlook | null, fixed?: Record<number, Outcome>): Simulation | null {
  const [done, setDone] = useState<Simulation | null>(null);
  useEffect(() => {
    if (!outlook) return;
    const sim = createSimulator({ teams: outlook.start, fixtures: outlook.fixtures, seed: 77, fixed });
    let timer: ReturnType<typeof setTimeout>;
    const turn = () => {
      sim.step(200);
      if (sim.runs < ODDS_RUNS) timer = setTimeout(turn);
      else setDone(sim);
    };
    timer = setTimeout(turn);
    return () => clearTimeout(timer);
  }, [outlook, fixed]);
  return done;
}

export function FinishHistogram({ odds, team, total }: { odds: Simulation; team: number; total: number }) {
  const places = Array.from({ length: total }, (_, i) => odds.probability(team, i + 1));
  const most = Math.max(...places);
  const best = places.indexOf(most) + 1;
  return (
    <figure className="mk-finish">
      <div role="img" aria-label={`Puesto final más probable: ${best}, en el ${share(most)} de las simulaciones`}>
        {places.map((p, i) => <i key={i} data-top={i + 1 === best} style={{ height: `${p ? 3 + (p / most) * 97 : 0}%` }} />)}
      </div>
      <p aria-hidden="true"><span>1.º</span><span>{Math.round(total / 2)}.º</span><span>{total}.º</span></p>
      <figcaption>
        Lo más probable es que acabe <b>{best}.º</b> ({share(most)} de {thousands(ODDS_RUNS)} simulaciones).
      </figcaption>
    </figure>
  );
}
