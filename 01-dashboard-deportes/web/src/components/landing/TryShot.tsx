"use client";

import { useState } from "react";

const CELLS = Array.from({ length: 100 }, (_, i) => i);
/** Spreads the goals over the hundred dots. */
const spot = (i: number) => (i * 37 + 37) % 100;

/** A hundred shots like the real one, as dots, and a button to take one with the same chance of scoring. */
export function TryShot({ probability }: { probability: number }) {
  const [tries, setTries] = useState({ shots: 0, goals: 0, cell: -1, scored: false });
  const expected = Math.round(probability * 100), goals = new Set(CELLS.slice(0, expected).map(spot));
  const shoot = () => {
    const scored = Math.random() < probability;
    const like = CELLS.filter((c) => goals.has(c) === scored), from = like.length ? like : CELLS;
    setTries((t) => ({ shots: t.shots + 1, goals: t.goals + Number(scored), cell: from[Math.floor(Math.random() * from.length)], scored }));
  };
  return (
    <>
      <p>{expected ? `De cada 100 tiros así ${expected === 1 ? "entra 1" : `entran unos ${expected}`}.` : "De cada 100 tiros así no llega a entrar uno."}</p>
      <div className="mk-hundred" aria-hidden="true">
        {CELLS.map((c) => {
          const hit = c === tries.cell;
          return <i key={hit ? `tiro-${tries.shots}` : c} data-goal={goals.has(c) ? "" : undefined} data-hit={hit ? "" : undefined} />;
        })}
      </div>
      <p className="mk-tour-note" role="status">
        {tries.shots
          ? `${tries.scored ? "¡Gol!" : "Fuera."} Llevas ${tries.shots} ${tries.shots === 1 ? "tiro" : "tiros"} y ${tries.goals} ${tries.goals === 1 ? "gol" : "goles"}.`
          : "Prueba tú: cada toque es un tiro como ese."}
      </p>
      <button type="button" className="mk-tour-go" onClick={shoot}>Chutar</button>
    </>
  );
}
