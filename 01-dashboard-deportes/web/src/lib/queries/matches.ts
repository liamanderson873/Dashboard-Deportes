import type { PendingQuery, Row, Sql } from "postgres";
import type { CompetitionCode } from "@/lib/competitions";
import type { MatchRow } from "@/lib/matches";
import { COUNTED_STATUSES } from "@/lib/queries/standings";

export type MatchdaySummary = { matchday: number; total: number; played: number };

export async function getMatchdays(
  sql: Sql,
  competition: CompetitionCode,
  season: number,
): Promise<MatchdaySummary[]> {
  const statuses = [...COUNTED_STATUSES];
  return sql<MatchdaySummary[]>`
    SELECT
      matchday::int AS matchday,
      COUNT(*)::int AS total,
      (COUNT(*) FILTER (
        WHERE status = ANY(${statuses})
          AND home_goals IS NOT NULL AND away_goals IS NOT NULL
      ))::int AS played
    FROM matches
    WHERE competition = ${competition} AND season = ${season}
      AND (stage IS NULL OR stage IN ('regular-season', 'league-phase'))
      AND matchday IS NOT NULL
    GROUP BY matchday
    ORDER BY matchday`;
}

export type MatchSqlRow = {
  id: number;
  matchday: number | null;
  stage?: string | null;
  utc_date: Date;
  status: string;
  home_goals: number | null;
  away_goals: number | null;
  home_ht_goals: number | null;
  away_ht_goals: number | null;
  home_id: number;
  home_name: string;
  home_short: string;
  home_tla: string | null;
  home_crest: string | null;
  away_id: number;
  away_name: string;
  away_short: string;
  away_tla: string | null;
  away_crest: string | null;
};

export function toMatchRow(r: MatchSqlRow): MatchRow {
  return {
    id: r.id,
    matchday: r.matchday,
    stage: r.stage ?? null,
    utcDate: r.utc_date,
    status: r.status,
    homeGoals: r.home_goals,
    awayGoals: r.away_goals,
    homeHtGoals: r.home_ht_goals,
    awayHtGoals: r.away_ht_goals,
    home: {
      id: r.home_id,
      name: r.home_name,
      shortName: r.home_short,
      tla: r.home_tla,
      crest: r.home_crest,
    },
    away: {
      id: r.away_id,
      name: r.away_name,
      shortName: r.away_short,
      tla: r.away_tla,
      crest: r.away_crest,
    },
  };
}

/** Matches of the regular season with both teams, kept to those `rest` asks for. */
async function matchesOf(sql: Sql, competition: CompetitionCode, season: number, rest: PendingQuery<Row[]>): Promise<MatchRow[]> {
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
      AND (m.stage IS NULL OR m.stage IN ('regular-season', 'league-phase'))
      ${rest}`;
  return rows.map(toMatchRow);
}

export const getMatchesByMatchday = (sql: Sql, competition: CompetitionCode, season: number, matchday: number) =>
  matchesOf(sql, competition, season, sql`AND m.matchday = ${matchday} ORDER BY m.utc_date, m.id`);

/** The last results of the season, newest first. */
export const getLatestResults = (sql: Sql, competition: CompetitionCode, season: number, many = 16) =>
  matchesOf(sql, competition, season, sql`
    AND m.status = ANY(${[...COUNTED_STATUSES]}) AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
    ORDER BY m.utc_date DESC, m.id DESC LIMIT ${many}`);

/**
 * The matchday the season is on; else the first; null without matchdays.
 * A few matches brought forward do not count: the round must be half played or follow one that has started.
 */
export function defaultMatchday(days: MatchdaySummary[]): number | null {
  if (days.length === 0) return null;
  const sorted = [...days].sort((a, b) => a.matchday - b.matchday);
  const reached = sorted.filter((d, i) => d.played > 0 && (i === 0 || sorted[i - 1].played > 0 || d.played * 2 >= d.total));
  return (reached.at(-1) ?? sorted[0]).matchday;
}
