import { describe, expect, it } from "vitest";
import type { FootballForecast } from "./football-models";
import { seasonOutlook } from "./season-outlook";

const teams = [1, 2, 3].map((id) => ({ id, name: `T${id}`, short: `T${id}` }));
const result = (home: number, away: number) => ({ home, away, hg: 1, ag: 0, date: "2026-10-01" });
const forecast = (home: number, away: number, date = "2027-01-01") =>
  ({ home_local_id: home, away_local_id: away, home_rate: 1.4, away_rate: 1, date, probabilities: { home: 0.5, draw: 0.3, away: 0.2 } }) as FootballForecast;
const results = [result(1, 2), result(2, 3), result(3, 1)];

describe("season outlook", () => {
  it("keeps the pending matches in date order and starts from the current table", () => {
    const outlook = seasonOutlook(teams, results, [forecast(2, 1, "2027-02-01"), forecast(3, 2), forecast(1, 3), forecast(1, 2)])!;
    expect(outlook.fixtures.map((f) => [f.home, f.away])).toEqual([[3, 2], [1, 3], [2, 1]]);
    expect(outlook.start.map((t) => t.points)).toEqual([3, 3, 3]);
  });
  it("refuses a league with a missing match or an unmapped team", () => {
    expect(seasonOutlook(teams, results, [forecast(2, 1), forecast(3, 2)])).toBeNull();
    expect(seasonOutlook(teams, results, [forecast(2, 1), forecast(3, 2), { ...forecast(1, 3), home_local_id: undefined }])).toBeNull();
  });
  it("has nothing to play once the season is over", () => {
    expect(seasonOutlook(teams, [...results, result(2, 1), result(3, 2), result(1, 3)], [])).toBeNull();
  });
});
