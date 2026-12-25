import { expect, it } from "vitest";
import { duelColors } from "./cloth";
import { leaders } from "./cromos";
import { aggregatePlayers, type Appearance, type Player } from "./player-analytics";
import { aheadIn, tally } from "./player-duel";

const player = (id: number): Player => ({ id, name: `Jugador ${id}`, position: "F", birth: null, nationality: null, teamIds: [1] });
const game = (playerId: number, minutes: number, metrics: Appearance["metrics"]): Appearance => ({ matchId: 1, playerId, teamId: 1, date: "2026-11-01", minutes, metrics });
const rows = (...games: Appearance[]) => aggregatePlayers(games.map((g) => player(g.playerId)), games);

it("puts ahead whoever has more, or fewer when having them is bad", () => {
  const [one, two] = rows(game(1, 90, { goals: 2, fouls: 3 }), game(2, 45, { goals: 1, fouls: 1 }));
  expect(aheadIn(one, two, "goals", "total")).toBe(0);
  expect(aheadIn(one, two, "fouls", "total")).toBe(1);
  // Per 90 minutes both score the same.
  expect(aheadIn(one, two, "goals", "90")).toBeNull();
});

it("leaves nobody ahead when a figure is missing or reads the same", () => {
  const [one, two] = rows(game(1, 90, { goals: 1, xg: 0.501 }), game(2, 90, { xg: 0.504 }));
  expect(aheadIn(one, two, "goals", "total")).toBeNull();
  expect(aheadIn(one, two, "xg", "total")).toBeNull();
  expect(tally(one, two, ["goals", "xg"], "total")).toEqual([0, 0]);
});

it("lists the first ones of a statistic, and with the same figure whoever needed fewer minutes", () => {
  const list = leaders(rows(game(1, 90, { goals: 2 }), game(2, 60, { goals: 2 }), game(3, 90, { goals: 5 }), game(4, 90, { goals: 0 })), "goals", 3);
  expect(list.map((r) => r.player.id)).toEqual([3, 2, 1]);
});

it("gives two clubs of the same colour two colours that can be told apart", () => {
  const far = (a: string, b: string) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
  for (const [a, b] of [["81", "81"], ["65", "354"], ["90", "264"]]) {
    const [one, two] = duelColors({ id: a }, { id: b });
    expect(far(one, two)).toBeGreaterThanOrEqual(110);
  }
});
