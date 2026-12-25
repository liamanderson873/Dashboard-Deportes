import { expect, test } from "vitest";
import type { FootballShot } from "./football-events";
import { facetRows, finishing, keepsShot } from "./shot-facets";

const shot = (over: Partial<FootballShot>): FootballShot => ({
  key: "0", playerId: 1, x: 8, y: 50, home: true, minute: "10", outcome: "miss", ownGoal: false, xg: 0.1, estimated: false, body: "right-foot", gm: null, block: null, situation: "assisted", ...over,
});
const shots = [
  shot({ outcome: "goal", xg: 0.5 }), shot({ body: "head", situation: "corner", outcome: "save", x: 4 }), shot({ x: 25 }), shot({ situation: "penalty", outcome: "goal", xg: 0.8, body: "left-foot", x: 11 }),
];

test("each kind of shot says how many there were and how many went in", () => {
  expect(facetRows(shots, {}, "body")).toEqual([
    { value: "right-foot", label: "Con la derecha", shots: 2, goals: 1 },
    { value: "left-foot", label: "Con la izquierda", shots: 1, goals: 1 },
    { value: "head", label: "De cabeza", shots: 1, goals: 0 },
  ]);
  expect(facetRows(shots, {}, "zone").map((r) => [r.value, r.shots])).toEqual([["close", 1], ["box", 2], ["far", 1]]);
});

test("choosing in one list narrows the others and not itself", () => {
  const chosen = { body: "right-foot" };
  expect(shots.filter((s) => keepsShot(s, chosen))).toHaveLength(2);
  expect(facetRows(shots, chosen, "body")).toHaveLength(3);
  // What nobody did with that foot stays on the list, at zero.
  expect(facetRows(shots, chosen, "play")).toEqual([
    { value: "open", label: "En jugada", shots: 2, goals: 1 }, { value: "corner", label: "De córner", shots: 0, goals: 0 }, { value: "penalty", label: "De penalti", shots: 0, goals: 0 },
  ]);
});

test("the finishing compares goals with what the chances were worth", () => {
  expect(finishing(shots)).toMatchObject({ shots: 4, goals: 2, perGoal: 2 });
  expect(finishing(shots).xg).toBeCloseTo(1.5);
  expect(finishing([shot({ xg: null })])).toMatchObject({ xg: null, perGoal: null });
});
