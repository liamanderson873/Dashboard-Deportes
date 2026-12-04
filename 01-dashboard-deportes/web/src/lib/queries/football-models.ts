import type { Sql } from "postgres";
import { footballReport } from "@/lib/football-models";

export async function getFootballModelReport(sql: Sql, competition: string, season: number) {
  const [present] = await sql`SELECT to_regclass('public.football_model_reports') AS name`;
  if (!present?.name) return null;
  const [access] = await sql`SELECT has_table_privilege('public.football_model_reports','SELECT') AS allowed`;
  if (!access?.allowed) return null;
  const [row] = await sql`SELECT report FROM football_model_reports WHERE comp=${competition} AND season=${season}`;
  const report = footballReport(row?.report);
  if (!report) return null;
  const mappings = await sql`SELECT provider_team_id,local_team_id FROM bsd_team_map`;
  const ids = new Map(mappings.map(r => [Number(r.provider_team_id), Number(r.local_team_id)]));
  return { ...report,
    fixtures: report.fixtures.map(f => ({ ...f, home_local_id: ids.get(f.home_team_id), away_local_id: ids.get(f.away_team_id) })),
    provisional_simulation: report.provisional_simulation ? { ...report.provisional_simulation, teams: report.provisional_simulation.teams.map(t => ({...t,local_id:ids.get(t.team_id)})) } : null,
    simulation: report.simulation ? { ...report.simulation, teams: report.simulation.teams.map(t => ({ ...t, local_id: ids.get(t.team_id) })) } : null,
  };
}
