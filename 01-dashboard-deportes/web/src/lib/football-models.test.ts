import { expect, it } from "vitest";
import { footballReport, projectedStandings, type FootballModelReport } from "./football-models";

const report = () => ({ source: "BSD", created: "2026-12-04T00:00:00Z", coverage: { matches: 300, shots: 800, seasons: [2025, 2026] }, warnings: [], fixtures: [{ match_id: 1, home_team_id: 2, away_team_id: 3, home: "A", away: "B", date: "2026-12-10T00:00:00Z", home_rate: 1.4, away_rate: 1.1, probabilities: { home: 0.4, draw: 0.3, away: 0.3 } }], simulation: null });
it("keeps incomplete reports out of the model UI", () => {
  expect(footballReport({ source: "BSD", coverage: {}, fixtures: [], warnings: [] })).toBeNull();
  expect(footballReport(report())).not.toBeNull();
});
it("rejects malformed or unnormalised probabilities rather than drawing a forecast", () => {
  const bad = report(); bad.fixtures[0].probabilities.home = 1.4;
  expect(footballReport(bad)).toBeNull();
  bad.fixtures[0].probabilities.home = 0.2;
  expect(footballReport(bad)).toBeNull();
});

const simulation = () => ({ runs: 10000, tie_break_warning: "DG", teams: [
  {team_id: 1,name:"A",champion:.6,relegation:0,expected_points:70,expected_wins:20,expected_draws:10,expected_losses:8,expected_position:1.9},
  {team_id: 2,name:"B",champion:.4,relegation:0,expected_points:72,expected_wins:21,expected_draws:9,expected_losses:8,expected_position:1.6},
] });
it("projects the table by final expected points without treating mean position as a guaranteed place", () => {
  const rows=projectedStandings(simulation());
  expect(rows.map(t=>t.name)).toEqual(["B","A"]);
  expect(rows.map(t=>t.projected_position)).toEqual([1,2]);
  expect(rows[0].expected_position).toBe(1.6);
});
it("accepts legacy simulation reports but rejects invented or inconsistent final records", () => {
  const full={...report(),simulation:simulation()} as unknown as FootballModelReport;
  expect(footballReport(full)).not.toBeNull();
  full.simulation!.teams[0].expected_wins=19;
  expect(footballReport(full)).toBeNull();
  const legacy={...report(),simulation:{runs:10,tie_break_warning:"DG",teams:[{team_id:1,name:"A",champion:1,relegation:0,expected_points:70}]}};
  expect(footballReport(legacy)).not.toBeNull();
});
