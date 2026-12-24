"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { matchDay } from "@/lib/es-format";
import type { ScorerCard } from "@/lib/queries/immersive";
import type { SeasonOutlook } from "@/lib/season-outlook";
import { createSimulator } from "@/lib/season-simulator";
import type { UpcomingForecast } from "@/lib/upcoming";
import { FootballTeamLogo } from "../TeamCrest";

export type SceneName = "table" | "players" | "lab" | "shots" | "match" | "nba" | "eleven";
export type SceneData = {
  table: { id: number; name: string; short: string; points: number }[];
  scorers: ScorerCard[];
  next: UpcomingForecast | null;
  outlook: SeasonOutlook | null;
};

const GREEN = "#145c39";
const colorOf = (id: number | null, name: string) => clubColor("football", { id, name }) ?? GREEN;
const order = (i: number) => vars({ "--i": i });

function Table({ table }: SceneData) {
  return (
    <ol className="mk-scene-bars">
      {table.map((team, i) => (
        <li key={team.id} style={{ ...order(i), ...vars({ "--c": colorOf(team.id, team.name), "--w": team.points / table[0].points }) }}>
          <b>{team.points}</b><i><FootballTeamLogo id={team.id} name={team.name} size={46} /></i>
        </li>
      ))}
    </ol>
  );
}

function Players({ scorers }: SceneData) {
  return (
    <div className="mk-scene-cards">
      {scorers.slice(0, 3).map((p, i) => (
        <div key={p.id} style={{ ...order(i), ...vars({ "--c": colorOf(p.localId, p.team) }) }}>
          <span className="mk-crest"><FootballTeamLogo id={p.localId} name={p.team} size={110} /></span>
          <strong>{p.goals}</strong><b>{p.name}</b>
        </div>
      ))}
    </div>
  );
}

const QUICK_LEAGUES = 1000;
/** The final table of a thousand simulated leagues: one row per team, one column per place. */
function Lab({ outlook }: SceneData) {
  const rows = useMemo(() => {
    if (!outlook) return [];
    const sim = createSimulator({ teams: outlook.start, fixtures: outlook.fixtures, seed: 7 });
    sim.step(QUICK_LEAGUES);
    const n = outlook.start.length;
    return outlook.start.map((team, i) => ({ id: team.id, places: Array.from({ length: n }, (_, p) => sim.positions[i * n + p] / sim.runs) }));
  }, [outlook]);
  return (
    <div className="mk-scene-heat" style={vars({ "--n": rows.length })}>
      {rows.map((row, i) => (
        <div key={row.id} style={order(i)}>
          {row.places.map((share, p) => <i key={p} style={{ opacity: share ? 0.16 + 0.84 * Math.sqrt(share) : 0.07 }} />)}
        </div>
      ))}
    </div>
  );
}

function Match({ next }: SceneData) {
  if (!next) return null;
  return (
    <div className="mk-scene-match">
      {[next.home, next.away].map((team, i) => (
        <div key={i} style={{ ...order(i), ...vars({ "--c": colorOf(team.localId, team.name) }) }}>
          <FootballTeamLogo id={team.localId} name={team.name} size={210} /><b>{team.short}</b>
        </div>
      ))}
      <p>{matchDay(next.date)}</p>
    </div>
  );
}

function Court() {
  return (
    <svg className="mk-scene-court" viewBox="-25 -5.25 50 47" preserveAspectRatio="xMidYMin slice">
      <path d="M-8-5.25v19H8v-19z" fill="#a8431f" />
      <path d="M-6 13.75a6 6 0 0 0 12 0z" fill="#a8431f" fillOpacity=".45" />
      <g fill="none" stroke="#fff" strokeWidth=".28">
        <path d="M-25 41.75V-5.25h50v47zM-22-5.25V8.95A23.75 23.75 0 0 0 22 8.95V-5.25M-8-5.25v19H8v-19M-6 13.75a6 6 0 0 0 12 0M-4 0a4 4 0 0 0 8 0M-6 41.75a6 6 0 0 1 12 0" />
        <path d="M-3-1.25h6" strokeWidth=".5" /><circle r=".9" stroke="#e4572e" strokeWidth=".4" />
      </g>
    </svg>
  );
}

const LINES = [3, 3, 4, 1];
function Eleven() {
  return (
    <div className="mk-scene-eleven">
      {LINES.map((players, line) => (
        <div key={line}>
          {Array.from({ length: players }, (_, k) => (
            <svg key={k} viewBox="0 0 30 27" style={order(line * 3 + k)}>
              <path d="M10 2 2 7l3 7 3-1.500V25h14V12.500L25 14l3-7-8-5c-1 2-3 3-5 3s-4-1-5-3z" />
              <path d="M15 12v7M11.500 15.500h7" />
            </svg>
          ))}
        </div>
      ))}
    </div>
  );
}

const SCENES: Record<SceneName, (data: SceneData) => ReactNode> = {
  table: (data) => <Table {...data} />,
  players: (data) => <Players {...data} />,
  lab: (data) => <Lab {...data} />,
  shots: () => null,
  match: (data) => <Match {...data} />,
  nba: () => <Court />,
  eleven: () => <Eleven />,
};

/** What fills the screen behind the links: a piece of the section, with the real data of the day. */
export function DoorScene({ name, data }: { name: SceneName; data: SceneData }) {
  const [top] = data.scorers;
  const style: CSSProperties | undefined = name === "players" && top ? vars({ "--c": colorOf(top.localId, top.team) }) : undefined;
  return <div className={`mk-door-scene mk-door-${name}`} style={style}>{SCENES[name](data)}</div>;
}
