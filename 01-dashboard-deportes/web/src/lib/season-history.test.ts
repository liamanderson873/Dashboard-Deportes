import { expect, test } from "vitest";
import { climbOf, firstRival, mergeRuns, type SeasonRun } from "./season-history";

const run = (id: number, season: number, results: string, competition: SeasonRun["competition"] = "PD"): SeasonRun => ({ id, season, competition, results });

test("adds the points up match by match, starting before the first one", () => {
  expect(climbOf("WDL")).toEqual([0, 3, 4, 4]);
  expect(climbOf("WD", 2)).toEqual([0, 2, 3]);
  expect(climbOf("")).toEqual([0]);
});

test("the file fills only the seasons that the database lacks", () => {
  const stored = [run(81, 2026, "WW"), run(81, 2025, "LL")];
  const merged = mergeRuns(stored, { PD: { "2025": { "81": "WW" }, "2024": { "81": "DD", "86": "WL" } } });
  expect(merged).toEqual([run(81, 2026, "WW"), run(81, 2025, "LL"), run(81, 2024, "DD"), run(86, 2024, "WL")]);
  expect(mergeRuns(stored, null)).toEqual(stored);
});

test("compares first with the same team a year before, and without past seasons with the leader", () => {
  const now = run(1, 2026, "WL");
  expect(firstRival([now, run(1, 2024, "DD"), run(1, 2025, "WW"), run(2, 2026, "WW")], now)).toEqual(run(1, 2025, "WW"));
  expect(firstRival([now, run(2, 2026, "WD"), run(3, 2026, "WW"), run(4, 2026, "WWW", "SD")], now)).toEqual(run(3, 2026, "WW"));
  expect(firstRival([now], now)).toBeUndefined();
});
