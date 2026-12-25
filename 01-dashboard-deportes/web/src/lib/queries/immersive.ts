import type { Sql } from "postgres";
import { competitionByCode, type CompetitionCode } from "@/lib/competitions";
import { finite, footballShots, type FootballShot } from "@/lib/football-events";
import type { GoalClockData } from "@/lib/goal-clock";
import { modelShotXg } from "@/lib/football-xg";
import { replayShots, type Replay } from "@/lib/replay";
import { slimRound, type RoundMatch, type RoundTeam } from "@/lib/round";
import type { SeasonResult } from "@/lib/season-table";
import { footballPoint, goalMouth, type CloudShot } from "@/lib/shot-cloud";
import { packKind, type LensData, type LensTeam } from "@/lib/shot-lens";
import { COUNTED_STATUSES } from "./standings";

export type SeasonTeam = { id: number; name: string; short: string };
export type SeasonData = { teams: SeasonTeam[]; results: SeasonResult[] };

/** The matches behind the table, in date order. Same filter as getStandings. */
export async function getSeasonResults(
  sql: Sql,
  competition: CompetitionCode,
  season: number,
): Promise<SeasonData> {
  const rows = await sql`
    SELECT m.home_team_id AS home, m.away_team_id AS away, m.home_goals AS hg, m.away_goals AS ag, m.utc_date,
      h.name AS home_name, COALESCE(h.short_name, h.name) AS home_short,
      a.name AS away_name, COALESCE(a.short_name, a.name) AS away_short
    FROM matches m JOIN teams h ON h.id = m.home_team_id JOIN teams a ON a.id = m.away_team_id
    WHERE m.competition = ${competition} AND m.season = ${season}
      AND m.status = ANY(${[...COUNTED_STATUSES]})
      AND (m.stage IS NULL OR m.stage IN ('regular-season', 'league-phase'))
      AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
    ORDER BY m.utc_date, m.id`;
  const teams = new Map<number, SeasonTeam>();
  const results = rows.map((r) => {
    const home = Number(r.home), away = Number(r.away);
    teams.set(home, { id: home, name: r.home_name, short: r.home_short });
    teams.set(away, { id: away, name: r.away_name, short: r.away_short });
    return { home, away, hg: Number(r.hg), ag: Number(r.ag), date: new Date(r.utc_date).toISOString() };
  });
  return { teams: [...teams.values()], results };
}

const names = async (sql: Sql, shots: FootballShot[]) => {
  const ids = [...new Set(shots.flatMap((s) => (s.playerId === null ? [] : [s.playerId])))];
  const rows = ids.length ? await sql`SELECT id, name FROM bsd_players WHERE id = ANY(${ids})` : [];
  return new Map(rows.map((r) => [Number(r.id), String(r.name)]));
};

type MatchShots = Omit<Replay, "shots" | "home" | "away"> & { home: RoundTeam; away: RoundTeam; shots: FootballShot[] };
const WITH_SHOTS = (sql: Sql, competition: CompetitionCode, season: number) => sql`
  m.competition = ${competition} AND m.season = ${season} AND m.status = 'finished'
    AND m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
    AND jsonb_typeof(m.stats->'shotmap') = 'array' AND jsonb_array_length(m.stats->'shotmap') > 0`;
/** Latest finished matches that came with their shots, of the whole season or of one matchday. */
async function latestShots(sql: Sql, competition: CompetitionCode, season: number, limit: number, matchday?: number, match?: number): Promise<MatchShots[]> {
  const rows = await sql`
    SELECT m.id, m.utc_date, m.home_goals, m.away_goals, m.stats->'shotmap' AS shots,
      h.name AS home, a.name AS away, hm.local_team_id AS home_local, am.local_team_id AS away_local,
      COALESCE(ht.short_name, h.name) AS home_short, COALESCE(at.short_name, a.name) AS away_short,
      COALESCE(trim(ht.tla), upper(left(h.name, 3))) AS home_code, COALESCE(trim(at.tla), upper(left(a.name, 3))) AS away_code
    FROM bsd_matches m
      JOIN bsd_teams h ON h.id = m.home_team_id JOIN bsd_teams a ON a.id = m.away_team_id
      LEFT JOIN bsd_team_map hm ON hm.provider_team_id = h.id LEFT JOIN teams ht ON ht.id = hm.local_team_id
      LEFT JOIN bsd_team_map am ON am.provider_team_id = a.id LEFT JOIN teams at ON at.id = am.local_team_id
    WHERE ${WITH_SHOTS(sql, competition, season)} ${matchday === undefined ? sql`` : sql`AND m.matchday = ${matchday}`} ${match === undefined ? sql`` : sql`AND m.id = ${match}`}
    ORDER BY m.utc_date DESC, m.id DESC LIMIT ${limit}`;
  const local = (v: unknown) => (v == null ? null : Number(v));
  return rows.map((r) => ({
    id: Number(r.id),
    date: new Date(r.utc_date).toISOString(),
    home: { localId: local(r.home_local), name: r.home, short: r.home_short, code: r.home_code },
    away: { localId: local(r.away_local), name: r.away, short: r.away_short, code: r.away_code },
    homeGoals: Number(r.home_goals),
    awayGoals: Number(r.away_goals),
    shots: footballShots(r.shots),
  }));
}

export async function getReplays(sql: Sql, competition: CompetitionCode, season: number, limit = 6): Promise<Replay[]> {
  const matches = await latestShots(sql, competition, season, limit);
  const players = await names(sql, matches.flatMap((m) => m.shots));
  return matches.map((m) => ({ ...m, shots: replayShots(m.shots, players) }));
}

/** Matchdays with enough matches to fill the table, the latest first. One brought forward does not make a round. */
export async function getRoundDays(sql: Sql, competition: CompetitionCode, season: number): Promise<number[]> {
  const rows = await sql`
    SELECT m.matchday::int AS day FROM bsd_matches m
    WHERE ${WITH_SHOTS(sql, competition, season)} AND m.matchday IS NOT NULL
    GROUP BY m.matchday HAVING count(*) >= 6 ORDER BY m.matchday DESC`;
  return rows.map((r) => r.day);
}

/** Every match of a matchday with its shots, in the order they were played. */
export async function getRound(sql: Sql, competition: CompetitionCode, season: number, day: number): Promise<RoundMatch[]> {
  const matches = (await latestShots(sql, competition, season, 20, day)).reverse();
  const players = await names(sql, matches.flatMap((m) => m.shots));
  return slimRound(matches.map((m) => ({ ...m, shots: replayShots(m.shots, players) })));
}

/** Every goal of the season with its minute, for the clock. Matches that came without shots are left out. */
export async function getGoalClock(sql: Sql, competition: CompetitionCode, season: number): Promise<GoalClockData> {
  const rows = await latestShots(sql, competition, season, 1000), known = await names(sql, rows.flatMap((m) => m.shots.filter((s) => s.outcome === "goal")));
  const teams: GoalClockData["teams"] = [], seat = (team: RoundTeam) => {
    const at = teams.findIndex((t) => t.name === team.name);
    return at >= 0 ? at : teams.push({ id: teams.length, localId: team.localId, name: team.name, short: team.short }) - 1;
  };
  const matches = rows.reverse().map((m) => ({ id: m.id, home: seat(m.home), away: seat(m.away), score: [m.homeGoals, m.awayGoals] as const }));
  const goals = rows.flatMap((m, i) => replayShots(m.shots.filter((s) => s.outcome === "goal"), known).map((s): GoalClockData["goals"][number] => {
    const [minute, added = 0] = s.raw!.minute.split("+").map(Number);
    return [minute, added, i, s.home ? 1 : 0, s.own ? 1 : 0, s.player];
  }));
  return { teams, matches, goals };
}

export type FeaturedGoal = {
  matchId: number;
  player: string;
  minute: string;
  /** Goals when the ball went in, this one included. */
  homeGoals: number;
  awayGoals: number;
  home: Replay["home"];
  away: Replay["away"];
  scorerHome: boolean;
  probability: number;
  distance: number;
  /** Metres: x across the pitch (0 to 68), d to the goal line, z above the grass. */
  start: { x: number; d: number; z: number };
  end: { x: number; d: number; z: number };
};

/** The least likely recent goals from open play, one per player, by our own shot model. */
export async function getFeaturedGoals(sql: Sql, competition: CompetitionCode, season: number, limit = 4): Promise<FeaturedGoal[]> {
  const matches = await latestShots(sql, competition, season, 40);
  const goals = matches.flatMap((m) => {
    const time = (s: FootballShot) => s.minute.split("+").reduce((sum, v) => sum + Number(v), 0);
    const scored = m.shots.filter((s) => s.outcome === "goal").sort((a, b) => time(a) - time(b));
    return scored.flatMap((s, i) => {
      const probability = modelShotXg(s);
      if (probability === null || !s.gm || s.playerId === null || s.situation === "penalty") return [];
      const from = footballPoint(s.x, s.y), to = goalMouth(s.gm.y, s.gm.z);
      const until = scored.slice(0, i + 1);
      return [{
        playerId: s.playerId,
        goal: {
          matchId: m.id,
          minute: s.minute,
          home: m.home,
          away: m.away,
          homeGoals: until.filter((g) => g.home).length,
          awayGoals: until.filter((g) => !g.home).length,
          scorerHome: s.home,
          probability,
          distance: Math.hypot(from.x, from.d),
          start: { x: from.x + 34, d: from.d, z: 0 },
          end: { x: to.x + 34, d: 0, z: to.z },
        },
      }];
    });
  }).sort((a, b) => a.goal.probability - b.goal.probability);
  const first = goals.filter((g, i) => goals.findIndex((o) => o.playerId === g.playerId) === i).slice(0, limit);
  const rows = first.length ? await sql`SELECT id, name FROM bsd_players WHERE id = ANY(${first.map((g) => g.playerId)})` : [];
  const known = new Map(rows.map((r) => [Number(r.id), String(r.name)]));
  return first.flatMap(({ playerId, goal }) => {
    const player = known.get(playerId);
    return player ? [{ ...goal, player }] : [];
  });
}

const KEPT = (sql: Sql) => sql`jsonb_typeof(s->'pos'->'x') = 'number' AND jsonb_typeof(s->'pos'->'y') = 'number'
    AND COALESCE(s->>'sit', '') NOT IN ('shootout', 'own-goal') AND COALESCE(s->>'gtype', '') <> 'own'`;
const SHOT_ROWS = (sql: Sql, season: number) => sql`
  FROM bsd_matches m CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(m.stats->'shotmap') = 'array' THEN m.stats->'shotmap' ELSE '[]'::jsonb END) s
  WHERE m.season = ${season} AND m.status = 'finished' AND ${KEPT(sql)}`;

/** The same shots as the cloud, with who took each one and how. */
export async function getLensData(sql: Sql, season: number): Promise<LensData> {
  const [rows, sides] = await Promise.all([
    sql`SELECT m.id, m.competition, m.home_team_id, m.away_team_id, (s->'pos'->>'x')::float AS x, (s->'pos'->>'y')::float AS y,
        s->>'type' = 'goal' AS goal, (s->>'home')::boolean AS home, s->>'body' AS body, s->>'sit' AS sit, s->'xg' AS xg,
        s->'gm'->'y' AS gy, s->'gm'->'z' AS gz, s->'player_id' AS player, p.name, (n - 1)::int AS n
      FROM bsd_matches m CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(m.stats->'shotmap') = 'array' THEN m.stats->'shotmap' ELSE '[]'::jsonb END) WITH ORDINALITY AS shot(s, n)
        LEFT JOIN bsd_players p ON p.id::text = s->>'player_id'
      WHERE m.season = ${season} AND m.status = 'finished' AND jsonb_typeof(s->'home') = 'boolean' AND ${KEPT(sql)}
      ORDER BY (s->>'type' = 'goal') DESC, m.utc_date, m.id, n`,
    sql`SELECT t.id, t.name, COALESCE(l.short_name, t.name) AS short, mp.local_team_id FROM bsd_teams t
      LEFT JOIN bsd_team_map mp ON mp.provider_team_id = t.id LEFT JOIN teams l ON l.id = mp.local_team_id`,
  ]);
  const known = new Map(sides.map((t) => [Number(t.id), t]));
  const seats = <T,>(list: T[]) => { const places = new Map<number, number>(); return (id: number, make: () => T) => { if (!places.has(id)) places.set(id, list.push(make()) - 1); return places.get(id)!; }; };
  const data: LensData = { teams: [], matches: [], players: [], goals: 0, x: [], y: [], xg: [], kind: [], match: [], player: [], n: [], mouth: [] };
  const seatTeam = seats(data.teams), seatMatch = seats(data.matches), seatPlayer = seats(data.players);
  for (const r of rows) {
    const team = (id: number) => seatTeam(id, (): LensTeam => {
      const t = known.get(id);
      return { localId: t?.local_team_id == null ? null : Number(t.local_team_id), name: String(t?.name ?? ""), short: String(t?.short ?? ""), league: competitionByCode(r.competition).slug };
    });
    const home = team(Number(r.home_team_id)), away = team(Number(r.away_team_id));
    const at = footballPoint(r.x, r.y), xg = finite(r.xg), who = finite(r.player), gy = finite(r.gy), gz = finite(r.gz);
    data.x.push(Math.round(at.x * 100));
    data.y.push(Math.round(at.d * 100));
    data.xg.push(xg === null ? -1 : Math.round(xg * 1000));
    data.kind.push(packKind(r.home, r.body, r.sit));
    data.match.push(seatMatch(Number(r.id), () => [Number(r.id), home, away]));
    data.player.push(who === null || r.name == null ? -1 : seatPlayer(who, () => [who, String(r.name)]));
    data.n.push(r.n);
    if (!r.goal) continue;
    const mouth = gy === null || gz === null ? null : goalMouth(gy, gz);
    data.goals++;
    data.mouth.push(mouth && [Math.round(mouth.x * 100), Math.round(mouth.z * 100)]);
  }
  return data;
}

export type OneShot = { shot: FootballShot; player: string; home: RoundTeam; away: RoundTeam; score: [number, number]; competition: string };
/** One shot of a match, whole, to play it again. */
export async function getOneShot(sql: Sql, season: number, match: number, n: number): Promise<OneShot | null> {
  const [found] = await sql`SELECT competition FROM bsd_matches WHERE id = ${match} AND season = ${season}`;
  if (!found) return null;
  const rows = await latestShots(sql, found.competition, season, 1, undefined, match), m = rows[0], shot = m?.shots.find((s) => s.key === String(n));
  if (!shot) return null;
  const known = await names(sql, [shot]);
  return { shot, player: (shot.playerId !== null && known.get(shot.playerId)) || "", home: m.home, away: m.away, score: [m.homeGoals, m.awayGoals], competition: competitionByCode(found.competition).slug };
}

/** Every shot of the season in the six leagues, without own goals or shootouts. */
export async function getFootballCloud(sql: Sql, season: number): Promise<CloudShot[]> {
  const rows = await sql`
    SELECT (s->'pos'->>'x')::float AS x, (s->'pos'->>'y')::float AS y, s->>'type' = 'goal' AS goal,
      s->'gm'->'y' AS gy, s->'gm'->'z' AS gz ${SHOT_ROWS(sql, season)}`;
  return rows.map((r) => {
    const gy = finite(r.gy), gz = finite(r.gz);
    return {
      ...footballPoint(r.x, r.y),
      hit: Boolean(r.goal),
      mouth: r.goal && gy !== null && gz !== null ? goalMouth(gy, gz) : null,
    };
  });
}

export async function getNbaCloud(sql: Sql, season: number): Promise<CloudShot[]> {
  const rows = await sql`SELECT x, y, made FROM nba_shots WHERE season = ${season} AND x IS NOT NULL AND y IS NOT NULL ORDER BY id`;
  return rows.map((r) => ({ x: Number(r.x) * 0.3048, d: Number(r.y) * 0.3048, hit: Boolean(Number(r.made)) }));
}

/** [metres from the centre, metres to the goal line, goal, xG] */
export type PlayerShot = [number, number, 0 | 1, number | null];

export async function getPlayerShots(sql: Sql, competition: CompetitionCode, season: number, player: number): Promise<PlayerShot[]> {
  const rows = await sql`
    SELECT (s->'pos'->>'x')::float AS x, (s->'pos'->>'y')::float AS y, s->>'type' = 'goal' AS goal, s->'xg' AS xg
    ${SHOT_ROWS(sql, season)} AND m.competition = ${competition} AND s->>'player_id' = ${String(player)}
    ORDER BY m.utc_date, m.id`;
  return rows.map((r) => {
    const p = footballPoint(r.x, r.y);
    return [Math.round(p.x * 100) / 100, Math.round(p.d * 100) / 100, r.goal ? 1 : 0, finite(r.xg)];
  });
}

export type ShotTotals = { football: number; goals: number; leagues: number; nba: number; nbaMade: number };
export async function getShotTotals(sql: Sql, season: number): Promise<ShotTotals> {
  const [[football], [present]] = await Promise.all([
    sql`SELECT count(*)::int AS n, (count(*) FILTER (WHERE s->>'type' = 'goal'))::int AS goals,
      count(DISTINCT m.competition)::int AS leagues ${SHOT_ROWS(sql, season)}`,
    sql`SELECT to_regclass('public.nba_shots') AS name`,
  ]);
  const [nba] = present?.name
    ? await sql`SELECT count(*)::int AS n, COALESCE(sum(made), 0)::int AS made FROM nba_shots WHERE season = ${season} AND x IS NOT NULL AND y IS NOT NULL`
    : [{ n: 0, made: 0 }];
  return { football: football.n, goals: football.goals, leagues: football.leagues, nba: nba.n, nbaMade: nba.made };
}

export type ScorerCard = {
  id: number;
  name: string;
  team: string;
  localId: number | null;
  goals: number;
  shots: number;
  minutes: number;
  xg: number | null;
};
/** Goals against expected goals for everyone with enough shots to compare. */
export async function getScorerCards(sql: Sql, competition: CompetitionCode, season: number): Promise<ScorerCard[]> {
  const rows = await sql`
    SELECT p.id, p.name, min(COALESCE(lt.short_name, t.name)) AS team, min(tm.local_team_id) AS local_id,
      sum(pm.minutes)::int AS minutes, COALESCE(sum((pm.metrics->>'goals')::float), 0)::int AS goals,
      sum((pm.metrics->>'total_shots')::float)::int AS shots, sum((pm.metrics->>'expected_goals')::float) AS xg
    FROM bsd_player_matches pm JOIN bsd_matches m ON m.id = pm.match_id
      JOIN bsd_players p ON p.id = pm.player_id JOIN bsd_teams t ON t.id = pm.team_id
      LEFT JOIN bsd_team_map tm ON tm.provider_team_id = t.id LEFT JOIN teams lt ON lt.id = tm.local_team_id
    WHERE m.competition = ${competition} AND m.season = ${season} AND m.status = 'finished'
    GROUP BY p.id, p.name
    HAVING sum((pm.metrics->>'total_shots')::float) >= 12 AND sum(pm.minutes) >= 450
    ORDER BY goals DESC, minutes, p.id`;
  return rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    team: r.team,
    localId: r.local_id == null ? null : Number(r.local_id),
    goals: r.goals,
    shots: r.shots,
    minutes: r.minutes,
    xg: r.xg == null ? null : Number(r.xg),
  }));
}

export type NbaShooter = { id: number; name: string; team: string; twos: [made: number, taken: number]; threes: [made: number, taken: number]; points: number };
/** Leading scorers from the field. Free throws are not in the shot data. */
export async function getNbaShooters(sql: Sql, season: number, limit = 12): Promise<NbaShooter[]> {
  const rows = await sql`
    SELECT s.player_id, p.name, COALESCE(t.name, '') AS team, sum(s.made * s.value)::int AS points,
      (count(*) FILTER (WHERE s.value = 2))::int AS twos, COALESCE(sum(s.made) FILTER (WHERE s.value = 2), 0)::int AS twos_made,
      (count(*) FILTER (WHERE s.value = 3))::int AS threes, COALESCE(sum(s.made) FILTER (WHERE s.value = 3), 0)::int AS threes_made
    FROM nba_shots s
    JOIN nba_players p ON p.id = s.player_id AND p.season = s.season
    LEFT JOIN nba_teams t ON t.id = p.team_id
    WHERE s.season = ${season}
    GROUP BY s.player_id, p.name, t.name ORDER BY points DESC, s.player_id LIMIT ${limit}`;
  return rows.map((r) => ({
    id: Number(r.player_id), name: r.name, team: r.team, points: r.points,
    twos: [r.twos_made, r.twos], threes: [r.threes_made, r.threes],
  }));
}

/** [feet to the right, feet from the hoop line, made] */
export type NbaPlayerShot = [number, number, 0 | 1];
export async function getNbaPlayerShots(sql: Sql, season: number, player: number): Promise<NbaPlayerShot[]> {
  const rows = await sql`SELECT x, y, made FROM nba_shots WHERE season = ${season} AND player_id = ${player} AND x IS NOT NULL AND y IS NOT NULL ORDER BY id`;
  return rows.map((r) => [Math.round(Number(r.x) * 10) / 10, Math.round(Number(r.y) * 10) / 10, Number(r.made) ? 1 : 0]);
}
