"use client";

import Link from "@/components/Link";
import { useState } from "react";
import { vars } from "@/lib/css-vars";
import { TeamCrest } from "./TeamCrest";

export type BoardResult = {
  href: string;
  sides: { name: string; crest: string | null; tla: string | null }[];
  score: number[];
};

/** The last results run along the board beside the pitch. They wait under the pointer or the focus. */
export function ResultsBoard({ results }: { results: BoardResult[] }) {
  const [running, setRunning] = useState(true);
  // Both halves are the same list, so the loop has no seam; only the first one is read out.
  const half = (copy: boolean) => (
    <ul inert={copy} aria-hidden={copy || undefined}>
      {results.map(({ href, sides: [home, away], score }) => (
        <li key={`${home.name}-${away.name}`}>
          <Link href={href} prefetch={false}>
            <TeamCrest crest={home.crest} tla={home.tla} size={24} />
            {home.name} <b className="num">{score.join("-")}</b> {away.name}
            <TeamCrest crest={away.crest} tla={away.tla} size={24} />
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Últimos resultados" className="results-board" data-still={!running || undefined}>
      <div className="results-run" style={vars({ "--n": results.length })}>{half(false)}{half(true)}</div>
      <button type="button" onClick={() => setRunning(!running)} aria-label={running ? "Parar la cinta de resultados" : "Mover la cinta de resultados"}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">{running ? <path d="M2 1h3.500v12H2zM8.500 1H12v12H8.500z" /> : <path d="M3 1l9 6-9 6z" />}</svg>
      </button>
    </section>
  );
}
