import { expect, test } from "vitest";
import type { MatchRow } from "./matches";
import { stampLines, visitsOf } from "./passport";
import { toTeamMatches } from "./team";

const ref = (id: number, shortName: string) => ({ id, name: shortName, shortName, tla: null, crest: null });
const match = (id: number, home: number, away: number, utcDate: string, goals: [number, number] | null) => ({
  id, utcDate: new Date(utcDate), matchday: 1, stage: null, status: goals ? "FINISHED" : "SCHEDULED",
  home: ref(home, `E${home}`), away: ref(away, `E${away}`), homeGoals: goals?.[0] ?? null, awayGoals: goals?.[1] ?? null,
}) as unknown as MatchRow;

test("one stamp per away match: the played ones in order, then the ones to come", () => {
  const matches = [
    match(1, 95, 81, "2027-02-01T20:00:00.000Z", null),
    match(2, 77, 81, "2026-10-01T20:00:00.000Z", [1, 1]),
    match(3, 81, 86, "2026-10-20T20:00:00.000Z", [2, 0]),
    match(4, 87, 81, "2026-09-10T20:00:00.000Z", [0, 3]),
    match(5, 78, 81, "2027-01-10T20:00:00.000Z", null),
  ];
  const visits = visitsOf(toTeamMatches(matches, 81));
  expect(visits.map((v) => v.rival)).toEqual([87, 77, 78, 95]);
  // The score is written as at that ground: home first.
  expect(visits.map((v) => v.score)).toEqual([[0, 3], [1, 1], null, null]);
  expect(visits.map((v) => v.result)).toEqual(["W", "D", null, null]);
  // Rayo was still playing in Leganés that day.
  expect(visits[0]).toMatchObject({ ground: "Ontime Butarque", city: "Leganés" });
});

test("a ground without data takes the name of the club", () => {
  expect(visitsOf(toTeamMatches([match(1, 999999, 81, "2026-10-01T20:00:00.000Z", [0, 0])], 81))[0]).toMatchObject({ ground: "E999999", city: null });
});

test("a stamp never cuts the name of the ground", () => {
  expect(stampLines("Mestalla")).toEqual(["Mestalla"]);
  expect(stampLines("El Sardinero")).toEqual(["El Sardinero"]);
  expect(stampLines("Riyadh Air Metropolitano")).toEqual(["Riyadh Air", "Metropolitano"]);
  expect(stampLines("Coventry Building Society Arena")).toEqual(["Coventry Building", "Society Arena"]);
  expect(stampLines("RheinEnergieStadion")).toEqual(["RheinEnergieStadion"]);
});
