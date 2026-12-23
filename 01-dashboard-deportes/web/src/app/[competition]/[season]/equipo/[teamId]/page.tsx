import Link from "next/link";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { FormDots } from "@/components/FormDots";
import { KpiCell, KpiStrip } from "@/components/KpiStrip";
import { LeagueHeader } from "@/components/LeagueHeader";
import { LineChart } from "@/components/LineChart";
import { PanelSection } from "@/components/PanelSection";
import { SplitRecord } from "@/components/SplitRecord";
import { SquadList } from "@/components/SquadList";
import { StatGrid } from "@/components/StatGrid";
import { TeamHeader } from "@/components/TeamHeader";
import { TeamMatchList } from "@/components/TeamMatchList";
import { TeamFollow, TeamPlayerStats } from "@/components/PlayerWorkbench";
import {
  getPlayerData,
  getProviderTeamId,
  getEnrichedMatchLinks,
} from "@/lib/queries/players";
import {
  TeamSeasonsTable,
  type TeamSeasonRow,
} from "@/components/TeamSeasonsTable";
import type { Series } from "@/lib/chart";
import { clubProfileVars } from "@/lib/club-colors";
import { formatSeason, pointsForWin } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { es } from "@/lib/es";
import { loadLeagueContext } from "@/lib/league-context";
import { getStandings } from "@/lib/queries/standings";
import {
  getAdvancedStats,
  getBsdAdvancedStats,
  getSquad,
  getTeamMatches,
  getTeamProfile,
  getTeamSeasons,
  getTeamSeasonSummaries,
} from "@/lib/queries/team";
import { formatDecimalEs, resolveRoute } from "@/lib/route-params";
import { teamHref } from "@/lib/sections";
import type { Result } from "@/lib/standings";
import {
  parseTeamId,
  pointsProgression,
  splitRecord,
  toTeamMatches,
} from "@/lib/team";

export const dynamic = "force-dynamic";

// One profile query per request, shared by generateMetadata and the page.
const loadProfile = cache(getTeamProfile);

type Props = {
  params: Promise<{ competition: string; season: string; teamId: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { competition, season, teamId } = await params;
  const route = resolveRoute(competition, season);
  const id = parseTeamId(teamId);
  if (!route || id === null) return {};
  const profile = await loadProfile(getSql(), id);
  if (!profile) return {};
  return {
    title: es.team.pageTitle(
      profile.name,
      route.competition.name,
      formatSeason(route.season),
    ),
  };
}

function stat(label: string, value: number | null) {
  return value === null
    ? { label, value: es.team.unavailable, unavailable: true }
    : { label, value: formatDecimalEs(value) };
}

export default async function TeamPage({ params }: Props) {
  const {
    competition: slug,
    season: rawSeason,
    teamId: rawTeamId,
  } = await params;
  const route = resolveRoute(slug, rawSeason);
  const teamId = parseTeamId(rawTeamId);
  if (!route || teamId === null) notFound();
  if (slug !== route.competition.slug) {
    redirect(teamHref(route.competition.slug, route.season, teamId));
  }

  const sql = getSql();
  const { code } = route.competition;
  const [context, profile, teamSeasons, rawMatches, standings, squad, legacyStats] =
    await Promise.all([
      loadLeagueContext(sql, slug, rawSeason),
      loadProfile(sql, teamId),
      getTeamSeasons(sql, code, teamId),
      getTeamMatches(sql, code, route.season, teamId),
      getStandings(sql, code, route.season),
      getSquad(sql, route.season, teamId),
      getAdvancedStats(sql, code, route.season, teamId),
    ]);
  if (!profile || rawMatches.length === 0) notFound();

  const matches = toTeamMatches(rawMatches, teamId);
  const leagueMatches = matches.filter(t => !t.match.stage || ["regular-season", "league-phase"].includes(t.match.stage));
  const winPoints = pointsForWin(code, route.season);
  const total = splitRecord(leagueMatches, "all", winPoints);
  const home = splitRecord(leagueMatches, "home", winPoints);
  const away = splitRecord(leagueMatches, "away", winPoints);
  const form: Result[] = leagueMatches
    .map((t) => t.result)
    .filter((r): r is Result => r !== null)
    .slice(-5);
  const position = standings.find((r) => r.teamId === teamId)?.position ?? null;
  const season = formatSeason(context.season);
  const detailLinks = await getEnrichedMatchLinks(sql, code, route.season);
  const providerTeamId = await getProviderTeamId(sql, teamId);
  const useBsdStats=legacyStats.matchesWithStats===0&&providerTeamId!==null;
  const stats=useBsdStats?await getBsdAdvancedStats(sql,code,route.season,providerTeamId!):legacyStats;
  const playerData =
    providerTeamId === null
      ? null
      : await getPlayerData(sql, code, route.season, { team: providerTeamId });
  const s = es.team.stats;

  const evo = es.team.evolution;
  // Keep the entire archive in one summary query; only six seasons need match logs.
  const chartYears=[...new Set([...teamSeasons.slice(0,5),context.season])].sort((a,b)=>b-a);
  const [summaries,perSeason]=await Promise.all([
    getTeamSeasonSummaries(sql,code,teamId,teamSeasons),
    Promise.all(chartYears.map(async y=>({y,matches:y===context.season?matches:toTeamMatches(await getTeamMatches(sql,code,y,teamId),teamId)}))),
  ]);
  const chartSeries: Series[] = perSeason
    .filter(({y}) => teamSeasons.slice(0, 5).includes(y) || y === context.season)
    .map(({ y, matches: tm }) => ({
      id: String(y),
      label: formatSeason(y),
      highlight: y === context.season,
      points: pointsProgression(tm.filter(t => !t.match.stage || ["regular-season", "league-phase"].includes(t.match.stage)), pointsForWin(code, y)).map((p, i) => ({
        x: i + 1,
        y: p.cumulative,
      })),
    }))
    .filter((sr) => sr.points.length > 0);
  const seasonRows: TeamSeasonRow[] = teamSeasons.map(
    (y) => {
      const r = summaries.find((t) => t.season === y);
      return {
        season: y,
        label: formatSeason(y),
        href: teamHref(context.competition.slug, y, teamId),
        current: y === context.season,
        position: r?.position ?? null,
        played: r?.played ?? null,
        points: r?.points ?? null,
        goalsFor: r?.goalsFor ?? null,
        goalsAgainst: r?.goalsAgainst ?? null,
      };
    },
  );

  const theme = clubProfileVars("football", { id: teamId, name: profile.name });

  return (
    <div className="club-scope" style={theme}>
      <LeagueHeader
        context={context}
        section={null}
        title={profile.name}
        club={{ id: teamId, name: profile.name }}
        subtitle={es.team.subtitle(context.competition.name, season)}
        seasonNav={{
          seasons: teamSeasons,
          hrefFor: (y) => teamHref(context.competition.slug, y, teamId),
        }}
      />
      <TeamHeader profile={profile} />
      {providerTeamId !== null && (
        <div className="mb-6">
          <TeamFollow id={providerTeamId} />
          <Link className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4" href={`/${context.competition.slug}/${context.season}/estadisticas?view=teams&team=${providerTeamId}`}>Explorar todas las estadísticas del equipo ↗</Link>
        </div>
      )}

      <PanelSection title={es.team.summary.title}>
        <KpiStrip label={es.team.summary.kpiLabel} columns={6} bare>
          <KpiCell
            label={es.team.summary.position}
            value={position ?? es.team.unavailable}
            highlight={position === 1}
          />
          <KpiCell
            label={es.team.summary.points}
            value={total.points}
            highlight
          />
          <KpiCell
            label={es.team.summary.record}
            value={`${total.won}-${total.drawn}-${total.lost}`}
          />
          <KpiCell label={es.team.summary.goalsFor} value={total.goalsFor} />
          <KpiCell
            label={es.team.summary.goalsAgainst}
            value={total.goalsAgainst}
          />
          <KpiCell
            label={es.team.summary.form}
            value={<FormDots form={form} />}
          />
        </KpiStrip>
      </PanelSection>

      <PanelSection title={es.team.split.title}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SplitRecord label={es.team.summary.home} record={home} />
          <SplitRecord label={es.team.summary.away} record={away} />
        </div>
      </PanelSection>

      <PanelSection title={evo.title}>
        <LineChart
          series={chartSeries}
          ariaLabel={evo.chartLabel(profile.name)}
          xLabel={evo.xLabel}
          yLabel={evo.yLabel}
        />
        <TeamSeasonsTable rows={seasonRows} />
      </PanelSection>

      <PanelSection
        title={s.title}
        note={`${s.note(stats.matchesWithStats, stats.matchesWithXg)} · ${useBsdStats ? "Fuente: BSD. Cada media usa partidos con dato; xG solo de origen proveedor, sin mezclar estimaciones." : "Fuente: estadísticas de partidos importadas por CSV."}`}
      >
        <StatGrid
          items={[
            stat(s.xgFor, stats.xgFor),
            stat(s.xgAgainst, stats.xgAgainst),
            stat(s.shots, stats.shots),
            stat(s.shotsOnTarget, stats.shotsOnTarget),
            stat(s.corners, stats.corners),
            stat(s.fouls, stats.fouls),
            stat(s.yellow, stats.yellow),
            stat(s.red, stats.red),
          ]}
        />
      </PanelSection>

      <PanelSection
        title={es.team.squad.title}
        note={squad.length === 0 ? undefined : es.team.squad.note(season)}
      >
        {squad.length === 0 ? (
          <p className="rounded-card border border-border bg-card p-4 text-muted">
            {es.team.squad.empty}
          </p>
        ) : (
          <SquadList
            base={`/${context.competition.slug}/${context.season}`}
            players={squad}
            on={new Date(Date.UTC(context.season, 8, 1))}
          />
        )}
      </PanelSection>
      {providerTeamId !== null && playerData && (
        <PanelSection title="Rendimiento individual">
          <TeamPlayerStats
            data={{...playerData, matches: []}}
            teamId={providerTeamId}
            base={`/${context.competition.slug}/${context.season}`}
          />
        </PanelSection>
      )}

      <PanelSection title={es.team.matches.title}>
        <TeamMatchList
          detailLinks={detailLinks}
          slug={context.competition.slug}
          season={context.season}
          matches={matches}
        />
      </PanelSection>
    </div>
  );
}
