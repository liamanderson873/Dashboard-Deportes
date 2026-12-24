"use client";

import { useState } from "react";
import {
  metricValue,
  type Aggregate,
  type Metric,
  type MetricMode,
  isPlayerPercentage,
  type PlayerData,
} from "@/lib/player-analytics";
import { pe, fmt, positionLabel } from "@/lib/players-es";
import { clubColor, clubStripeVars } from "@/lib/club-colors";
import { FootballTeamLogo } from "./TeamCrest";
import { button } from "./PlayerShared";
import { FigureCell, MovingRow, SortHead, WhoCell } from "./table-cells";
import { columnMax } from "@/lib/column-max";

/** Colour of the first club of the row that the colour table knows. */
function rowColor(r: Aggregate, teams: PlayerData["teams"]): string | null {
  for (const id of new Set([...r.teamIds, ...r.player.teamIds])) {
    const team = teams.find((t) => t.id === id);
    const color =
      team && clubColor("football", { id: team.localId, name: team.name });
    if (color) return color;
  }
  return null;
}

export function PlayerTable({
  rows,
  base,
  teams,
  per90,
  starred,
  onStar,
  extraMetric,
  sort,
  onSort,
}: {
  rows: Aggregate[];
  base: string;
  teams: PlayerData["teams"];
  per90: boolean | MetricMode;
  starred: number[];
  onStar: (id: number) => void;
  extraMetric?: Metric;
  /** Column the rows are ordered by (always highest first); omit when unordered. */
  sort?: Metric | "minutes";
  onSort?: (key: Metric | "minutes") => void;
}) {
  const [limit, setLimit] = useState(50);
  const defaultColumns: Metric[] = [
    "goals",
    "assists",
    "shots",
    "xg",
    "keyPasses",
    "yellow",
  ];
  const columns =
    extraMetric && !defaultColumns.includes(extraMetric)
      ? [...defaultColumns, extraMetric]
      : defaultColumns;
  const shown = rows.slice(0, limit);
  // Measured over the whole list, so the colours do not change when more rows are shown.
  const max = Object.fromEntries(columns.map((k) => [k, columnMax(rows.map((r) => metricValue(r, k, per90)))]));
  // Equal figures share the place, as in the rankings.
  const figure = (r: Aggregate) => (sort === "minutes" || !sort ? r.minutes : metricValue(r, sort, per90));
  const place = (i: number) => (sort ? rows.findIndex((r) => figure(r) === figure(rows[i])) + 1 : undefined);
  const mostMinutes = columnMax(rows.map((r) => r.minutes));
  const clubs = (r: Aggregate) => [...new Set([...r.teamIds, ...r.player.teamIds])].flatMap((id) => teams.find((t) => t.id === id) ?? []);
  const head = (key: Metric | "minutes", label: string) => (
    <SortHead key={key} label={label} sort={sort === key ? "descending" : undefined} onSort={onSort && (() => onSort(key))} />
  );
  return (
    <div className="tabla data-table-shell player-data-table rounded-panel border border-border bg-card">
      <div className="table-scroll" role="region" aria-label={pe.title} tabIndex={0}>
      <table>
        <caption className="sr-only">{pe.title}</caption>
        <thead>
          <tr>
            <th scope="col">{pe.player}</th>
            {columns.map((k) => head(k, pe.metrics[k]))}
            {head("minutes", pe.minutes)}
            <th scope="col">{pe.star}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => {
            const own = clubs(r), followed = starred.includes(r.player.id);
            return (
              <MovingRow key={r.player.id} club={clubStripeVars(rowColor(r, teams))}>
                <WhoCell
                  rank={place(i)} name={r.player.name} href={`${base}/jugador/${r.player.id}`}
                  badge={own[0] && <FootballTeamLogo id={own[0].localId} name={own[0].name} size={34} />}
                  note={<><span>{positionLabel(r.player.position)}, </span>{own.map((t) => t.name).join(" y ") || pe.missing}</>}
                />
                {columns.map((k) => {
                  const value = metricValue(r, k, per90);
                  return (
                    <FigureCell key={k} value={value} max={max[k]} sorted={sort === k} warn={k === "yellow"} title={`${r.coveredMatches[k]}/${r.matches} ${pe.observed}`}>
                      {fmt(value)}{isPlayerPercentage(k) ? " %" : ""}
                    </FigureCell>
                  );
                })}
                <FigureCell value={r.minutes} max={mostMinutes} sorted={sort === "minutes"}>{fmt(r.minutes, 0)}</FigureCell>
                <td className="tabla-star">
                  <button className={button} aria-label={`${followed ? pe.unstar : pe.star} ${r.player.name}`} aria-pressed={followed} onClick={() => onStar(r.player.id)}>
                    {followed ? "★" : "☆"}
                  </button>
                </td>
              </MovingRow>
            );
          })}
        </tbody>
      </table>
      </div>
      {!rows.length && (
        <p role="status" className="p-5 text-muted">
          {pe.noResults}
        </p>
      )}
      {rows.length > limit && (
        <button
          type="button"
          className={`${button} m-3`}
          onClick={() => setLimit((n) => n + 50)}
        >
          Mostrar más jugadores ({rows.length - limit} restantes)
        </button>
      )}
    </div>
  );
}
