import { LeagueHeader } from "@/components/LeagueHeader";
import { FootballModels } from "@/components/FootballModels";
import { FootballDataStatus } from "@/components/FootballDataStatus";
import { getSql } from "@/lib/db";
import { loadLeagueContext } from "@/lib/league-context";
import { footballZones } from "@/lib/football-zones";
import { seasonOutlook } from "@/lib/season-outlook";
import { getSeasonResults } from "@/lib/queries/immersive";
import { getFootballModelReport, getFootballForecastHistory, getFootballForecastStatus } from "@/lib/queries/football-models";

export const dynamic = "force-dynamic";

export default async function FootballModelsPage({ params, searchParams }: { searchParams?: Promise<{equipo?:string;ver?:string}>; params: Promise<{ competition: string; season: string }> }) {
  const { competition, season } = await params, search = await searchParams;
  const sql = getSql();
  const context = await loadLeagueContext(sql, competition, season);
  const [report, history, status, played] = await Promise.all([getFootballModelReport(sql, context.competition.code, context.season), getFootballForecastHistory(sql, context.competition.code, context.season), getFootballForecastStatus(sql, context.competition.code, context.season), getSeasonResults(sql, context.competition.code, context.season)]);
  const outlook = report && seasonOutlook(played.teams, played.results, report.fixtures);
  const relegation = footballZones(context.competition.slug, context.season, played.teams.length).find((z) => z.key === "rel") ?? null;
  return <>
    <LeagueHeader context={context} section="modelos" title="Laboratorio de fútbol" subtitle="Remates, calidad de tiro y probabilidades de la temporada, con evaluación temporal." />

    {report ? <FootballModels key={new Date().toISOString()} initialView={search?.ver} outlook={outlook} relegation={relegation && { from: relegation.from, to: relegation.to }} focusTeam={Number(search?.equipo)||undefined} history={history} report={report} segunda={context.competition.code === "SD"} base={`/${context.competition.slug}/${context.season}`} /> : <div className="rounded-panel border border-border bg-card p-6"><h2 className="text-xl font-bold">Sin informe publicado para esta temporada</h2><p className="mt-3 text-muted">El archivo histórico está disponible para consultar. Las predicciones se muestran cuando existe un modelo entrenado y evaluado; no se generan probabilidades de ejemplo.</p></div>}
    <FootballDataStatus status={status} />
  </>;
}
