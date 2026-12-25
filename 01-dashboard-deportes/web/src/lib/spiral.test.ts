import { expect, it } from "vitest";
import { spread, trackFor, trackIn, trackPoint } from "./spiral";

const track = trackFor(320, 80, 10, 1.35, 16);
const far = ([x, y]: [number, number]) => Math.hypot(x, y);

it("starts at the top and leaves the middle free at the end", () => {
  expect(trackPoint(track, 0, 0)).toEqual([0, -320]);
  expect(far(trackPoint(track, 1.35, 10))).toBeCloseTo(80, 6);
});

it("never lets a turn step on the one before", () => {
  const inner = far(trackPoint(track, 0.2, 10)), next = far(trackPoint(track, 1.2, 0));
  expect(inner - next).toBeCloseTo(16, 6);
});

it("fills the square without leaving it", () => {
  const { track, x, y } = trackIn(600, 70, 10, 1.3, 20), all = Array.from({ length: 1301 }, (_, i) => trackPoint(track, i / 1000, 0));
  const xs = all.map((p) => p[0] + x), ys = all.map((p) => p[1] + y);
  expect(Math.max(...xs.map(Math.abs), ...ys.map(Math.abs))).toBeLessThanOrEqual(301);
  expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(590);
});

it("keeps marks apart without moving whoever leads", () => {
  const ends = [1, 1, 1, 0.4], marks = spread(track, ends, 30);
  expect(marks[0]).toBe(1);
  expect(marks[3]).toBe(0.4);
  const at = marks.map((turn, i) => trackPoint(track, turn, i + 0.5));
  for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1])).toBeGreaterThanOrEqual(30);
});
