import { notFound } from 'next/navigation';
import { LeagueHeader } from '@/components/LeagueHeader';
import { Coverage } from '@/components/PlayerWorkbench';
import { MatchCards } from '@/components/UpcomingMatchCards';
import { Duels } from '@/components/fichas/Duels';
import { RoundStage } from '@/components/fichas/RoundStage';
import { PicksWheel } from '@/components/immersive/PicksWheel';
import { MatchReplays } from '@/components/immersive/MatchReplay';
import { getSql } from '@/lib/db';
import { loadLeagueContext } from '@/lib/league-context';
import { getFootballModelReport } from '@/lib/queries/football-models';
import { getReplays, getRound, getRoundDays, getSeasonResults } from '@/lib/queries/immersive';
import { getPlayerData } from '@/lib/queries/players';
import { getStandings } from '@/lib/queries/standings';
import { resolveRoute } from '@/lib/route-params';
import { dayMonth } from '@/lib/es-format';
import { upcomingForecasts } from '@/lib/upcoming';
export const dynamic='force-dynamic';
export const metadata={title:'Centro de partidos'};
export default async function Page({params}:{params:Promise<{competition:string;season:string}>}) {
  const {competition,season}=await params;
  const route=resolveRoute(competition,season);if(!route)notFound();
  const sql=getSql();
  const {code}=route.competition;
  const [context,data,report,replays,played,standings,days]=await Promise.all([
    loadLeagueContext(sql,competition,season),
    getPlayerData(sql,code,route.season,{calendar:true}),
    getFootballModelReport(sql,code,route.season),
    getReplays(sql,code,route.season),
    getSeasonResults(sql,code,route.season),
    getStandings(sql,code,route.season),
    getRoundDays(sql,code,route.season),
  ]);
  const round=days.length?{day:days[0],matches:await getRound(sql,code,route.season,days[0])}:null;
  const base=`/${context.competition.slug}/${context.season}`;
  const now=new Date().toISOString();
  const forecasts=upcomingForecasts(report?.fixtures??[],played.teams,now,10);
  const local=new Map(data.teams.map(t=>[t.id,t.localId]));
  const pages=new Map(data.matches.map(m=>[`${local.get(m.homeId)}-${local.get(m.awayId)}`,`${base}/partido/${m.id}`]));
  const byPlace=standings.flatMap(row=>played.teams.find(t=>t.id===row.teamId)??[]);
  const picks=report&&forecasts.length>0, duels=byPlace.length>1;
  return <>
    <LeagueHeader context={context} section="partidos" title="Centro de partidos" subtitle={`${context.competition.name}, temporada ${context.season}-${String(context.season+1).slice(-2)}`} count={played.results.length?{value:String(played.results.length),label:'partidos jugados'}:undefined} index={[
      {label:'Calendario',href:'#calendario'},
      ...(picks?[{label:'Tu quiniela',href:'#quiniela'}]:[]),
      ...(round?[{label:'La jornada a la vez',href:'#jornada'}]:[]),
      ...(replays.length?[{label:'Repetición',href:'#repeticion'}]:[]),
      ...(duels?[{label:'Quién ha ganado a quién',href:'#duelos'}]:[]),
    ]}/>
    <MatchCards data={data} base={base} now={now}/>
    {picks&&<section id="quiniela" className="mk mk-section">
      <h2>Tu quiniela</h2>
      <p>Elige primero. El modelo enseña después sus probabilidades, calculadas el {dayMonth(report.created)}.</p>
      <PicksWheel forecasts={forecasts}/>
    </section>}
    {round&&<section id="jornada" className="mk mk-section">
      <h2>La jornada a la vez</h2>
      <p>Todos los partidos con el mismo reloj. Cada columna es un tiro, más alta cuanto mejor era la ocasión, y las amarillas son goles.</p>
      <RoundStage key={`${base}-${round.day}`} days={days} first={round} source={`/api/jornada${base}`} base={base}/>
    </section>}
    {replays.length>0&&<section id="repeticion" className="mk mk-section">
      <h2>Últimos resultados</h2>
      <MatchReplays matches={replays} base={base}/>
    </section>}
    {duels&&<section id="duelos" className="mk mk-dark mb-8">
      <h2>Quién ha ganado a quién</h2>
      <Duels teams={byPlace} results={played.results.map(r=>({...r,href:pages.get(`${r.home}-${r.away}`)}))} league={context.competition.name}/>
    </section>}
    <Coverage data={data}/>
  </>;
}
