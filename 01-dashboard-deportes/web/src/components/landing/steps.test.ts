import { expect, it } from "vitest";
import { chapterAt, chapterCount, pointAt, restOf, storyScreens } from "./steps";

it("ends on the last chapter there is data for", () => {
  for (const nba of [true, false]) {
    const chapters = chapterCount(nba);
    expect(chapterAt(pointAt(storyScreens(chapters)), chapters)).toBe(chapters - 1);
    expect(chapterAt(pointAt(0), chapters)).toBe(0);
  }
  expect([0.69, 0.7, 1.49, 1.6].map((x) => chapterAt(x, 5))).toEqual([0, 1, 1, 2]);
});

it("never goes back while the page goes down", () => {
  let before = -1;
  for (let screens = 0; screens <= storyScreens(5) + 0.001; screens += 0.01) {
    const x = pointAt(screens);
    expect(x).toBeGreaterThanOrEqual(before);
    before = x;
  }
});

it("keeps every chapter still for part of the scroll, the shot longer than the rest", () => {
  const rests = [1, 2, 3, 4].map(restOf);
  for (const [i, { from, to }] of rests.entries()) {
    expect(pointAt(to) - pointAt(from)).toBeLessThan(0.1);
    expect(chapterAt(pointAt(from), 5)).toBe(i + 1);
    expect(chapterAt(pointAt(to), 5)).toBe(i + 1);
    expect(to - from).toBeGreaterThanOrEqual(0.5);
  }
  expect(rests[0].to - rests[0].from).toBeGreaterThan(Math.max(...rests.slice(1).map((r) => r.to - r.from)));
});
