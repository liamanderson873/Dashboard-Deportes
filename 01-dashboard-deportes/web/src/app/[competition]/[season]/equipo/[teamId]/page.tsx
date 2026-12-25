import Link from "@/components/Link";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { FormDots } from "@/components/FormDots";
import { KpiCell, KpiStrip } from "@/components/KpiStrip";
import { LeagueHeader } from "@/components/LeagueHeader";
import { PanelSection } from "@/components/PanelSection";
import { ClubCloth } from "@/components/fichas/ClubCloth";
import { ElevenPitch } from "@/components/fichas/ElevenPitch";
import { Mirror } from "@/components/fichas/Mirror";
import { Passport } from "@/components/fichas/Passport";
import { SeasonChase } from "@/components/fichas/SeasonChase";
import { SeasonCompare } from "@/components/fichas/SeasonCompare";
import { SeasonStrip } from "@/components/fichas/SeasonStrip";
import { SquadList } from "@/components/SquadList";
import { SquadRoom } from "@/components/fichas/SquadRoom";
import { StatGrid } from "@/components/StatGrid";
import { TeamSheet } from "@/components/fichas/TeamSheet";
import { TeamHeader } from "@/components/TeamHeader";
import { TeamMatchList } from "@/components/TeamMatchList";
import { TeamFollow, TeamPlayerStats } from "@/components/PlayerWorkbench";
import {
  getPlayerData,
  getProviderTeamId,
  getEnrichedMatchLinks,
  getShirtNumbers,
} from "@/lib/queries/players";
import {
  TeamSeasonsTable,
  type TeamSeasonRow,
} from "@/components/TeamSeasonsTable";
import { clubColor, clubProfileVars, shirtColors } from "@/lib/club-colors";
import { formatSeason, pointsForWin } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { es } from "@/lib/es";
import { GROUNDS_SEASON, groundOf } from "@/lib/grounds";
import { visitsOf } from "@/lib/passport";
import { dayMonth } from "@/lib/es-format";
import { clothFor } from "@/lib/cloth";
import { usualShapes } from "@/lib/lineup";
import { aggregatePlayers } from "@/lib/player-analytics";
import { loadLeagueContext } from "@/lib/league-context";
import { getSeasonRuns } from "@/lib/queries/history";
import { getSeasonResults } from "@/lib/queries/immersive";
import { getTeamObservations } from "@/lib/queries/statistics";
import { getStandings } from "@/lib/queries/standings";
import { seasonChase } from "@/lib/season-table";
import {
  getAdvancedStats,
  getBsdAdvancedStats,
  getSquad,
  getTeamLineups,
  getTeamMatches,
  getTeamProfile,
  getTeamSeasons,
  getTeamSeasonSummaries,
} from "@/lib/queries/team";
import { ROOM_STATS, type RoomPlayer, type RoomStat } from "@/lib/squad-room";
import { teamSheet } from "@/lib/team-sheet";
import { nationalityLabel } from "@/lib/translate";
import { formatDecimalEs, resolveRoute } from "@/lib/route-params";
import { teamHref } from "@/lib/sections";
import type { Result } from "@/lib/standings";
import {
  parseTeamId,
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
  const [playerData, lineups, seasonData, observations, shirtNumbers] = await Promise.all([
    providerTeamId === null ? null : getPlayerData(sql, code, route.season, { team: providerTeamId }),
    providerTeamId === null ? [] : getTeamLineups(sql, code, route.season, providerTeamId),
    getSeasonResults(sql, code, route.season),
    providerTeamId === null ? [] : getTeamObservations(sql, code, route.season),
    providerTeamId === null ? new Map<number, number>() : getShirtNumbers(sql, code, route.season),
  ]);
  const chase = seasonChase(seasonData.teams, seasonData.results, winPoints);
  const s = es.team.stats;

  const evo = es.team.evolution;
  const [summaries, history] = await Promise.all([
    getTeamSeasonSummaries(sql, code, teamId, teamSeasons),
    getSeasonRuns(sql, context.season),
  ]);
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
  const color = clubColor("football", { id: teamId, name: profile.name });
  const trim = theme["--club-secondary"] === color ? null : theme["--club-secondary"];
  const base = `/${context.competition.slug}/${context.season}`;
  const played = matches.filter((t) => t.result !== null);
  // The list of grounds is of one season: in another one, some clubs were somewhere else.
  const ground = context.season === GROUNDS_SEASON ? groundOf(teamId) : null, visits = ground ? visitsOf(leagueMatches) : [];
  const TONES = { W: "win", D: "draw", L: "loss" } as const;
  const sheet = playerData && providerTeamId !== null ? teamSheet(playerData.teams, observations, providerTeamId) : null;
  const shortNames = new Map(seasonData.teams.map((t) => [t.id, t.short]));
  const shapes = usualShapes(lineups.map((l) => ({ formation: l.formation, ids: l.players.map((p) => p.id) }))).slice(0, 4);
  const totals = new Map(playerData && providerTeamId !== null
    ? aggregatePlayers(playerData.players, playerData.appearances, "season", providerTeamId).map((r) => [r.player.id, r]) : []);
  const starters = [...new Map(lineups.flatMap((l) => l.players).map((p) => [p.id, p])).values()].map((p) => {
    const r = totals.get(p.id);
    return {
      id: p.id, name: p.name, position: p.position, minutes: r?.minutes ?? 0, matches: r?.matches ?? 0,
      goals: r?.totals.goals ?? null, assists: r?.totals.assists ?? null, shots: r?.totals.shots ?? null, keyPasses: r?.totals.keyPasses ?? null,
      recoveries: r?.totals.recoveries ?? null, saves: r?.totals.saves ?? null, xg: r?.totals.xg ?? null,
    };
  });
  // Ages are of today, or of the end of the season when it is over.
  const today = new Date(), end = new Date(Date.UTC(route.season + 1, 5, 30)), day = (today < end ? today : end).getTime();
  const room: RoomPlayer[] = (playerData?.players ?? []).filter((p) => p.teamIds.includes(providerTeamId!) || totals.get(p.id)?.minutes).map((p) => {
    const r = totals.get(p.id), born = p.birth ? Date.parse(p.birth) : NaN;
    return {
      id: p.id, name: p.name, number: shirtNumbers.get(p.id) ?? null, position: p.position, country: nationalityLabel(p.nationality) ?? null,
      age: Number.isFinite(born) ? Math.round((day - born) / 31_557_600) / 1000 : null, minutes: r?.minutes ?? 0, matches: r?.matches ?? 0,
      stats: Object.fromEntries((Object.keys(ROOM_STATS) as RoomStat[]).flatMap((key) => (key === "minutes" ? [] : [[key, r?.totals[key] ?? null]]))),
    };
  });

  return (
    <div className="club-scope ficha ficha-equipo" style={theme}>
      <ClubCloth cloth={clothFor({ id: teamId, name: profile.name })} />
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
        index={[
          { label: "Resumen", href: "#resumen" },
          ...(played.length ? [{ label: "Partido a partido", href: "#temporada" }] : []),
          ...(shapes.length ? [{ label: "Cómo juega", href: "#juego" }] : []),
          { label: "En casa y fuera", href: "#campo" },
          ...(visits.length ? [{ label: "Pasaporte", href: "#pasaporte" }] : []),
          { label: "Evolución", href: "#evolucion" },
          { label: "Estadísticas", href: "#numeros" },
          { label: "Plantilla", href: "#plantilla" },
          ...(providerTeamId !== null && playerData ? [{ label: "Jugador a jugador", href: "#rendimiento" }] : []),
          { label: "Calendario", href: "#partidos" },
        ]}
      />
      <TeamHeader profile={profile} />
      {providerTeamId !== null && (
        <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2">
          <TeamFollow id={providerTeamId} />
          <Link className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4" href={`/${context.competition.slug}/${context.season}/estadisticas?view=teams&team=${providerTeamId}`}>Explorar todas las estadísticas del equipo ↗</Link>
        </div>
      )}

      <PanelSection id="resumen" title={es.team.summary.title}>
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

      {played.length > 0 && <PanelSection id="temporada" title="La temporada, partido a partido" note="Cada barra es la diferencia de goles. Pulsa una para ver el partido.">
        <SeasonStrip
          label={`Partidos jugados por ${profile.name}`}
          bars={played.map((t) => ({
            id: t.match.id,
            rival: t.opponent.shortName,
            meta: `${t.match.matchday === null ? "" : `Jornada ${t.match.matchday}, `}${t.isHome ? "en casa" : "fuera"}, ${dayMonth(t.match.utcDate)}`,
            crest: t.opponent.crest,
            tla: t.opponent.tla,
            href: detailLinks[t.match.id] ? `${base}/partido/${detailLinks[t.match.id]}` : undefined,
            value: t.goalsFor! - t.goalsAgainst!,
            figure: `${t.goalsFor}–${t.goalsAgainst}`,
            tone: TONES[t.result!],
            outcome: es.form.results[t.result!],
          }))}
        />
      </PanelSection>}

      {shapes.length > 0 && <PanelSection id="juego" title="Cómo juega" note="Las formaciones con las que ha empezado cada partido. En cada puesto, quien más veces lo ha ocupado.">
        <div className="mk"><ElevenPitch shapes={shapes} players={starters} {...shirtColors({ id: teamId, name: profile.name })} base={base} /></div>
      </PanelSection>}

      <PanelSection id="campo" title={es.team.split.title}>
        <Mirror
          left={{ name: es.team.summary.home, color }}
          right={{ name: es.team.summary.away, color: trim }}
          rows={[
            { label: "Puntos", left: home.points, right: away.points },
            { label: "Partidos", left: home.played, right: away.played },
            { label: "Victorias", left: home.won, right: away.won },
            { label: "Empates", left: home.drawn, right: away.drawn },
            { label: "Derrotas", left: home.lost, right: away.lost },
            { label: "Goles a favor", left: home.goalsFor, right: away.goalsFor },
            { label: "Goles en contra", left: home.goalsAgainst, right: away.goalsAgainst },
          ]}
        />
      </PanelSection>

      {ground && visits.length > 0 && <PanelSection id="pasaporte" title="Pasaporte de la temporada" note="Un sello por cada campo en el que ha jugado. Los de puntos son los que le faltan.">
        <Passport
          holder={{ id: teamId, name: profile.name, short: profile.shortName, tla: profile.tla, ground: ground.name, city: ground.city, founded: ground.founded, leather: clothFor({ id: teamId, name: profile.name }).base }}
          visits={visits} season={season}
          links={Object.fromEntries(visits.flatMap((v) => (detailLinks[v.match] ? [[v.match, `${base}/partido/${detailLinks[v.match]}`]] : [])))}
        />
      </PanelSection>}

      <PanelSection id="evolucion" title={evo.title}>
        {chase.some((t) => t.id === teamId && t.places.length > 1) && <SeasonChase teams={chase} me={teamId} league={context.competition.name} />}
        {history.runs.some((run) => run.id === teamId && run.season === context.season) && <div className="mt-6">
          <h3 className="display mb-3 text-2xl">Comparada con otros años y otros equipos</h3>
          <SeasonCompare {...history} me={teamId} season={context.season} />
        </div>}
        {seasonRows.length > 1 && <TeamSeasonsTable rows={seasonRows} />}
      </PanelSection>

      {sheet && playerData && providerTeamId !== null ? <PanelSection id="numeros" title={s.title} note={`${sheet.games.length} partidos con estadísticas. Fuente: BSD, con el xG ${sheet.origin === "estimated" ? "estimado" : "del proveedor"}.`}>
        <TeamSheet
          sheet={sheet} me={providerTeamId}
          names={Object.fromEntries(playerData.teams.map((t) => [t.id, (t.localId !== null && shortNames.get(t.localId)) || t.name]))}
          matches={played.flatMap((t) => (detailLinks[t.match.id] ? [{
            id: detailLinks[t.match.id],
            label: `${t.match.matchday === null ? "" : `Jornada ${t.match.matchday}, `}${t.isHome ? "en casa" : "fuera"}`,
            score: `${t.goalsFor}–${t.goalsAgainst}`, tone: TONES[t.result!], href: `${base}/partido/${detailLinks[t.match.id]}`,
          }] : []))}
        />
      </PanelSection> : <PanelSection
        id="numeros"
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
      </PanelSection>}

      <PanelSection
        id="plantilla"
        title={es.team.squad.title}
        note={room.length || squad.length === 0 ? undefined : es.team.squad.note(season)}
      >
        {room.length ? <SquadRoom players={room} {...shirtColors({ id: teamId, name: profile.name })} base={base} /> : squad.length === 0 ? (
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
        <PanelSection id="rendimiento" title="Rendimiento individual">
          <TeamPlayerStats
            data={{...playerData, matches: []}}
            teamId={providerTeamId}
            base={`/${context.competition.slug}/${context.season}`}
          />
        </PanelSection>
      )}

      <PanelSection id="partidos" title={es.team.matches.title}>
        <details className="ficha-more">
          <summary>Ver los {matches.length} partidos con fecha y análisis</summary>
          <TeamMatchList
            detailLinks={detailLinks}
            slug={context.competition.slug}
            season={context.season}
            matches={matches}
          />
        </details>
      </PanelSection>
    </div>
  );
}
