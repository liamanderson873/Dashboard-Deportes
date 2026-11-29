import { expect, it } from "vitest";
import { playerRanking, teamRanking, parseStatistics, safeStatisticsReturn } from "./statistics";
import type { PlayerData } from "./player-analytics";
const data: PlayerData = {ready:true,imported:null,teams:[{id:10,name:"A",localId:1},{id:20,name:"B",localId:2}],matches:[],players:[1,2,3,4].map(id=>({id,name:`Jugador ${id}`,position:"F",birth:null,nationality:null,teamIds:[10,20]})),appearances:[
  {matchId:1,playerId:1,teamId:10,date:"2026-11-01",minutes:90,metrics:{goals:2,assists:0}},
  {matchId:2,playerId:1,teamId:20,date:"2026-11-02",minutes:90,metrics:{goals:9,assists:1}},
  {matchId:1,playerId:2,teamId:10,date:"2026-11-01",minutes:90,metrics:{goals:2,assists:0}},
  {matchId:1,playerId:3,teamId:10,date:"2026-11-01",minutes:90,metrics:{goals:0}},
  {matchId:1,playerId:4,teamId:10,date:"2026-11-01",minutes:90,metrics:{goals:null}},
]};
it("ranks tied goals, includes zero, excludes null, and scopes a transferred player to the selected team",()=>{
  const result=playerRanking(data,parseStatistics(new URLSearchParams("team=10")));
  expect(result.rows.map(r=>[r.id,r.rank,r.value])).toEqual([[1,1,2],[2,1,2],[3,3,0]]);
  expect(result.missing).toBe(1);
  expect(result.rows[0].minutes).toBe(90);
});
it("uses covered minutes for per90 eligibility",()=>{
  const result=playerRanking(data,parseStatistics(new URLSearchParams("metric=goals&mode=90")));
  expect(result.rows.map(r=>r.id)).toEqual([1]);
  expect(result.rows[0].value).toBe(5.5);
});
it("weights pass accuracy by attempts, averages possession, and keeps xG origins separate",()=>{
  const observations=[
    {teamId:10,matchId:1,metrics:{passes:10,completed:5,possession:40,xg:1,xga:2},origin:"provider" as const,againstOrigin:"estimated" as const},
    {teamId:10,matchId:2,metrics:{passes:90,completed:81,possession:60,xg:3,xga:4},origin:"estimated" as const,againstOrigin:"provider" as const},
  ];
  const state=(metric:string,origin="provider")=>parseStatistics(new URLSearchParams(`view=teams&metric=${metric}&origin=${origin}`));
  expect(teamRanking([],data.teams,observations,state("accuracy")).rows[0].value).toBe(86);
  expect(teamRanking([],data.teams,observations,state("possession")).rows[0].value).toBe(50);
  expect(teamRanking([],data.teams,observations,state("xg")).rows[0].value).toBe(1);
  expect(teamRanking([],data.teams,observations,state("xga")).rows[0].value).toBe(4);
  expect(teamRanking([],data.teams,observations,state("xg","estimated")).rows[0].covered).toBe(1);
  expect(teamRanking([],data.teams,observations,state("xg")).rows[0].localId).toBeNull();
});
it("rejects external or cross-season return URLs and repairs invalid filters",()=>{
  expect(safeStatisticsReturn("https://evil.test/pd/2026/estadisticas","/pd/2026")).toBeNull();
  expect(safeStatisticsReturn("/pd/2025/estadisticas","/pd/2026")).toBeNull();
  expect(safeStatisticsReturn("/pd/2026/estadisticas?metric=xg","/pd/2026")).toBe("/pd/2026/estadisticas?metric=xg");
  expect(parseStatistics(new URLSearchParams("view=oops&metric=bad&min=-8")).metric).toBe("goals");
});
