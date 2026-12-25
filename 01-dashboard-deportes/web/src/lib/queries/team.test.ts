import { afterAll, beforeEach, describe, expect, test } from "vitest";
import {
  resetTestDatabase,
  seedMatchStatsFixture,
  seedPlayersFixture,
  seedStandingsFixture,
  testSql,
} from "../../../tests/helpers/test-db";
import {
  getAdvancedStats,
  getBsdAdvancedStats,
  getSquad,
  getTeamMatches,
  getTeamProfile,
  getTeamSeasons,
  getTeamSeasonSummaries,
} from "@/lib/queries/team";
import { getStandings } from "@/lib/queries/standings";
import { splitRecord, toTeamMatches } from "@/lib/team";

const sql = testSql();

beforeEach(async () => {
  await resetTestDatabase(sql);
  await seedStandingsFixture(sql);
  await seedPlayersFixture(sql);
  await seedMatchStatsFixture(sql);
});

afterAll(async () => {
  await sql.end();
});

describe("getTeamProfile", () => {
  test("test_get_team_profile_and_unknown_team_is_null", async () => {
    expect(await getTeamProfile(sql, 1)).toEqual({
      id: 1,
      name: "A",
      shortName: "A",
      tla: "AAA",
      crest: "https://crests.football-data.org/1.png",
      // Id 1 is a club of the reviewed list, which goes before what the provider says.
      founded: 1948,
      venue: "RheinEnergieStadion",
      clubColors: "Azul / Blanco",
      website: null,
      coach: "Míster A",
    });
    expect(await getTeamProfile(sql, 999)).toBeNull();
  });

  test("test_profile_keeps_the_provider_ground_of_a_club_out_of_the_list", async () => {
    await sql`INSERT INTO teams (id, name, founded, venue) VALUES (900001, 'Otro', 1900, 'Estadio Otro')`;
    expect(await getTeamProfile(sql, 900001)).toMatchObject({ founded: 1900, venue: "Estadio Otro" });
    await sql`DELETE FROM teams WHERE id = 900001`;
  });

  test("test_profile_short_name_falls_back_to_name", async () => {
    const p = await getTeamProfile(sql, 3);
    expect(p?.shortName).toBe("C");
    expect(p?.tla).toBeNull();
  });
});

describe("getTeamSeasons", () => {
  test("test_get_team_seasons_newest_first_and_only_that_competition", async () => {
    await sql`
      INSERT INTO matches (id, competition, season, matchday, utc_date, status,
        home_team_id, away_team_id, home_goals, away_goals)
      VALUES
        (20, 'PD', 2025, 1, '2025-08-15T18:00:00Z', 'SCHEDULED', 1, 3, NULL, NULL),
        (21, 'PL', 2023, 1, '2023-08-15T18:00:00Z', 'FINISHED', 1, 2, 1, 0)`;
    expect(await getTeamSeasons(sql, "PD", 1)).toEqual([2025, 2024]);
    expect(await getTeamSeasons(sql, "PL", 1)).toEqual([2023]);
    expect(await getTeamSeasons(sql, "PD", 999)).toEqual([]);
  });
});

describe("getTeamMatches", () => {
  test("test_get_team_matches_includes_unplayed_in_date_order", async () => {
    const rows = await getTeamMatches(sql, "PD", 2024, 1);
    expect(rows.map((m) => m.id)).toEqual([1, 3, 4]);
    expect(rows[2]!.status).toBe("SCHEDULED");
    expect(rows[2]!.homeGoals).toBeNull();
    expect(rows[1]!.home.shortName).toBe("C");
  });
});

describe("getSquad", () => {
  test("test_get_squad_comes_from_squad_members_of_that_season", async () => {
    const squad = await getSquad(sql, 2024, 1);
    expect(squad.map((p) => p.name)).toEqual(["Ana Gol", "Ciro Muro", "Dani Nadie"]);
    expect(squad[0]).toMatchObject({
      id: 10,
      position: "Centre-Forward",
      nationality: "Spain",
    });
    expect(await getSquad(sql, 2025, 1)).toEqual([]);
  });

  test("test_squad_keeps_null_fields", async () => {
    const squad = await getSquad(sql, 2024, 1);
    const dani = squad.find((p) => p.id === 13)!;
    expect(dani.position).toBeNull();
    expect(dani.nationality).toBeNull();
    expect(dani.dateOfBirth).toBeNull();
    const ana = squad.find((p) => p.id === 10)!;
    expect(ana.dateOfBirth).toBeInstanceOf(Date);
  });
});

describe("getAdvancedStats", () => {
  test("test_advanced_stats_average_only_matches_with_each_value", async () => {
    const s = await getAdvancedStats(sql, "PD", 2024, 1);
    expect(s).toEqual({
      matchesWithStats: 2,
      matchesWithXg: 1,
      xgFor: 1.8,
      xgAgainst: 0.9,
      shots: 15,
      shotsOnTarget: 7.5,
      corners: 7.5,
      fouls: 9.5,
      yellow: 1,
      red: 0,
    });
  });

  test("test_advanced_stats_use_the_teams_side", async () => {
    const s = await getAdvancedStats(sql, "PD", 2024, 3);
    expect(s.matchesWithStats).toBe(1);
    expect(s.shots).toBe(5);
    expect(s.xgFor).toBeNull();
    expect(s.matchesWithXg).toBe(0);
  });

  test("test_advanced_stats_without_rows_are_null", async () => {
    const s = await getAdvancedStats(sql, "PD", 2025, 2);
    expect(s).toEqual({
      matchesWithStats: 0,
      matchesWithXg: 0,
      xgFor: null,
      xgAgainst: null,
      shots: null,
      shotsOnTarget: null,
      corners: null,
      fouls: null,
      yellow: null,
      red: null,
    });
  });

  test("test_advanced_stats_ignore_scheduled_matches_with_a_stats_row", async () => {
    await sql`
      INSERT INTO match_stats (match_id, home_xg, away_xg, home_shots, away_shots)
      VALUES (4, 5.00, 5.00, 99, 99)`;
    const s = await getAdvancedStats(sql, "PD", 2024, 1);
    expect(s.matchesWithStats).toBe(2);
    expect(s.shots).toBe(15);
    expect(s.xgFor).toBe(1.8);
  });

  test("test_xg_is_a_javascript_number", async () => {
    const s = await getAdvancedStats(sql, "PD", 2024, 1);
    expect(typeof s.xgFor).toBe("number");
    expect(typeof s.shots).toBe("number");
  });
});

describe("team record vs standings", () => {
  test("test_split_record_matches_the_standings_row", async () => {
    const tm = toTeamMatches(await getTeamMatches(sql, "PD", 2024, 1), 1);
    const rec = splitRecord(tm, "all");
    const row = (await getStandings(sql, "PD", 2024)).find((r) => r.teamId === 1)!;
    expect(rec).toEqual({
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      points: row.points,
    });
  });
});


describe("batched historical season summaries",()=>{
 test("matches the existing standings while respecting historical points and excluding playoffs",async()=>{
  await sql`INSERT INTO matches(id,competition,season,utc_date,status,home_team_id,away_team_id,home_goals,away_goals,stage) VALUES
    (401,'PD',1985,'1985-09-01','FINISHED',1,2,1,0,'league-phase'),
    (402,'PD',1985,'1985-09-08','FINISHED',2,1,2,0,'promotion-playoffs'),
    (403,'PD',2025,'2025-09-01','SCHEDULED',1,2,null,null,'regular-season'),
    (404,'PL',1985,'1985-09-01','FINISHED',1,2,9,0,'regular-season')`;
  const rows=await getTeamSeasonSummaries(sql,'PD',1,[1985,2024,2025]);
  expect(rows.map(r=>r.season)).toEqual([2024,1985]);
  expect(rows[1]).toMatchObject({position:1,played:1,points:2,goalsFor:1,goalsAgainst:0});
  const standings=await getStandings(sql,'PD',2024);
  const team=standings.find(r=>r.teamId===1)!;
  expect(rows[0]).toEqual({season:2024,position:team.position,played:team.played,points:team.points,goalsFor:team.goalsFor,goalsAgainst:team.goalsAgainst});
  expect(await getTeamSeasonSummaries(sql,'PD',999,[2024])).toEqual([]);
  expect(await getTeamSeasonSummaries(sql,'PD',1,[])).toEqual([]);
 });
});

test("team advanced rates exclude promotion playoffs from the league sample",async()=>{
 await sql`INSERT INTO matches(id,competition,season,utc_date,status,home_team_id,away_team_id,home_goals,away_goals,stage) VALUES (405,'PD',2024,'2024-10-01','FINISHED',1,2,1,0,'promotion-playoffs')`;
 await sql`INSERT INTO match_stats(match_id,home_shots,away_shots) VALUES(405,100,1)`;
 const stats=await getAdvancedStats(sql,'PD',2024,1);
 expect(stats.matchesWithStats).toBe(2);expect(stats.shots).toBe(15);
});

test("BSD fallback uses explicit provider team IDs, covered denominators and measured xG only",async()=>{
 await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'BSD A'),(200,'BSD B')`;
 const full={stats:{home:{total_shots:10,shots_on_target:4,fouls:3,xg:{actual:1,estimated:false}},away:{xg:{actual:2,estimated:true}}}};
 const partial={stats:{home:{fouls:1,xg:{actual:9,estimated:true}},away:{xg:{actual:3,estimated:false}}}};
 await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,stage,stats) VALUES
   (501,'SD',2026,100,200,'2026-10-01','finished','league-phase',${sql.json(full)}),
   (502,'SD',2026,100,200,'2026-10-02','finished','regular-season',${sql.json(partial)}),
   (503,'SD',2026,100,200,'2026-10-03','finished','promotion-playoffs',${sql.json(full)}),
   (504,'PD',2026,100,200,'2026-10-01','finished','league-phase',${sql.json(full)})`;
 expect(await getBsdAdvancedStats(sql,'SD',2026,100)).toEqual({matchesWithStats:2,matchesWithXg:1,xgFor:1,xgAgainst:3,shots:10,shotsOnTarget:4,corners:null,fouls:2,yellow:null,red:null});
 expect((await getBsdAdvancedStats(sql,'SD',2026,1)).matchesWithStats).toBe(0);
 expect((await getBsdAdvancedStats(sql,'SD',2025,100)).shots).toBeNull();
});
