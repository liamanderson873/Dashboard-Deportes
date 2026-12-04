import type { Sql } from "postgres";
import { footballReport } from "@/lib/football-models";
import type { FootballHistoryRow } from "@/lib/model-evidence";

export async function getFootballForecastHistory(
  sql: Sql,
  comp: string,
  season: number,
): Promise<FootballHistoryRow[]> {
  const [present] =
    await sql`SELECT to_regclass('public.football_prediction_history') AS name`;
  if (!present?.name) return [];
  const [access] =
    await sql`SELECT has_table_privilege('public.football_prediction_history','SELECT') AS allowed`;
  if (!access?.allowed) return [];
  const rows = await sql`WITH first_emission AS (
    SELECT DISTINCT ON(match_id) * FROM football_prediction_history
    WHERE comp=${comp} AND season=${season} AND data_cutoff<=issued_at AND issued_at<kickoff
    ORDER BY match_id,issued_at,model_version
  ) SELECT h.*,
    CASE WHEN m.status='finished' AND m.utc_date>h.issued_at THEN m.home_goals END AS home_goals,
    CASE WHEN m.status='finished' AND m.utc_date>h.issued_at THEN m.away_goals END AS away_goals
    FROM first_emission h LEFT JOIN bsd_matches m ON m.id=h.match_id AND m.competition=h.comp
      AND m.season=h.season AND m.home_team_id=h.home_team_id AND m.away_team_id=h.away_team_id
    ORDER BY h.kickoff,h.match_id LIMIT 1000`;
  return rows.map((r) => ({
    ...r,
    match_id: Number(r.match_id),
    kickoff: new Date(r.kickoff).toISOString(),
    issued_at: new Date(r.issued_at).toISOString(),
    data_cutoff: new Date(r.data_cutoff).toISOString(),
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
