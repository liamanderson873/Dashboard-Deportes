import { expect, it } from "vitest";
import { clothFor, kitsFor } from "./cloth";
import { contrastRatio } from "./club-colors";

it("weaves both colours for the clubs that play in stripes", () => {
  expect(clothFor({ id: 81 })).toMatchObject({ base: "#a50044", second: "#164a99", stripes: true });
});

it("never dyes the cloth yellow or gold, which turns brown in the dark", () => {
  const madrid = clothFor({ id: 86 }), villarreal = clothFor({ id: 94 }), dortmund = clothFor({ id: 4 });
  expect(madrid).toMatchObject({ base: "#273b91", thread: "#d4a72c" });
  expect(villarreal).toMatchObject({ base: "#174f9d", thread: "#fbe10f" });
  expect(dortmund.thread).toBe("#fde100");
  expect(dortmund.base).not.toBe("#fde100");
});

it("shades a single colour with itself and keeps white text readable on it", () => {
  for (const id of [66, 558, 109, 11, 9999]) {
    const { base, second } = clothFor({ id });
    expect(second).not.toBe(base);
    expect(contrastRatio("#ffffff", base)).toBeGreaterThanOrEqual(4.5);
  }
});

it("dresses both teams and a goalkeeper nobody mistakes for a team mate", () => {
  const { shooter, rival, keeper } = kitsFor({ id: 81 }, { id: 86 });
  expect(shooter).toMatchObject({ shirt: "#a50044", trim: "#164a99", stripes: true });
  expect(rival.shirt).toBe("#ffffff");
  expect([shooter.shirt, rival.shirt]).not.toContain(keeper.shirt);
  // Same shirt on both sides: the rival changes.
  expect(kitsFor({ id: 86 }, { id: 73 }).rival.shirt).not.toBe("#ffffff");
  // The shot provider only gives names.
  expect(kitsFor({ name: "FC Barcelona" }, { name: "Real Madrid" }).rival.shirt).toBe("#ffffff");
  expect(kitsFor(null, null).shooter.shirt).toMatch(/^#[\da-f]{6}$/);
});
