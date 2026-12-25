import type { Sql } from "postgres";
import { competitionByCode, COMPETITIONS, type CompetitionCode } from "@/lib/competitions";
import type { Listed } from "@/lib/directory";

const CODES = COMPETITIONS.map((c) => c.code);

/** Every team and player with a page, once, in the last season they have. */
export async function getDirectory(sql: Sql): Promise<Listed[]> {
  // Player data and the NBA are optional imports.
  const [has] = await sql`SELECT to_regclass('public.bsd_player_matches') AS football, to_regclass('public.nba_players') AS nba`;
  const [teams, players, nbaTeams, nbaPlayers] = await Promise.all([
    sql`SELECT DISTINCT ON (t.id) t.id, t.name, concat_ws(' ', t.short_name, t.tla) AS also, m.competition, m.season
      FROM teams t JOIN matches m ON t.id IN (m.home_team_id, m.away_team_id)
      WHERE m.competition = ANY(${CODES}) ORDER BY t.id, m.season DESC`,
    has.football ? sql`SELECT DISTINCT ON (p.id) p.id, p.name, s.competition, s.season, t.name AS team, mp.local_team_id, coalesce(played.minutes, 0) AS minutes
      FROM bsd_players p JOIN bsd_squads s ON s.player_id = p.id JOIN bsd_teams t ON t.id = s.team_id
      LEFT JOIN bsd_team_map mp ON mp.provider_team_id = t.id
      LEFT JOIN (SELECT player_id, sum(minutes) AS minutes FROM bsd_player_matches GROUP BY player_id) played ON played.player_id = p.id
      WHERE s.competition = ANY(${CODES}) ORDER BY p.id, s.season DESC` : [],
    has.nba ? sql`SELECT t.id, t.name, t.abbreviation, max(p.season) AS season FROM nba_teams t JOIN nba_players p ON p.team_id = t.id GROUP BY t.id, t.name, t.abbreviation` : [],
    has.nba ? sql`SELECT DISTINCT ON (p.id) p.id, p.name, p.season, p.team_id, t.name AS team,
        coalesce((p.metrics->>'gp')::float * (p.metrics->>'min')::float, 0) AS minutes
      FROM nba_players p JOIN nba_teams t ON t.id = p.team_id ORDER BY p.id, p.season DESC` : [],
  ]);
  const league = (code: string) => competitionByCode(code as CompetitionCode);
  return [
    ...teams.map((t): Listed => ({ kind: "team", name: t.name, also: t.also, detail: league(t.competition).name, href: `/${league(t.competition).slug}/${t.season}/equipo/${t.id}`, sport: "football", team: Number(t.id), weight: 0 })),
    ...nbaTeams.map((t): Listed => ({ kind: "team", name: t.name, also: t.abbreviation, detail: "NBA", href: `/nba/${t.season}/equipo/${t.id}`, sport: "nba", team: Number(t.id), weight: 0 })),
    ...players.map((p): Listed => ({ kind: "player", name: p.name, also: "", detail: `${p.team}, ${league(p.competition).name}`, href: `/${league(p.competition).slug}/${p.season}/jugador/${p.id}`, sport: "football", team: p.local_team_id === null ? null : Number(p.local_team_id), weight: Number(p.minutes) })),
    ...nbaPlayers.map((p): Listed => ({ kind: "player", name: p.name, also: "", detail: `${p.team}, NBA`, href: `/nba/${p.season}/jugador/${p.id}`, sport: "nba", team: Number(p.team_id), weight: Number(p.minutes) })),
  ];
}
