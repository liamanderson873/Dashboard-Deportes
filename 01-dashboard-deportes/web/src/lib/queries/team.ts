import type { Sql } from "postgres";
import { groundOf } from "@/lib/grounds";
import { pointsForWin, type CompetitionCode } from "@/lib/competitions";
import type { MatchRow } from "@/lib/matches";
import { toMatchRow, type MatchSqlRow } from "@/lib/queries/matches";
import { getTeamObservations } from "@/lib/queries/statistics";
import { COUNTED_STATUSES } from "@/lib/queries/standings";

export type TeamProfile = {
  id: number;
  name: string;
  shortName: string;
  tla: string | null;
  crest: string | null;
  founded: number | null;
  venue: string | null;
  clubColors: string | null;
  website: string | null;
  coach: string | null;
};

type ProfileRow = {
  id: number;
  name: string;
  short_name: string;
  tla: string | null;
  crest: string | null;
  founded: number | null;
  venue: string | null;
  club_colors: string | null;
  website: string | null;
  coach: string | null;
};

export async function getTeamProfile(
  sql: Sql,
  teamId: number,
): Promise<TeamProfile | null> {
  const [r] = await sql<ProfileRow[]>`
    SELECT
      id::int AS id,
      name,
      COALESCE(short_name, name) AS short_name,
      tla,
      crest,
      founded::int AS founded,
      venue,
      club_colors,
      website,
      coach
    FROM teams
    WHERE id = ${teamId}`;
  if (!r) return null;
  // The provider keeps old grounds and years; the reviewed list goes first.
  const known = groundOf(r.id);
  return {
    id: r.id,
    name: r.name,
    shortName: r.short_name,
    tla: r.tla,
    crest: r.crest,
    founded: known?.founded ?? r.founded,
    venue: known?.name ?? r.venue,
    clubColors: r.club_colors,
    website: r.website,
    coach: r.coach,
  };
}

/** Seasons in which the team has matches in the competition, newest first. */
export async function getTeamSeasons(
  sql: Sql,
  competition: CompetitionCode,
  teamId: number,
): Promise<number[]> {
  const rows = await sql<{ season: number }[]>`
    SELECT DISTINCT season::int AS season
    FROM matches
    WHERE competition = ${competition}
      AND (home_team_id = ${teamId} OR away_team_id = ${teamId})
    ORDER BY season DESC`;
  return rows.map((r) => r.season);
}

/** Every match of the team in the season (any status), by date. */
export async function getTeamMatches(
  sql: Sql,
  competition: CompetitionCode,
  season: number,
  teamId: number,
): Promise<MatchRow[]> {
  const rows = await sql<MatchSqlRow[]>`
    SELECT
      m.id::int AS id,
      m.matchday::int AS matchday,
      m.stage,
      m.utc_date,
      m.status,
      m.home_goals::int AS home_goals,
      m.away_goals::int AS away_goals,
      m.home_ht_goals::int AS home_ht_goals,
      m.away_ht_goals::int AS away_ht_goals,
      h.id::int AS home_id,
      h.name AS home_name,
      COALESCE(h.short_name, h.name) AS home_short,
      h.tla AS home_tla,
      h.crest AS home_crest,
      a.id::int AS away_id,
      a.name AS away_name,
      COALESCE(a.short_name, a.name) AS away_short,
      a.tla AS away_tla,
      a.crest AS away_crest
    FROM matches m
    JOIN teams h ON h.id = m.home_team_id
    JOIN teams a ON a.id = m.away_team_id
    WHERE m.competition = ${competition} AND m.season = ${season}
      AND (m.home_team_id = ${teamId} OR m.away_team_id = ${teamId})
    ORDER BY m.utc_date, m.id`;
  return rows.map(toMatchRow);
}

export type SquadPlayer = {
  id: number;
  name: string;
  position: string | null;
  nationality: string | null;
  dateOfBirth: Date | null;
};

type SquadRow = {
  id: number;
  name: string;
  position: string | null;
  nationality: string | null;
  date_of_birth: Date | null;
};

/** Squad of the season, from `squad_members` (never `players.team_id`), by name. */
export async function getSquad(
  sql: Sql,
  season: number,
  teamId: number,
): Promise<SquadPlayer[]> {
  const rows = await sql<SquadRow[]>`
    SELECT p.id::int AS id, p.name, p.position, p.nationality, p.date_of_birth
    FROM squad_members sm
    JOIN players p ON p.id = sm.player_id
    WHERE sm.season = ${season} AND sm.team_id = ${teamId}
    ORDER BY p.name, p.id`;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    position: r.position,
    nationality: r.nationality,
    dateOfBirth: r.date_of_birth,
  }));
}

export type AdvancedStats = {
  matchesWithStats: number;
  matchesWithXg: number;
  xgFor: number | null;
  xgAgainst: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  yellow: number | null;
  red: number | null;
};

type StatsRow = {
  matches_with_stats: number;
  matches_with_xg: number;
  xg_for: number | null;
  xg_against: number | null;
  shots: number | null;
  shots_on_target: number | null;
  corners: number | null;
  fouls: number | null;
  yellow: number | null;
  red: number | null;
};

const round2 = (n: number | null): number | null =>
  n === null ? null : Math.round(n * 100) / 100;

/** Per-match averages over played matches; each one only over matches with that value. */
export async function getAdvancedStats(
  sql: Sql,
  competition: CompetitionCode,
  season: number,
  teamId: number,
): Promise<AdvancedStats> {
  const statuses = [...COUNTED_STATUSES];
  const [r] = await sql<StatsRow[]>`
    WITH side AS (
      SELECT
        (m.home_team_id = ${teamId}) AS is_home,
        s.*
      FROM matches m
      JOIN match_stats s ON s.match_id = m.id
      WHERE m.competition = ${competition} AND m.season = ${season}
        AND (m.home_team_id = ${teamId} OR m.away_team_id = ${teamId})
        AND m.status = ANY(${statuses})
        AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))
        AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
    )
    SELECT
      COUNT(*)::int AS matches_with_stats,
      (COUNT(*) FILTER (
        WHERE (CASE WHEN is_home THEN home_xg ELSE away_xg END) IS NOT NULL
      ))::int AS matches_with_xg,
      AVG(CASE WHEN is_home THEN home_xg ELSE away_xg END)::float8 AS xg_for,
      AVG(CASE WHEN is_home THEN away_xg ELSE home_xg END)::float8 AS xg_against,
      AVG(CASE WHEN is_home THEN home_shots ELSE away_shots END)::float8 AS shots,
      AVG(CASE WHEN is_home THEN home_shots_on_target ELSE away_shots_on_target END)::float8
        AS shots_on_target,
      AVG(CASE WHEN is_home THEN home_corners ELSE away_corners END)::float8 AS corners,
      AVG(CASE WHEN is_home THEN home_fouls ELSE away_fouls END)::float8 AS fouls,
      AVG(CASE WHEN is_home THEN home_yellow ELSE away_yellow END)::float8 AS yellow,
      AVG(CASE WHEN is_home THEN home_red ELSE away_red END)::float8 AS red
    FROM side`;
  return {
    matchesWithStats: r?.matches_with_stats ?? 0,
    matchesWithXg: r?.matches_with_xg ?? 0,
    xgFor: round2(r?.xg_for ?? null),
    xgAgainst: round2(r?.xg_against ?? null),
    shots: round2(r?.shots ?? null),
    shotsOnTarget: round2(r?.shots_on_target ?? null),
    corners: round2(r?.corners ?? null),
    fouls: round2(r?.fouls ?? null),
    yellow: round2(r?.yellow ?? null),
    red: round2(r?.red ?? null),
  };
}


export type TeamSeasonSummary = {
  season:number; position:number; played:number; points:number;
  goalsFor:number; goalsAgainst:number;
};

/** One standings aggregate for the whole archive, instead of two queries per year. */
export async function getTeamSeasonSummaries(
  sql:Sql, competition:CompetitionCode, teamId:number, seasons:readonly number[],
):Promise<TeamSeasonSummary[]> {
  if (!seasons.length) return [];
  const rules=[...new Set(seasons)].map(season=>({season,win_points:pointsForWin(competition,season)}));
  return sql<TeamSeasonSummary[]>`
    WITH rules AS (
      SELECT * FROM jsonb_to_recordset(${sql.json(rules)}::jsonb) AS r(season integer,win_points integer)
    ), valid AS (
      SELECT m.*,r.win_points FROM matches m JOIN rules r ON r.season=m.season
      WHERE m.competition=${competition} AND m.status=ANY(${[...COUNTED_STATUSES]})
        AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))
        AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
    ), sides AS (
      SELECT season,win_points,home_team_id AS team_id,home_goals AS gf,away_goals AS ga FROM valid
      UNION ALL
      SELECT season,win_points,away_team_id,away_goals,home_goals FROM valid
    ), totals AS (
      SELECT s.season,t.id AS team_id,t.name,COUNT(*)::int AS played,
        SUM(s.gf)::int AS gf,SUM(s.ga)::int AS ga,
        SUM(CASE WHEN s.gf>s.ga THEN s.win_points WHEN s.gf=s.ga THEN 1 ELSE 0 END)::int AS points
      FROM sides s JOIN teams t ON t.id=s.team_id GROUP BY s.season,t.id,t.name
    ), ranked AS (
      SELECT *,row_number() OVER(PARTITION BY season ORDER BY points DESC,(gf-ga) DESC,gf DESC,name ASC,team_id ASC)::int AS position FROM totals
    )
    SELECT season,position,played,points,gf AS "goalsFor",ga AS "goalsAgainst"
    FROM ranked WHERE team_id=${teamId} ORDER BY season DESC`;
}


/** BSD-only alternative for teams without legacy match_stats. Provider IDs are explicit. */
export async function getBsdAdvancedStats(sql:Sql,competition:CompetitionCode,season:number,providerTeamId:number):Promise<AdvancedStats> {
  const observations=(await getTeamObservations(sql,competition,season)).filter(r=>r.teamId===providerTeamId);
  const fields=["shots","target","corners","fouls","yellow","red","xg","xga"];
  const rows=observations.filter(r=>fields.some(key=>r.metrics[key]!==null&&r.metrics[key]!==undefined));
  const mean=(key:string,origin?:"origin"|"againstOrigin")=>{
    const known=rows.filter(r=>r.metrics[key]!=null&&(!origin||r[origin]==="provider"));
    return known.length?round2(known.reduce((sum,r)=>sum+r.metrics[key]!,0)/known.length):null;
  };
  return {matchesWithStats:rows.length,matchesWithXg:rows.filter(r=>r.origin==="provider"&&r.metrics.xg!=null).length,
    xgFor:mean("xg","origin"),xgAgainst:mean("xga","againstOrigin"),shots:mean("shots"),shotsOnTarget:mean("target"),
    corners:mean("corners"),fouls:mean("fouls"),yellow:mean("yellow"),red:mean("red")};
}

export type TeamLineup = { formation: string; players: { id: number; name: string; position: string | null }[] };

/** Confirmed starting elevens of a provider team in league matches, as the provider orders them: goalkeeper first, then each line from right to left. */
export async function getTeamLineups(sql: Sql, competition: CompetitionCode, season: number, providerTeamId: number): Promise<TeamLineup[]> {
  const rows = await sql<{ side: Partial<TeamLineup> | null }[]>`
    SELECT lineups->'lineups'->(CASE WHEN home_team_id = ${providerTeamId} THEN 'home' ELSE 'away' END) AS side
    FROM bsd_matches
    WHERE competition = ${competition} AND season = ${season} AND status = 'finished'
      AND ${providerTeamId} IN (home_team_id, away_team_id) AND lineups->>'lineup_status' = 'confirmed'
    ORDER BY utc_date`;
  return rows.flatMap(({ side }) => (side?.formation && Array.isArray(side.players)
    ? [{ formation: side.formation, players: side.players.map((p) => ({ id: Number(p.id), name: String(p.name), position: p.position ?? null })) }] : []));
}
