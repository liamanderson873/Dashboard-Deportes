import { describe, expect, it } from "vitest";
import { footballShots } from "./football-events";
import { outcomeLabel, replayAt, replayShots } from "./replay";

const raw = [
  { pos: { x: 11.5, y: 50 }, home: false, min: 90, added: 2, type: "goal", xg: 0.8, player_id: 7 },
  { pos: { x: 11.5, y: 30 }, home: true, min: 10, type: "save", xg: 0.2, player_id: 8 },
  { pos: { x: 2, y: 50 }, home: true, min: 45, added: 3, type: "goal", gtype: "own", xg: 0.5 },
];
const shots = replayShots(footballShots(raw), new Map([[7, "Ana"], [8, "Bea"]]));

describe("match replay", () => {
  it("orders by the clock with added time and mirrors the home side", () => {
    expect(shots.map((s) => s.label)).toEqual(["10′", "45+3′", "90+2′"]);
    expect(shots[0].x).toBeCloseTo(100 - (11 / 105) * 100);
    expect(shots[0].y).toBe(30);
    expect(shots[2].x).toBeCloseTo((11 / 105) * 100);
    expect(shots.map((s) => s.player)).toEqual(["Bea", "", "Ana"]);
  });
  it("counts an own goal as a goal but not as xG", () => {
    const now = replayAt(shots, 48);
    expect(now.shown).toHaveLength(2);
    expect(now.home).toEqual({ goals: 1, xg: 0.2 });
    expect(now.away).toEqual({ goals: 0, xg: 0 });
    expect(replayAt(shots, 92).away).toEqual({ goals: 1, xg: 0.8 });
    expect(outcomeLabel(shots[1])).toBe("gol en propia");
  });
});
