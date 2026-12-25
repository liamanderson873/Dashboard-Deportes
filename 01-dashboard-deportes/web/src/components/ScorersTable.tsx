"use client";

import { useState } from "react";
import { TableToolbar, foldTableName } from "./TableToolbar";
import Link from "@/components/Link";
import { es } from "@/lib/es";
import type { ScorerRow } from "@/lib/queries/scorers";
import { teamHref } from "@/lib/sections";
import { positionLabel } from "@/lib/translate";
import { TeamCrest } from "./TeamCrest";
import { clubColor, clubStripeVars } from "@/lib/club-colors";
import { FigureCell, MovingRow, SortHead, WhoCell } from "./table-cells";
import { columnMax } from "@/lib/column-max";

const c = es.scorers.columns;

function orDash(n: number | null): string {
  return n === null ? es.scorers.missing : String(n);
}

export function ScorersTable({
  slug,
  season,
  rows,
  caption = es.scorers.defaultCaption,
  historical = false,
}: {
  slug: string;
  season: number;
  rows: ScorerRow[];
  caption?: string;
  historical?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("goals");
  const visible = rows.filter(r => foldTableName(`${r.player} ${r.team?.name ?? ""} ${r.team?.shortName ?? ""}`).includes(foldTableName(query))).toSorted((a,b) => (b[order as "goals" | "assists"] ?? -1) - (a[order as "goals" | "assists"] ?? -1) || a.rank - b.rank);
  const columns = [["goals", c.goals], ["assists", c.assists], ["penalties", c.penalties], ["playedMatches", c.played]] as const;
  const max = Object.fromEntries(columns.map(([k]) => [k, columnMax(rows.map((r) => r[k]))]));
  const sortable = (k: string) => k === "goals" || (k === "assists" && !historical);
  return (
    <section className="scorers-experience">
      <div className="ranking-podium" aria-label="Líderes goleadores de la liga">{rows.slice(0,3).map((r, index) => <div key={r.playerId} style={clubStripeVars(clubColor("football", { id: r.team?.id, name: r.team?.name }))} className={`ranking-card ${index === 0 ? "ranking-card-leader" : ""}`}>
        <div className="ranking-card-top"><span className="eyebrow">{r.rank === 1 ? "Liderato goleador" : `Puesto ${r.rank}`}</span>{r.team && <TeamCrest crest={r.team.crest} tla={r.team.tla} size={36} />}</div>
        <Link className="entity-link display text-xl font-bold" href={`/${slug}/${season}/jugadores?q=${encodeURIComponent(r.player)}&min=0`}>{r.player}<span className="block text-xs font-normal">Buscar ficha</span></Link><p className="mt-1 text-xs text-muted">{r.team?.shortName || r.team?.name || "Equipo no disponible"}</p>
        <div className="ranking-card-value"><strong className="score">{r.goals}</strong><span>goles</span></div>
        <p className="text-xs text-muted">{r.assists === null ? "Asistencias sin dato" : `${r.assists} asistencias`}, {r.playedMatches ?? "—"} partidos</p>
      </div>)}</div>
    <div className="tabla data-table-shell overflow-hidden rounded-panel border border-border bg-card">
      <TableToolbar query={query} onQuery={setQuery} searchLabel="Buscar goleador o equipo" order={order} onOrder={setOrder} options={historical ? [{value:"goals",label:"Más goles"}] : [{value:"goals",label:"Más goles"},{value:"assists",label:"Más asistencias"}]} count={visible.length} total={rows.length} />
      <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}><table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{c.player}</th>
            {columns.map(([k, label]) => (
              <SortHead key={k} label={label} sort={order === k ? "descending" : undefined} onSort={sortable(k) ? () => setOrder(k) : undefined} />
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => (
            <MovingRow key={r.playerId} club={clubStripeVars(clubColor("football", { id: r.team?.id, name: r.team?.name }))}>
              <WhoCell
                rank={r.rank} name={r.player} href={`/${slug}/${season}/jugadores?q=${encodeURIComponent(r.player)}&min=0`}
                badge={r.team && <TeamCrest crest={r.team.crest} tla={r.team.tla} size={34} />}
                note={<>
                  {r.position && <span>{positionLabel(r.position)}, </span>}
                  {r.team ? <Link href={teamHref(slug, season, r.team.id)} title={r.team.name}>{r.team.shortName || r.team.name}</Link> : es.scorers.missing}
                </>}
              />
              {columns.map(([k]) => (
                <FigureCell key={k} value={r[k]} max={max[k]} sorted={order === k}>{orDash(r[k])}</FigureCell>
              ))}
            </MovingRow>
          ))}
        </tbody>
      </table></div>
      {!visible.length && <p role="status" className="table-empty">No hay goleadores con esa búsqueda.</p>}
      <p className="table-footnote">Ranking original por goles; — indica que la fuente no aporta el dato.</p>
    </div>
    </section>
  );
}
