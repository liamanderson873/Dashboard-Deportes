"use client";

import { useState } from "react";
import { TableToolbar, foldTableName } from "./TableToolbar";
import Link from "next/link";
import { es } from "@/lib/es";
import type { ScorerRow } from "@/lib/queries/scorers";
import { teamHref } from "@/lib/sections";
import { positionLabel } from "@/lib/translate";
import { TeamCrest } from "./TeamCrest";
import { clubColor, clubStripeVars } from "@/lib/club-colors";

const TH =
  "h-9 px-2 text-xs font-semibold first:pl-4 last:pr-4";
const TD = "px-2 py-2 first:pl-4 last:pr-4";
const MD = "hidden md:table-cell";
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
  const max = rows.reduce((m, r) => Math.max(m, r.goals), 0);
  return (
    <section className="scorers-experience">
      <div className="ranking-podium" aria-label="Líderes goleadores de la liga">{rows.slice(0,3).map((r, index) => <div key={r.playerId} style={clubStripeVars(clubColor("football", { id: r.team?.id, name: r.team?.name }))} className={`ranking-card ${index === 0 ? "ranking-card-leader" : ""}`}>
        <div className="ranking-card-top"><span className="eyebrow">{r.rank === 1 ? "Liderato goleador" : `Puesto ${r.rank}`}</span>{r.team && <TeamCrest crest={r.team.crest} tla={r.team.tla} size={36} />}</div>
        <Link className="entity-link display text-xl font-bold" href={`/${slug}/${season}/jugadores?q=${encodeURIComponent(r.player)}&min=0`}>{r.player}<span className="block text-xs font-normal">Buscar ficha</span></Link><p className="mt-1 text-xs text-muted">{r.team?.shortName || r.team?.name || "Equipo no disponible"}</p>
        <div className="ranking-card-value"><strong className="score">{r.goals}</strong><span>goles</span></div>
        <p className="text-xs text-muted">{r.assists === null ? "Asistencias sin dato" : `${r.assists} asistencias`}, {r.playedMatches ?? "—"} partidos</p>
      </div>)}</div>
    <div className="data-table-shell overflow-hidden rounded-panel border border-border bg-card">
      <TableToolbar query={query} onQuery={setQuery} searchLabel="Buscar goleador o equipo" order={order} onOrder={setOrder} options={historical ? [{value:"goals",label:"Más goles"}] : [{value:"goals",label:"Más goles"},{value:"assists",label:"Más asistencias"}]} count={visible.length} total={rows.length} />
      <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}><table className="w-full table-fixed border-collapse text-[0.875rem] md:table-auto">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${TH} w-11 text-right md:w-14`}>
              {c.rank}
            </th>
            <th scope="col" className={`${TH} w-[40%] text-left md:w-auto`}>
              {c.player}
            </th>
            <th scope="col" className={`${TH} text-left`}>
              {c.team}
            </th>
            <th scope="col" className={`${TH} ${MD} text-right`}>
              {c.played}
            </th>
            <th scope="col" aria-sort={order === "goals" ? "descending" : undefined} className={`${TH} w-14 text-right md:w-48`}>
              {c.goals}
            </th>
            <th scope="col" aria-sort={order === "assists" ? "descending" : undefined} className={`${TH} ${MD} text-right`}>
              {c.assists}
            </th>
            <th scope="col" className={`${TH} ${MD} text-right`}>
              {c.penalties}
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => {
            const pct = max > 0 ? (r.goals / max) * 100 : 0;
            const top = r.rank <= 3;
            return (
              <tr
                key={r.playerId}
                style={clubStripeVars(clubColor("football", { id: r.team?.id, name: r.team?.name }))}
                className="border-t border-border"
              >
                <td
                  className={`${TD} text-right ${
                    top
                      ? "score text-[1.375rem] text-accent"
                      : "num font-medium text-muted"
                  }`}
                >
                  {r.rank}
                </td>
                <td className={`${TD} min-w-0`}>
                  <Link className="entity-link block truncate font-semibold text-fg" href={`/${slug}/${season}/jugadores?q=${encodeURIComponent(r.player)}&min=0`}>{r.player}<span className="block text-xs font-normal">Buscar ficha</span></Link>
                  {r.position ? (
                    <span className="block truncate text-xs text-subtle">
                      {positionLabel(r.position)}
                    </span>
                  ) : null}
                </td>
                <td className={`${TD} min-w-0`}>
                  {r.team ? (
                    <span className="flex min-w-0 items-center gap-2.5">
                      <TeamCrest
                        crest={r.team.crest}
                        tla={r.team.tla}
                        size={28}
                      />
                      <Link
                        href={teamHref(slug, season, r.team.id)}
                        title={r.team.name}
                        className="inline-flex min-h-6 min-w-0 items-center hover:underline hover:underline-offset-2"
                      >
                        <span className="truncate">
                          {r.team.shortName || r.team.name}
                        </span>
                      </Link>
                    </span>
                  ) : (
                    <span className="text-subtle">{es.scorers.missing}</span>
                  )}
                </td>
                <td className={`${TD} ${MD} num text-right text-muted`}>
                  {orDash(r.playedMatches)}
                </td>
                <td className={`${TD} ${order === "goals" ? "is-sorted" : ""}`}>
                  <span className="flex items-center justify-end gap-3">
                    <span
                      aria-hidden="true"
                      className="hidden h-1.5 flex-1 overflow-hidden rounded-[2px] bg-border md:block"
                    >
                      <span
                        className={`block h-full rounded-[2px] ${top ? "bg-accent" : "bg-accent/55"}`}
                        style={{
                          width: `${Math.round(pct * 100) / 100}%`,
                          minWidth: r.goals > 0 ? 3 : 0,
                        }}
                      />
                    </span>
                    <span className="score w-8 text-right text-[1.5rem] text-fg">
                      {r.goals}
                    </span>
                  </span>
                </td>
                <td className={`${TD} ${MD} num text-right ${order === "assists" ? "is-sorted" : "text-muted"}`}>
                  {orDash(r.assists)}
                </td>
                <td className={`${TD} ${MD} num text-right text-muted`}>
                  {orDash(r.penalties)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
      {!visible.length && <p role="status" className="table-empty">No hay goleadores con esa búsqueda.</p>}
      <p className="table-footnote">Ranking original por goles; — indica que la fuente no aporta el dato.</p>
    </div>
    </section>
  );
}
