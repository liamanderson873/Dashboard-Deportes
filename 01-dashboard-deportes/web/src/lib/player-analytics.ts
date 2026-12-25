/** Normalized BSD data. IDs in this module never refer to football-data.org. */
import type { SheetPlayer } from "./player-sheet";

export const METRICS = {
  goals: "goals", assists: "goal_assist", shots: "total_shots",
  shotsOnTarget: "shots_on_target", passes: "total_pass", keyPasses: "key_pass",
  tackles: "total_tackle", interceptions: "interception", dribbles: "won_contest",
  duelsWon: "duel_won", yellow: "yellow_card", red: "red_card", saves: "saves",
  xg: "expected_goals", xa: "expected_assists",
  completedPasses: "accurate_pass", crosses: "total_cross", completedCrosses: "accurate_cross",
  longBalls: "total_long_balls", completedLongBalls: "accurate_long_balls",
  dribblesAttempted: "total_contest", duelsLost: "duel_lost", aerialWon: "aerial_won", aerialLost: "aerial_lost",
  recoveries: "ball_recovery", clearances: "total_clearance", blocks: "outfielder_block",
  fouls: "fouls", foulsWon: "was_fouled", offsides: "total_offside",
  touches: "touches", possessionLost: "possession_lost", dispossessed: "dispossessed",
  bigChancesCreated: "big_chance_created", bigChancesMissed: "big_chance_missed", woodwork: "hit_woodwork",
  blockedShots: "blocked_scoring_attempt", tacklesWon: "won_tackle", shotsInsideSaved: "saved_shots_from_inside_the_box",
  goalsConceded: "goals_conceded", highClaims: "good_high_claim", punches: "punches",
  errorsShot: "error_lead_to_a_shot", errorsGoal: "error_lead_to_a_goal",
  ballCarries: "ball_carries_count", progressiveCarries: "progressive_ball_carries_count",
  passAccuracy: "pass_accuracy", crossAccuracy: "cross_accuracy", longBallAccuracy: "long_ball_accuracy", dribbleAccuracy: "dribble_accuracy",

} as const;
export type Metric = keyof typeof METRICS;
export type MetricMode = "total" | "game" | "90";
/** Ratios use only appearances with both valid components, weighted by attempts. */
export const PLAYER_RATIOS: Partial<Record<Metric, readonly [Metric, Metric]>> = {
  passAccuracy: ["completedPasses", "passes"], crossAccuracy: ["completedCrosses", "crosses"],
  longBallAccuracy: ["completedLongBalls", "longBalls"], dribbleAccuracy: ["dribbles", "dribblesAttempted"],
};
export const isPlayerPercentage = (metric: Metric) => metric in PLAYER_RATIOS;
export type Player = { id: number; name: string; position: string | null; birth: string | null; nationality: string | null; teamIds: number[] };
/** `league` is the slug of the league it plays in, when players of several are together. */
export type PlayerTeam = { id: number; name: string; localId: number | null; league?: string };
export type Appearance = { matchId: number; playerId: number; teamId: number; date: string; minutes: number | null; metrics: Partial<Record<Metric, number | null>> };
export type PlayerMatch = { id: number; homeId: number; awayId: number; home: string; away: string; date: string; status: string; homeGoals: number | null; awayGoals: number | null; imported: string | null };
// Flat triples per metric preserve missing values, minutes and match coverage.
type Summary = [minutes: number, matches: number, teams: number[], values: (number | null)[]];
export type PlayerData = {
  coverage?: { finished: number; covered: number };
  summaries?: Partial<Record<"season" | "five", Record<string, Summary>>>;
  peers?: Record<"season" | "five", ReturnType<typeof similarPlayers>>;
  /** Place of a profile among the players of its position, per 90 minutes of the season. */
  ranks?: Record<Metric, Rank>;
  /** Shirt number of each player, where it is known. */
  numbers?: Record<number, number>;
  /** Who a profile is measured against. */
  field?: SheetPlayer[];
  ready: boolean; players: Player[]; teams: PlayerTeam[]; appearances: Appearance[]; matches: PlayerMatch[]; imported: string | null };
export type Aggregate = { player: Player; minutes: number; matches: number; teamIds: number[]; totals: Record<Metric, number | null>; coveredMinutes: Record<Metric, number>; coveredMatches: Record<Metric, number> };
export const metricKeys = Object.keys(METRICS) as Metric[];
export function numberOrNull(v: unknown): number | null {
  if (typeof v !== "number" && typeof v !== "string") return null;
  if (typeof v === "string" && !v.trim()) return null;
  const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null;
}
export function normalizeMetrics(raw: Record<string, unknown>): Appearance["metrics"] {
  const metrics = Object.fromEntries(metricKeys.map(k => [k, numberOrNull(raw[METRICS[k]])])) as Appearance["metrics"];
  // The provider leaves xG out of the matches without a shot. Taken as unknown, those minutes would not count and the xG per 90 would swell.
  if (raw[METRICS.xg] == null && metrics.shots === 0) metrics.xg = 0;
  for (const [key, components] of Object.entries(PLAYER_RATIOS)) {
    const [done, attempts] = components.map(k => metrics[k]);
    metrics[key as Metric] = done != null && attempts != null && attempts > 0 && done <= attempts ? 100 * done / attempts : null;
  }
  return metrics;
}
export function aggregatePlayers(players: Player[], appearances: Appearance[], window: "season" | "five" = "season", teamId?: number): Aggregate[] {
  const byPlayer = new Map<number, Appearance[]>();
  for (const a of appearances) {
    if ((teamId && a.teamId !== teamId) || !a.minutes || a.minutes < 0) continue;
    const group = byPlayer.get(a.playerId);
    if (group) group.push(a);
    else byPlayer.set(a.playerId, [a]);
  }
  return players.map(player => {
    const seen = new Set<number>();
    let rows = (byPlayer.get(player.id) ?? [])
      .sort((a,b) => b.date.localeCompare(a.date) || b.matchId-a.matchId)
      .filter(a => { if (seen.has(a.matchId)) return false; seen.add(a.matchId); return true; });
    if (window === "five") rows = rows.slice(0,5);
    const totals = {} as Aggregate["totals"], coveredMinutes = {} as Aggregate["coveredMinutes"], coveredMatches = {} as Aggregate["coveredMatches"];
    for (const key of metricKeys) {
      const ratio = PLAYER_RATIOS[key];
      const known = rows.filter(r => ratio
        ? r.metrics[ratio[0]] != null && r.metrics[ratio[1]] != null && r.metrics[ratio[1]]! > 0 && r.metrics[ratio[0]]! <= r.metrics[ratio[1]]!
        : r.metrics[key] !== null && r.metrics[key] !== undefined);
      totals[key] = known.length ? ratio
        ? 100 * known.reduce((s,r) => s + r.metrics[ratio[0]]!,0) / known.reduce((s,r) => s + r.metrics[ratio[1]]!,0)
        : known.reduce((s,r) => s + r.metrics[key]!,0) : null;
      coveredMinutes[key] = known.reduce((s,r) => s + r.minutes!,0);
      coveredMatches[key] = known.length;
    }
    return { player, minutes: rows.reduce((s,r) => s+r.minutes!,0), matches: rows.length,
      teamIds: [...new Set(rows.map(r=>r.teamId))], totals, coveredMinutes, coveredMatches };
  });
}
export function metricValue(row: Aggregate, metric: Metric, mode: boolean | MetricMode): number | null {
  const value = row.totals[metric];
  if (value === null) return null;
  if (isPlayerPercentage(metric)) return value;
  if (mode === "game") return row.coveredMatches[metric] > 0 ? value / row.coveredMatches[metric] : null;
  return mode === true || mode === "90" ? (row.coveredMinutes[metric] > 0 ? value * 90 / row.coveredMinutes[metric] : null) : value;
}
export function ageAt(birth: string | null, on: string): number | null {
  if (!birth || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return null;
  const [y,m,d] = birth.split("-").map(Number), [oy,om,od] = on.slice(0,10).split("-").map(Number);
  const age=oy-y-(om<m || (om===m && od<d) ? 1 : 0);
  return Number.isFinite(age) && age>=0 && age<100 ? age : null;
}
/** Minutes a player needs before being ranked against others. */
export const RANK_MINUTES = 450;
export type Rank = { value: number; size: number } | null;
/** Midrank percentiles within a same-position eligible cohort; a singleton has no rank. */
export function percentile(row: Aggregate, cohort: Aggregate[], metric: Metric, minMinutes=180): Rank {
  const pool=cohort.filter(r=>r.player.position===row.player.position && r.minutes>=minMinutes && r.coveredMinutes[metric]>=r.minutes*0.75);
  const value=metricValue(row,metric,true);
  if (!row.player.position || value===null || row.minutes<minMinutes || row.coveredMinutes[metric]<row.minutes*0.75 || pool.length<2) return null;
  const values=pool.map(r=>metricValue(r,metric,true)).filter((v):v is number=>v!==null);
  if(values.length<2)return null;
  const below=values.filter(v=>v<value).length, equal=values.filter(v=>v===value).length;
  return {value:100*(below+(equal-1)/2)/(values.length-1),size:values.length};
}
/** One statistic of two alike players per 90 minutes, and where each one stands among those of the position, from 0 to 100. */
export type Trait = { metric: Metric; own: number; peer: number; ownPlace: number; peerPlace: number };
/** What decides whether two players are alike, by position. */
export const ALIKE_METRICS = {
  keeper: ['saves','passes','keyPasses','interceptions'],
  field: ['goals','assists','shots','keyPasses','tackles','interceptions','dribbles','duelsWon'],
} satisfies Record<string, Metric[]>;
/** Standardized RMS distance, >=3 common metrics with >=75% minutes coverage. */
export function similarPlayers(target: Aggregate, cohort: Aggregate[], minMinutes=180): {row: Aggregate; score: number; metrics: Metric[]; traits: Trait[]}[] {
  if (!target.player.position || target.minutes<minMinutes)return [];
  const pool=cohort.filter(r=>r.player.position===target.player.position && r.minutes>=minMinutes);
  const keys: Metric[]=ALIKE_METRICS[target.player.position==='G' ? 'keeper' : 'field'];
  const deviation = new Map<Metric,number>();
  for(const k of keys){const v=pool.filter(r=>r.coveredMinutes[k]>=r.minutes*.75).map(r=>metricValue(r,k,true)).filter((v):v is number=>v!==null);if(v.length<3)continue;const mean=v.reduce((s,x)=>s+x,0)/v.length;const sd=Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/v.length);if(sd>0)deviation.set(k,sd);}
  return pool.filter(r=>r.player.id!==target.player.id).flatMap(row=>{
    const metrics=keys.filter(k=>deviation.has(k) && target.coveredMinutes[k]>=target.minutes*.75 && row.coveredMinutes[k]>=row.minutes*.75 && metricValue(target,k,true)!==null && metricValue(row,k,true)!==null);
    if(metrics.length<3)return [];
    const distance=Math.sqrt(metrics.reduce((s,k)=>s+((metricValue(target,k,true)!-metricValue(row,k,true)!)/deviation.get(k)!)**2,0)/metrics.length);
    return [{row,score:100/(1+distance),metrics}];
  }).sort((a,b)=>b.score-a.score || a.row.player.id-b.row.player.id).slice(0,5).map(peer=>({...peer,traits:peer.metrics.flatMap(metric=>{
    const [ownPlace,peerPlace]=[target,peer.row].map(r=>percentile(r,pool,metric,minMinutes)?.value);
    return ownPlace===undefined||peerPlace===undefined?[]:[{metric,own:metricValue(target,metric,true)!,peer:metricValue(peer.row,metric,true)!,ownPlace,peerPlace}];
  })}));
}

export function coverageOf(data: PlayerData) {
  return data.coverage ?? {
    finished: data.matches.filter(m => m.status === "finished").length,
    covered: new Set(data.appearances.map(a => a.matchId)).size,
  };
}

export function playerRows(data: PlayerData, period: "season" | "five" = "season", team?: number): Aggregate[] {
  const packed = data.summaries?.[period];
  if (!packed) return aggregatePlayers(data.players, data.appearances, period, team);
  return data.players.map(player => {
    const overall = packed[player.id];
    const summary = team ? packed[player.id + "/" + team] ??
      (overall?.[2].length === 1 && overall[2][0] === team ? overall : undefined) : overall;
    const [minutes, matches, teamIds, values] = summary ?? [0, 0, [], []];
    const totals = {} as Aggregate["totals"];
    const coveredMinutes = {} as Aggregate["coveredMinutes"];
    const coveredMatches = {} as Aggregate["coveredMatches"];
    metricKeys.forEach((key, i) => {
      totals[key] = values[i*3] ?? null;
      coveredMinutes[key] = values[i*3+1] ?? 0;
      coveredMatches[key] = values[i*3+2] ?? 0;
    });
    return { player, minutes, matches, teamIds, totals, coveredMinutes, coveredMatches };
  });
}
