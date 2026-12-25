import {
  footballShots,
  type FootballActivity,
} from "@/lib/football-events";
import type { Sql } from "postgres";
import { competitionByCode, type CompetitionCode } from "@/lib/competitions";
import {
  normalizeMetrics,
  numberOrNull,
  type PlayerData,
} from "@/lib/player-analytics";
export const emptyPlayerData = (): PlayerData => ({
  ready: false,
  players: [],
  teams: [],
  appearances: [],
  matches: [],
  imported: null,
});
type RawRow = Record<string, unknown>;
const iso = (v: unknown): string =>
  v instanceof Date ? v.toISOString() : String(v ?? "");
/** Shirt number of every player in this league's squads. */
export async function getShirtNumbers(sql: Sql, competition: string, season: number): Promise<Map<number, number>> {
  const [schema] = await sql`SELECT to_regclass('public.bsd_squads') AS present`;
  if (!schema?.present) return new Map();
  const rows = await sql`SELECT DISTINCT p.id, p.profile->>'jersey_number' AS number FROM bsd_players p JOIN bsd_squads s ON s.player_id = p.id
    WHERE s.competition = ${competition} AND s.season = ${season} AND p.profile->>'jersey_number' ~ '^[0-9]{1,2}$'`;
  return new Map(rows.map((r) => [Number(r.id), Number(r.number)]));
}

/** Reads only locally imported data. Never makes a provider request. */
export async function getPlayerData(
  sql: Sql,
  competition: string,
  season: number,
  scope: { calendar?: boolean; team?: number; game?: number } = {},
): Promise<PlayerData> {
  const [schema] =
    await sql`SELECT to_regclass('public.bsd_player_matches') AS present`;
  if (!schema?.present) return emptyPlayerData();
  const restriction = scope.team != null ? sql`AND pm.team_id=${scope.team}`
    : scope.game != null ? sql`AND pm.match_id=${scope.game}` : sql``;
  const [teams, players, appearances, matches, counts] = await Promise.all([
    sql`SELECT DISTINCT t.id,t.name,mp.local_team_id FROM bsd_teams t
    LEFT JOIN bsd_team_map mp ON mp.provider_team_id=t.id WHERE t.id IN (
      SELECT team_id FROM bsd_squads WHERE competition=${competition} AND season=${season}
      UNION SELECT home_team_id FROM bsd_matches WHERE competition=${competition} AND season=${season}
      UNION SELECT away_team_id FROM bsd_matches WHERE competition=${competition} AND season=${season}) ORDER BY t.name`,
    scope.calendar ? [] : sql`SELECT p.id,p.name,p.position,p.date_of_birth,p.nationality FROM bsd_players p WHERE p.id IN (
    SELECT player_id FROM bsd_squads WHERE competition=${competition} AND season=${season}
    UNION SELECT pm.player_id FROM bsd_player_matches pm JOIN bsd_matches m ON m.id=pm.match_id
    WHERE m.competition=${competition} AND m.season=${season} AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))) ORDER BY p.name`,
    scope.calendar ? [] : sql`SELECT pm.match_id,pm.player_id,pm.team_id,pm.minutes,pm.metrics,m.utc_date FROM bsd_player_matches pm
    JOIN bsd_matches m ON m.id=pm.match_id WHERE m.competition=${competition} AND m.season=${season} AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))
    AND m.status='finished' AND m.utc_date<=now() ${restriction} ORDER BY m.utc_date DESC,m.id DESC`,
    sql`SELECT m.id,m.home_team_id,m.away_team_id,h.name AS home,a.name AS away,m.utc_date,m.status,m.home_goals,m.away_goals,m.imported_at
    FROM bsd_matches m JOIN bsd_teams h ON h.id=m.home_team_id JOIN bsd_teams a ON a.id=m.away_team_id
    WHERE m.competition=${competition} AND m.season=${season} AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase')) ORDER BY m.utc_date DESC,m.id DESC`,
    scope.calendar ? sql`SELECT count(DISTINCT m.id) AS covered FROM bsd_matches m
      JOIN bsd_player_matches pm ON pm.match_id=m.id
      WHERE m.competition=${competition} AND m.season=${season}
      AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))
      AND m.status='finished' AND m.utc_date<=now()` : [],
  ]);
  const squads = scope.calendar ? [] :
    await sql`SELECT team_id,player_id FROM bsd_squads WHERE competition=${competition} AND season=${season}`;
  const memberships = new Map<number, Set<number>>();
  for (const r of [...squads, ...appearances]) {
    const id = Number(r.player_id);
    if (!memberships.has(id)) memberships.set(id, new Set());
    memberships.get(id)!.add(Number(r.team_id));
  }
  return {
    ready: true,
    ...(scope.calendar ? { coverage: {
      covered: Number(counts[0].covered),
      finished: matches.filter(m => m.status === "finished").length,
    } } : {}),
    teams: teams.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      localId: r.local_team_id == null ? null : Number(r.local_team_id),
    })),
    players: players.filter(r => scope.team == null || memberships.get(Number(r.id))?.has(scope.team)).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      position: r.position == null ? null : String(r.position),
      birth: r.date_of_birth ? iso(r.date_of_birth).slice(0, 10) : null,
      nationality: r.nationality == null ? null : String(r.nationality),
      teamIds: [...(memberships.get(Number(r.id)) ?? [])],
    })),
    appearances: appearances.map((r) => ({
      matchId: Number(r.match_id),
      playerId: Number(r.player_id),
      teamId: Number(r.team_id),
      date: iso(r.utc_date),
      minutes: numberOrNull(r.minutes),
      metrics: normalizeMetrics((r.metrics ?? {}) as RawRow),
    })),
    matches: matches.map((r) => ({
      id: Number(r.id),
      homeId: Number(r.home_team_id),
      awayId: Number(r.away_team_id),
      home: String(r.home),
      away: String(r.away),
      date: iso(r.utc_date),
      status: String(r.status),
      homeGoals: r.home_goals == null ? null : Number(r.home_goals),
      awayGoals: r.away_goals == null ? null : Number(r.away_goals),
      imported: r.imported_at ? iso(r.imported_at) : null,
    })),
    imported:
      matches
        .map((r) => (r.imported_at ? iso(r.imported_at) : null))
        .filter((v): v is string => v !== null)
        .sort()
        .at(-1) ?? null,
  };
}
/**
 * Everyone who plays in the position of this player, in the six leagues.
 * Only the statistics of `ALIKE_METRICS`: with all of them the answer would not fit in the memory of the demo.
 */
export async function getPositionData(sql: Sql, season: number, player: number): Promise<Pick<PlayerData, "players" | "teams" | "appearances">> {
  const [schema] = await sql`SELECT to_regclass('public.bsd_player_matches') AS present`;
  const [target] = schema?.present ? await sql`SELECT position FROM bsd_players WHERE id=${player}` : [];
  if (!target?.position) return { players: [], teams: [], appearances: [] };
  const [players, appearances, teams] = await Promise.all([
    sql`SELECT id,name FROM bsd_players WHERE position=${target.position}`,
    sql`SELECT pm.match_id,pm.player_id,pm.team_id,pm.minutes,m.utc_date,
      pm.metrics->'goals' AS goals, pm.metrics->'goal_assist' AS goal_assist, pm.metrics->'total_shots' AS total_shots,
      pm.metrics->'key_pass' AS key_pass, pm.metrics->'total_tackle' AS total_tackle, pm.metrics->'interception' AS interception,
      pm.metrics->'won_contest' AS won_contest, pm.metrics->'duel_won' AS duel_won, pm.metrics->'saves' AS saves, pm.metrics->'total_pass' AS total_pass
    FROM bsd_player_matches pm JOIN bsd_matches m ON m.id=pm.match_id JOIN bsd_players p ON p.id=pm.player_id
    WHERE p.position=${target.position} AND m.season=${season} AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))
      AND m.status='finished' AND m.utc_date<=now() AND pm.minutes>0`,
    sql`SELECT DISTINCT t.id,t.name,mp.local_team_id,m.competition FROM bsd_matches m
    JOIN bsd_teams t ON t.id IN (m.home_team_id,m.away_team_id) LEFT JOIN bsd_team_map mp ON mp.provider_team_id=t.id WHERE m.season=${season}`,
  ]);
  const seen = new Set(appearances.map((r) => Number(r.player_id)));
  return {
    players: players.filter((r) => seen.has(Number(r.id))).map((r) => ({
      id: Number(r.id), name: String(r.name), position: String(target.position), birth: null, nationality: null, teamIds: [],
    })),
    teams: teams.map((r) => ({
      id: Number(r.id), name: String(r.name), localId: r.local_team_id == null ? null : Number(r.local_team_id),
      league: competitionByCode(r.competition as CompetitionCode).slug,
    })),
    appearances: appearances.map((r) => ({
      matchId: Number(r.match_id), playerId: Number(r.player_id), teamId: Number(r.team_id),
      date: iso(r.utc_date), minutes: numberOrNull(r.minutes), metrics: normalizeMetrics(r),
    })),
  };
}
export type MatchEnrichment = {
  lineups: Record<string, unknown>;
  stats: Record<string, unknown>;
  incidents: Record<string, unknown>;
};
export async function getMatchEnrichment(
  sql: Sql,
  competition: string,
  season: number,
  id: number,
): Promise<MatchEnrichment | null> {
  const [schema] =
    await sql`SELECT to_regclass('public.bsd_matches') AS present`;
  if (!schema?.present) return null;
  const [r] =
    await sql`SELECT lineups,stats,incidents FROM bsd_matches WHERE id=${id} AND competition=${competition} AND season=${season}`;
  return r
    ? {
        lineups: r.lineups ?? {},
        stats: r.stats ?? {},
        incidents: r.incidents ?? {},
      }
    : null;
}
export async function getProviderTeamId(
  sql: Sql,
  localId: number,
): Promise<number | null> {
  const [schema] =
    await sql`SELECT to_regclass('public.bsd_team_map') AS present`;
  if (!schema?.present) return null;
  const [r] =
    await sql`SELECT provider_team_id FROM bsd_team_map WHERE local_team_id=${localId}`;
  return r ? Number(r.provider_team_id) : null;
}
/** Explicit ID mapping + identical teams/date, never a fuzzy match during rendering. */
export async function getEnrichedMatchLinks(
  sql: Sql,
  competition: string,
  season: number,
): Promise<Record<number, number>> {
  const [schema] =
    await sql`SELECT to_regclass('public.bsd_team_map') AS present`;
  if (!schema?.present) return {};
  const rows =
    await sql`SELECT m.id AS local_id,b.id AS provider_id FROM matches m
 JOIN bsd_team_map h ON h.local_team_id=m.home_team_id JOIN bsd_team_map a ON a.local_team_id=m.away_team_id
 JOIN bsd_matches b ON b.home_team_id=h.provider_team_id AND b.away_team_id=a.provider_team_id
 AND b.competition=m.competition AND b.season=m.season AND b.utc_date::date=m.utc_date::date
 WHERE m.competition=${competition} AND m.season=${season}`;
  const grouped = new Map<number, number[]>();
  for (const r of rows) {
    const id = Number(r.local_id);
    grouped.set(id, [...(grouped.get(id) ?? []), Number(r.provider_id)]);
  }
  return Object.fromEntries(
    [...grouped]
      .filter(([, ids]) => ids.length === 1)
      .map(([id, ids]) => [id, ids[0]]),
  );
}

/** Selected player's played matches only; no league-wide shot payload or provider request. */
export async function getPlayerActivity(
  sql: Sql,
  competition: string,
  season: number,
  playerId: number,
  /** The rivals' shots in the matches this goalkeeper saw through, instead of the player's own. */
  faced = false,
): Promise<FootballActivity[]> {
  const [schema] =
    await sql`SELECT to_regclass('public.bsd_player_matches') AS present`;
  if (!schema?.present) return [];
  const rows =
    await sql`SELECT m.id,m.utc_date,h.name AS home,a.name AS away,
 jsonb_typeof(m.stats->'shotmap')='array' AND jsonb_array_length(CASE WHEN jsonb_typeof(m.stats->'shotmap')='array' THEN m.stats->'shotmap' ELSE '[]'::jsonb END)>0 AS shot_coverage,
 (SELECT coalesce(jsonb_agg(shot),'[]'::jsonb) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(m.stats->'shotmap')='array' THEN m.stats->'shotmap' ELSE '[]'::jsonb END) shot
  WHERE CASE WHEN ${faced} THEN shot->>'home'=(pm.team_id<>m.home_team_id)::text ELSE shot->>'player_id'=${String(playerId)} END) AS shots
 FROM bsd_player_matches pm JOIN bsd_matches m ON m.id=pm.match_id
 JOIN bsd_teams h ON h.id=m.home_team_id JOIN bsd_teams a ON a.id=m.away_team_id
 WHERE pm.player_id=${playerId} AND pm.minutes>${faced ? 79 : 0} AND m.competition=${competition} AND m.season=${season}
 AND m.status='finished' AND m.utc_date<=now() ORDER BY m.utc_date DESC,m.id DESC`;
  const games = rows.map((r) => ({
    matchId: Number(r.id),
    date: iso(r.utc_date),
    home: String(r.home),
    away: String(r.away),
    shots: footballShots(r.shots),
    shotCoverage: r.shot_coverage === true,
  }));
  if (!faced) return games;
  const ids = [...new Set(games.flatMap((g) => g.shots.flatMap((s) => s.playerId ?? [])))];
  const named = new Map((await sql`SELECT id,name FROM bsd_players WHERE id=ANY(${ids}::bigint[])`).map((p) => [Number(p.id), String(p.name)]));
  return games.map((g) => ({ ...g, shooters: Object.fromEntries(g.shots.flatMap(({ playerId: id }) => (id && named.has(id) ? [[id, named.get(id)!]] : []))) }));
}
