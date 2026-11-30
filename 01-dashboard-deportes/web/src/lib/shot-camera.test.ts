import { describe, expect, it } from "vitest";
import { ballArc, shooterCamera } from "./shot-camera";
import { shotStart } from "./shot-geometry";

const W = 960;
const H = 540;

describe("shooterCamera", () => {
  it("keeps the shooter's right on the image right", () => {
    const cam = shooterCamera(shotStart({ x: 12, y: 50 }), W, H);
    expect(cam.project({ x: 34 + 3, d: 0, z: 1 })![0]).toBeGreaterThan(cam.project({ x: 34 - 3, d: 0, z: 1 })![0]);
  });

  it.each([
    [11.5, 50],
    [32, 50],
    [20, 5],
    [20, 95],
    [6, 30],
  ])("frames the whole path from (%d,%d)", (x, y) => {
    const s = shotStart({ x, y });
    const cam = shooterCamera(s, W, H);
    for (const p of [s, { x: 34 - 3.66, d: 0, z: 2.44 }, { x: 34 + 3.66, d: 0, z: 0 }]) {
      const [px, py] = cam.project(p)!;
      expect(px).toBeGreaterThanOrEqual(0);
      expect(px).toBeLessThanOrEqual(W);
      expect(py).toBeGreaterThanOrEqual(0);
      expect(py).toBeLessThanOrEqual(H);
    }
  });

  it("returns null for points behind the camera", () => {
    const s = shotStart({ x: 12, y: 50 });
    const cam = shooterCamera(s, W, H);
    expect(cam.project({ x: 34, d: 40, z: 1 })).toBeNull();
  });
});

describe("ballArc", () => {
  it("starts and ends the arc on its endpoints", () => {
    const a = { x: 30, d: 15, z: 0 };
    const b = { x: 35, d: 0, z: 1 };
    expect(ballArc(a, b, 0)).toEqual(a);
    expect(ballArc(a, b, 1)).toEqual(b);
  });

  it("peaks above the higher endpoint mid-flight", () => {
    const a = { x: 34, d: 20, z: 0 };
    const b = { x: 34, d: 0, z: 1 };
    expect(ballArc(a, b, 0.5).z).toBeGreaterThan(1);
  });
});
