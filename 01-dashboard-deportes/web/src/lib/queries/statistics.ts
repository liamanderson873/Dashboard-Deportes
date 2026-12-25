import type { Sql } from "postgres";
import { teamStat, teamXgLabel, object } from "@/lib/football-events";
import type { TeamObservation } from "@/lib/statistics";
/** Nested provider counters are distinct from their rounded percentage field. */
function nestedStat(root:unknown,side:"home"|"away",key:string,field:"total"|"value"):number|null {
  const value=object(object(object(object(root).stats)[side])[key])[field];
  return typeof value==="number"&&Number.isFinite(value)&&value>=0?value:null;
}
function duelsCount(root:unknown,side:"home"|"away",field:"total"|"value"):number|null {
  const groups=["ground_duels","aerial_duels"].map(key=>({total:nestedStat(root,side,key,"total"),value:nestedStat(root,side,key,"value")}));
  if(groups.some(g=>g.total===null||g.value===null||g.value>g.total))return null;
  return groups.reduce((sum,g)=>sum+g[field]!,0);
}
export async function getTeamObservations(sql:Sql,competition:string,season:number):Promise<TeamObservation[]> {
  const [schema]=await sql`SELECT to_regclass('public.bsd_matches') AS present`;
  if(!schema?.present)return [];
  const rows=await sql`SELECT id,home_team_id,away_team_id,jsonb_build_object('stats',stats->'stats') AS stats FROM bsd_matches WHERE competition=${competition} AND season=${season} AND (stage IS NULL OR stage IN ('regular-season','league-phase')) AND status='finished' AND utc_date<=now()`;
  const origin=(root:unknown,side:"home"|"away")=>({estimado:"estimated",proveedor:"provider"} as const)[teamXgLabel(root,"all",side) as "estimado"|"proveedor"]??"unknown";
  return rows.flatMap(r=>(["home","away"] as const).map(side=>({teamId:Number(side==="home"?r.home_team_id:r.away_team_id),matchId:Number(r.id),home:side==="home",origin:origin(r.stats,side),againstOrigin:origin(r.stats,side==="home"?"away":"home"),metrics:{
    shots:teamStat(r.stats,"all",side,"total_shots"),target:teamStat(r.stats,"all",side,"shots_on_target"),xg:teamStat(r.stats,"all",side,"xg"),xga:teamStat(r.stats,"all",side==="home"?"away":"home","xg"),passes:teamStat(r.stats,"all",side,"passes"),completed:teamStat(r.stats,"all",side,"accurate_passes"),possession:teamStat(r.stats,"all",side,"ball_possession"),
    shotsOffTarget:teamStat(r.stats,"all",side,"shots_off_target"),bigChancesScored:teamStat(r.stats,"all",side,"big_chances_scored"),throwIns:teamStat(r.stats,"all",side,"throw_ins"),goalKicks:teamStat(r.stats,"all",side,"goal_kicks"),freeKicks:teamStat(r.stats,"all",side,"free_kicks"),duelsWon:duelsCount(r.stats,side,"value"),duelsAttempted:duelsCount(r.stats,side,"total"),highClaims:teamStat(r.stats,"all",side,"high_claims"),punches:teamStat(r.stats,"all",side,"punches"),
    crosses:nestedStat(r.stats,side,"crosses","total"),completedCrosses:nestedStat(r.stats,side,"crosses","value"),longBalls:nestedStat(r.stats,side,"long_balls","total"),completedLongBalls:nestedStat(r.stats,side,"long_balls","value"),dribblesAttempted:nestedStat(r.stats,side,"dribbles","total"),dribbles:nestedStat(r.stats,side,"dribbles","value"),
    fouls:teamStat(r.stats,"all",side,"fouls"),yellow:teamStat(r.stats,"all",side,"yellow_cards"),red:teamStat(r.stats,"all",side,"red_cards"),offsides:teamStat(r.stats,"all",side,"offsides"),corners:teamStat(r.stats,"all",side,"corner_kicks"),shotsInside:teamStat(r.stats,"all",side,"shots_inside_box"),shotsOutside:teamStat(r.stats,"all",side,"shots_outside_box"),blockedShots:teamStat(r.stats,"all",side,"blocked_shots"),bigChances:teamStat(r.stats,"all",side,"big_chances"),bigChancesMissed:teamStat(r.stats,"all",side,"big_chances_missed"),recoveries:teamStat(r.stats,"all",side,"recoveries"),clearances:teamStat(r.stats,"all",side,"clearances"),interceptions:teamStat(r.stats,"all",side,"interceptions"),tackles:teamStat(r.stats,"all",side,"total_tackles"),saves:teamStat(r.stats,"all",side,"goalkeeper_saves"),errorsShot:teamStat(r.stats,"all",side,"errors_lead_to_a_shot"),finalThirdEntries:teamStat(r.stats,"all",side,"final_third_entries"),boxTouches:teamStat(r.stats,"all",side,"touches_in_penalty_area"),dispossessed:teamStat(r.stats,"all",side,"dispossessed"),
  }})));
}
