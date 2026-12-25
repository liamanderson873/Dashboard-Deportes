import { describe, expect, it } from "vitest";
import { createSimulator, pendingFixtures, simulationTeams } from "./season-simulator";

const league = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: 100 + i, points: 30 - i, gd: 10 - i, gf: 20 }));
const roundOf = (n: number) =>
  Array.from({ length: n / 2 }, (_, i) => ({
    home: 100 + i * 2,
    away: 101 + i * 2,
    homeRate: 1.5,
    awayRate: 1.1,
  }));

describe("createSimulator", () => {
  it("gives the same result for the same seed and a different one for another", () => {
    const run = (seed: number) => {
      const sim = createSimulator({ teams: league(20), fixtures: roundOf(20), seed });
      sim.step(300);
      return [...sim.positions];
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });
  it("puts every team in one place per run, also with 18 teams", () => {
    const sim = createSimulator({ teams: league(18), fixtures: roundOf(18), seed: 1 });
    sim.step(200);
    sim.step(50);
    expect(sim.runs).toBe(250);
    for (let i = 0; i < 18; i++) {
      let row = 0;
      let column = 0;
      for (let j = 0; j < 18; j++) {
        row += sim.positions[i * 18 + j];
        column += sim.positions[j * 18 + i];
      }
      expect([row, column]).toEqual([250, 250]);
    }
  });
  it("keeps the current order when nothing is left to play", () => {
    const sim = createSimulator({ teams: league(4), fixtures: [], seed: 3 });
    sim.step(10);
    expect(sim.probability(100, 1)).toBe(1);
    expect(sim.probability(103, 4)).toBe(1);
  });
  it("respects a fixed result even when the rates make it impossible", () => {
    const teams = [
      { id: 1, points: 10, gd: 0, gf: 0 },
      { id: 2, points: 9, gd: 0, gf: 0 },
    ];
    const fixtures = [{ home: 1, away: 2, homeRate: 3, awayRate: 0 }];
    const free = createSimulator({ teams, fixtures, seed: 1 });
    free.step(100);
    expect(free.probability(1, 1)).toBe(1);
    const fixed = createSimulator({ teams, fixtures, seed: 1, fixed: { 0: 2 } });
    fixed.step(100);
    expect(fixed.probability(2, 1)).toBe(1);
  });
});

it("drops fixtures that already have a result and those of unknown teams", () => {
  const fixtures = [
    { home: 1, away: 2, homeRate: 1, awayRate: 1 },
    { home: 2, away: 1, homeRate: 1, awayRate: 1 },
    { home: 1, away: undefined, homeRate: 1, awayRate: 1 },
  ];
  const played = [{ home: 1, away: 2, hg: 1, ag: 0, date: "2026-08-15" }];
  expect(pendingFixtures(fixtures, played)).toEqual([fixtures[1]]);
});

it("takes points and goals from the results", () => {
  expect(
    simulationTeams(
      [{ id: 1, name: "A" }, { id: 2, name: "B" }],
      [{ home: 1, away: 2, hg: 3, ag: 1, date: "2026-08-15" }],
    ),
  ).toEqual([
    { id: 1, points: 3, gd: 2, gf: 3 },
    { id: 2, points: 0, gd: -2, gf: 1 },
  ]);
});
