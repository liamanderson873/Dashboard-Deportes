import { expect, it } from "vitest";
import type { FootballForecast } from "./football-models";
import { upcomingForecasts } from "./upcoming";

const fixture = (match_id: number, date: string, home_local_id?: number) =>
  ({ match_id, date, home: "Club Uno", away: "Club Dos", home_local_id, probabilities: { home: 0.5, draw: 0.3, away: 0.2 } }) as FootballForecast;

it("lists the nearest pending matches and falls back to the provider's name", () => {
  const list = upcomingForecasts(
    [fixture(3, "2027-01-09T20:00:00Z"), fixture(1, "2026-12-01T20:00:00Z"), fixture(2, "2027-01-02T20:00:00Z", 81)],
    [{ id: 81, short: "Uno" }], "2026-12-24T10:00:00Z", 5,
  );
  expect(list.map((f) => [f.id, f.home.short, f.away.short])).toEqual([[2, "Uno", "Club Dos"], [3, "Club Uno", "Club Dos"]]);
});
