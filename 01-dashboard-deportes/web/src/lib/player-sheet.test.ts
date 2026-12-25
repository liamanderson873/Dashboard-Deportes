import { expect, test } from "vitest";
import { aggregatePlayers, metricKeys, type Appearance, type Player } from "./player-analytics";
import { fieldEntries, PLAYER_ASPECTS, sheetField } from "./player-sheet";
import { sheetLine } from "./sheet-line";

const player = (id: number): Player => ({ id, name: `P${id}`, position: "F", birth: null, nationality: null, teamIds: [1] });
/** Six matches of 90 minutes, each with that many goals and fouls. */
const season = (playerId: number, goals: number, fouls: number, minutes = 90): Appearance[] =>
  Array.from({ length: 6 }, (_, matchId) => ({ matchId, playerId, teamId: 1, date: `2026-09-0${matchId + 1}`, minutes, metrics: { goals, fouls, passes: 2, completedPasses: 1, passAccuracy: 50 } }));
const rows = aggregatePlayers([1, 2, 3, 4].map(player), [...season(1, 2, 0), ...season(2, 1, 3), ...season(3, 1, 1), ...season(4, 5, 0, 20)]);
const field = sheetField(rows, [{ id: 1, name: "Club", localId: 81 }]);

test("every statistic of a player has its place on the board, once", () => {
  expect(PLAYER_ASPECTS.flatMap((a) => a.keys).toSorted()).toEqual(metricKeys.toSorted());
});

test("only who has played enough makes up the field, and a handful of tries is no percentage", () => {
  expect(field.map((p) => p.id)).toEqual([1, 2, 3]);
  expect(field[0]).toMatchObject({ team: "Club", localId: 81, minutes: 540, matches: 6 });
  const [first] = fieldEntries(field, "90");
  expect(first.values).toEqual({ goals: 2, fouls: 0, passes: 2, completedPasses: 1 });
  expect(fieldEntries(field, "total")[0].values.goals).toBe(12);
});

test("a line says the place of whoever is on it, and the one somebody from outside would have", () => {
  const entries = fieldEntries(field, "90");
  expect(sheetLine(entries, "goals", 1)).toMatchObject({ value: 2, place: 1, low: 1, high: 2 });
  // Two share the second place.
  expect(sheetLine(entries, "goals", 3)).toMatchObject({ place: 2, mean: 4 / 3 });
  // Fewer fouls come first.
  expect(sheetLine(entries, "fouls", 2)).toMatchObject({ value: 3, place: 3 });
  expect(sheetLine(entries, "goals", 9, 1.5)).toMatchObject({ value: 1.5, place: 2 });
  expect(sheetLine(entries, "shots", 1)).toBeNull();
});
