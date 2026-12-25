import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Sql } from "postgres";
import { mergeRuns, type HistoryFile, type SeasonRun } from "@/lib/season-history";
import { COUNTED_STATUSES } from "./standings";

export type HistoryTeam = { id: number; name: string; short: string };
const SEASONS = 6;

/** Every team of every league in the last seasons, with its results in order. */
export async function getSeasonRuns(sql: Sql, season: number): Promise<{ runs: SeasonRun[]; teams: HistoryTeam[] }> {
  const [rows, file] = await Promise.all([
    sql`
      SELECT s.team AS id, s.season::int AS season, s.competition, string_agg(s.result, '' ORDER BY s.utc_date, s.id) AS results
      FROM (
        SELECT m.id, m.season, m.competition, m.utc_date, side.team,
          CASE WHEN side.gf > side.ga THEN 'W' WHEN side.gf = side.ga THEN 'D' ELSE 'L' END AS result
        FROM matches m
          CROSS JOIN LATERAL (VALUES (m.home_team_id, m.home_goals, m.away_goals), (m.away_team_id, m.away_goals, m.home_goals)) AS side(team, gf, ga)
        WHERE m.season > ${season - SEASONS} AND m.season <= ${season} AND m.status = ANY(${[...COUNTED_STATUSES]})
          AND (m.stage IS NULL OR m.stage IN ('regular-season', 'league-phase'))
          AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
      ) s
      GROUP BY s.team, s.season, s.competition`,
    // The summary of past seasons is optional: without it only the seasons in the database are offered.
    readFile(join(process.cwd(), "demo-data", "season-history.json"), "utf8").then((text) => JSON.parse(text) as HistoryFile, () => null),
  ]);
  const stored = rows.map((r) => ({ id: Number(r.id), season: Number(r.season), competition: r.competition, results: String(r.results) }) as SeasonRun);
  const runs = mergeRuns(stored, file).filter((run) => run.season <= season);
  const ids = [...new Set(runs.map((run) => run.id))];
  const teams = await sql`SELECT id, name, COALESCE(short_name, name) AS short FROM teams WHERE id = ANY(${ids}) ORDER BY short`;
  return { runs, teams: teams.map((t) => ({ id: Number(t.id), name: t.name, short: t.short })) };
}
