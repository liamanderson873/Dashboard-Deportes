import { expect, it } from "vitest";
import teams from "./club-photo-teams.json";
import { clothFor, duelColors, inkFor, kitsFor } from "./cloth";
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

it("prints every club's numbers in a colour that stands out from both stripes", () => {
  expect(inkFor({ id: 81 })).toBe("#f2b632");
  expect(inkFor({ id: 94 })).toBe("#fbe10f");
  expect(inkFor({ id: 64 })).toBe("#ffffff");
  for (const { teamId: id } of teams) {
    const { base, second } = clothFor({ id });
    for (const dye of [base, second]) expect(contrastRatio(inkFor({ id }), dye), `${id} on ${dye}`).toBeGreaterThanOrEqual(3);
  }
});

it("gives two players a colour each, whichever their clubs are", () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const clubs = [{ id: null }, ...teams.map(({ teamId: id }) => ({ id }))];
  for (const one of clubs) for (const two of clubs) {
    const [a, b] = duelColors(one, two);
    expect(b, `${one.id} ${two.id}`).toMatch(/^#[0-9a-f]{6}$/i);
    expect(Math.hypot(...rgb(a).map((c, i) => c - rgb(b)[i])), `${one.id} ${two.id}`).toBeGreaterThanOrEqual(110);
  }
});
