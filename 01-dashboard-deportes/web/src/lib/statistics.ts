import { aggregatePlayers, metricValue, type Metric, type PlayerData, type PlayerTeam } from "./player-analytics";
import type { StandingRow } from "./standings";

type MetricDefinition = {key:string; label:string; category:string; note:string};
export const playerMetrics: MetricDefinition[] = [
  ["goals","Goles","Ataque"],["assists","Asistencias","Ataque"],["shots","Tiros","Ataque"],["shotsOnTarget","Tiros a puerta","Ataque"],["xg","Goles esperados (xG)","Ataque"],["xa","Asistencias esperadas (xA)","Ataque"],
  ["passes","Pases","Creación"],["keyPasses","Pases clave","Creación"],
  ["tackles","Entradas","Defensa y portería"],["interceptions","Intercepciones","Defensa y portería"],["duelsWon","Duelos ganados","Defensa y portería"],["saves","Paradas","Defensa y portería"],
  ["yellow","Amarillas","Disciplina"],["red","Rojas","Disciplina"],
].map(([key,label,category])=>({key,label,category,note: key === "xg" ? "Suma del xG de las actuaciones importadas; no indica goles garantizados." : category === "Disciplina" ? "Tarjetas en actuaciones importadas; puede no incluir tarjetas del banquillo sin minutos." : "Valores registrados en las actuaciones importadas de la temporada."}));
export const teamMetrics: MetricDefinition[] = [
  ["points","Puntos","Resultados"],["wins","Victorias","Resultados"],["gf","Goles a favor","Resultados"],["ga","Goles en contra","Resultados"],["gd","Diferencia de goles","Resultados"],
  ["shots","Tiros","Ataque"],["target","Tiros a puerta","Ataque"],["xg","xG a favor","Ataque"],["xga","xG en contra","Defensa"],
  ["passes","Pases intentados","Posesión"],["accuracy","Precisión de pases","Posesión"],["possession","Posesión media","Posesión"],
].map(([key,label,category])=>({key,label,category,note: category === "Resultados" ? "Resultados de liga calculados con las reglas de la clasificación." : key === "accuracy" ? "Pases completados / intentados en partidos con ambos datos válidos." : key === "possession" ? "Media de la posesión en los partidos con dato disponible." : key === "xga" ? "xG generado por los rivales. Menor valor significa menos ocasiones concedidas." : "Estadísticas de equipo del partido; la cobertura puede variar entre equipos."}));
export type StatisticsState = {view:"players"|"teams";metric:string;q:string;team:string;pos:string;min:string;mode:"total"|"90"|"game";order:"desc"|"asc";origin:"provider"|"estimated"};
export function parseStatistics(p:URLSearchParams):StatisticsState {
  const view=p.get("view")==="teams"?"teams":"players", metrics=view==="teams"?teamMetrics:playerMetrics;
  const metric=metrics.some(m=>m.key===p.get("metric"))?p.get("metric")!:view==="teams"?"points":"goals";
  const mode=view==="players"&&p.get("mode")==="90"?"90":view==="teams"&&p.get("mode")==="game"?"game":"total";
  return {view,metric,mode,q:(p.get("q")??"").slice(0,120),team:p.get("team")??"",pos:p.get("pos")??"",min:String(Math.min(100000,Math.max(0,Number(p.get("min")??(mode==="90"?180:0))||0))),order:p.get("order")==="asc"?"asc":"desc",origin:p.get("origin")==="estimated"?"estimated":"provider"};
}
export function statisticsQuery(s:StatisticsState){return new URLSearchParams(s).toString();}
export function safeStatisticsReturn(path:string|null,base:string):string|null {
  if(!path||/[\\\r\n]/.test(path))return null;
  const [pathname]=path.split("?");
  return pathname===`${base}/estadisticas`?path:null;
}
export const foldStatistics=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export type RankingRow={id:number;name:string;value:number;rank:number;teamIds:number[];teamLabel:string;minutes:number|null;covered:number;matches:number;localId:number|null};
export type RankingResult={rows:RankingRow[];missing:number;eligible:number};
function ranked(rows:Omit<RankingRow,"rank">[],order:StatisticsState["order"]):RankingRow[]{
  const sorted=rows.toSorted((a,b)=>(order==="asc"?1:-1)*(a.value-b.value)||a.name.localeCompare(b.name)||a.id-b.id);
  let rank=0;return sorted.map((r,i)=>{if(i===0||r.value!==sorted[i-1].value)rank=i+1;return {...r,rank};});
}
export function playerRanking(data:PlayerData,state:StatisticsState):RankingResult {
  const metric=state.metric as Metric;
  const candidates=aggregatePlayers(data.players,data.appearances,"season",Number(state.team)||undefined).filter(r=>(!state.team||r.teamIds.includes(Number(state.team)))&&(!state.pos||r.player.position===state.pos)&&foldStatistics(r.player.name).includes(foldStatistics(state.q)));
  const eligible=candidates.filter(r=>(state.mode==="90"?r.coveredMinutes[metric]:r.minutes)>=Number(state.min));
  const rows=eligible.flatMap(r=>{const value=metricValue(r,metric,state.mode==="90");return value===null?[]:[{id:r.player.id,name:r.player.name,value,teamIds:r.teamIds,teamLabel:r.teamIds.map(id=>data.teams.find(t=>t.id===id)?.name??"Equipo sin identificar").join(" · "),minutes:r.coveredMinutes[metric],covered:r.coveredMatches[metric],matches:r.matches,localId:null}];});
  return {rows:ranked(rows,state.order),missing:candidates.filter(r=>r.totals[metric]===null).length,eligible:eligible.length};
}
export type TeamObservation={teamId:number;matchId:number;metrics:Record<string,number|null>;origin:"provider"|"estimated"|"unknown";againstOrigin:"provider"|"estimated"|"unknown"};
const resultKeys:Record<string,keyof StandingRow>={points:"points",wins:"won",gf:"goalsFor",ga:"goalsAgainst",gd:"goalDifference"};
export function teamRanking(standings:StandingRow[],teams:PlayerTeam[],observations:TeamObservation[],s:StatisticsState):RankingResult {
  let missing=0;
  const names=resultKeys[s.metric]?standings.map(t=>({id:t.teamId,name:t.team,localId:t.teamId,providerId:teams.find(p=>p.localId===t.teamId)?.id})):teams.map(t=>({...t,providerId:t.id}));
  const candidates=names.filter(t=>foldStatistics(t.name).includes(foldStatistics(s.q))&&(!s.team||t.providerId===Number(s.team)));
  const rows=candidates.flatMap(t=>{
    const matches=observations.filter(o=>o.teamId===t.providerId), source=standings.find(r=>r.teamId===t.localId);
    let value:number|null=null,covered=0,total=source?.played??matches.length;
    if(resultKeys[s.metric]&&source){value=Number(source[resultKeys[s.metric]]);covered=source.played;}
    else {
      const valid=matches.filter(o=>o.metrics[s.metric]!=null&&(!["xg","xga"].includes(s.metric)||(s.metric==="xga"?o.againstOrigin:o.origin)===s.origin));
      covered=valid.length;
      if(s.metric==="accuracy"){
        const validPasses=matches.filter(o=>o.metrics.passes!=null&&o.metrics.completed!=null&&o.metrics.passes>0&&o.metrics.completed<=o.metrics.passes);
        covered=validPasses.length;
        const attempts=validPasses.reduce((n,o)=>n+o.metrics.passes!,0);
        value=attempts?100*validPasses.reduce((n,o)=>n+o.metrics.completed!,0)/attempts:null;
      }else if(covered){value=valid.reduce((n,o)=>n+o.metrics[s.metric]!,0);if(s.metric==="possession"||s.mode==="game")value/=covered;}
      total=Math.max(total,matches.length);
    }
    if(value===null){missing++;return [];}
    return [{id:t.id,name:t.name,value,localId:source?t.localId:null,teamIds:[],teamLabel:resultKeys[s.metric]?"Resultados de liga":"Análisis BSD",minutes:null,covered,matches:total}];
  });
  return {rows:ranked(rows,s.order),missing,eligible:candidates.length};
}
