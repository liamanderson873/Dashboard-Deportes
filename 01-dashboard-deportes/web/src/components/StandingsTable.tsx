"use client";

import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { motion as m } from "motion/react";
import { TableToolbar, foldTableName } from "./TableToolbar";
import Link from "@/components/Link";
import { es } from "@/lib/es";
import { vars } from "@/lib/css-vars";
import { clubColor, clubVars } from "@/lib/club-colors";
import { teamHref } from "@/lib/sections";
import type { StandingRow } from "@/lib/standings";
import { footballZoneFor } from "@/lib/football-zones";
import { FootballZonesLegend } from "./FootballZonesLegend";
import { FormDots } from "./FormDots";
import { PointsBar } from "./PointsBar";
import { TeamCrest } from "./TeamCrest";

const TH = "text-xs font-semibold text-muted";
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

/** Season replay around the table: who is selected, how each team moved and what to add to its summary. */
export type LiveStandings = {
  moves?: ReadonlyMap<number, number>;
  motion: boolean;
  selected: number;
  onSelect: (id: number) => void;
  extra: (row: StandingRow) => ReactNode;
};

export function StandingsTable({
  slug,
  season,
  rows,
  caption = es.standings.defaultCaption,
  live,
}: {
  slug: string;
  season: number;
  rows: StandingRow[];
  caption?: string;
  live?: LiveStandings;
}) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("position");
  const [own, setOwn] = useState<number>();
  const selected = live?.selected ?? own;
  const setSelected = live?.onSelect ?? setOwn;
  const key = "standings:" + slug + ":" + season;
  useEffect(() => {
    try {
      const previous = JSON.parse(sessionStorage.getItem(key) || "null");
      if (previous) {
        let frame = requestAnimationFrame(() => {
          setQuery(previous.query);
          setOrder(previous.order);
          setSelected(previous.id);
          try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
          frame = requestAnimationFrame(() => {
            document.getElementById("club-link-" + previous.id)?.focus({ preventScroll: true });
          });
        });
        return () => cancelAnimationFrame(frame);
      }
    } catch { /* Storage is optional. */ }
  }, [key, setSelected]);
  function remember(id:number) {
    try {sessionStorage.setItem(key,JSON.stringify({query,order,id}));} catch { /* Private browsing. */ }
  }
  function choose(id: number) {
    setSelected(id);
    // On small screens the summary is below the table.
    if (window.innerWidth < 1100) document.getElementById("club-summary")?.focus();
  }
  const visible = rows.filter(r => foldTableName(`${r.team} ${r.shortName}`).includes(foldTableName(query))).toSorted((a, b) => order === "position" ? a.position - b.position : b[order as "goalsFor" | "goalDifference" | "points"] - a[order as "goalsFor" | "goalDifference" | "points"] || a.position - b.position);
  const current = visible.find(r=>r.teamId===selected) ?? visible[0];
  const max = rows.reduce((m, r) => Math.max(m, r.points), 0);
  const head = (cls: string, text: string, title?: string) => (
    <div role="columnheader" className={`${TH} ${cls}`}>
      {title ? <Abbr title={title}>{text}</Abbr> : text}
    </div>
  );
  return (
    <div className="studio-density data-table-shell standings-table rounded-panel" style={vars({ "--rows": rows.length })}>
      <TableToolbar query={query} onQuery={setQuery} searchLabel="Buscar equipo" order={order} onOrder={setOrder} options={[{value:"position",label:"Posición en liga"},{value:"goalsFor",label:"Más goles a favor"},{value:"goalDifference",label:"Diferencia de goles"},{value:"points",label:"Más puntos"}]} count={visible.length} total={rows.length} />
      <p className="table-hint"><b>Pulsa una fila</b> y su resumen sale <span className="table-hint-side">a la derecha</span><span className="table-hint-below">debajo de la tabla</span>. Pulsa el nombre para abrir la ficha.</p>
      <div className="studio-grid league-grid">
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
            const zone = footballZoneFor(r.position, rows.length, slug, season);
            const name = r.shortName || r.team;
            const move = live?.moves?.get(r.teamId) ?? 0;
            // The club vars live on a plain wrapper so the white scope of
            // .rotulo can still derive --accent from --club-ink.
            return (
              <m.div
                key={r.teamId}
                layout={live?.motion ? "position" : false}
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
                style={clubVars(clubColor("football", { id: r.teamId, name: r.team }))}
              >
                <div
                  role="row"
                  data-selected={current?.teamId===r.teamId}
                  data-zone={zone?.key}
                  onClick={(e: MouseEvent<HTMLElement>) => { if (!(e.target as Element).closest("a, button")) choose(r.teamId); }}
                  className="rotulo standings-grid standings-row"
                >
                  <div
                    role="cell"
                    className="num text-right font-medium text-muted"
                  >
                    <span className={zone ? "football-zone-position" : undefined}
                      style={zone ? {"--football-zone-color":zone.color} as CSSProperties : undefined}
                      title={zone?.label}>
                      {r.position}
                      {zone && <span className="sr-only"> ({zone.label})</span>}
                    </span>
                    {move !== 0 && <i className="mk-move" data-sign={move > 0} role="img" aria-label={move > 0 ? "sube" : "baja"} />}
                  </div>
                  <div role="cell" className="row-link-cell min-w-0">
                    <Link
                      id={"club-link-"+r.teamId} onClick={()=>remember(r.teamId)}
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
                    <button className="peek" aria-label={r.points+" puntos. Resumen de "+name} aria-pressed={current?.teamId===r.teamId}
                      onClick={() => choose(r.teamId)}>
                      <PointsBar points={r.points} max={max} />
                    </button>
                  </div>
                </div>
              </m.div>
            );
          })}
        </div>
      </div>
      {current && <section id="club-summary" tabIndex={-1} aria-live="polite" className="studio-card club-summary"
        style={clubVars(clubColor("football", { id: current.teamId, name: current.team }))}>
        <m.div key={current.teamId} initial={live?.motion ? { opacity: 0, x: -14 } : false} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22 }}>
        <h2 className="display flex items-center gap-3 text-2xl"><TeamCrest crest={current.crest} tla={current.tla} size={40}/>{current.shortName || current.team}</h2>
        <div className="studio-numbers">{[["Victorias",current.won],["Empates",current.drawn],["Derrotas",current.lost]].map(([k,v])=><div key={k}>{k}<strong className="score">{v}</strong></div>)}</div>
        <h3 className="display text-xl">Últimos partidos</h3>
        {current.recent?.map(({opponent,gf,ga},i)=>{
          const rival=rows.find(t=>t.teamId===opponent);
          return rival && <div key={i} className="studio-match"><TeamCrest crest={rival.crest} tla={rival.tla} size={24}/><span>{rival.shortName||rival.team}</span><b>{gf} – {ga}</b></div>
        })}
        {live?.extra(current)}
        <p className="text-xs text-muted">Goles de {current.shortName||current.team} primero.</p>
        <Link className="studio-action" onClick={()=>remember(current.teamId)} href={teamHref(slug,season,current.teamId)}>Ver ficha del equipo</Link>
        <Link className="studio-action secondary" href={`/${slug}/${season}/modelos?equipo=${current.teamId}`}>Ver proyección</Link>
        <button className="peek-return" onClick={()=>document.getElementById("club-link-"+current.teamId)?.focus()}>Volver a la tabla</button>
        </m.div>
      </section>}
      </div>
      {!visible.length && <p role="status" className="table-empty">No hay equipos con ese nombre.</p>}
      <p className="table-footnote">La posición corresponde a la clasificación de liga, aunque cambies el orden.</p>
    </div>
  );
}

/** Explains the zone marks with text (not colour alone) and the form chips. */
export function StandingsLegend({ showZones, slug, season, total }: { showZones: boolean; slug?: string; season?: number; total?: number }) {
  const size=total ?? (slug === "sd" ? 22 : slug === "bl1" || slug === "fl1" ? 18 : 20);
  return (
    <div className="mt-4 space-y-3">
      {showZones && <FootballZonesLegend slug={slug ?? ""} season={season} total={size} />}
      <span className="inline-flex items-center gap-2 text-[0.8125rem] text-muted">
        <span aria-hidden="true" className="inline-flex"><FormDots form={["W", "D", "L"]} /></span>
        {es.standings.legendForm}
      </span>
    </div>
  );
}
