import { afterAll, beforeEach, expect, it } from "vitest";
import { resetTestDatabase, testSql } from "../../../tests/helpers/test-db";
import { getFootballForecastHistory } from "./football-models";
const sql=testSql();
beforeEach(()=>resetTestDatabase(sql));
afterAll(()=>sql.end());

it("uses the first actual pregame emission and joins only later results for matching teams",async()=>{
 await sql`INSERT INTO football_prediction_history(comp,season,match_id,model_version,issued_at,data_cutoff,kickoff,home_team_id,away_team_id,home,away,home_rate,away_rate,p_home,p_draw,p_away)
 VALUES('PD',2026,1,'v1','2026-12-04','2026-12-03','2026-12-10',10,20,'A','B',1,1,.4,.3,.3),
 ('PD',2026,1,'v2','2026-12-05','2026-12-04','2026-12-10',10,20,'A','B',2,1,.7,.2,.1)`;
 await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,home_goals,away_goals)
 VALUES(1,'PD',2026,10,20,'2026-12-10','finished',2,0)`;
 const rows=await getFootballForecastHistory(sql,'PD',2026);
 expect(rows).toHaveLength(1);expect(rows[0].p_home).toBe(.4);expect(rows[0].home_goals).toBe(2);
 expect(new Date(rows[0].issued_at).getTime()).toBeLessThan(new Date(rows[0].kickoff).getTime());
 expect(await getFootballForecastHistory(sql,'SD',2026)).toEqual([]);
 await sql`UPDATE bsd_matches SET utc_date='2026-12-01' WHERE id=1`;
 expect((await getFootballForecastHistory(sql,'PD',2026))[0].home_goals).toBeNull();
 await sql`UPDATE bsd_matches SET utc_date='2026-12-10',home_team_id=99 WHERE id=1`;
 expect((await getFootballForecastHistory(sql,'PD',2026))[0].home_goals).toBeNull();
});

it("returns an empty optional history in a database without the new table",async()=>{
 await sql`DROP TABLE football_prediction_history`;
 expect(await getFootballForecastHistory(sql,'PD',2026)).toEqual([]);
});
