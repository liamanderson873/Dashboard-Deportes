import { afterAll, beforeEach, expect, it } from "vitest";
import { resetTestDatabase, testSql } from "../../../tests/helpers/test-db";
import { getFootballForecastHistory, getFootballForecastStatus } from "./football-models";
const sql = testSql();
beforeEach(() => resetTestDatabase(sql));
afterAll(() => sql.end());

it("uses the first actual pregame emission and joins only later results for matching teams", async () => {
  await sql`INSERT INTO football_prediction_history(comp,season,match_id,model_version,issued_at,data_cutoff,kickoff,home_team_id,away_team_id,home,away,home_rate,away_rate,p_home,p_draw,p_away)
    VALUES('PD',2026,1,'v1',now()-interval '20 days',now()-interval '21 days',now()-interval '10 days',10,20,'A','B',1,1,.4,.3,.3),
    ('PD',2026,1,'v2',now()-interval '19 days',now()-interval '20 days',now()-interval '10 days',10,20,'A','B',2,1,.7,.2,.1)`;
  await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,home_goals,away_goals)
    VALUES(1,'PD',2026,10,20,now()-interval '10 days','finished',2,0)`;
  const rows = await getFootballForecastHistory(sql, 'PD', 2026);
  expect(rows).toHaveLength(1);
  expect(rows[0].p_home).toBe(.4);
  expect(rows[0].home_goals).toBe(2);
  expect(rows[0].result_status).toBe('resolved');
  expect(new Date(rows[0].issued_at).getTime()).toBeLessThan(new Date(rows[0].kickoff).getTime());
  expect(await getFootballForecastHistory(sql, 'SD', 2026)).toEqual([]);
  await sql`UPDATE bsd_matches SET utc_date=now()-interval '30 days' WHERE id=1`;
  expect((await getFootballForecastHistory(sql, 'PD', 2026))[0].home_goals).toBeNull();
  await sql`UPDATE bsd_matches SET utc_date=now()-interval '10 days',home_team_id=99 WHERE id=1`;
  expect((await getFootballForecastHistory(sql, 'PD', 2026))[0].home_goals).toBeNull();
});

it("keeps schedule freshness separate from details and counts only safe outcomes after results arrive", async () => {
  await sql`INSERT INTO bsd_seasons VALUES('PD',2026,1,1,'26/27',now()-interval '1 day')`;
  for (let id = 1; id <= 10; id++) {
    await sql`INSERT INTO football_prediction_history(comp,season,match_id,model_version,issued_at,data_cutoff,kickoff,home_team_id,away_team_id,home,away,home_rate,away_rate,p_home,p_draw,p_away)
      VALUES('PD',2026,${id},'v1',now()-interval '20 days',now()-interval '21 days',now()-interval '10 days',10,20,'A','B',1,1,.4,.3,.3)`;
  }
  await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,home_goals,away_goals,imported_at) VALUES
    (1,'PD',2026,10,20,now()-interval '10 days','finished',2,0,now()-interval '7 days'),
    (2,'PD',2026,10,20,now()-interval '1 day','live',NULL,NULL,NULL),
    (3,'PD',2026,10,20,now()+interval '5 days','postponed',NULL,NULL,NULL),
    (4,'PD',2026,10,20,now()-interval '1 day','cancelled',NULL,NULL,NULL),
    (5,'PD',2026,99,20,now()-interval '1 day','finished',2,0,NULL),
    (7,'PD',2026,10,20,now()+interval '5 days','finished',2,0,NULL),
    (8,'PD',2026,10,20,now()-interval '1 day','finished',2,NULL,NULL),
    (9,'PD',2026,10,20,now()-interval '30 days','finished',2,0,NULL),
    (10,'PD',2026,10,20,now()-interval '1 day','replaced',NULL,NULL,NULL)`;
  const status = await getFootballForecastStatus(sql, 'PD', 2026);
  expect(status).toMatchObject({ total: 10, resolved: 1, scheduled: 2, awaitingResult: 2, unavailable: 5 });
  expect(new Date(status.checkedAt!).getTime()).toBeGreaterThan(new Date(status.detailUpdatedAt!).getTime());
  const rows = await getFootballForecastHistory(sql, 'PD', 2026);
  expect(rows.filter(r => r.home_goals !== null)).toHaveLength(status.resolved);
  expect(rows.find(r => r.match_id === 7)?.home_goals).toBeNull();
  expect(rows.find(r => r.match_id === 8)?.home_goals).toBeNull();
  expect(rows.find(r => r.match_id === 3)?.result_status).toBe('scheduled');
  await sql`UPDATE bsd_matches SET status='finished', home_goals=0, away_goals=0 WHERE id=2`;
  expect((await getFootballForecastStatus(sql, 'PD', 2026)).resolved).toBe(2);
  const [original] = await sql`SELECT p_home FROM football_prediction_history WHERE match_id=2`;
  expect(original.p_home).toBe(.4);
});

it("returns an empty optional history in a database without the new table", async () => {
  await sql`DROP TABLE football_prediction_history`;
  expect(await getFootballForecastHistory(sql, 'PD', 2026)).toEqual([]);
  expect(await getFootballForecastStatus(sql, 'PD', 2026)).toEqual({ checkedAt: null, detailUpdatedAt: null, total: 0, resolved: 0, scheduled: 0, awaitingResult: 0, unavailable: 0 });
});
