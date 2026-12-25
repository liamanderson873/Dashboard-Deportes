import { expect, it } from "vitest";
import { inFront, nextOpen, onWall, shortWay } from "./wheel";

it("gira por el camino corto y da la vuelta", () => {
  expect([shortWay(0, 1, 10), shortWay(0, 9, 10), shortWay(9, 0, 10), shortWay(3, 3, 10)]).toEqual([1, -1, 1, 0]);
  // Two turns on, the wheel still knows where it is.
  expect(shortWay(20.25, 0, 10)).toBeCloseTo(-0.25);
  expect([inFront(-1, 10), inFront(20.4, 10), inFront(-0.4, 10)]).toEqual([9, 0, 0]);
});
it("salta al siguiente partido sin elegir, dando la vuelta", () => {
  expect(nextOpen(1, [false, true, true, false])).toBe(3);
  expect(nextOpen(3, [false, true, true, true])).toBe(0);
  expect(nextOpen(0, [false, true])).toBe(0);
  expect(nextOpen(0, [true, true])).toBeNull();
});
it("el centro de la pared se queda quieto y los lados se acercan igual", () => {
  expect(onWall(0, 900)).toEqual({ x: 0, near: 0 });
  const [left, right] = [onWall(-0.3, 900), onWall(0.3, 900)];
  expect(left.x).toBeCloseTo(-right.x);
  expect(right.near).toBeGreaterThan(0);
});
