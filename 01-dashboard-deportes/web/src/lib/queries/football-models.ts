import type { Sql } from "postgres";
import { footballReport } from "@/lib/football-models";
import type { FootballHistoryRow, FootballForecastStatus } from "@/lib/model-evidence";

/** Shared outcome contract for the visible ledger and its unpaginated counters. */
function forecastOutcomes(sql: Sql, comp: string, season: number) {
  return sql`WITH first_emission AS (
    SELECT DISTINCT ON(match_id) * FROM football_prediction_history
    WHERE comp=${comp} AND season=${season} AND data_cutoff<=issued_at AND issued_at<kickoff
    ORDER BY match_id,issued_at,model_version
  ), classified AS (
    SELECT h.*,m.utc_date AS current_kickoff,
      m.home_goals AS actual_home_goals,m.away_goals AS actual_away_goals,
      CASE
        WHEN m.id IS NULL OR m.home_team_id<>h.home_team_id OR m.away_team_id<>h.away_team_id
          OR m.utc_date<=h.issued_at OR m.status IN ('cancelled','replaced') THEN 'unavailable'
        WHEN m.status='finished' AND m.utc_date<=now()
          AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL THEN 'resolved'
        WHEN m.utc_date<=now() THEN 'awaiting_result'
        ELSE 'scheduled'
      END AS result_status
    FROM first_emission h LEFT JOIN bsd_matches m ON m.id=h.match_id AND m.competition=h.comp AND m.season=h.season
  ) SELECT *,
    CASE WHEN result_status='resolved' THEN actual_home_goals END AS home_goals,
    CASE WHEN result_status='resolved' THEN actual_away_goals END AS away_goals
    FROM classified`;
}

async function hasHistoryAccess(sql: Sql) {
  const [present] = await sql`SELECT to_regclass('public.football_prediction_history') AS name`;
  if (!present?.name) return false;
  const [access] = await sql`SELECT has_table_privilege('public.football_prediction_history','SELECT') AS allowed`;
  return !!access?.allowed;
}

export async function getFootballForecastStatus(sql: Sql, comp: string, season: number): Promise<FootballForecastStatus> {
  const [dates] = await sql`SELECT
    (SELECT imported_at FROM bsd_seasons WHERE competition=${comp} AND season=${season}) AS checked_at,
    (SELECT max(imported_at) FROM bsd_matches WHERE competition=${comp} AND season=${season}) AS detail_updated_at`;
  const status: FootballForecastStatus = {
    checkedAt: dates?.checked_at ? new Date(dates.checked_at).toISOString() : null,
    detailUpdatedAt: dates?.detail_updated_at ? new Date(dates.detail_updated_at).toISOString() : null,
    total: 0, resolved: 0, scheduled: 0, awaitingResult: 0, unavailable: 0,
  };
  if (!await hasHistoryAccess(sql)) return status;
  const [counts] = await sql`SELECT count(*)::int AS total,
    count(*) FILTER(WHERE result_status='resolved')::int AS resolved,
    count(*) FILTER(WHERE result_status='scheduled')::int AS scheduled,
    count(*) FILTER(WHERE result_status='awaiting_result')::int AS awaiting_result,
    count(*) FILTER(WHERE result_status='unavailable')::int AS unavailable
    FROM (${forecastOutcomes(sql, comp, season)}) outcomes`;
  return { ...status, total: counts.total, resolved: counts.resolved, scheduled: counts.scheduled,
    awaitingResult: counts.awaiting_result, unavailable: counts.unavailable };
}

export async function getFootballForecastHistory(
  sql: Sql,
  comp: string,
  season: number,
): Promise<FootballHistoryRow[]> {
  if (!await hasHistoryAccess(sql)) return [];
  const rows = await sql`${forecastOutcomes(sql, comp, season)} ORDER BY kickoff,match_id LIMIT 1000`;
  return rows.map((r) => ({
    ...r,
    match_id: Number(r.match_id),
    kickoff: new Date(r.kickoff).toISOString(),
    issued_at: new Date(r.issued_at).toISOString(),
    data_cutoff: new Date(r.data_cutoff).toISOString(),
    current_kickoff: r.current_kickoff ? new Date(r.current_kickoff).toISOString() : null,
    home_goals:
      r.home_goals == null || r.away_goals == null
        ? null
        : Number(r.home_goals),
    away_goals:
      r.home_goals == null || r.away_goals == null
        ? null
        : Number(r.away_goals),
  })) as FootballHistoryRow[];
}

export async function getFootballModelReport(
  sql: Sql,
  competition: string,
  season: number,
) {
  const [present] =
    await sql`SELECT to_regclass('public.football_model_reports') AS name`;
  if (!present?.name) return null;
  const [access] =
    await sql`SELECT has_table_privilege('public.football_model_reports','SELECT') AS allowed`;
  if (!access?.allowed) return null;
  const [row] =
    await sql`SELECT report FROM football_model_reports WHERE comp=${competition} AND season=${season}`;
  const report = footballReport(row?.report);
  if (!report) return null;
  const mappings =
    await sql`SELECT provider_team_id,local_team_id FROM bsd_team_map`;
  const ids = new Map(
    mappings.map((r) => [Number(r.provider_team_id), Number(r.local_team_id)]),
  );
  return {
    ...report,
    fixtures: report.fixtures.map((f) => ({
      ...f,
      home_local_id: ids.get(f.home_team_id),
      away_local_id: ids.get(f.away_team_id),
    })),
    provisional_simulation: report.provisional_simulation
      ? {
          ...report.provisional_simulation,
          teams: report.provisional_simulation.teams.map((t) => ({
            ...t,
            local_id: ids.get(t.team_id),
          })),
        }
      : null,
    simulation: report.simulation
      ? {
          ...report.simulation,
          teams: report.simulation.teams.map((t) => ({
            ...t,
            local_id: ids.get(t.team_id),
          })),
        }
      : null,
  };
}
