import type { Sql } from "postgres";
import type {
  NbaData,
  NbaMetrics,
  NbaGameLine,
  NbaShot,
  NbaModel,
} from "@/lib/nba";

const metrics = (raw: Record<string, unknown>): NbaMetrics =>
  Object.fromEntries(
    Object.entries(raw).filter(
      ([, v]) => (typeof v === "number" && Number.isFinite(v)) || v === null,
    ),
  ) as NbaMetrics;
const date = (v: unknown) =>
  v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
export async function nbaSeasons(sql: Sql): Promise<number[]> {
  const [schema] = await sql`SELECT to_regclass('public.nba_games') AS present`;
  if (!schema?.present) return [];
  const rows =
    await sql`SELECT DISTINCT season FROM nba_games ORDER BY season DESC`;
  return rows.map((r) => Number(r.season));
}
export async function getNbaData(sql: Sql, season: number, profile?: { kind: "player" | "game" | "team"; id: string }): Promise<NbaData> {
  const seasons = await nbaSeasons(sql);
  const empty: NbaData = {
    season,
    seasons,
    teams: [],
    players: [],
    games: [],
    models: {},
    sources: [],
    shotCount: 0,
    playerGameCount: 0,
  };
  if (!seasons.includes(season)) return empty;
  const playerFilter = profile?.kind === "player" ? sql`AND id=${profile.id}`
    : profile?.kind === "team" ? sql`AND team_id=${profile.id}`
    : profile?.kind === "game" ? sql`AND id IN (SELECT player_id FROM nba_player_games WHERE season=${season} AND game_id=${profile.id})`
    : sql``;
  const gameFilter = profile?.kind === "player" ? sql`AND id IN (SELECT game_id FROM nba_player_games WHERE season=${season} AND player_id=${profile.id})`
    : profile?.kind === "team" ? sql`AND (home_id=${profile.id} OR away_id=${profile.id})`
    : profile?.kind === "game" ? sql`AND id=${profile.id}`
    : sql``;
  const [teams, players, games, models, sources, counts] = await Promise.all([
    sql`SELECT t.*,s.metrics FROM nba_teams t JOIN nba_team_stats s ON s.team_id=t.id WHERE s.season=${season} ORDER BY t.name`,
    sql`SELECT id,name,team_id,position,metrics FROM nba_players WHERE season=${season} ${playerFilter} ORDER BY name`,
    sql`SELECT id,game_date,home_id,away_id,home_pts,away_pts,status FROM nba_games WHERE season=${season} ${gameFilter} ORDER BY game_date,id`,
    profile ? [] : sql`SELECT kind,metadata,predictions FROM nba_models WHERE season=${season} AND kind<>'laboratory'`,
    sql`SELECT dataset,metadata FROM nba_sources WHERE season=${season}`,
    sql`SELECT count(*) AS n,(SELECT count(*) FROM nba_games WHERE season=${season} AND status='finished') AS finished,(SELECT count(DISTINCT game_id) FROM nba_player_games WHERE season=${season}) AS individual_games FROM nba_shots WHERE season=${season}`,
  ]);
  return {
    season,
    seasons,
    teams: teams.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      abbreviation: String(r.abbreviation),
      conference: String(r.conference),
      metrics: metrics(r.metrics),
    })),
    players: players.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      teamId: Number(r.team_id),
      position: r.position == null ? null : String(r.position),
      metrics: metrics(r.metrics),
    })),
    games: games.map((r) => ({
      id: String(r.id),
      date: date(r.game_date),
      homeId: Number(r.home_id),
      awayId: Number(r.away_id),
      homePts: r.home_pts == null ? null : Number(r.home_pts),
      awayPts: r.away_pts == null ? null : Number(r.away_pts),
      status: String(r.status),
    })),
    models: Object.fromEntries(
      models.map((r) => [
        r.kind,
        {
          kind: r.kind,
          metadata: r.metadata,
          predictions: r.predictions,
        } as NbaModel,
      ]),
    ),
    sources: sources.map((r) => ({
      dataset: String(r.dataset),
      rows: Number(r.metadata.rows),
      fetched: String(r.metadata.fetched),
      metadata: r.metadata,
    })),
    finishedCount: Number(counts[0].finished),
    shotCount: Number(counts[0].n),
    playerGameCount: Number(counts[0].individual_games),
  };
}
/** Compares the bare column: casting it to text would rule out its index. Null: the ID cannot exist. */
function profileFilter(sql: Sql, type: "player" | "game" | "team", id: string) {
  if (type === "game") return sql`game_id=${id}`;
  if (!/^\d{1,18}$/.test(id)) return null;
  return type === "player" ? sql`player_id=${id}` : sql`team_id=${id}`;
}
export async function getNbaGameLines(
  sql: Sql,
  season: number,
  type: "player" | "game" | "team",
  id: string,
): Promise<NbaGameLine[]> {
  const filter = profileFilter(sql, type, id);
  if (!filter) return [];
  const rows =
    await sql`SELECT game_id,player_id,team_id,game_date,metrics FROM nba_player_games WHERE season=${season} AND ${filter} ORDER BY game_date DESC,game_id,player_id`;
  return rows.map((r) => ({
    gameId: String(r.game_id),
    playerId: Number(r.player_id),
    teamId: Number(r.team_id),
    date: date(r.game_date),
    metrics: metrics(r.metrics),
  }));
}
export async function getNbaShots(
  sql: Sql,
  season: number,
  type: "player" | "game" | "team",
  id: string,
): Promise<{ shots: NbaShot[]; total: number }> {
  const filter = profileFilter(sql, type, id);
  if (!filter) return { shots: [], total: 0 };
  const rows =
    await sql`SELECT id,game_id,player_id,team_id,x,y,distance,period,seconds,value,made,probability,count(*) OVER() AS total FROM nba_shots WHERE season=${season} AND ${filter} ORDER BY id DESC LIMIT 3000`;
  return {
    total: Number(rows[0]?.total ?? 0),
    shots: rows.map((r) => ({
      id: Number(r.id),
      gameId: String(r.game_id),
      playerId: Number(r.player_id),
      teamId: Number(r.team_id),
      x: Number(r.x),
      y: Number(r.y),
      distance: Number(r.distance),
      period: Number(r.period),
      seconds: Number(r.seconds),
      value: Number(r.value),
      made: Number(r.made),
      probability: r.probability == null ? null : Number(r.probability),
    })),
  };
}

export async function getNbaTeamTrendLines(
  sql: Sql,
  season: number,
  id: number,
): Promise<import("@/lib/nba-trends").TrendLine[]> {
  const rows =
    await sql`SELECT t.game_id,t.game_date,t.metrics,o.metrics AS opponent FROM nba_team_games t
 JOIN nba_team_games o ON o.season=t.season AND o.game_id=t.game_id AND o.team_id<>t.team_id
 WHERE t.season=${season} AND t.team_id=${id} ORDER BY t.game_date DESC,t.game_id DESC`;
  return rows.map((r) => ({
    gameId: String(r.game_id),
    date: date(r.game_date),
    metrics: metrics(r.metrics),
    opponent: metrics(r.opponent),
  }));
}
