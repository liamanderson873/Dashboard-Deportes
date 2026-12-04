import { aggregatePlayers, metricValue, type Metric, type PlayerData, type PlayerTeam, isPlayerPercentage } from "./player-analytics";
import type { StandingRow } from "./standings";

type MetricDefinition = {key:string; label:string; category:string; note:string};
export const playerMetrics: MetricDefinition[] = [
  ["goals","Goles","Ataque"],["assists","Asistencias","Ataque"],["shots","Tiros","Ataque"],["shotsOnTarget","Tiros a puerta","Ataque"],["xg","Goles esperados (xG)","Ataque"],["xa","Asistencias esperadas (xA)","Ataque"],
  ["passes","Pases","Pase y creación"],["keyPasses","Pases clave","Pase y creación"],
  ["tackles","Entradas","Defensa"],["interceptions","Intercepciones","Defensa"],["duelsWon","Duelos ganados","Defensa"],["saves","Paradas","Portería"],
  ["yellow","Amarillas","Disciplina"],["red","Rojas","Disciplina"],
  ["completedPasses", "Pases completados", "Pase y creación"],["crosses", "Centros intentados", "Pase y creación"],["completedCrosses", "Centros completados", "Pase y creación"],["longBalls", "Pases largos intentados", "Pase y creación"],["completedLongBalls", "Pases largos completados", "Pase y creación"],["passAccuracy", "Precisión de pase", "Pase y creación"],["crossAccuracy", "Precisión de centros", "Pase y creación"],["longBallAccuracy", "Precisión de pases largos", "Pase y creación"],["dribblesAttempted", "Regates intentados", "Pase y creación"],["dribbleAccuracy", "Éxito en regates", "Pase y creación"],["dribbles", "Regates completados", "Pase y creación"],["duelsLost", "Duelos perdidos", "Defensa"],["aerialWon", "Duelos aéreos ganados", "Defensa"],["aerialLost", "Duelos aéreos perdidos", "Defensa"],["recoveries", "Recuperaciones", "Defensa"],["clearances", "Despejes", "Defensa"],["blocks", "Bloqueos defensivos", "Defensa"],["tacklesWon", "Entradas ganadas", "Defensa"],["fouls", "Faltas cometidas", "Disciplina"],["foulsWon", "Faltas recibidas", "Disciplina"],["offsides", "Fueras de juego", "Disciplina"],["touches", "Toques", "Pase y creación"],["possessionLost", "Pérdidas de posesión", "Pase y creación"],["dispossessed", "Desposesiones sufridas", "Pase y creación"],["bigChancesCreated", "Grandes ocasiones creadas", "Pase y creación"],["bigChancesMissed", "Grandes ocasiones falladas", "Ataque"],["woodwork", "Remates al poste", "Ataque"],["blockedShots", "Remates bloqueados", "Ataque"],["shotsInsideSaved", "Paradas dentro del área", "Portería"],["goalsConceded", "Goles encajados", "Portería"],["highClaims", "Balones aéreos atrapados", "Portería"],["punches", "Despejes de puños", "Portería"],["errorsShot", "Errores que acaban en tiro", "Defensa"],["errorsGoal", "Errores que acaban en gol", "Defensa"],["ballCarries", "Conducciones", "Pase y creación"],["progressiveCarries", "Conducciones progresivas", "Pase y creación"],
].map(([key,label,category])=>({key,label,category,note: key === "xg" ? "Suma del xG de las actuaciones importadas; no indica goles garantizados." : category === "Disciplina" ? "Disciplina en actuaciones jugadas; excluye el banquillo sin minutos. Algunos ceros pueden ser valores por defecto del proveedor." : "Valores de las actuaciones importadas. Algunos ceros son valores por defecto del proveedor; cobertura no significa verificación de cada observación."}));
export const teamMetrics: MetricDefinition[] = [
  ["points","Puntos","Resultados"],["wins","Victorias","Resultados"],["gf","Goles a favor","Resultados"],["ga","Goles en contra","Resultados"],["gd","Diferencia de goles","Resultados"],
  ["shots","Tiros","Ataque"],["target","Tiros a puerta","Ataque"],["xg","xG a favor","Ataque"],["xga","xG en contra","Defensa"],
  ["passes","Pases intentados","Posesión"],["accuracy","Precisión de pases","Posesión"],["possession","Posesión media","Posesión"],
  ["fouls", "Faltas cometidas", "Disciplina"],["yellow", "Amarillas", "Disciplina"],["red", "Rojas", "Disciplina"],["offsides", "Fueras de juego", "Disciplina"],["corners", "Córners", "Ataque"],["shotsInside", "Tiros dentro del área", "Ataque"],["shotsOutside", "Tiros fuera del área", "Ataque"],["blockedShots", "Tiros bloqueados", "Ataque"],["bigChances", "Grandes ocasiones", "Ataque"],["bigChancesMissed", "Grandes ocasiones falladas", "Ataque"],["recoveries", "Recuperaciones", "Defensa"],["clearances", "Despejes", "Defensa"],["interceptions", "Intercepciones", "Defensa"],["tackles", "Entradas", "Defensa"],["saves", "Paradas", "Portería"],["errorsShot", "Errores que acaban en tiro", "Defensa"],["finalThirdEntries", "Entradas al último tercio", "Pase y creación"],["boxTouches", "Toques en el área rival", "Ataque"],["dispossessed", "Desposesiones sufridas", "Pase y creación"],
  ["completed","Pases completados","Posesión"],
  ["shotsOffTarget", "Tiros fuera", "Ataque"],["bigChancesScored", "Grandes ocasiones convertidas", "Ataque"],["throwIns", "Saques de banda", "Pase y creación"],["goalKicks", "Saques de puerta", "Portería"],["freeKicks", "Tiros libres", "Pase y creación"],["duels", "Éxito en duelos", "Defensa"],["highClaims", "Balones aéreos atrapados", "Portería"],["punches", "Despejes de puños", "Portería"],
  ["crosses","Centros intentados","Pase y creación"],["completedCrosses","Centros completados","Pase y creación"],["crossAccuracy","Precisión de centros","Pase y creación"],["longBalls","Pases largos intentados","Pase y creación"],["completedLongBalls","Pases largos completados","Pase y creación"],["longBallAccuracy","Precisión de pases largos","Pase y creación"],["dribblesAttempted","Regates intentados","Pase y creación"],["dribbles","Regates completados","Pase y creación"],["dribbleAccuracy","Éxito en regates","Pase y creación"],
].map(([key,label,category])=>({key,label,category,note: category === "Resultados" ? "Resultados de liga calculados con las reglas de la clasificación." : ["accuracy","crossAccuracy","longBallAccuracy","dribbleAccuracy","duels"].includes(key) ? "Porcentaje ponderado: acciones completadas o ganadas / intentos en partidos con ambos contadores válidos. No se suma ni se divide por partido." : key === "possession" ? "Media de la posesión en los partidos con dato disponible." : key === "xga" ? "xG generado por los rivales. Menor valor significa menos ocasiones concedidas." : "Estadísticas de equipo del partido; la cobertura puede variar entre equipos."}));
export type StatisticsState = {view:"players"|"teams";metric:string;q:string;team:string;pos:string;min:string;mode:"total"|"90"|"game";order:"desc"|"asc";origin:"provider"|"estimated"};
export function parseStatistics(p:URLSearchParams):StatisticsState {
  const view=p.get("view")==="teams"?"teams":"players", metrics=view==="teams"?teamMetrics:playerMetrics;
  const metric=metrics.some(m=>m.key===p.get("metric"))?p.get("metric")!:view==="teams"?"points":"goals";
  const mode=view==="players"&&p.get("mode")==="90"?"90":p.get("mode")==="game"?"game":"total";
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
  const rows=eligible.flatMap(r=>{const value=metricValue(r,metric,state.mode);return value===null?[]:[{id:r.player.id,name:r.player.name,value,teamIds:r.teamIds,teamLabel:r.teamIds.map(id=>data.teams.find(t=>t.id===id)?.name??"Equipo sin identificar").join(", "),minutes:r.coveredMinutes[metric],covered:r.coveredMatches[metric],matches:r.matches,localId:null}];});
  return {rows:ranked(rows,state.order),missing:candidates.filter(r=>r.totals[metric]===null).length,eligible:eligible.length};
}
export type TeamObservation={teamId:number;matchId:number;metrics:Record<string,number|null>;origin:"provider"|"estimated"|"unknown";againstOrigin:"provider"|"estimated"|"unknown"};
export const TEAM_RATIOS: Record<string, readonly [string,string]> = {duels:["duelsWon","duelsAttempted"],accuracy:["completed","passes"],crossAccuracy:["completedCrosses","crosses"],longBallAccuracy:["completedLongBalls","longBalls"],dribbleAccuracy:["dribbles","dribblesAttempted"]};
const resultKeys:Record<string,keyof StandingRow>={points:"points",wins:"won",gf:"goalsFor",ga:"goalsAgainst",gd:"goalDifference"};
export function teamRanking(standings:StandingRow[],teams:PlayerTeam[],observations:TeamObservation[],s:StatisticsState):RankingResult {
  let missing=0;
  const names=resultKeys[s.metric]?standings.map(t=>({id:t.teamId,name:t.team,localId:t.teamId,providerId:teams.find(p=>p.localId===t.teamId)?.id})):teams.map(t=>({...t,providerId:t.id}));
  const candidates=names.filter(t=>foldStatistics(t.name).includes(foldStatistics(s.q))&&(!s.team||t.providerId===Number(s.team)));
  const rows=candidates.flatMap(t=>{
    const matches=observations.filter(o=>o.teamId===t.providerId), source=standings.find(r=>r.teamId===t.localId);
    let value:number|null=null,covered=0,total=source?.played??matches.length;
    if(resultKeys[s.metric]&&source){value=Number(source[resultKeys[s.metric]]);covered=source.played;if(s.mode==="game")value=covered>0?value/covered:null;}
    else {
      const valid=matches.filter(o=>o.metrics[s.metric]!=null&&(!["xg","xga"].includes(s.metric)||(s.metric==="xga"?o.againstOrigin:o.origin)===s.origin));
      covered=valid.length;
      if(TEAM_RATIOS[s.metric]){
        const [done,total]=TEAM_RATIOS[s.metric];
        const validPasses=matches.filter(o=>o.metrics[total]!=null&&o.metrics[done]!=null&&o.metrics[total]!>0&&o.metrics[done]!<=o.metrics[total]!);
        covered=validPasses.length;
        const attempts=validPasses.reduce((n,o)=>n+o.metrics[total]!,0);
        value=attempts?100*validPasses.reduce((n,o)=>n+o.metrics[done]!,0)/attempts:null;
      }else if(covered){value=valid.reduce((n,o)=>n+o.metrics[s.metric]!,0);if(s.metric==="possession"||s.mode==="game")value/=covered;}
      total=Math.max(total,matches.length);
    }
    if(value===null){missing++;return [];}
    return [{id:t.id,name:t.name,value,localId:source?t.localId:null,teamIds:[],teamLabel:resultKeys[s.metric]?"Resultados de liga":"Análisis BSD",minutes:null,covered,matches:total}];
  });
  return {rows:ranked(rows,s.order),missing,eligible:candidates.length};
}

export function isStatisticsPercentage(view:StatisticsState["view"],metric:string):boolean{return view==="players"?isPlayerPercentage(metric as Metric):(metric==="possession"||metric in TEAM_RATIOS);}
