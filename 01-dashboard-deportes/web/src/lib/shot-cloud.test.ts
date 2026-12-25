import { expect, it } from "vitest";
import { decodeCloud, encodeCloud, footballPoint, goalMouth } from "./shot-cloud";

it("round-trips positions with the goals first", () => {
  const cloud = decodeCloud(
    encodeCloud([
      { x: -3.5, d: 12.25, hit: false },
      { x: 1.2, d: 5, hit: true, mouth: { x: -1.5, z: 0.8 } },
    ]),
  );
  expect(cloud.count).toBe(2);
  expect(cloud.hits).toBe(1);
  expect([...cloud.xy]).toEqual([120, 500, -350, 1225]);
  expect([...cloud.mouth]).toEqual([-1500, 800]);
});
it("marks a goal without a recorded crossing point", () => {
  expect([...decodeCloud(encodeCloud([{ x: 0, d: 1, hit: true }])).mouth]).toEqual([0, -1]);
});
it("decodes an empty or damaged answer as no shots", () => {
  expect(decodeCloud(encodeCloud([])).count).toBe(0);
  expect(decodeCloud(new ArrayBuffer(3)).count).toBe(0);
  const damaged = new ArrayBuffer(12);
  new DataView(damaged).setUint32(0, 900, true);
  expect(decodeCloud(damaged).count).toBe(0);
});
it("places the penalty spot eleven metres out and the posts at the goal width", () => {
  expect(footballPoint(11.5, 50)).toEqual({ x: 0, d: 11 });
  expect(goalMouth(45.2, 38)).toEqual({ x: 3.66, z: 2.44 });
});
