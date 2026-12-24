import { coverageOf } from "@/lib/player-analytics";
import { forExplorer } from "@/lib/player-payload";
import { notFound } from 'next/navigation';
import { LeagueHeader } from './LeagueHeader';
import { PlayerWorkbench } from './PlayerWorkbench';
import { getSql } from '@/lib/db';
import { loadLeagueContext } from '@/lib/league-context';
import { getPlayerData } from '@/lib/queries/players';
import { getFootballForecastHistory } from '@/lib/queries/football-models';
import { resolveRoute } from '@/lib/route-params';

export async function PersonalPage({ params, surface }: { params: Promise<{competition:string;season:string}>; surface:'following'|'lineup' }) {
  const {competition,season}=await params;
  const route=resolveRoute(competition,season); if(!route)notFound();
  const sql=getSql();
  const [context,data,history]=await Promise.all([loadLeagueContext(sql,competition,season),getPlayerData(sql,route.competition.code,route.season),surface==='following'?getFootballForecastHistory(sql,route.competition.code,route.season):[]]);
  const forecasts=history.map(h=>({id:h.match_id,date:h.kickoff,home:h.home,away:h.away,probabilities:{home:h.p_home,draw:h.p_draw,away:h.p_away},homeGoals:h.home_goals,awayGoals:h.away_goals}));
  const now=new Date().toISOString();
  return <><LeagueHeader context={context} section={surface==='following'?'seguimiento':'mi-once'} title={surface==='following'?'Tu seguimiento':'Mi once ideal'} subtitle={`${context.competition.name}, temporada ${context.season}-${String(context.season+1).slice(-2)}`}/><PlayerWorkbench data={surface === "lineup" ? { ...data, coverage: coverageOf(data), appearances: [], matches: [] } : forExplorer(data, false, true)} base={`/${context.competition.slug}/${context.season}`} today={now.slice(0,10)} now={now} surface={surface} forecasts={forecasts}/></>;
}
