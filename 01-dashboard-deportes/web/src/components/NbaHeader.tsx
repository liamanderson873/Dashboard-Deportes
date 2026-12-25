import Link from "@/components/Link";
import type { ReactNode } from "react";
import type { NbaData } from "@/lib/nba";
import { nbaSeason, nbaFormat } from "@/lib/nba";
import { HeroFigure, type HeroCount } from "./immersive/HeroParts";
import { SportScene } from "./SportScene";
import { nbaLogoSrc } from "@/lib/nba-logo";
import { NbaTeamLogo } from "./TeamCrest";
import type { NbaTeam } from "@/lib/nba";
import { lookOf, lookVars } from "@/lib/league-look";
import { NBA_AREAS, type Area } from "@/lib/navigation";
import { StandHeader } from "./StandHeader";
import { SiteBand } from "./SiteBand";
import { PageIndex, type IndexEntry } from "./PageIndex";
import { PageTrail } from "./PageTrail";
import { PrimaryNav } from "./PrimaryNav";

export type NbaSection = Exclude<Area["id"], "estadisticas">;
export function NbaHeader({
  data,
  active,
  title,
  subtitle,
  team,
  actions,
  count,
  index = [],
}: {
  data: NbaData;
  active: NbaSection;
  title: string;
  subtitle?: string;
  team?: NbaTeam;
  actions?: ReactNode;
  count?: HeroCount;
  index?: IndexEntry[];
}) {
  const base = `/nba/${data.season}`, look = lookVars(lookOf("nba")), area = NBA_AREAS.find((a) => a.id === active)!;
  const line = subtitle ?? `Temporada ${nbaSeason(data.season)}${team ? `, Conferencia ${team.conference}` : ""}`;
  const controls = <>
    <div className="text-fg">{actions}</div>
    <nav aria-label="Temporadas NBA" className="relative flex max-w-full shrink-0 flex-wrap gap-2">
      {(data.seasons.length ? data.seasons : [data.season]).map((year) => (
        <Link key={year} href={`/nba/${year}${area.path}`} aria-current={year === data.season ? "page" : undefined}
          className="mono inline-flex min-h-11 items-center rounded-control border border-border bg-card px-3 text-sm font-semibold text-accent">
          {nbaSeason(year)}
        </Link>
      ))}
    </nav>
  </>;
  const side = (id: number) => {
    const abbreviation = data.teams.find((t) => t.id === id)?.abbreviation ?? "NBA";
    return { name: abbreviation, crest: nbaLogoSrc(id), tla: abbreviation };
  };
  const results = data.games.filter((g) => g.homePts !== null && g.awayPts !== null).slice(-16).reverse().map((g) => ({
    href: `${base}/partido/${g.id}`, sides: [side(g.homeId), side(g.awayId)], score: [g.homePts!, g.awayPts!],
  }));
  return (
    <>
      <style>{`:root{--league:${lookOf("nba").lit}}`}</style>
      <SiteBand sport="nba" style={look}>
        <span className="mono inline-flex min-h-11 items-center text-xs text-on-ink-muted">
          NBA {nbaSeason(data.season)}, datos de NBA Stats
        </span>
      </SiteBand>
      {team ? <header id="contenido" className="sport-hero nba-hero on-ink flex scroll-mt-28 flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <SportScene sport="nba" />
        <div className="relative flex min-w-0 items-center gap-4">
          <NbaTeamLogo id={team.id} abbreviation={team.abbreviation} size={48} />
          <div className="min-w-0">
            <h1 className="display break-words text-[2.25rem] text-fg md:text-[2.75rem] lg:text-5xl">{title}</h1>
            <p className="num mt-2 text-[0.9375rem] text-muted">{line}</p>
          </div>
        </div>
        <div className="relative flex shrink-0 flex-wrap items-center gap-3">{count && <HeroFigure count={count} />}{controls}</div>
      </header> : <StandHeader slug="nba" title={title} subtitle={line} count={count} controls={controls} base={base} results={results} />}
      <PageTrail
        base={base}
        sport="NBA"
        league={`NBA ${nbaSeason(data.season)}`}
        title={title}
        section={area.label}
        sectionPath={area.path}
      />
      <PrimaryNav
        areas={NBA_AREAS}
        base={base}
        current={active}
        label="Secciones NBA"
        sport="nba"
        style={look}
        place={{ slug: "nba", name: "NBA", detail: `Temporada ${nbaSeason(data.season)}` }}
      />
      <PageIndex sections={index} />
    </>
  );
}
export function NbaCoverage({ data }: { data: NbaData }) {
  const finished = data.finishedCount ?? data.games.filter((g) => g.status === "finished").length;
  const source = data.sources.find((s) => s.dataset === "schedules");
  return (
    <details className="mb-6 rounded-panel border border-border bg-card px-4 py-3 text-sm text-muted">
      <summary className="min-h-11 cursor-pointer">
        Datos de <strong className="text-accent">NBA Stats</strong> vía
        SportsDataverse: {nbaFormat(finished, 0)} partidos terminados y{" "}
        {nbaFormat(data.shotCount, 0)} tiros.
        {source && (
          <span className="mt-1 block text-xs">
            Calendario descargado el{" "}
            {new Date(source.fetched).toLocaleDateString("es-ES", {
              timeZone: "Europe/Madrid",
            })}
            , sin directo.
          </span>
        )}
      </summary>
      <p className="mt-3 leading-relaxed">
        Datos descargados y normalizados de un archivo público de NBA Stats.
        Última descarga:{" "}
        {source
          ? new Date(source.fetched).toLocaleString("es-ES", {
              timeZone: "Europe/Madrid",
            })
          : "—"}
        . Los calendarios muestran fechas NBA; no disponemos de hora de inicio.
        Los datos ausentes se muestran como —. Hay registros individuales en{" "}
        {data.playerGameCount} de los {finished} encuentros terminados.
      </p>
      <p className="mt-2 text-xs">
        Archivo de hoopR.nba.stats / SportsDataverse, CC BY 4.0. Transformación
        y modelos de Marcador. La actualización requiere una nueva importación;
        no es un servicio en directo.
      </p>
    </details>
  );
}
