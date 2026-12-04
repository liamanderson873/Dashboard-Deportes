export type FootballForecast = {
  match_id: number; home_team_id: number; away_team_id: number;
  home: string; away: string; date: string; home_rate: number; away_rate: number;
  probabilities: { home: number; draw: number; away: number };
  home_shots?: number; away_shots?: number; home_local_id?: number; away_local_id?: number;
};
export type FootballSimulationTeam = {
  team_id: number; local_id?: number; name: string;
  champion: number; relegation: number; expected_points: number;
  expected_wins?: number; expected_draws?: number; expected_losses?: number; expected_position?: number;
  top4?: number; direct_promotion?: number; promotion_playoff_place?: number;
};
export type ProvisionalFootballSimulation = FootballSimulation & {
  kind:"provisional"; assumptions:string[];
  assumed_fixtures:{match_id:number;home_team_id:number;away_team_id:number;home:string;away:string;home_rate:number;away_rate:number}[];
};
export type FootballSimulation = { runs: number; teams: FootballSimulationTeam[]; tie_break_warning: string; simulated_at?: string };

/** A unique table order by mean points, distinct from each team's mean finishing place. */
export function projectedStandings(simulation: FootballSimulation): (FootballSimulationTeam & { projected_position: number })[] {
  return [...simulation.teams].sort((a,b) => b.expected_points-a.expected_points
    || (a.expected_position ?? Infinity)-(b.expected_position ?? Infinity)
    || a.name.localeCompare(b.name,"es") || a.team_id-b.team_id)
    .map((team,index) => ({...team,projected_position:index+1}));
}
export type FootballModelReport = {
  created: string; source: string; status: string;
  coverage: { matches: number; shots: number; seasons: number[] };
  goals: Record<string, unknown> | null; shots: Record<string, unknown> | null;
  remates: Record<string, unknown> | null; fixtures: FootballForecast[];
  simulation: FootballSimulation | null;
  provisional_simulation?: ProvisionalFootballSimulation | null;
  simulation_unavailable_reason?: string;
  warnings: string[];
};

/** Treat stored experimental reports as untrusted optional data, never fabricate a prediction. */
export function footballReport(value: unknown): FootballModelReport | null {
  if (!value || typeof value !== "object") return null;
  const r = value as FootballModelReport;
  if (r.simulation_unavailable_reason != null && typeof r.simulation_unavailable_reason !== "string") return null;
  if (r.source !== "BSD" || !r.coverage || !Array.isArray(r.fixtures) || !Array.isArray(r.warnings)) return null;
  const nonnegative = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
  const probability = (n: unknown): n is number => nonnegative(n) && n <= 1;
  if (!nonnegative(r.coverage.matches) || !nonnegative(r.coverage.shots) || !Array.isArray(r.coverage.seasons)
    || !r.coverage.seasons.every(Number.isInteger) || typeof r.created !== "string" || !Number.isFinite(Date.parse(r.created))
    || !r.warnings.every(w => typeof w === "string")) return null;
  for (const f of r.fixtures) {
    if (!f || !Number.isInteger(f.match_id) || !Number.isInteger(f.home_team_id) || !Number.isInteger(f.away_team_id)
      || typeof f.home !== "string" || typeof f.away !== "string" || !Number.isFinite(Date.parse(f.date))
      || !nonnegative(f.home_rate) || !nonnegative(f.away_rate) || !f.probabilities
      || !Object.values(f.probabilities).every(probability)
      || !probability(f.probabilities.home) || !probability(f.probabilities.draw) || !probability(f.probabilities.away)
      || Math.abs(f.probabilities.home + f.probabilities.draw + f.probabilities.away - 1) > 0.001
      || (f.home_shots != null && !nonnegative(f.home_shots)) || (f.away_shots != null && !nonnegative(f.away_shots))) return null;
  }
  for (const simulation of [r.simulation,r.provisional_simulation]) {
    if (simulation == null) continue;
    if (!nonnegative(simulation.runs) || !Array.isArray(simulation.teams) || typeof simulation.tie_break_warning !== "string") return null;
    for (const team of simulation.teams) {
      const record = [team?.expected_wins,team?.expected_draws,team?.expected_losses];
      if (record.some(n => n !== undefined) && (!record.every(nonnegative)
        || Math.abs(3*record[0]! + record[1]! - team.expected_points)>0.0001)) return null;
      if (team?.expected_position !== undefined && (!nonnegative(team.expected_position)
        || team.expected_position < 1 || team.expected_position > simulation.teams.length)) return null;
      if (!team || !Number.isInteger(team.team_id) || typeof team.name !== "string" || !nonnegative(team.expected_points)
        || !probability(team.champion) || !probability(team.relegation)
        || [team.top4, team.direct_promotion, team.promotion_playoff_place].some(p => p != null && !probability(p))) return null;
    }
  }
  if (r.provisional_simulation != null) {
    const provisional=r.provisional_simulation;
    if (provisional.kind!=="provisional" || !Array.isArray(provisional.assumptions) || !provisional.assumptions.length
      || !provisional.assumptions.every(a=>typeof a==="string") || !Array.isArray(provisional.assumed_fixtures) || !provisional.assumed_fixtures.length) return null;
    for (const fixture of provisional.assumed_fixtures) {
      if (!fixture || !Number.isInteger(fixture.match_id) || !Number.isInteger(fixture.home_team_id) || !Number.isInteger(fixture.away_team_id)
        || typeof fixture.home!=="string" || typeof fixture.away!=="string" || !nonnegative(fixture.home_rate) || !nonnegative(fixture.away_rate)) return null;
    }
  }
  return r;
}
