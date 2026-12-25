import { forExplorer } from "@/lib/player-payload";
import {redirect} from 'next/navigation';
import {notFound} from 'next/navigation';
import {LeagueHeader} from '@/components/LeagueHeader';
import {PlayerWorkbench} from '@/components/PlayerWorkbench';
import {CromoGallery} from '@/components/fichas/CromoGallery';
import {Origins} from '@/components/fichas/Origins';
import {CROMO_LISTS,cromosOf,type Cromo,type CromoMetric} from '@/lib/cromos';
import {aggregatePlayers} from '@/lib/player-analytics';
import {getSql} from '@/lib/db';
import {loadLeagueContext} from '@/lib/league-context';
import {getPlayerData,getShirtNumbers} from '@/lib/queries/players';
import {resolveRoute} from '@/lib/route-params';
import {pe} from '@/lib/players-es';
export const dynamic='force-dynamic';
export const metadata={title:pe.title};
export default async function PlayersPage({params,searchParams}:{params:Promise<{competition:string;season:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {competition,season}=await params,route=resolveRoute(competition,season);if(!route)notFound();
 const sql=getSql();const [context,data,numbers,search]=await Promise.all([loadLeagueContext(sql,competition,season),getPlayerData(sql,route.competition.code,route.season),getShirtNumbers(sql,route.competition.code,route.season),searchParams]);
 const initial=Object.fromEntries(Object.entries(search).filter((entry):entry is [string,string]=>typeof entry[1]==='string'));
 const destination=({partidos:'partidos',favoritos:'seguimiento',once:'mi-once'} as Record<string,string>)[initial.tab];
 if(destination)redirect(`/${context.competition.slug}/${context.season}/${destination}`);
 const base=`/${context.competition.slug}/${context.season}`,rows=aggregatePlayers(data.players,data.appearances),minutes=new Map(rows.map(r=>[r.player.id,r.minutes]));
 const cromos=Object.fromEntries(CROMO_LISTS.map(([metric])=>[metric,cromosOf(rows,data.teams,numbers,metric)])) as Record<CromoMetric,Cromo[]>;
 const played=[...data.players].sort((a,b)=>(minutes.get(b.id)??0)-(minutes.get(a.id)??0));
 // Comparing and the album are views of their own: they open on what they are.
 const alone=initial.tab==='comparar'?'Comparar jugadores':initial.vista==='album'?'Álbum de cromos':null,cards=!alone&&cromos.goals.length>0,origins=!alone&&data.players.some(p=>p.nationality),now=new Date().toISOString();
 return <><LeagueHeader context={context} section="jugadores" title={alone??pe.title} index={alone?[]:[...(cards?[{label:'Cromos de la temporada',href:'#cromos'}]:[]),{label:'Buscar y filtrar',href:'#buscador'},...(origins?[{label:'De dónde vienen',href:'#origenes'}]:[])]} subtitle={`${context.competition.name}, temporada ${context.season}-${String(context.season+1).slice(-2)}`}/>{cards&&<CromoGallery lists={cromos} base={base}/>}<div id="buscador"><PlayerWorkbench key={now} data={forExplorer(data)} base={base} today={new Date().toISOString().slice(0,10)} now={now} initial={initial}/></div>{origins&&<section id="origenes" className="mk mk-dark mb-8"><h2>De dónde vienen</h2><Origins data={{players:played,teams:data.teams}} base={base} home={context.competition.country} league={context.competition.name}/></section>}</>;
}
