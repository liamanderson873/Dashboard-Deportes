import { expect, it } from "vitest";
import { HALF, placeGoals, sliceLabel, sliceOf, SLICES, stretchOf, type GoalClockData } from "./goal-clock";

it("cada minuto tiene su hueco y el descuento va aparte", () => {
  expect([sliceOf(1), sliceOf(45), sliceOf(45, 2), sliceOf(46), sliceOf(90), sliceOf(90, 3)]).toEqual([0, 44, 46, HALF, HALF + 44, HALF + 47]);
  // Endless added time stays on the last slice of its half.
  expect(sliceOf(45, 14)).toBe(HALF - 1);
  expect(sliceOf(90, 25)).toBe(SLICES - 1);
  // The label says again the minute it came from.
  expect([sliceOf(1), sliceOf(45, 2), sliceOf(46), sliceOf(90), sliceOf(90, 3)].map(sliceLabel)).toEqual(["1′", "45+2′", "46′", "90′", "90+3′"]);
});

const data: GoalClockData = {
  teams: [1, 2, 3].map((id) => ({ id, localId: id, name: `Club ${id}`, short: `C${id}` })),
  matches: [{ id: 10, home: 1, away: 2, score: [2, 1] }, { id: 11, home: 3, away: 1, score: [1, 0] }],
  goals: [[10, 0, 0, 1, 0, "Ana"], [10, 0, 0, 0, 0, "Bea"], [90, 4, 0, 1, 0, "Ana"], [10, 0, 1, 1, 1, "Cloe"]],
};
it("apila los goles del mismo minuto y, con un club, separa los que marca de los que encaja", () => {
  expect(placeGoals(data, null).map((g) => [g.slice, g.level, g.scorer, g.loser])).toEqual([[9, 0, 1, 2], [9, 1, 2, 1], [HALF + 48, 0, 1, 2], [9, 2, 3, 1]]);
  expect(placeGoals(data, 1).map((g) => [g.level, g.scorer === 1])).toEqual([[0, true], [0, false], [0, true], [1, false]]);
  expect(placeGoals(data, 2)).toHaveLength(3);
});
it("cuenta quién marca y quién encaja en un tramo", () => {
  const early = stretchOf(placeGoals(data, null), 0, 14);
  expect(early.goals).toHaveLength(3);
  expect(early.scored).toEqual([{ id: 1, goals: 1 }, { id: 2, goals: 1 }, { id: 3, goals: 1 }]);
  expect(early.conceded).toEqual([{ id: 1, goals: 2 }, { id: 2, goals: 1 }]);
});
