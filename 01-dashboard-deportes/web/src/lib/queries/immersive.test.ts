import { readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { resetTestDatabase, seedStandingsFixture, testSql } from "../../../tests/helpers/test-db";
import {
  getFeaturedGoals, getFootballCloud, getGoalClock, getLensData, getOneShot, getPlayerShots, getReplays, getRound, getRoundDays, getScorerCards, getSeasonResults, getShotTotals, getNbaPlayerShots, getNbaShooters,
} from "./immersive";
import { getLanding } from "./landing";
import { getStandings } from "./standings";
import { tableAfter } from "@/lib/season-table";

const sql = testSql();
const shot = (extra: object) => ({ pos: { x: 11.5, y: 50 }, home: true, min: 10, type: "miss", xg: 0.1, player_id: 1000, body: "right-foot", sit: "regular", ...extra });

beforeEach(async () => {
  await resetTestDatabase(sql);
  await seedStandingsFixture(sql);
  await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'Provider A'),(200,'Provider B')`;
  await sql`INSERT INTO bsd_team_map VALUES(1,100)`;
  await sql`INSERT INTO bsd_players(id,name,position) VALUES(1000,'Player A','F')`;
  const shots = [
    shot({ type: "goal", gm: { y: 50, z: 19 } }),
    shot({ min: 20, pos: { x: 23, y: 25 } }),
    shot({ min: 30, type: "goal", gtype: "own", home: false }),
    shot({ min: 90, sit: "shootout", type: "goal" }),
    shot({ min: 40, pos: { x: "bad" } }),
  ];
  await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,home_goals,away_goals,stats) VALUES
    (500,'PD',2026,100,200,'2026-11-01','finished',1,1,${sql.json({ shotmap: shots })}),
    (501,'PD',2026,200,100,'2026-11-08','finished',0,0,'{}'),
    (502,'PD',2026,100,200,'2026-12-30','upcoming',NULL,NULL,${sql.json({ shotmap: shots })})`;
  await sql`INSERT INTO bsd_player_matches(match_id,player_id,team_id,minutes,metrics) VALUES
    (500,1000,100,500,'{"goals":1,"total_shots":12}'::jsonb)`;
});
afterAll(async () => { await sql.end(); });

describe("immersive queries", () => {
  it("rebuilds the official table from the season results", async () => {
    const [{ teams, results }, standings] = await Promise.all([
      getSeasonResults(sql, "PD", 2024), getStandings(sql, "PD", 2024),
    ]);
    expect(standings.length).toBeGreaterThan(0);
    const rebuilt = tableAfter(teams, results, Infinity).map((r) => [r.id, r.points, r.gf, r.ga]);
    expect(rebuilt).toEqual(standings.map((r) => [r.teamId, r.points, r.goalsFor, r.goalsAgainst]));
  });
  it("keeps own goals out of the season cloud and drops shootouts and broken points", async () => {
    expect(await getFootballCloud(sql, 2026)).toEqual([
      { x: 0, d: 11, hit: true, mouth: { x: 0, z: 1.22 } },
      { x: -17, d: 22, hit: false, mouth: null },
    ]);
    expect(await getPlayerShots(sql, "PD", 2026, 1000)).toEqual([[0, 11, 1, 0.1], [-17, 22, 0, 0.1]]);
    expect(await getPlayerShots(sql, "PL", 2026, 1000)).toEqual([]);
    expect(await getShotTotals(sql, 2026)).toMatchObject({ football: 2, goals: 1, leagues: 1 });
  });
  it("sends the lens the same shots, with who took each one and how", async () => {
    const lens = await getLensData(sql, 2026);
    expect(lens).toMatchObject({ goals: 1, x: [0, -1700], y: [1100, 2200], xg: [100, 100], player: [0, 0], players: [[1000, "Player A"]], matches: [[500, 0, 1]], n: [0, 1], mouth: [[0, 122]] });
    expect(lens.teams.map((t) => [t.name, t.league])).toEqual([["Provider A", "pd"], ["Provider B", "pd"]]);
    expect(await getOneShot(sql, 2026, 500, 0)).toMatchObject({ player: "Player A", competition: "pd", score: [1, 1], shot: { outcome: "goal", minute: "10" } });
    expect(await getOneShot(sql, 2026, 500, 40)).toBeNull();
    expect(await getOneShot(sql, 2025, 500, 0)).toBeNull();
  });
  it("puts every goal on the clock, own goals included", async () => {
    expect(await getGoalClock(sql, "PD", 2026)).toMatchObject({
      teams: [{ name: "Provider A" }, { name: "Provider B" }], matches: [{ id: 500, home: 0, away: 1, score: [1, 1] }],
      goals: [[10, 0, 0, 1, 0, "Player A"], [30, 0, 0, 0, 1, "Player A"]],
    });
    expect((await getGoalClock(sql, "PL", 2026)).goals).toEqual([]);
  });
  it("adds up field goals by value and reads one player's shots", async () => {
    await sql.unsafe(readFileSync(new URL("../../../../sql/nba.sql", import.meta.url), "utf8"));
    await sql`INSERT INTO nba_teams VALUES(100,'Team A','AAA','Este')`;
    await sql`INSERT INTO nba_players VALUES(2026,1,'Shooter',100,'G','{}')`;
    await sql`INSERT INTO nba_shots(season,id,game_id,player_id,team_id,x,y,distance,period,seconds,value,made) VALUES
      (2026,1,'G1',1,100,0,2,2,1,60,2,1),(2026,2,'G1',1,100,0,25.04,25,1,50,3,1),(2026,3,'G1',1,100,5,5,7,1,40,2,0)`;
    expect(await getNbaShooters(sql, 2026)).toEqual([{ id: 1, name: "Shooter", team: "Team A", points: 5, twos: [1, 2], threes: [1, 1] }]);
    expect(await getNbaPlayerShots(sql, 2026, 1)).toEqual([[0, 2, 1], [0, 25, 1], [5, 5, 0]]);
    expect(await getNbaPlayerShots(sql, 2025, 1)).toEqual([]);
  });
  it("replays only finished matches that have shots", async () => {
    const replays = await getReplays(sql, "PD", 2026);
    expect(replays.map((r) => r.id)).toEqual([500]);
    expect(replays[0].home.localId).toBe(1);
    expect(replays[0].away.localId).toBeNull();
    expect(replays[0].shots.map((s) => [s.player, s.own])).toEqual([["Player A", false], ["Player A", false], ["Player A", true]]);
  });
  it("puts a matchday on the table only when enough of it was played with shots", async () => {
    const shotmap = sql.json({ shotmap: [shot({ type: "goal" }), shot({ min: 70 })] });
    await sql`UPDATE bsd_matches SET matchday = 12 WHERE id = 500`;
    expect(await getRoundDays(sql, "PD", 2026)).toEqual([]);
    for (let i = 0; i < 6; i++) await sql`INSERT INTO bsd_matches(id,competition,season,matchday,home_team_id,away_team_id,utc_date,status,home_goals,away_goals,stats)
      VALUES (${600 + i},'PD',2026,11,100,200,${`2026-10-0${6 - i}`},'finished',1,0,${shotmap})`;
    expect(await getRoundDays(sql, "PD", 2026)).toEqual([11]);
    const round = await getRound(sql, "PD", 2026, 11);
    expect(round.map((m) => m.id)).toEqual([605, 604, 603, 602, 601, 600]);
    expect(round[0].home).toMatchObject({ localId: 1, code: expect.stringMatching(/^.{2,3}$/) });
    expect(round[0].away).toMatchObject({ localId: null, code: "PRO" });
    expect(round[0].shots.map((s) => [s.time, s.goal, s.player])).toEqual([[10, true, "Player A"], [70, false, "Player A"]]);
  });
  it("features the goal with its running score and our own probability", async () => {
    const [goal, ...rest] = await getFeaturedGoals(sql, "PD", 2026);
    expect(rest).toEqual([]);
    expect(goal).toMatchObject({ player: "Player A", minute: "10", homeGoals: 1, awayGoals: 0, distance: 11 });
    expect(goal.probability).toBeGreaterThan(0);
    expect(goal.probability).toBeLessThan(1);
  });
  it("leaves missing xG as unknown, not zero", async () => {
    expect(await getScorerCards(sql, "PD", 2026)).toEqual([
      { id: 1000, name: "Player A", team: expect.any(String), localId: 1, goals: 1, shots: 12, minutes: 500, xg: null },
    ]);
  });
  it("tells the story only when the season has a table, and works without the NBA", async () => {
    const now = "2026-12-24T12:00:00Z";
    expect(await getLanding(sql, "PD", 2026, now)).toBeNull();
    await sql`INSERT INTO matches(id,competition,season,matchday,utc_date,status,home_team_id,away_team_id,home_goals,away_goals)
      VALUES (900,'PD',2026,1,'2026-11-01','FINISHED',1,2,1,0)`;
    const landing = (await getLanding(sql, "PD", 2026, now))!;
    expect(landing).toMatchObject({
      base: "/pd/2026", matches: { football: 2, nba: 0 }, totals: { football: 2, goals: 1, nba: 0 }, forecasts: [], forecastDate: null, outlook: null,
    });
    // The visitor has no local team: its name gives the three letters of the board.
    expect(landing.goals[0]).toMatchObject({ homeCode: "AAA", awayCode: "PRO" });
    expect(landing.race.map((team) => [team.id, team.points.at(-1)])).toEqual([[1, 3], [2, 0]]);
  });
});
