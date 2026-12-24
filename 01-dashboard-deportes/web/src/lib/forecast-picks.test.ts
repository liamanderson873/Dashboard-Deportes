import { describe, expect, it } from "vitest";
import { modelPick, parsePicks, scoreboard, setPick } from "./forecast-picks";

describe("parsePicks", () => {
  it("keeps valid picks and drops damaged ones", () => {
    expect(parsePicks('{"12":0,"13":2,"14":7,"x":1,"-4":1}')).toEqual({ 12: 0, 13: 2 });
    expect(parsePicks("[1,2]")).toEqual({});
    expect(parsePicks("not json")).toEqual({});
    expect(parsePicks(null)).toEqual({});
  });
});
it("adds, changes and removes a pick without touching the others", () => {
  const one = setPick({ 5: 1 }, 9, 0);
  expect(one).toEqual({ 5: 1, 9: 0 });
  expect(setPick(one, 9, 2)).toEqual({ 5: 1, 9: 2 });
  expect(setPick(one, 9, null)).toEqual({ 5: 1 });
});
it("forgets the lowest match ids beyond the limit", () => {
  let picks = {};
  for (let i = 1; i <= 505; i++) picks = setPick(picks, i, 0);
  expect(Object.keys(picks)).toHaveLength(500);
  expect(picks).not.toHaveProperty("1");
  expect(picks).toHaveProperty("505");
});
it("reads the model's pick, home first when tied", () => {
  expect(modelPick({ home: 0.2, draw: 0.3, away: 0.5 })).toBe(2);
  expect(modelPick({ home: 0.4, draw: 0.2, away: 0.4 })).toBe(0);
});
it("counts right answers only on finished matches", () => {
  const probabilities = { home: 0.6, draw: 0.2, away: 0.2 };
  expect(
    scoreboard({ 1: 0, 2: 1, 3: 0 }, [
      { id: 1, probabilities, homeGoals: 2, awayGoals: 0 },
      { id: 2, probabilities, homeGoals: 1, awayGoals: 1 },
      { id: 3, probabilities, homeGoals: null, awayGoals: null },
      { id: 4, probabilities, homeGoals: 3, awayGoals: 0 },
    ]),
  ).toEqual({ played: 2, you: 2, model: 1, waiting: 1 });
});
