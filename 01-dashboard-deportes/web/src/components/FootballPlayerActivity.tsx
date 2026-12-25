"use client";

import { useState } from "react";
import { vars } from "@/lib/css-vars";
import { dayMonth } from "@/lib/es-format";
import type { FootballActivity } from "@/lib/football-events";
import { fmt } from "@/lib/players-es";
import { facetRows, finishing, keepsShot, type Chosen, type Facet } from "@/lib/shot-facets";
import { FootballShotMap, type MappedShot } from "./FootballShotMap";
import { Segmented } from "./immersive/kit";
import { shotRival } from "./MatchCentre";

const PERIODS = [["all", "Temporada"], ["10", "Últimos 10"], ["5", "Últimos 5"]] as const;
const FACETS: readonly (readonly [facet: Facet, own: string, faced: string])[] = [["body", "Con qué remata", "Con qué le rematan"], ["play", "Cómo le llega", "Cómo llegan"], ["zone", "Desde dónde", "Desde dónde"]];

/** The shots of a player, or the ones a goalkeeper has had to face, split by how they were taken. */
export function FootballPlayerActivity({ activity, name, base, faced = false }: {
  activity: FootballActivity[];
  name: string;
  base: string;
  /** The shots are the rivals', against this goalkeeper. */
  faced?: boolean;
}) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number][0]>("all"), [match, setMatch] = useState(""), [chosen, setChosen] = useState<Chosen>({});
  const recent = period === "all" ? activity : activity.slice(0, Number(period)), selected = recent.filter((r) => !match || String(r.matchId) === match);
  // Los autogoles no son tiros del jugador. El lado del tiro (s.home) dice si su equipo jugaba en casa y quién era el rival.
  const shots: MappedShot[] = selected.flatMap((r) => r.shots.filter((s) => !s.ownGoal).map((s) => {
    const club = s.home ? r.home : r.away;
    return {
      ...s, matchId: r.matchId, matchHref: `${base}/partido/${r.matchId}`, matchLabel: `${r.home} – ${r.away} (${r.date.slice(0, 10)})`, ...shotRival(s, r), club,
      playerName: faced ? ((s.playerId && r.shooters?.[s.playerId]) || "Sin nombre") : name,
      ...(faced && { tape: club, playerHref: s.playerId ? `${base}/jugador/${s.playerId}` : undefined }),
    };
  }));
  // A choice nobody meets in these matches is as good as none.
  const live = Object.fromEntries(Object.entries(chosen).filter(([facet, value]) => shots.some((s) => keepsShot(s, { [facet]: value })))) as Chosen;
  const kept = shots.filter((s) => keepsShot(s, live)), { goals, xg, perGoal, metres } = finishing(kept), widest = Math.max(goals, xg ?? 0, 0.01), gap = xg === null ? 0 : goals - xg;
  const one = match ? selected[0] : null, covered = selected.filter((r) => r.shotCoverage).length;
  return (
    <section className="mb-8">
      <div className="ficha-head">
        <h2 className="display">{faced ? "Los tiros que le han hecho" : "Sus tiros"}</h2>
        <div className="mk ficha-choices">
          <Segmented label="Partidos analizados" value={period} onChange={(next) => { setPeriod(next); setMatch(""); }} options={PERIODS} />
          <select aria-label="Filtrar por partido" value={match} onChange={(e) => setMatch(e.target.value)}>
            <option value="">Todos esos partidos</option>
            {recent.map((r) => <option key={r.matchId} value={r.matchId}>{dayMonth(r.date)}, {r.home} – {r.away}</option>)}
          </select>
        </div>
      </div>
      <FootballShotMap
        shots={kept}
        title={one ? `${one.home} – ${one.away}` : period === "all" ? "Toda la temporada" : `Los últimos ${period} partidos`}
        first={faced ? "goal" : "field"}
        coverage={`${covered === selected.length ? `${covered} partidos` : `${covered} de ${selected.length} partidos con mapa de tiros`}${faced ? " en los que jugó 80 minutos o más" : ""}.`}
      >
        {shots.length > 0 && (
          <div className="facets">
            {FACETS.map(([facet, own, theirs]) => {
              const rows = facetRows(shots, live, facet), most = Math.max(1, ...rows.map((r) => r.shots));
              return (
                <div key={facet} role="group" aria-label={faced ? theirs : own}>
                  <p>{faced ? theirs : own}</p>
                  {rows.map((r) => (
                    <button key={r.value} type="button" aria-pressed={live[facet] === r.value} data-none={!r.shots || undefined}
                      aria-label={`${r.label}: ${r.shots} ${r.shots === 1 ? "tiro" : "tiros"}, ${r.goals} ${r.goals === 1 ? "gol" : "goles"}`}
                      onClick={() => setChosen({ ...live, [facet]: live[facet] === r.value ? undefined : r.value })}>
                      <span>{r.label}</span><b>{r.shots}</b><strong>{r.goals > 0 && (r.goals === 1 ? "1 gol" : `${r.goals} goles`)}</strong>
                      <i style={vars({ "--w": r.shots / most, "--g": r.goals / most })} />
                    </button>
                  ))}
                </div>
              );
            })}
            <div className="facets-worth">
              <p>Contra lo esperado</p>
              {xg === null ? <span>Sin xG de estos tiros.</span> : (
                <>
                  <div><span>{faced ? "Encajados" : "Goles"}</span><b>{goals}</b><i data-goals style={vars({ "--w": goals / widest })} /></div>
                  <div><span>xG</span><b>{fmt(xg, 1)}</b><i style={vars({ "--w": xg / widest })} /></div>
                  <span>
                    {Math.abs(gap) < 0.5 ? (faced ? "Encaja lo esperado" : "Marca lo esperado") : `${fmt(Math.abs(gap), 1)} ${gap > 0 ? "más" : "menos"} de lo esperado`}.
                    {perGoal !== null && ` Un gol cada ${fmt(perGoal, 1)} tiros.`}{metres !== null && ` ${faced ? "Le tiran" : "Tira"} a ${fmt(metres, 1)} m de media.`}
                  </span>
                </>
              )}
              {Object.values(live).some(Boolean) && <button type="button" className="mk-btn" onClick={() => setChosen({})}>Quitar filtros</button>}
            </div>
          </div>
        )}
      </FootballShotMap>
    </section>
  );
}
