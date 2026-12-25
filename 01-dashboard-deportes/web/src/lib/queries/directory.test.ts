import { readFileSync } from "node:fs";
import { afterAll, beforeEach, expect, it } from "vitest";
import { resetTestDatabase, seedStandingsFixture, testSql } from "../../../tests/helpers/test-db";
import { getDirectory } from "./directory";

const sql = testSql();
beforeEach(async () => { await resetTestDatabase(sql); await seedStandingsFixture(sql); });
afterAll(async () => { await sql.end(); });

it("sin las tablas de la NBA sigue encontrando el fútbol", async () => {
  expect((await getDirectory(sql)).map((x) => x.name)).toEqual(["A", "B", "C"]);
});
it("cada equipo y cada jugador salen una vez, con su última temporada", async () => {
  await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'Provider A')`;
  await sql`INSERT INTO bsd_team_map(local_team_id,provider_team_id) VALUES(1,100)`;
  await sql`INSERT INTO bsd_players(id,name) VALUES(1000,'João Pedro')`;
  await sql`INSERT INTO bsd_squads VALUES('PD',2025,100,1000),('PD',2026,100,1000)`;
  await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES(500,'PD',2026,100,100,'2026-11-01','finished')`;
  await sql`INSERT INTO bsd_player_matches(match_id,player_id,team_id,minutes,metrics) VALUES(500,1000,100,45,'{}'::jsonb)`;
  await sql.unsafe(readFileSync(new URL("../../../../sql/nba.sql", import.meta.url), "utf8"));
  await sql`INSERT INTO nba_teams(id,name,abbreviation,conference) VALUES(1610612744,'Golden State Warriors','GSW','Oeste')`;
  await sql`INSERT INTO nba_players(id,name,season,team_id,metrics) VALUES(201939,'Stephen Curry',2026,1610612744,'{"gp":16,"min":28}'::jsonb)`;
  const list = await getDirectory(sql), find = (name: string) => list.filter((x) => x.name === name);
  expect(find("João Pedro")).toEqual([{ kind: "player", name: "João Pedro", also: "", detail: "Provider A, LaLiga", href: "/pd/2026/jugador/1000", sport: "football", team: 1, weight: 45 }]);
  expect(find("A")).toEqual([expect.objectContaining({ kind: "team", detail: "LaLiga", href: "/pd/2024/equipo/1", team: 1 })]);
  expect(find("Stephen Curry")).toEqual([expect.objectContaining({ detail: "Golden State Warriors, NBA", href: "/nba/2026/jugador/201939", team: 1610612744, weight: 448 })]);
  expect(find("Golden State Warriors")).toEqual([expect.objectContaining({ kind: "team", also: "GSW", href: "/nba/2026/equipo/1610612744", sport: "nba" })]);
});
