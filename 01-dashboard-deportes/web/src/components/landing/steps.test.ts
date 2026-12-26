import { expect, it } from "vitest";
import { chapterAt, pointAt, restAt, swipeTo } from "./steps";

const STEP = 1100, VIEW = 800, LAST = 4;

it("rests on every part and moves only between two of them", () => {
  for (let i = 0; i <= LAST; i++) {
    for (const off of [-149, 0, 149]) expect(pointAt(i * STEP + off, STEP, VIEW, LAST)).toBe(Math.min(LAST, Math.max(0, i)));
  }
  expect(pointAt(STEP / 2, STEP, VIEW, LAST)).toBeCloseTo(0.5);
});

it("never goes back while the page goes down, nor past the last part", () => {
  for (const step of [STEP, VIEW]) {
    let before = -1;
    for (let y = -50; y <= step * 6; y += 7) {
      const x = pointAt(y, step, VIEW, 3);
      expect(x).toBeGreaterThanOrEqual(before);
      before = x;
    }
    expect(before).toBe(3);
  }
});

it("on a phone, a screen of scroll is a whole part", () => {
  expect([0, 200, 400, 800, 1600].map((y) => pointAt(y, VIEW, VIEW, LAST))).toEqual([0, 0.25, 0.5, 1, 2]);
  expect([0, 0.49, 0.51, 3.2, 9].map((x) => chapterAt(x, 4))).toEqual([0, 0, 1, 3, 3]);
});

it("a swipe moves one part, whatever its length", () => {
  expect(swipeTo(1, { x: 0, y: -40 }, 5)).toBe(2);
  expect(swipeTo(1, { x: 0, y: -600 }, 5)).toBe(2);
  expect(swipeTo(1, { x: 0, y: 90 }, 5)).toBe(0);
  // After the last part comes the rest of the page.
  expect(swipeTo(4, { x: 0, y: -90 }, 5)).toBe(5);
});

it("leaves a tap, a sideways move and the top of the page alone", () => {
  expect(swipeTo(1, { x: 4, y: -12 }, 5)).toBeNull();
  expect(swipeTo(1, { x: 120, y: -60 }, 5)).toBeNull();
  expect(swipeTo(0, { x: 0, y: 200 }, 5)).toBeNull();
});

it("never leaves a phone between two parts", () => {
  // Coming back from the rest of the page, which is the stop after the last part.
  expect([4.97, 4.6, 4.05, 3.2].map(restAt)).toEqual([5, 4, 4, 3]);
  expect([0, 2, 5].map(restAt)).toEqual([0, 2, 5]);
});
