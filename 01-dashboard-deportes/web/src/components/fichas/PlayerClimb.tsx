"use client";

import { useState } from "react";
import { vars } from "@/lib/css-vars";
import { decimal } from "@/lib/es-format";
import { TeamCrest } from "../TeamCrest";
import { Segmented } from "../immersive/kit";
import { Climb, type ClimbLine } from "./Climb";
import type { StripGame } from "./SeasonStrip";

export type ClimbGame = StripGame & { goals: number; assists: number; xg: number | null; xa: number | null };

const KINDS = [["both", "Goles y asistencias"], ["goals", "Goles"], ["assists", "Asistencias"]] as const;
type Kind = (typeof KINDS)[number][0];
const NOUNS: Record<Kind, [string, string]> = { both: ["gol o asistencia", "goles y asistencias"], goals: ["gol", "goles"], assists: ["asistencia", "asistencias"] };
const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;
const sums = (list: number[]) => list.reduce<number[]>((all, v) => [...all, all.at(-1)! + v], [0]);

/** Goals and assists as they come, over the ones that his chances were worth. */
export function PlayerClimb({ games, name, color }: { games: ClimbGame[]; name: string; color: string }) {
  const [kind, setKind] = useState<Kind>("both");
  const [at, setAt] = useState(games.length);
  const own = games.map((g) => (kind === "assists" ? 0 : g.goals) + (kind === "goals" ? 0 : g.assists));
  const worth = games.map((g) => (kind === "assists" ? 0 : g.xg ?? 0) + (kind === "goals" ? 0 : g.xa ?? 0));
  const known = games.some((g) => (kind !== "assists" && g.xg !== null) || (kind !== "goals" && g.xa !== null));
  const total = sums(own), expected = sums(worth);
  const game = at ? games[at - 1] : null, gap = total[at] - expected[at];
  const lines: ClimbLine[] = [
    { id: "own", label: String(total.at(-1)), color, values: total, step: true },
    ...(known ? [{ id: "expected", label: `${decimal(expected.at(-1)!, 1)} esperados`, short: `${decimal(expected.at(-1)!, 1)} esp.`, color: "#ffd35a", values: expected, dashed: true }] : []),
  ];
  return (
    <>
      <div className="mk ficha-strip-choice"><Segmented label="Qué suma el gráfico" value={kind} onChange={setKind} options={KINDS} /></div>
      <div className="ficha-compare" style={vars({ "--me": color })}>
        <div className="ficha-chase-read">
          <p><b>{total[at]}</b><span>{NOUNS[kind][total[at] === 1 ? 0 : 1]} en {at === 1 ? "un partido" : `${at} partidos`}</span></p>
          {game && <p><TeamCrest crest={game.crest} tla={game.tla} size={54} /><b className="ficha-climb-day">{own[at - 1] ? `+${own[at - 1]}` : "0"}</b><span>{game.rival}. {game.meta}</span></p>}
          {known && <p className="ficha-chase-gap" aria-live="polite">
            <strong>{gap < 0 ? "−" : "+"}{decimal(Math.abs(gap), 1)}</strong>
            <span>{gap < 0 ? "por debajo" : "por encima"} de lo que valían sus ocasiones ({decimal(expected[at], 1)})</span>
          </p>}
        </div>
        <Climb
          at={at} onAt={setAt} lines={lines} against={known ? "expected" : undefined} unit="Partidos" around={400}
          label={`${name}: ${count(total.at(-1)!, NOUNS[kind])} en ${games.length} partidos${known ? `, con ${decimal(expected.at(-1)!, 1)} esperados` : ""}`}
          marks={own.flatMap((n, i) => (n ? [{ at: i + 1, value: total[i + 1], node: <span className="ficha-climb-mark" data-on={at === i + 1 || undefined}><TeamCrest crest={games[i].crest} tla={games[i].tla} size={20} />{n > 1 && <b>{n}</b>}</span> }] : []))}
        />
        <p className="ficha-chase-note">Cada escudo es un partido en el que participó. {known && "La línea de puntos suma los goles y asistencias esperados (xG y xA) de esos mismos partidos."}</p>
      </div>
    </>
  );
}
