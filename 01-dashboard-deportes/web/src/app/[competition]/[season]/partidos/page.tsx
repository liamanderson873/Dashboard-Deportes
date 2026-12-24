import { notFound } from 'next/navigation';
import { LeagueHeader } from '@/components/LeagueHeader';
import { Coverage } from '@/components/PlayerWorkbench';
import { MatchCards } from '@/components/UpcomingMatchCards';
import { PicksRail } from '@/components/immersive/Forecasts';
import { MatchReplays } from '@/components/immersive/MatchReplay';
import { getSql } from '@/lib/db';
import { loadLeagueContext } from '@/lib/league-context';
import { getFootballModelReport } from '@/lib/queries/football-models';
import { getReplays, getSeasonResults } from '@/lib/queries/immersive';
import { getPlayerData } from '@/lib/queries/players';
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
  const [context,data,report,replays,played]=await Promise.all([
    loadLeagueContext(sql,competition,season),
    getPlayerData(sql,code,route.season,{calendar:true}),
    getFootballModelReport(sql,code,route.season),
    getReplays(sql,code,route.season),
    getSeasonResults(sql,code,route.season),
  ]);
  const base=`/${context.competition.slug}/${context.season}`;
  const now=new Date().toISOString();
  const forecasts=upcomingForecasts(report?.fixtures??[],played.teams,now,10);
  return <>
    <LeagueHeader context={context} section="partidos" title="Centro de partidos" subtitle={`${context.competition.name}, temporada ${context.season}-${String(context.season+1).slice(-2)}`} count={played.results.length?{value:String(played.results.length),label:'partidos jugados'}:undefined}/>
    <Coverage data={data}/>
    {report&&forecasts.length>0&&<section id="quiniela" className="mk mk-section">
      <h2>Tu quiniela</h2>
      <p>Elige primero. El modelo enseña después sus probabilidades, calculadas el {dayMonth(report.created)}.</p>
      <PicksRail forecasts={forecasts}/>
    </section>}
    {replays.length>0&&<section id="repeticion" className="mk mk-section">
      <h2>Últimos resultados</h2>
      <MatchReplays matches={replays} base={base}/>
    </section>}
    <MatchCards data={data} base={base} now={now}/>
  </>;
}
