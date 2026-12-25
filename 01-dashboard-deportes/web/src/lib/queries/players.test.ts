import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  resetTestDatabase,
  seedStandingsFixture,
  testSql,
} from "../../../tests/helpers/test-db";
import {
  getEnrichedMatchLinks,
  getPlayerData,
  getProviderTeamId,
  getMatchEnrichment,
  getPlayerActivity,
  getPositionData,
  getShirtNumbers,
} from "./players";
import { ALIKE_METRICS } from "@/lib/player-analytics";
const sql = testSql();
beforeEach(async () => {
  await resetTestDatabase(sql);
  await seedStandingsFixture(sql);
});
afterAll(async () => {
  await sql.end();
});
describe("BSD read model", () => {
  it("keeps empty optional data separate from the legacy standings", async () => {
    const data = await getPlayerData(sql, "PD", 2026);
    expect(data.ready).toBe(true);
    expect(data.players).toEqual([]);
    expect(await getProviderTeamId(sql, 1)).toBeNull();
  });
  it("survives an uninstalled optional schema", async () => {
    await sql`DROP TABLE bsd_player_matches`;
    expect((await getPlayerData(sql, "PD", 2026)).ready).toBe(false);
  });
  it("normalizes IDs and null metrics without admitting another season or unfinished matches", async () => {
    await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'Provider A'),(200,'Provider B')`;
    await sql`INSERT INTO bsd_players(id,name,position,date_of_birth) VALUES(1000,'Player A','F','2003-11-14')`;
    await sql`INSERT INTO bsd_squads VALUES('PD',2026,100,1000)`;
    await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,home_goals,away_goals)
   VALUES(500,'PD',2026,100,200,'2026-11-01','finished',2,1),(501,'PD',2025,100,200,'2025-11-01','finished',2,1),(502,'PD',2026,100,200,'2026-12-01','upcoming',NULL,NULL)`;
    await sql`INSERT INTO bsd_player_matches(match_id,player_id,team_id,minutes,metrics) VALUES
   (500,1000,100,45,'{"goals":1,"goal_assist":null}'::jsonb),
   (501,1000,100,90,'{"goals":9}'::jsonb),(502,1000,100,90,'{"goals":9}'::jsonb)`;
    const data = await getPlayerData(sql, "PD", 2026);
    expect(data.appearances).toHaveLength(1);
    expect(data.appearances[0]).toMatchObject({
      playerId: 1000,
      teamId: 100,
      minutes: 45,
      metrics: { goals: 1, assists: null },
    });
    expect(data.players[0].teamIds).toEqual([100]);
    expect(await getMatchEnrichment(sql, "PD", 2025, 500)).toBeNull();
  });
  it("links matches only with explicit ID mappings and exact teams and date", async () => {
    await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'Provider A'),(200,'Provider B')`;
    await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES(500,'PD',2024,100,200,'2024-08-15T18:00Z','finished')`;
    expect(await getEnrichedMatchLinks(sql, "PD", 2024)).toEqual({});
    await sql`INSERT INTO bsd_team_map VALUES(1,100),(2,200)`;
    expect(await getProviderTeamId(sql, 1)).toBe(100);
    expect(await getEnrichedMatchLinks(sql, "PD", 2024)).toEqual({ 1: 500 });
  });
});

it("reads shirt numbers of the league's squads and skips the broken ones", async () => {
  await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'Provider A')`;
  await sql`INSERT INTO bsd_players(id,name,position,profile) VALUES(1,'A','F','{"jersey_number":10}'),(2,'B','F','{"jersey_number":null}'),(3,'C','F','{}'),(4,'D','F','{"jersey_number":7}')`;
  await sql`INSERT INTO bsd_squads VALUES('PD',2026,100,1),('PD',2026,100,2),('PD',2026,100,3),('PL',2026,100,4)`;
  expect([...(await getShirtNumbers(sql, "PD", 2026))]).toEqual([[1, 10]]);
});

describe("player event scope", () => {
  it("includes shotless played games and excludes another player, competition, season and future games", async () => {
    await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'A'),(200,'B')`;
    await sql`INSERT INTO bsd_players(id,name) VALUES(1000,'P'),(2000,'Q')`;
    await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,stats) VALUES
 (500,'PD',2026,100,200,'2026-01-01','finished','{"shotmap":[{"player_id":1000,"pos":{"x":20,"y":30},"home":true},{"player_id":2000,"pos":{"x":40,"y":50},"home":false}]}'),
 (501,'PD',2026,100,200,'2026-01-02','finished','{"shotmap":[{"player_id":2000,"pos":{"x":40,"y":50},"home":false}]}'),
 (502,'PD',2025,100,200,'2025-01-01','finished','{}'),
 (503,'PL',2026,100,200,'2026-01-01','finished','{}'),
 (504,'PD',2026,100,200,'2099-01-01','finished','{}'),
 (505,'PD',2026,100,200,'2026-01-03','upcoming','{}'),
 (506,'PD',2026,100,200,'2026-01-04','finished','{"shotmap":{}}')`;
    for (const id of [500, 501, 502, 503, 504, 505, 506])
      await sql`INSERT INTO bsd_player_matches(match_id,player_id,team_id,minutes,metrics) VALUES(${id},1000,100,90,'{"total_pass":10,"accurate_pass":8}')`;
    const rows = await getPlayerActivity(sql, "PD", 2026, 1000);
    expect(rows.map((r) => r.matchId)).toEqual([506, 501, 500]);
    expect(rows[0].shotCoverage).toBe(false);
    expect(rows[1]).toMatchObject({ shots: [], shotCoverage: true });
    expect(rows[2].shots).toHaveLength(1);
    expect(rows[2].shots[0].playerId).toBe(1000);
    expect(await getPlayerActivity(sql, "PD", 2026, 2000)).toEqual([]);
  });

  it("gives a goalkeeper the rivals' shots, with who took them, only in matches played to the end", async () => {
    await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'A'),(200,'B')`;
    await sql`INSERT INTO bsd_players(id,name) VALUES(1000,'Keeper'),(2000,'Striker')`;
    await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,stats) VALUES
 (500,'PD',2026,100,200,'2026-01-01','finished','{"shotmap":[{"player_id":3000,"pos":{"x":20,"y":30},"home":true},{"player_id":2000,"pos":{"x":40,"y":50},"home":false}]}'),
 (501,'PD',2026,200,100,'2026-01-02','finished','{"shotmap":[{"player_id":2000,"pos":{"x":10,"y":50},"home":true},{"player_id":3000,"pos":{"x":40,"y":50},"home":false}]}'),
 (502,'PD',2026,100,200,'2026-01-03','finished','{"shotmap":[{"player_id":2000,"pos":{"x":40,"y":50},"home":false}]}')`;
    for (const [id, minutes] of [[500, 90], [501, 80], [502, 45]])
      await sql`INSERT INTO bsd_player_matches(match_id,player_id,team_id,minutes,metrics) VALUES(${id},1000,100,${minutes},'{}')`;
    const rows = await getPlayerActivity(sql, "PD", 2026, 1000, true);
    expect(rows.map((r) => [r.matchId, r.shots.map((s) => [s.playerId, s.home])])).toEqual([[501, [[2000, true]]], [500, [[2000, false]]]]);
    expect(rows[0].shooters).toEqual({ 2000: "Striker" });
  });
});

it("gathers everyone in the same position of the six leagues, each club with its league", async () => {
  await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'A'),(200,'B'),(300,'C'),(400,'D')`;
  await sql`INSERT INTO bsd_team_map VALUES(1,100)`;
  await sql`INSERT INTO bsd_players(id,name,position) VALUES(1,'Uno','F'),(2,'Dos','F'),(3,'Tres','M')`;
  await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES
    (500,'PD',2026,100,200,'2026-10-01','finished'),(501,'PL',2026,300,400,'2026-10-01','finished'),
    (502,'PL',2025,300,400,'2025-10-01','finished'),(503,'PL',2026,300,400,'2026-10-08','upcoming')`;
  const every = Object.fromEntries(["goals","goal_assist","total_shots","key_pass","total_tackle","interception","won_contest","duel_won","saves","total_pass"].map((k) => [k, 2]));
  for (const [match, player, team] of [[500, 1, 100], [500, 3, 100], [501, 2, 300], [502, 2, 300], [503, 2, 300]])
    await sql`INSERT INTO bsd_player_matches(match_id,player_id,team_id,minutes,metrics) VALUES(${match},${player},${team},90,${sql.json(every)})`;
  const data = await getPositionData(sql, 2026, 1);
  expect(data.players.map((p) => p.name).sort()).toEqual(["Dos", "Uno"]);
  expect(data.appearances.map((a) => a.matchId).sort()).toEqual([500, 501]);
  // Every statistic the comparison reads has to come in the query.
  for (const metric of [...ALIKE_METRICS.field, ...ALIKE_METRICS.keeper]) expect(data.appearances[0].metrics[metric]).toBe(2);
  expect(data.teams.find((t) => t.id === 100)).toEqual({ id: 100, name: "A", localId: 1, league: "pd" });
  expect(data.teams.find((t) => t.id === 300)?.league).toBe("pl");
  expect((await getPositionData(sql, 2026, 99)).players).toEqual([]);
});
