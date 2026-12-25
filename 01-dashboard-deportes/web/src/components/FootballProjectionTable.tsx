import Link from "@/components/Link";
import type { CSSProperties } from "react";
import { clubColor } from "@/lib/club-colors";
import { projectedStandings, type FootballSimulation } from "@/lib/football-models";
import { footballZoneFor } from "@/lib/football-zones";
import { FootballZonesLegend } from "./FootballZonesLegend";
import { FootballTeamLogo } from "./TeamCrest";
import "./FootballProjectionTable.css";

type Objective = "champion" | "relegation" | "direct_promotion" | "promotion_playoff_place" | "top4";
const labels: Record<Objective,string> = { champion:"Campeón",relegation:"Descenso",direct_promotion:"Ascenso directo",promotion_playoff_place:"Plaza de playoff",top4:"Top 4" };
const mean = (n: number | undefined) => n == null ? "—" : n.toLocaleString("es-ES", { minimumFractionDigits:1, maximumFractionDigits:1 });

export function FootballProjectionTable({ simulation, base, objective, slug, season }: {
  simulation: FootballSimulation; base: string; objective: Objective; slug: string; season: number;
}) {
  const rows = projectedStandings(simulation);
  const hasBalances = rows.some(t => t.expected_wins != null && t.expected_draws != null && t.expected_losses != null);
  return <div className="football-projection">
    <div className="football-projection-heading">
      <h3 className="display text-xl">Clasificación proyectada</h3>
      <p className="text-sm text-muted">Ordenada por puntos medios al final de la liga. Incluye lo ya jugado y el calendario pendiente simulado.</p>
    </div>
    {!hasBalances && <p className="mb-3 text-sm text-muted">Este informe todavía no incluye el balance final V–E–D. Las probabilidades y los puntos esperados siguen disponibles.</p>}
    <p className="mb-2 text-xs text-muted sm:hidden">Desliza la tabla para consultar todas las columnas.</p>
    <div className="football-projection-scroll" role="region" aria-label="Tabla desplazable de la clasificación proyectada" tabIndex={0}>
      <table className="football-projection-table">
        <caption className="sr-only">Clasificación proyectada al final de la temporada. Victorias, empates, derrotas y puntos son promedios; la posición media no es un puesto garantizado.</caption>
        <thead><tr>
          <th scope="col"><abbr title="Posición en la tabla ordenada por puntos medios">Pos. est.</abbr></th>
          <th scope="col">Equipo</th>
          <th scope="col"><abbr title="Partidos al final de la temporada">PJ</abbr></th>
          <th scope="col"><abbr title="Victorias esperadas al final de la temporada">V</abbr></th>
          <th scope="col"><abbr title="Empates esperados al final de la temporada">E</abbr></th>
          <th scope="col"><abbr title="Derrotas esperadas al final de la temporada">D</abbr></th>
          <th scope="col"><abbr title="Puntos medios al final de la temporada">Puntos</abbr></th>
          <th scope="col"><abbr title="Promedio de las posiciones finales de todas las simulaciones">Pos. media</abbr></th>
          <th scope="col">{labels[objective]}</th>
        </tr></thead>
        <tbody>{rows.map(team => {
          const played = team.expected_wins != null && team.expected_draws != null && team.expected_losses != null
            ? team.expected_wins + team.expected_draws + team.expected_losses : null;
          const chance = team[objective];
          const zone = footballZoneFor(team.projected_position,rows.length,slug,season);
          return <tr key={team.team_id} data-zone={zone?.key} style={{"--team-color":clubColor("football",{id:team.local_id,name:team.name}) ?? "var(--accent)"} as CSSProperties}>
            <td className="football-projection-position"><span className={zone ? "football-zone-position" : undefined}
              style={zone ? {"--football-zone-color":zone.color} as CSSProperties : undefined} title={zone?.label}>
              {team.projected_position}º{zone && <span className="sr-only"> ({zone.label})</span>}
            </span></td>
            <th scope="row"><span className="football-projection-team">
              <FootballTeamLogo id={team.local_id ?? null} name={team.name} size={28} />
              {team.local_id ? <Link href={`${base}/equipo/${team.local_id}`}>{team.name}</Link> : team.name}
            </span></th>
            <td>{played == null ? "—" : played.toLocaleString("es-ES",{maximumFractionDigits:1})}</td>
            <td>{mean(team.expected_wins)}</td><td>{mean(team.expected_draws)}</td><td>{mean(team.expected_losses)}</td>
            <td className="football-projection-points">{mean(team.expected_points)}</td>
            <td className="football-projection-meanPosition">{mean(team.expected_position)}</td>
            <td><span className="football-projection-chance">{chance == null ? "—" : <>
              <span className="football-projection-track" aria-hidden="true"><span style={{width:`${chance*100}%`}} /></span>
              <span>{(chance*100).toLocaleString("es-ES",{maximumFractionDigits:1})} %</span>
            </>}</span></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <FootballZonesLegend slug={slug} season={season} total={rows.length} projected />
    <p className="mt-3 text-xs text-muted">V–E–D y puntos muestran medias, por eso pueden tener decimales. Las cifras se redondean al mostrarlas. «Pos. est.» ordena la proyección; «Pos. media» promedia los puestos de cada simulación y expresa la incertidumbre.</p>
  </div>;
}
