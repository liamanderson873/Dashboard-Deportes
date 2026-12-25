import type { FootballForecast } from "./football-models";
import { pendingFixtures, simulationTeams, type RatedFixture, type SimulatedTeam } from "./season-simulator";
import type { SeasonResult } from "./season-table";

export type OutlookTeam = { id: number; name: string; short: string };
export type OutlookFixture = RatedFixture & { date: string; probabilities: FootballForecast["probabilities"] };
export type SeasonOutlook = { teams: OutlookTeam[]; start: SimulatedTeam[]; fixtures: OutlookFixture[] };

/**
 * What is needed to play out the rest of a league. Null when any match of the
 * double round robin has no published rates: a partial league gives a false table.
 */
export function seasonOutlook(
  teams: OutlookTeam[],
  results: SeasonResult[],
  forecasts: FootballForecast[],
): SeasonOutlook | null {
  const known = new Set(teams.map((t) => t.id));
  const fixtures = pendingFixtures(
    forecasts.map((f) => ({
      home: f.home_local_id, away: f.away_local_id, homeRate: f.home_rate, awayRate: f.away_rate,
      date: f.date, probabilities: f.probabilities,
    })),
    results,
  ).filter((f) => known.has(f.home) && known.has(f.away)).sort((a, b) => a.date.localeCompare(b.date));
  const pairs = new Set([...results, ...fixtures].map((m) => `${m.home}-${m.away}`));
  if (!fixtures.length || pairs.size !== teams.length * (teams.length - 1)) return null;
  return { teams, start: simulationTeams(teams, results), fixtures };
}
