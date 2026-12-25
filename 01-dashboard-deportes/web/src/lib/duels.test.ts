import { expect, it } from "vitest";
import { duelWheel } from "./duels";

const game = (home: number, away: number, hg: number, ag: number, day = 1) => ({ home, away, hg, ag, date: `2026-09-0${day}` });

it("counts wins, draws and defeats and says who won each match", () => {
  const { teams, duels } = duelWheel([1, 2, 3], [game(1, 2, 2, 0), game(2, 1, 1, 1, 2), game(3, 1, 3, 1, 3)]);
  expect(duels.map((d) => d.winner)).toEqual([1, null, 3]);
  expect(teams.map(({ id, won, drawn, lost }) => [id, won, drawn, lost])).toEqual([[1, 1, 1, 1], [2, 0, 1, 1], [3, 1, 0, 0]]);
});

it("fills the ring without overlapping: every team is as wide as its matches", () => {
  const { teams, duels } = duelWheel([1, 2, 3], [game(1, 2, 2, 0), game(3, 1, 3, 1)]);
  const wide = teams.map(({ slice }) => slice[1] - slice[0]);
  expect(wide[0]).toBeCloseTo(wide[1] * 2, 6);
  expect(teams.at(-1)!.slice[1]).toBeLessThan(1);
  const used = duels.flatMap((d) => Object.values(d.at)).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < used.length; i++) expect(used[i][0]).toBeGreaterThanOrEqual(used[i - 1][1] - 1e-9);
});

it("gives a followed team more of the ring, and still fits the rest", () => {
  const results = [game(1, 2, 2, 0), game(2, 3, 1, 1), game(3, 1, 3, 1)];
  const wide = duelWheel([1, 2, 3], results, (id) => (id === 2 ? 4 : 1)).teams.map(({ slice }) => slice[1] - slice[0]);
  expect(wide[1]).toBeCloseTo(wide[0] * 4, 6);
  expect(wide.reduce((a, b) => a + b)).toBeLessThan(1);
});

it("leaves out matches of teams that are not on the ring", () => {
  expect(duelWheel([1, 2], [game(1, 9, 1, 0)]).duels).toEqual([]);
});
