import { describe, it, expect } from "vitest";
import { densityBins } from "./shot-density";
describe("shot density", () => {
  it("counts exact boundaries once and preserves total sample size", () => {
    const bins = densityBins(
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 100, y: 100 },
        { x: NaN, y: 2 },
        { x: 101, y: 2 },
      ],
      10,
      { minX: 0, maxX: 100, minY: 0, maxY: 100 },
    );
    expect(bins.reduce((n, b) => n + b.count, 0)).toBe(3);
    expect(bins).toContainEqual({
      x: 90,
      y: 90,
      width: 10,
      height: 10,
      count: 1,
    });
  });
  it("supports signed court coordinates and rejects invalid sizes", () => {
    expect(
      densityBins([{ x: -25, y: -5.25 }], 4, {
        minX: -25,
        maxX: 25,
        minY: -5.25,
        maxY: 88.75,
      })[0],
    ).toMatchObject({ x: -25, y: -5.25, count: 1 });
    expect(() =>
      densityBins([], 0, { minX: 0, maxX: 100, minY: 0, maxY: 100 }),
    ).toThrow();
  });
});
