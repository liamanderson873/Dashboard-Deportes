import { forExplorer } from "@/lib/player-payload";
import {notFound,redirect} from "next/navigation";
import {LeagueHeader} from "@/components/LeagueHeader";
import {AttackDefenceChart} from "@/components/immersive/charts";
import {ShotLens} from "@/components/immersive/ShotLens";
import {StatisticsExplorer} from "@/components/StatisticsExplorer";
import {ScorersTable} from "@/components/ScorersTable";
import {getSql} from "@/lib/db";
import {loadLeagueContext} from "@/lib/league-context";
import {resolveRoute} from "@/lib/route-params";
import {getPlayerData} from "@/lib/queries/players";
import {getSeasonResults} from "@/lib/queries/immersive";
import {thousands} from "@/lib/es-format";
import {teamBalances} from "@/lib/team-balance";
import {getStandings} from "@/lib/queries/standings";
import {getTeamObservations} from "@/lib/queries/statistics";
import {getScorers} from "@/lib/queries/scorers";
export const dynamic="force-dynamic";
export const metadata={title:"Estadísticas de fútbol · Marcador"};
export default async function Page({params,searchParams}:{params:Promise<{competition:string;season:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {competition,season}=await params,route=resolveRoute(competition,season);if(!route)notFound();
 const search=await searchParams,initial=Object.fromEntries(Object.entries(search).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));
 if(competition!==route.competition.slug)redirect(`/${route.competition.slug}/${route.season}/estadisticas?${new URLSearchParams(initial)}`);
 const sql=getSql();const [context,data,standings,observations,scorers,played]=await Promise.all([loadLeagueContext(sql,competition,season),getPlayerData(sql,route.competition.code,route.season),getStandings(sql,route.competition.code,route.season),getTeamObservations(sql,route.competition.code,route.season),getScorers(sql,route.competition.code,route.season),getSeasonResults(sql,route.competition.code,route.season)]);
 const short=new Map(played.teams.map(t=>[t.id,t.short]));
 const balances=teamBalances(observations).flatMap(b=>{const team=data.teams.find(t=>t.id===b.teamId);return team?[{id:b.teamId,short:(team.localId&&short.get(team.localId))||team.name,localId:team.localId,xg:b.xg,against:b.against}]:[]});
 const shots=observations.reduce((sum,o)=>sum+(o.metrics.shots??0),0);
 return <><LeagueHeader context={context} section="estadisticas" title="Estadísticas" subtitle={`Jugadores y equipos de ${context.competition.name}, temporada ${route.season}-${String(route.season+1).slice(-2)}`} count={shots?{value:thousands(shots),label:"remates en liga"}:undefined} />{shots>0&&<div className="mk mb-8"><ShotLens season={route.season}/></div>}<StatisticsExplorer key={JSON.stringify(initial)} base={`/${context.competition.slug}/${route.season}`} data={forExplorer(data, false)} standings={standings} observations={observations} initial={initial}/>{balances.length>=4&&<section className="mk mb-8"><div className="mk-panel"><h2>Quién ataca y quién defiende</h2><p className="mk-note">A la derecha, quien crea más ocasiones. Arriba, a quien le crean menos. Las rayas son la media de la liga.</p><AttackDefenceChart teams={balances}/></div></section>}<details className="mb-8 rounded-panel border border-border bg-card p-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Goleadores según football-data.org, consulta complementaria</summary><p className="my-4 text-xs leading-relaxed text-muted">Fuente independiente: primeros 50 goleadores. No es un ranking completo de asistencias. Los nombres ofrecen una búsqueda de ficha porque sus identificadores difieren de los de BSD.</p><ScorersTable slug={context.competition.slug} season={route.season} rows={scorers} historical /></details></>;
}
