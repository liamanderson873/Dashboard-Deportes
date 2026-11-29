"use client";

import { useState } from "react";
import { TableToolbar, foldTableName } from "./TableToolbar";
import Link from "next/link";
import { es } from "@/lib/es";
import { clubColor, clubVars } from "@/lib/club-colors";
import { teamHref } from "@/lib/sections";
import { zoneFor, type StandingRow } from "@/lib/standings";
import { FormDots } from "./FormDots";
import { PointsBar } from "./PointsBar";
import { TeamCrest } from "./TeamCrest";

// 3px mark on the left edge of the position cell (inset shadow, so it does not
// shift the column).
const ZONE_MARK = {
  top: "shadow-[inset_3px_0_0_var(--accent)]",
  bottom: "shadow-[inset_3px_0_0_var(--zone-bottom)]",
} as const;

const TH = "text-[0.75rem] font-semibold text-muted";
const LG = "hidden lg:block";
const MD = "hidden md:block";

const c = es.standings.columns;
const t = es.standings.columnTitles;

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function Abbr({ title, children }: { title: string; children: string }) {
  return (
    <abbr title={title} className="no-underline">
      {children}
    </abbr>
  );
}

export function StandingsTable({
  slug,
  season,
  rows,
  caption = es.standings.defaultCaption,
}: {
  slug: string;
  season: number;
  rows: StandingRow[];
  caption?: string;
}) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("position");
  const visible = rows.filter(r => foldTableName(`${r.team} ${r.shortName}`).includes(foldTableName(query))).toSorted((a, b) => order === "position" ? a.position - b.position : b[order as "goalsFor" | "goalDifference" | "points"] - a[order as "goalsFor" | "goalDifference" | "points"] || a.position - b.position);
  const max = rows.reduce((m, r) => Math.max(m, r.points), 0);
  const head = (cls: string, text: string, title?: string) => (
    <div role="columnheader" className={`${TH} ${cls}`}>
      {title ? <Abbr title={title}>{text}</Abbr> : text}
    </div>
  );
  return (
    <div className="data-table-shell standings-table rounded-panel">
      <TableToolbar query={query} onQuery={setQuery} searchLabel="Buscar equipo" order={order} onOrder={setOrder} options={[{value:"position",label:"Posición en liga"},{value:"goalsFor",label:"Más goles a favor"},{value:"goalDifference",label:"Diferencia de goles"},{value:"points",label:"Más puntos"}]} count={visible.length} total={rows.length} />
      <div role="table" aria-label={caption} className="mt-3">
        <div role="rowgroup">
          <div role="row" className="standings-grid standings-head">
            {head("text-right", c.position, t.position)}
            {head("text-left", c.team)}
            {head("text-right", c.played, t.played)}
            {head(`${LG} text-right`, c.won, t.won)}
            {head(`${LG} text-right`, c.drawn, t.drawn)}
            {head(`${LG} text-right`, c.lost, t.lost)}
            {head(`${LG} text-right`, c.goalsFor, t.goalsFor)}
            {head(`${LG} text-right`, c.goalsAgainst, t.goalsAgainst)}
            {head(`${MD} text-right`, c.goalDifference, t.goalDifference)}
            {head(`${MD} text-left`, c.form, t.form)}
            {head("text-right", c.points)}
          </div>
        </div>
        <div role="rowgroup" className="flex flex-col gap-1.5">
          {visible.map((r) => {
            const zone = zoneFor(r.position, rows.length);
            const name = r.shortName || r.team;
            // The club vars live on a plain wrapper so the white scope of
            // .rotulo can still derive --accent from --club-ink.
            return (
              <div
                key={r.teamId}
                style={clubVars(clubColor("football", { id: r.teamId, name: r.team }))}
              >
                <div
                  role="row"
                  data-zone={zone ?? undefined}
                  className="rotulo standings-grid standings-row"
                >
                  <div
                    role="cell"
                    className={`num text-right font-medium text-muted ${zone ? ZONE_MARK[zone] : ""}`}
                  >
                    {r.position}
                    {zone ? (
                      <span className="sr-only">
                        {" "}
                        ({es.standings.zones[zone]})
                      </span>
                    ) : null}
                  </div>
                  <div role="cell" className="row-link-cell min-w-0">
                    <Link
                      href={teamHref(slug, season, r.teamId)}
                      title={r.team || name}
                    >
                      <span className="flex min-w-0 items-center gap-2.5 font-semibold text-fg">
                        <TeamCrest crest={r.crest} tla={r.tla} size={28} />
                        <span className="truncate">{name}</span>
                      </span>
                    </Link>
                  </div>
                  <div role="cell" className="num text-right text-muted">{r.played}</div>
                  <div role="cell" className={`${LG} num text-right text-muted`}>{r.won}</div>
                  <div role="cell" className={`${LG} num text-right text-muted`}>{r.drawn}</div>
                  <div role="cell" className={`${LG} num text-right text-muted`}>{r.lost}</div>
                  <div role="cell" className={`${LG} num text-right text-muted`}>{r.goalsFor}</div>
                  <div role="cell" className={`${LG} num text-right text-muted`}>{r.goalsAgainst}</div>
                  <div role="cell" className={`${MD} num text-right font-medium text-fg`}>
                    {signed(r.goalDifference)}
                  </div>
                  <div role="cell" className={MD}>
                    <FormDots form={r.form} />
                  </div>
                  <div role="cell">
                    <PointsBar points={r.points} max={max} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {!visible.length && <p role="status" className="table-empty">No hay equipos con ese nombre.</p>}
      <p className="table-footnote">La posición corresponde a la clasificación de liga, aunque cambies el orden.</p>
    </div>
  );
}

/** Explains the zone marks with text (not colour alone) and the form chips. */
export function StandingsLegend({ showZones }: { showZones: boolean }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.8125rem] text-muted">
      <span className="sr-only">{es.standings.legendTitle}: </span>
      {showZones ? (
        <>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3.5 w-[3px] rounded-[1px] bg-accent"
            />
            {es.standings.legendTop}
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3.5 w-[3px] rounded-[1px] bg-zone-bottom"
            />
            {es.standings.legendBottom}
          </span>
        </>
      ) : null}
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="inline-flex">
          <FormDots form={["W", "D", "L"]} />
        </span>
        {es.standings.legendForm}
      </span>
    </div>
  );
}
