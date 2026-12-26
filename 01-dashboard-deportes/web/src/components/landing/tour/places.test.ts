import { expect, it } from "vitest";
import { placesFor } from "./places";

const SCREENS = [[1440, 810], [1920, 1080], [1280, 640], [384, 700], [360, 560], [768, 1024]] as const;

it("keeps the goal, both posts and the hoop inside the screen, clear of the header", () => {
  for (const [width, height] of SCREENS) {
    const { pitch, mouth, court } = placesFor(width, height, width < height * 0.9);
    for (const [x, y] of [pitch(-3.66, 0), pitch(3.66, 0), mouth(-3.66, 0), mouth(3.66, 2.44), court(-0.9, 4, -0.4), court(0.9, 4, -0.4)]) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(width);
      expect(y).toBeGreaterThan(64);
      expect(y).toBeLessThan(height);
    }
  }
});

it("shows the whole three-point line on a phone, above the words", () => {
  const { court } = placesFor(384, 700, true);
  for (const [x, z] of [[-6.7, -1.6], [6.7, -1.6], [-6.7, 2.7], [6.7, 2.7], [0, 7.24]]) {
    const [px, py] = court(x, 0, z);
    expect(px).toBeGreaterThan(0);
    expect(px).toBeLessThan(384);
    expect(py).toBeLessThan(700 * 0.64);
  }
});

it("draws what is further from the hoop lower and bigger", () => {
  for (const narrow of [false, true]) {
    const { court } = placesFor(1000, 800, narrow), near = court(0, 0, 0), far = court(0, 0, 9);
    expect(far[1]).toBeGreaterThan(near[1]);
    expect(far[2]).toBeGreaterThan(near[2]);
  }
});

it("puts the goal up on a phone and to the right on a computer", () => {
  const phone = placesFor(384, 700, true), computer = placesFor(1440, 810, false);
  expect(phone.pitch(0, 20)[1]).toBeGreaterThan(phone.pitch(0, 0)[1]);
  expect(computer.pitch(0, 20)[0]).toBeLessThan(computer.pitch(0, 0)[0]);
});
