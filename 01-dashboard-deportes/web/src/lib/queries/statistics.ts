import type { Sql } from "postgres";
import { teamStat, teamXgLabel } from "@/lib/football-events";
import type { TeamObservation } from "@/lib/statistics";
export async function getTeamObservations(sql:Sql,competition:string,season:number):Promise<TeamObservation[]> {
  const [schema]=await sql`SELECT to_regclass('public.bsd_matches') AS present`;
  if(!schema?.present)return [];
  const rows=await sql`SELECT id,home_team_id,away_team_id,jsonb_build_object('stats',stats->'stats') AS stats FROM bsd_matches WHERE competition=${competition} AND season=${season} AND status='finished' AND utc_date<=now()`;
  const origin=(root:unknown,side:"home"|"away")=>({estimado:"estimated",proveedor:"provider"} as const)[teamXgLabel(root,"all",side) as "estimado"|"proveedor"]??"unknown";
  return rows.flatMap(r=>(["home","away"] as const).map(side=>({teamId:Number(side==="home"?r.home_team_id:r.away_team_id),matchId:Number(r.id),origin:origin(r.stats,side),againstOrigin:origin(r.stats,side==="home"?"away":"home"),metrics:{
    shots:teamStat(r.stats,"all",side,"total_shots"),target:teamStat(r.stats,"all",side,"shots_on_target"),xg:teamStat(r.stats,"all",side,"xg"),xga:teamStat(r.stats,"all",side==="home"?"away":"home","xg"),passes:teamStat(r.stats,"all",side,"passes"),completed:teamStat(r.stats,"all",side,"accurate_passes"),possession:teamStat(r.stats,"all",side,"ball_possession"),
  }})));
}
