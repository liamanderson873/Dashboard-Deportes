import { forExplorer } from "@/lib/player-payload";
import {notFound,redirect} from "next/navigation";
import {LeagueHeader} from "@/components/LeagueHeader";
import {StatisticsExplorer} from "@/components/StatisticsExplorer";
import {ScorersTable} from "@/components/ScorersTable";
import {getSql} from "@/lib/db";
import {loadLeagueContext} from "@/lib/league-context";
import {resolveRoute} from "@/lib/route-params";
import {getPlayerData} from "@/lib/queries/players";
import {getStandings} from "@/lib/queries/standings";
import {getTeamObservations} from "@/lib/queries/statistics";
import {getScorers} from "@/lib/queries/scorers";
export const dynamic="force-dynamic";
export const metadata={title:"Estadísticas de fútbol · Marcador"};
export default async function Page({params,searchParams}:{params:Promise<{competition:string;season:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {competition,season}=await params,route=resolveRoute(competition,season);if(!route)notFound();
 const search=await searchParams,initial=Object.fromEntries(Object.entries(search).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));
 if(competition!==route.competition.slug)redirect(`/${route.competition.slug}/${route.season}/estadisticas?${new URLSearchParams(initial)}`);
 const sql=getSql();const [context,data,standings,observations,scorers]=await Promise.all([loadLeagueContext(sql,competition,season),getPlayerData(sql,route.competition.code,route.season),getStandings(sql,route.competition.code,route.season),getTeamObservations(sql,route.competition.code,route.season),getScorers(sql,route.competition.code,route.season)]);
 return <><LeagueHeader context={context} section="estadisticas" title="Estadísticas" subtitle={`Jugadores y equipos de ${context.competition.name}, temporada ${route.season}-${String(route.season+1).slice(-2)}`} /><StatisticsExplorer key={JSON.stringify(initial)} base={`/${context.competition.slug}/${route.season}`} data={forExplorer(data, false)} standings={standings} observations={observations} initial={initial}/><details className="mb-8 rounded-panel border border-border bg-card p-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Goleadores según football-data.org, consulta complementaria</summary><p className="my-4 text-xs leading-relaxed text-muted">Fuente independiente: primeros 50 goleadores. No es un ranking completo de asistencias. Los nombres ofrecen una búsqueda de ficha porque sus identificadores difieren de los de BSD.</p><ScorersTable slug={context.competition.slug} season={route.season} rows={scorers} historical /></details></>;
}
