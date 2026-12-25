"use client";

import { useMemo, useState } from "react";
import { vars } from "@/lib/css-vars";
import { decimal, shirtName } from "@/lib/es-format";
import { outcomeLabel, replayAt, replayLength, xgByMinute, type Replay, type ReplayTeam } from "@/lib/replay";
import { shotColor } from "../immersive/ShotPitch";
import { FootballTeamLogo } from "../TeamCrest";
import { Climb } from "./Climb";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Chances of both teams adding up minute by minute. Whoever is ahead fills the space between the lines. */
export function XgClimb({ match }: { match: Replay }) {
  const end = replayLength(match);
  const [minute, setMinute] = useState(end);
  const sides = useMemo(() => ([true, false] as const).map((home) => ({ home, team: home ? match.home : match.away, values: xgByMinute(match.shots, home, end) })), [match, end]);
  const now = replayAt(match.shots, minute);
  const gap = now.home.xg - now.away.xg, ahead = gap >= 0 ? match.home : match.away;
  const lately = now.shown.at(-1);
  const read = (team: ReplayTeam, side: { goals: number; xg: number }, shots: number) => (
    <p>
      <FootballTeamLogo id={team.localId} name={team.name} size={54} /><b>{decimal(side.xg)}</b>
      <span>xG, {plural(side.goals, "gol", "goles")} en {plural(shots, "tiro", "tiros")}</span>
    </p>
  );
  const taken = (home: boolean) => now.shown.filter((s) => s.home === home && !s.own).length;
  return (
    <div className="ficha-compare ficha-xg" style={vars({ "--ahead": shotColor(true), "--behind": shotColor(false) })}>
      <div className="ficha-chase-read">
        {read(match.home, now.home, taken(true))}
        {read(match.away, now.away, taken(false))}
        <p className="ficha-chase-gap">
          <strong>+{decimal(Math.abs(gap))}</strong>
          <span>{Math.abs(gap) < 0.005 ? "Igualados" : `xG de ventaja para ${ahead.short}`} {minute >= end ? "al final" : `en el minuto ${minute}`}</span>
        </p>
      </div>
      <Climb
        at={minute} onAt={setMinute} unit="Minuto" around={430} against="away" even decimals={2}
        lines={sides.map(({ home, team, values }) => ({ id: home ? "home" : "away", label: `${team.short} ${decimal(values.at(-1)!)}`, short: decimal(values.at(-1)!), color: shotColor(home), values, step: true }))}
        label={`Goles esperados acumulados: ${sides.map(({ team, values }) => `${team.short} ${decimal(values.at(-1)!)}`).join(", ")}`}
        marks={match.shots.map((shot) => {
          const { team, values } = sides[shot.home ? 0 : 1], color = vars({ "--me": shotColor(shot.home) });
          return {
            at: shot.time, value: values[shot.time],
            node: shot.goal
              ? <span className="ficha-climb-mark ficha-xg-goal" data-on={minute >= shot.time || undefined} data-under={values[shot.time] < sides[shot.home ? 1 : 0].values[shot.time] || undefined} style={color}>
                  <FootballTeamLogo id={team.localId} name={team.name} size={20} /><em>{shot.player ? shirtName(shot.player) : "Gol"} {shot.label}</em>
                </span>
              : <i className="ficha-xg-shot" data-on={minute >= shot.time || undefined} style={{ ...color, ...vars({ "--r": `${6 + 22 * Math.sqrt(shot.xg ?? 0)}px` }) }} />,
          };
        })}
      />
      <p className="ficha-chase-note" role="status">
        {lately ? <>Minuto {lately.label.replace("′", "")}: <b>{lately.player || "sin nombre"}</b>, {outcomeLabel(lately)}{lately.xg !== null && !lately.own && `, ${decimal(lately.xg)} xG`}.</> : "Todavía no ha rematado nadie."} Cada escudo es un gol y cada punto un tiro, más grande cuanto mejor la ocasión.
      </p>
    </div>
  );
}
