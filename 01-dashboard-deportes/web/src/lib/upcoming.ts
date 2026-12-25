import type { FootballForecast } from "./football-models";
import type { Probabilities } from "./forecast-picks";

export type ForecastTeam = { localId: number | null; name: string; short: string };
export type UpcomingForecast = { id: number; date: string; home: ForecastTeam; away: ForecastTeam; probabilities: Probabilities };

/** Next matches with published probabilities, nearest first. */
export function upcomingForecasts(
  fixtures: FootballForecast[],
  teams: { id: number; short: string }[],
  now: string,
  limit: number,
): UpcomingForecast[] {
  const short = new Map(teams.map((t) => [t.id, t.short]));
  const team = (name: string, id?: number): ForecastTeam => ({
    localId: id ?? null, name, short: (id !== undefined && short.get(id)) || name,
  });
  return fixtures
    .filter((f) => Date.parse(f.date) > Date.parse(now))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.match_id - b.match_id)
    .slice(0, limit)
    .map((f) => ({
      id: f.match_id, date: f.date, probabilities: f.probabilities,
      home: team(f.home, f.home_local_id), away: team(f.away, f.away_local_id),
    }));
}
