import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "@/components/Link";
import { ACTION_SECONDARY, EmptyState } from "@/components/EmptyState";
import { KpiCell, KpiStrip } from "@/components/KpiStrip";
import { LeagueHeader } from "@/components/LeagueHeader";
import { SeasonSpiral } from "@/components/fichas/SeasonSpiral";
import { SeasonTable } from "@/components/immersive/SeasonTable";
import { StandingsLegend } from "@/components/StandingsTable";
import { TeamCrest } from "@/components/TeamCrest";
import { formatSeason, pointsForWin } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { es } from "@/lib/es";
import { thousands } from "@/lib/es-format";
import { loadLeagueContext } from "@/lib/league-context";
import { lookOf } from "@/lib/league-look";
import { getFootballModelReport } from "@/lib/queries/football-models";
import { getSeasonResults } from "@/lib/queries/immersive";
import { getStandings } from "@/lib/queries/standings";
import { formatDecimalEs, resolveRoute } from "@/lib/route-params";
import { seasonOutlook } from "@/lib/season-outlook";
import { seasonChase } from "@/lib/season-table";
import { sectionHref } from "@/lib/sections";
import { summarize, type StandingRow } from "@/lib/standings";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ competition: string; season: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competition, season } = await params;
  const route = resolveRoute(competition, season);
  if (!route) return {};
  return {
    title: es.standings.pageTitle(route.competition.name, formatSeason(route.season)),
  };
}

function KpiTeam({ row }: { row: StandingRow }) {
  const name = row.shortName || row.team;
  return (
    <>
      <TeamCrest crest={row.crest} tla={row.tla} size={32} />
      <span className="min-w-0 truncate" title={row.team || name}>
        {name}
      </span>
    </>
  );
}

export default async function StandingsPage({ params }: Props) {
  const { competition: slug, season: rawSeason } = await params;
  const route = resolveRoute(slug, rawSeason);
  if (!route) notFound();
  if (slug !== route.competition.slug) {
    redirect(`/${route.competition.slug}/${route.season}`);
  }

  const sql = getSql();
  const [context, rows, data, report] = await Promise.all([
    loadLeagueContext(sql, slug, rawSeason),
    getStandings(sql, route.competition.code, route.season),
    getSeasonResults(sql, route.competition.code, route.season),
    getFootballModelReport(sql, route.competition.code, route.season),
  ]);

  const seasonLabel = formatSeason(context.season);
  const summary = summarize(rows);
  const winPoints = pointsForWin(route.competition.code, route.season);
  const chase = summary ? seasonChase(data.teams, data.results, winPoints) : [];
  const several = chase.some((t) => t.places.length > 1);

  return (
    <>
      <LeagueHeader
        context={context}
        section="clasificacion"
        subtitle={es.standings.subtitle(seasonLabel, summary?.matchesPlayed ?? 0)}
        count={summary ? { value: thousands(data.results.reduce((sum, r) => sum + r.hg + r.ag, 0)), label: "goles en liga" } : undefined}
        index={summary ? [
          { label: "Clasificación", href: "#clasificacion" },
          ...(several ? [{ label: "Puntos, partido a partido", href: "#puntos" }] : []),
          ...(chase.length > 1 ? [{ label: "La carrera de la temporada", href: "#carrera" }] : []),
        ] : []}
      />

      {summary ? (
        <>
          <SeasonTable
            slug={context.competition.slug}
            season={context.season}
            rows={rows}
            caption={es.standings.caption(context.competition.name, seasonLabel)}
            data={data}
            outlook={seasonOutlook(data.teams, data.results, report?.fixtures ?? [])}
            winPoints={winPoints}
          />
          <StandingsLegend showZones={rows.length >= 10 && context.season >= 2000} slug={context.competition.slug} season={context.season} total={rows.length} />
          <details className="studio-info"><summary>Resumen y criterios de clasificación</summary>
          <KpiStrip label={es.kpi.title}>
            <KpiCell
              label={es.kpi.leader}
              team={<KpiTeam row={summary.leader} />}
              value={`${summary.leader.points}`}
              unit={es.kpi.units.points}
              highlight
            />
            <KpiCell
              label={es.kpi.bestAttack}
              team={<KpiTeam row={summary.bestAttack} />}
              value={`${summary.bestAttack.goalsFor}`}
              unit={es.kpi.units.goals}
            />
            <KpiCell
              label={es.kpi.bestDefense}
              team={<KpiTeam row={summary.bestDefense} />}
              value={`${summary.bestDefense.goalsAgainst}`}
              unit={es.kpi.units.goalsAgainst}
            />
            <KpiCell
              label={es.kpi.goalsPerMatch}
              team={<span className="font-medium text-muted">{es.kpi.leagueAverage}</span>}
              value={formatDecimalEs(summary.goalsPerMatch)}
              unit={es.kpi.units.perMatch}
            />
          </KpiStrip>
          <p className="mb-4 text-xs text-muted">Clasificación calculada de la fase regular: {winPoints} puntos por victoria. No incorpora sanciones administrativas; los desempates usan diferencia de goles y goles a favor.</p>
          </details>
          {chase.length > 1 && (
            <section id="carrera" className="mk mk-dark mb-8">
              <h2>La carrera de la temporada</h2>
              <SeasonSpiral teams={chase} league={context.competition.name} word={lookOf(context.competition.slug).word} season={seasonLabel} colour={lookOf(context.competition.slug).lit} />
            </section>
          )}
        </>
      ) : (
        <EmptyState
          title={es.empty.noFinishedMatches}
          action={
            <Link
              href={sectionHref(context.competition.slug, context.season, "resultados")}
              className={ACTION_SECONDARY}
            >
              {es.empty.seeResults}
            </Link>
          }
        >
          <p>{es.empty.noFinishedMatchesHint}</p>
        </EmptyState>
      )}
    </>
  );
}
