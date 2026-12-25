import { readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  resetTestDatabase,
  seedStandingsFixture,
  testSql,
} from "../../../tests/helpers/test-db";
import { getNbaData, getNbaGameLines, getNbaShots, nbaSeasons } from "./nba";

const sql = testSql();
const schema = readFileSync(
  new URL("../../../../sql/nba.sql", import.meta.url),
  "utf8",
);
beforeEach(async () => {
  await resetTestDatabase(sql);
  await seedStandingsFixture(sql);
});
afterAll(async () => {
  await sql.end();
});

describe("NBA optional read model", () => {
  it("renders an uninstalled NBA schema without changing football", async () => {
    expect(await nbaSeasons(sql)).toEqual([]);
    expect((await getNbaData(sql, 2026)).teams).toEqual([]);
    expect(Number((await sql`SELECT count(*) AS n FROM teams`)[0].n)).toBe(3);
  });
  it("preserves leading-zero game IDs, missing metrics and season boundaries", async () => {
    await sql.unsafe(schema);
    await sql`INSERT INTO nba_teams VALUES(100,'Team A','AAA','Este'),(200,'Team B','BBB','Oeste')`;
    await sql`INSERT INTO nba_team_stats VALUES(2026,100,'{"off_rating":111.1,"def_rating":null,"net_rating":-2.3}'::jsonb)`;
    await sql`INSERT INTO nba_games VALUES(2026,'0022600001','2026-11-01',100,200,100,90,'finished'),(2025,'0022500001','2025-11-01',100,200,100,90,'finished')`;
    await sql`INSERT INTO nba_players VALUES(2026,1,'Player A',100,'G-F','{"pts":20,"ts_pct":null}'::jsonb)`;
    const data = await getNbaData(sql, 2026);
    expect(data.games).toHaveLength(1);
    expect(data.games[0].id).toBe("0022600001");
    expect(data.teams[0].metrics).toMatchObject({
      off_rating: 111.1,
      def_rating: null,
      net_rating: -2.3,
    });
    expect(data.players[0].metrics.ts_pct).toBeNull();
    expect(data.seasons).toEqual([2026, 2025]);
    await sql`INSERT INTO nba_players VALUES(2026,2,'Player B',200,'F','{}')`;
    const profile = await getNbaData(sql, 2026, {kind:"player", id:"1"});
    expect(profile.players.map(p => p.id)).toEqual([1]);
    expect(profile.games).toEqual([]);
    expect(profile.models).toEqual({});
  });
  it("queries only the selected player/game and keeps unknown shot probabilities", async () => {
    await sql.unsafe(schema);
    await sql`INSERT INTO nba_shots(season,id,game_id,player_id,team_id,x,y,distance,period,seconds,value,made) VALUES(2026,1,'0022600001',1,100,0,2,2,1,60,2,0)`;
    await sql`INSERT INTO nba_player_games VALUES(2026,'0022600001',1,100,'2026-11-01','{"pts":0,"ast":null}'::jsonb)`;
    const shots = await getNbaShots(sql, 2026, "player", "1");
    expect(shots.total).toBe(1);
    expect(shots.shots[0].probability).toBeNull();
    expect(shots.shots[0].made).toBe(0);
    expect((await getNbaShots(sql, 2025, "player", "1")).total).toBe(0);
    expect(await getNbaGameLines(sql, 2026, "player", "1' OR true --")).toEqual(
      [],
    );
    expect(
      (await getNbaGameLines(sql, 2026, "game", "0022600001"))[0].metrics,
    ).toEqual({ pts: 0, ast: null });
  });
  it("selects shots and lines by team or game, and nothing for a malformed ID", async () => {
    await sql.unsafe(schema);
    await sql`INSERT INTO nba_shots(season,id,game_id,player_id,team_id,x,y,distance,period,seconds,value,made) VALUES
      (2026,1,'0022600001',1,100,0,2,2,1,60,2,0),(2026,2,'0022600001',2,200,0,2,2,1,50,2,1),(2026,3,'0022600002',1,100,0,2,2,1,40,3,1)`;
    await sql`INSERT INTO nba_player_games VALUES(2026,'0022600001',1,100,'2026-11-01','{}'),(2026,'0022600001',2,200,'2026-11-01','{}'),(2026,'0022600002',1,100,'2026-11-02','{}')`;
    const ids = async (type: "player" | "game" | "team", id: string) =>
      (await getNbaShots(sql, 2026, type, id)).shots.map((s) => s.id);
    expect(await ids("team", "100")).toEqual([3, 1]);
    expect(await ids("game", "0022600001")).toEqual([2, 1]);
    expect(await getNbaGameLines(sql, 2026, "team", "200")).toHaveLength(1);
    for (const type of ["player", "team"] as const) {
      expect(await getNbaShots(sql, 2026, type, "1 OR true")).toEqual({ shots: [], total: 0 });
      expect(await getNbaGameLines(sql, 2026, type, "1 OR true")).toEqual([]);
    }
  });
  it.each([
    ["player", "1", "player_id"],
    ["team", "100", "team_id"],
    ["game", "0022600001", "game_id"],
  ] as const)("finds the shots of a %s through an index", async (type, id, column) => {
    await sql.unsafe(schema);
    const sent: { query: string; parameters: unknown[] }[] = [];
    const recorder = testSql({
      debug: (_connection, query, parameters) => sent.push({ query, parameters }),
    });
    try {
      await getNbaShots(recorder, 2026, type, id);
    } finally {
      await recorder.end();
    }
    const { query, parameters } = sent.find((s) => s.query.includes("FROM nba_shots"))!;
    const plan = await sql.begin(async (tx) => {
      // An empty table is always scanned whole unless the planner is told otherwise.
      await tx`SET LOCAL enable_seqscan=off`;
      return tx.unsafe(`EXPLAIN ${query}`, parameters as never[]);
    });
    expect(plan.map((r) => r["QUERY PLAN"]).join("\n")).toMatch(
      new RegExp(`Index Cond: .*\\b${column} = `),
    );
  });
});
