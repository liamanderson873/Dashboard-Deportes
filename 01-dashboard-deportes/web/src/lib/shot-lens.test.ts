import { expect, it } from "vitest";
import { lensShots, packKind, readLens, unpackKind, type LensData } from "./shot-lens";

const data: LensData = {
  teams: [{ localId: 1, name: "Casa", short: "Casa", league: "pd" }, { localId: 2, name: "Visita", short: "Vis", league: "pd" }, { localId: 3, name: "Otro", short: "Otro", league: "pl" }],
  matches: [[10, 0, 1], [11, 2, 2]],
  players: [[7, "Ana"], [8, "Bea"]],
  goals: 2,
  x: [0, 100, 0, 200, 0], y: [1100, 1100, 1200, 1100, 3000], xg: [760, 100, 90, 50, 20],
  kind: [packKind(true, "right-foot", "penalty"), packKind(false, "head", "corner"), packKind(true, "left-foot", "assisted"), packKind(true, "right-foot", "regular"), packKind(true, null, "algo nuevo")],
  match: [0, 0, 0, 1, 0], player: [0, 1, 0, -1, 0], n: [0, 1, 2, 0, 3], mouth: [[0, 100], null],
};
const all = { league: "", team: null, body: "", play: "" } as const;

it("empaqueta quién tira, con qué y en qué jugada, también cuando no se sabe", () => {
  expect(unpackKind(packKind(true, "head", "fast-break"))).toEqual({ home: true, body: "head", play: "fast-break" });
  expect(unpackKind(packKind(false, null, null))).toEqual({ home: false, body: "other", play: "regular" });
});
it("filtra por liga, club, parte del cuerpo y jugada", () => {
  expect(lensShots(data, all)).toEqual([0, 1, 2, 3, 4]);
  expect(lensShots(data, { ...all, league: "pl" })).toEqual([3]);
  expect(lensShots(data, { ...all, team: 1 })).toEqual([1]);
  expect(lensShots(data, { ...all, body: "head" })).toEqual([1]);
  expect(lensShots(data, { ...all, play: "open" })).toEqual([2, 3, 4]);
  expect(lensShots(data, { ...all, play: "penalty", team: 1 })).toEqual([]);
});
it("lee lo que cae dentro del círculo", () => {
  const near = readLens(data, lensShots(data, all), { x: 0, y: 11, radius: 1.5 });
  expect(near).toMatchObject({ shots: 3, goals: [0, 1], scorers: [{ player: 1, goals: 1, shots: 1 }, { player: 0, goals: 1, shots: 2 }] });
  expect(near.expected).toBeCloseTo(0.95);
  // The edge counts as inside.
  expect(readLens(data, [2], { x: 0, y: 11, radius: 1 }).shots).toBe(1);
  expect(readLens({ ...data, xg: [760, -1, 90, 50, 20] }, [0, 1], { x: 0, y: 11, radius: 2 }).expected).toBeNull();
  expect(readLens(data, [], { x: 0, y: 11, radius: 2 })).toEqual({ shots: 0, goals: [], expected: 0, scorers: [] });
});
