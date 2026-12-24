import { expect, it } from "vitest";
import { linesOf, usualShapes } from "./lineup";

const squad = (positions: string) => [...positions].map((position, id) => ({ id, position }));
const ids = (lines: { id: number }[][]) => lines.map((line) => line.map((p) => p.id));

it("splits a line-up by its formation, goalkeeper first", () => {
  expect(ids(linesOf(squad("GDDDMMMMFFF"), "3-4-2-1"))).toEqual([[0], [1, 2, 3], [4, 5, 6, 7], [8, 9], [10]]);
});

it("falls back to positions when the formation does not add up to ten", () => {
  expect(ids(linesOf(squad("GDDDDMMMFFF"), "4-3-4"))).toEqual([[0], [1, 2, 3, 4], [5, 6, 7], [8, 9, 10]]);
  expect(ids(linesOf(squad("GDDDDMMMFFF"), null))).toHaveLength(4);
  // A side with a player missing cannot follow its formation either.
  expect(ids(linesOf(squad("GDDDDMMMFF"), "4-3-3"))).toEqual([[0], [1, 2, 3, 4], [5, 6, 7], [8, 9]]);
});

it("keeps players without a position instead of dropping them", () => {
  const players = [{ id: 0, position: "G" }, { id: 1, position: null }];
  expect(ids(linesOf(players, null))).toEqual([[0], [1]]);
});

const eleven = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const swap = (from: number, to: number) => eleven.map((id) => (id === from ? to : id));

it("orders the formations by how often the team used them", () => {
  const shapes = usualShapes([
    { formation: "4-2-3-1", ids: eleven }, { formation: "4-3-3", ids: eleven }, { formation: "4-3-3", ids: eleven },
  ]);
  expect(shapes.map((s) => [s.formation, s.matches])).toEqual([["4-3-3", 2], ["4-2-3-1", 1]]);
  expect(shapes[0].lines.map((l) => l.length)).toEqual([1, 4, 3, 3]);
  expect(shapes[1].lines.map((l) => l.length)).toEqual([1, 4, 2, 3, 1]);
});

it("gives each place to whoever filled it most, and counts the starts with that formation", () => {
  const [shape] = usualShapes([
    { formation: "4-3-3", ids: eleven }, { formation: "4-3-3", ids: swap(11, 20) }, { formation: "4-3-3", ids: swap(11, 20) },
  ]);
  expect(shape.lines[3]).toEqual([{ id: 9, starts: 3 }, { id: 10, starts: 3 }, { id: 20, starts: 2 }]);
});

it("never places the same player twice when someone changes position", () => {
  const moved = [1, 2, 3, 4, 5, 6, 7, 8, 11, 10, 9];
  const [shape] = usualShapes([
    { formation: "4-3-3", ids: moved }, { formation: "4-3-3", ids: eleven }, { formation: "4-3-3", ids: swap(9, 11).map((id, i) => (i === 10 ? 30 : id)) },
  ]);
  const placed = ids(shape.lines).flat();
  expect(new Set(placed).size).toBe(11);
  expect(shape.lines[3][0].id).toBe(11);
});

it("ignores line-ups that are incomplete or do not match their formation", () => {
  expect(usualShapes([{ formation: "4-3-3", ids: eleven.slice(1) }, { formation: "4-3-4", ids: eleven }, { formation: "", ids: eleven }])).toEqual([]);
});
