import { expect, it } from "vitest";
import type { TeamObservation } from "./statistics";
import { ASPECTS, extremesOf, teamSheet } from "./team-sheet";
import { teamMetrics } from "./statistics";

const teams = [{ id: 1, name: "Uno", localId: 11 }, { id: 2, name: "Dos", localId: 22 }, { id: 3, name: "Tres", localId: null }];
const seen = (matchId: number, teamId: number, home: boolean, shots: number, fouls: number): TeamObservation =>
  ({ matchId, teamId, home, metrics: { shots, fouls, completed: 80, passes: 100, xg: 1, xga: 1 }, origin: "estimated", againstOrigin: "estimated" });
const observations = [seen(5, 1, true, 10, 4), seen(5, 2, false, 4, 9), seen(6, 3, true, 7, 7), seen(6, 1, false, 20, 6)];

it("solo usa estadísticas que existen y ninguna sale en dos apartados", () => {
  const keys = ASPECTS.flatMap((a) => a.keys);
  expect(new Set(keys).size).toBe(keys.length);
  expect(keys.filter((key) => !teamMetrics.some((m) => m.key === key))).toEqual([]);
});

it("separa casa y fuera y enfrenta cada partido con lo que hizo el rival", () => {
  const sheet = teamSheet(teams, observations, 1)!;
  const shots = (where: "all" | "home" | "away") => sheet.values[where].find((t) => t.id === 1)!.values.shots;
  expect([shots("all"), shots("home"), shots("away")]).toEqual([15, 10, 20]);
  expect(sheet.games.map((g) => [g.id, g.rival, g.home, g.own.shots, g.theirs.shots])).toEqual([[5, 2, true, 10, 4], [6, 3, false, 20, 7]]);
  expect(sheet.games[0].own.accuracy).toBe(80);
  expect(sheet.origin).toBe("estimated");
});

it("no inventa una ficha para quien no tiene partidos con estadísticas", () => {
  expect(teamSheet(teams, observations, 9)).toBeNull();
  expect(teamSheet(teams, [], 1)).toBeNull();
});

it("saca lo mejor y lo peor, sin repetir ni contar empates generales", () => {
  const { best, worst } = extremesOf(teamSheet(teams, observations, 1)!.values.all, 1, 2);
  expect(best.map((b) => [b.key, b.place])).toEqual([["shots", 1], ["fouls", 1]]);
  expect(worst).toEqual([]);
  expect(extremesOf(teamSheet(teams, observations, 1)!.values.all, 2, 2).worst.map((b) => b.key)).toEqual(["shots", "fouls"]);
});
