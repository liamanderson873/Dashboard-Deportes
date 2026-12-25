import { expect, test } from "vitest";
import type { ReplayShot } from "./replay";
import { roundAt, roundRows, slimRound, type RoundMatch } from "./round";

const shot = (time: number, home: boolean, goal: boolean, player = "A") => ({ time, label: `${time}′`, home, goal, own: false, outcome: goal ? "goal" : "miss", xg: 0.1, x: 80, y: 50, player, raw: {} }) as unknown as ReplayShot;
const team = (short: string) => ({ localId: 1, name: short, short, code: short });
const match: RoundMatch = { id: 5, home: team("AAA"), away: team("BBB"), shots: [shot(10, true, true, "Uno"), shot(30, false, false, "Dos"), shot(92, false, true, "Tres")] };

test("the pitches stand as the room asks: more rows when it is tall, two when it is a strip", () => {
  expect(roundRows(10, 1172, 700)).toEqual([3, 4, 3]);
  expect(roundRows(10, 1172, 400)).toEqual([5, 5]);
  expect(roundRows(10, 1172, 486)).toEqual([3, 4, 3]);
  expect(roundRows(9, 1172, 400)).toEqual([4, 5]);
  expect(roundRows(9, 1172, 700)).toEqual([3, 3, 3]);
  expect(roundRows(11, 1172, 640)).toEqual([4, 3, 4]);
  expect(roundRows(10, 760, 700)).toEqual([2, 3, 3, 2]);
  expect(roundRows(9, 360, 660)).toEqual([2, 2, 2, 2, 1]);
  for (let n = 1; n < 16; n++) for (const [width, height] of [[360, 660], [760, 700], [1172, 400], [1172, 700], [1500, 500]]) expect(roundRows(n, width, height).reduce((a, b) => a + b)).toBe(n);
});

test("the board says the score at that minute and the goal that has just gone in", () => {
  expect(roundAt([match], 5)).toMatchObject({ goals: 0, shots: 0, boards: [{ home: 0, away: 0, latest: null }] });
  expect(roundAt([match], 12)).toMatchObject({ goals: 1, shots: 1, boards: [{ home: 1, away: 0, latest: { player: "Uno" } }] });
  // Six minutes later it is no longer news.
  expect(roundAt([match], 40)).toMatchObject({ goals: 1, shots: 2, boards: [{ latest: null }] });
  expect(roundAt([match], 95)).toMatchObject({ goals: 2, boards: [{ home: 1, away: 1, latest: { player: "Tres" } }] });
});

test("it travels without what nobody reads", () => {
  const [slim] = slimRound([match]);
  expect(slim.shots.map((s) => s.player)).toEqual(["Uno", "Dos", "Tres"]);
  expect(slim.shots.some((s) => "raw" in s)).toBe(false);
});
