import { describe, expect, it } from "vitest";
import { pointsSeries, seasonChase, tableAfter, type SeasonResult } from "./season-table";

const teams = [
  { id: 1, name: "Alfa" },
  { id: 2, name: "Beta" },
  { id: 3, name: "Gama" },
];
const results: SeasonResult[] = [
  { home: 1, away: 2, hg: 2, ag: 0, date: "2026-08-15" },
  { home: 3, away: 1, hg: 1, ag: 1, date: "2026-08-22" },
  { home: 2, away: 3, hg: 4, ag: 0, date: "2026-08-29" },
];

describe("tableAfter", () => {
  it("orders by points, then goal difference, then goals for", () => {
    const table = tableAfter(teams, results, 2);
    expect(table.map((r) => [r.id, r.points, r.gf - r.ga])).toEqual([
      [1, 4, 2],
      [2, 3, 2],
      [3, 1, -4],
    ]);
  });
  it("counts only each team's first k matches", () => {
    const table = tableAfter(teams, results, 1);
    expect(table.every((r) => r.played <= 1)).toBe(true);
    expect(table.find((r) => r.id === 3)).toMatchObject({ drawn: 1, points: 1 });
    expect(table.find((r) => r.id === 2)).toMatchObject({ lost: 1, points: 0 });
  });
  it("keeps every team at zero before the first match, in name order", () => {
    expect(tableAfter(teams, results, 0).map((r) => [r.id, r.points])).toEqual([
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
  });
  it("uses two points per win for old seasons and accepts k beyond the season", () => {
    const table = tableAfter(teams, results, 99, 2);
    expect(table[0]).toMatchObject({ id: 1, points: 3, played: 2 });
  });
  it("records each game from the team's side", () => {
    const gama = tableAfter(teams, results, 2).find((r) => r.id === 3)!;
    expect(gama.games).toEqual([
      { result: "D", opponent: 1, gf: 1, ga: 1, home: true },
      { result: "L", opponent: 2, gf: 0, ga: 4, home: false },
    ]);
  });
});

it("builds each team's running points from zero", () => {
  const series = pointsSeries(teams, results);
  expect(series.get(1)).toEqual([0, 3, 4]);
  expect(series.get(2)).toEqual([0, 0, 3]);
});

it("follows points and place of every team, match by match", () => {
  const teams = [{ id: 1, name: "Uno", short: "UNO" }, { id: 2, name: "Dos", short: "DOS" }, { id: 3, name: "Tres", short: "TRE" }];
  const day = (n: number) => `2026-08-0${n}T18:00:00.000Z`;
  const chase = seasonChase(teams, [
    { home: 1, away: 2, hg: 2, ag: 0, date: day(1) },
    { home: 3, away: 1, hg: 1, ag: 0, date: day(2) },
    { home: 2, away: 3, hg: 0, ag: 4, date: day(3) },
  ]);
  expect(chase.map((t) => t.short)).toEqual(["TRE", "UNO", "DOS"]);
  expect(chase[0]).toMatchObject({ points: [3, 6], places: [2, 1] });
  expect(chase[1]).toMatchObject({ points: [3, 3], places: [1, 2] });
  expect(seasonChase(teams, [])[0]).toMatchObject({ points: [], places: [] });
});
