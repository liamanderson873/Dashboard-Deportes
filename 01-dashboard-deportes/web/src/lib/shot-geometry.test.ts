import { describe, expect, it } from "vitest";
import { goalCrossing, shotPath, shotStart } from "./shot-geometry";

describe("shot geometry", () => {
  it("places penalties at 11 m", () => expect(shotStart({ x: 11.5, y: 50 }).d).toBeCloseTo(11));
  it("mirrors the goal-mouth frame", () => {
    expect(goalCrossing({ y: 45.2, z: 0 }).x).toBeCloseTo(34 + 3.66, 1);
    expect(goalCrossing({ y: 54.8, z: 0 }).x).toBeCloseTo(34 - 3.66, 1);
  });
  it("scales height to the crossbar", () => expect(goalCrossing({ y: 50, z: 38 }).z).toBeCloseTo(2.44));
  it("ends saved shots at the block point", () =>
    expect(shotPath({ outcome: "save", x: 10, y: 50, gm: { y: 50, z: 5 }, block: { x: 1, y: 50 } }).end?.d).toBeCloseTo(0.957, 2));
  it("falls back to the goal mouth when a save has no block", () =>
    expect(shotPath({ outcome: "save", x: 10, y: 50, gm: { y: 50, z: 5 }, block: null }).end?.d).toBe(0));
  it("has no end without gm or block", () =>
    expect(shotPath({ outcome: "miss", x: 10, y: 50, gm: null, block: null }).end).toBeNull());
  it("labels shots over the bar", () =>
    expect(shotPath({ outcome: "miss", x: 20, y: 50, gm: { y: 50, z: 45 }, block: null }).trajectory).toBe("sobre-larguero"));
  it("labels wide shots", () =>
    expect(shotPath({ outcome: "miss", x: 20, y: 50, gm: { y: 40, z: 5 }, block: null }).trajectory).toBe("fuera-lado"));
});
