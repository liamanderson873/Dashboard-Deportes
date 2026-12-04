import {afterAll,beforeEach,expect,it} from "vitest";
import {testSql,resetTestDatabase} from "../../../tests/helpers/test-db";
import {getTeamObservations} from "./statistics";
const sql=testSql();beforeEach(()=>resetTestDatabase(sql));afterAll(()=>sql.end());
it("reads only finished past games in the requested season and separates xG origins",async()=>{
 await sql`INSERT INTO bsd_teams(id,name) VALUES(100,'A'),(200,'B')`;
 const stats={stats:{home:{total_shots:0,passes:10,accurate_passes:7,fouls:3,corner_kicks:5,crosses:{total:9,value:2,pct:22},duels:50,ground_duels:{total:20,value:10},aerial_duels:{total:10,value:5},xg:{actual:1,estimated:false}},away:{ground_duels:{total:2,value:3},aerial_duels:{total:10,value:0},xg:{actual:2,estimated:true}}},shotmap:[{private_unneeded_payload:true}]};
 await sql`INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,stats) VALUES
 (1,'PD',2026,100,200,'2026-11-01','finished',${sql.json(stats)}),(2,'PD',2025,100,200,'2025-11-01','finished',${sql.json(stats)}),(3,'PL',2026,100,200,'2026-11-01','finished',${sql.json(stats)}),(4,'PD',2026,100,200,'2099-11-01','finished',${sql.json(stats)}),(5,'PD',2026,100,200,'2026-11-01','upcoming',${sql.json(stats)})`;
 const rows=await getTeamObservations(sql,'PD',2026);expect(rows).toHaveLength(2);
 expect(rows[0]).toMatchObject({teamId:100,matchId:1,origin:'provider',againstOrigin:'estimated',metrics:{shots:0,xg:1,xga:2,fouls:3,corners:5,crosses:9,completedCrosses:2,duelsWon:15,duelsAttempted:30}});
 expect(rows[1].metrics.shots).toBeNull();expect(rows[1].metrics.duelsWon).toBeNull();expect(rows[1].metrics.duelsAttempted).toBeNull();expect(JSON.stringify(rows)).not.toContain('shotmap');
});
