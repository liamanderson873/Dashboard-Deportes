"use client";

import Link from "@/components/Link";
import { useRef } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import type { RaceTeam } from "@/lib/queries/landing";
import { Flap, RisingTitle, useMotionOn } from "../immersive/kit";
import { FootballTeamLogo } from "../TeamCrest";
import { useScrollStep } from "./use-scroll-step";

/** Part of the scroll left still at each end, so the first and last table can be read. */
const START = 0.05, RUN = 0.87;

/** The table after every match. `teams` come in today's order, which also settles ties on points. */
export function SeasonRace({ id, league, teams, base }: { id: string; league: string; teams: RaceTeam[]; base: string }) {
  const motion = useMotionOn();
  const section = useRef<HTMLElement>(null);
  const last = Math.max(...teams.map((t) => t.points.length)) - 1;
  const most = Math.max(1, ...teams.map((t) => t.points.at(-1)!));
  const [played, goTo] = useScrollStep(section, last, (p) => Math.round(Math.min(1, Math.max(0, (p - START) / RUN)) * last));
  const points = teams.map((t) => t.points[Math.min(played, t.points.length - 1)]);
  const order = teams.map((_, i) => i).sort((a, b) => points[b] - points[a] || a - b);
  const place = new Map(order.map((team, position) => [team, position]));
  return (
    <section id={id} className="mk-pinned" ref={section} style={{ height: "380vh" }}>
      <div className="mk-pinned-view mk-green">
        <div className="mk-season-copy">
          <RisingTitle text={`${league}, partido a partido`} motion={motion} />
          <p>Baja para avanzar la temporada, o mueve la barra. Cada equipo suma sus puntos y cambia de puesto.</p>
          <div className="mk-rounds"><span>Tras</span><Flap value={String(played).padStart(2, "0")} motion={motion} /><span>partidos</span></div>
          <input type="range" min={0} max={last} step={1} value={played} aria-label="Partidos jugados" onChange={(e) => goTo(START + (Number(e.target.value) / last) * RUN)} />
          <Link className="mk-btn" href={base}>Abrir la clasificación</Link>
        </div>
        <ol className="mk-race" aria-label={`Clasificación tras ${played} partidos por equipo`} style={vars({ "--teams": teams.length })}>
          {teams.map((team, i) => (
            <li key={team.id} style={{ transform: `translateY(calc(${place.get(i)} * var(--h)))`, zIndex: teams.length - place.get(i)!, ...vars({ "--c": clubColor("football", team) ?? "#c9cfc9" }) }}>
              <span>{place.get(i)! + 1}</span>
              <FootballTeamLogo id={team.id} name={team.name} size={26} />
              <i style={{ width: `calc((100% - 238px) * ${(points[i] / most).toFixed(4)} + 4px)` }} />
              <b>{team.short}</b>
              <em>{points[i]}</em>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
