import { describe, expect, it } from "vitest";
import { footballShots } from "./football-events";
import { outcomeLabel, replayAt, replayShots, shotLine, xgByMinute } from "./replay";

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
  it("draws the ball from the shooter to the goal that the team attacks", () => {
    const [near, far] = replayShots(footballShots([
      { pos: { x: 11.5, y: 30 }, gm: { y: 50, z: 10 }, home: true, min: 10, type: "goal", xg: 0.2 },
      { pos: { x: 11.5, y: 30 }, gm: { y: 50, z: 10 }, home: false, min: 20, type: "goal", xg: 0.2 },
    ]), new Map());
    expect(shotLine(near)).toEqual([[94, 20.4], [105, 34]]);
    expect(shotLine(far)).toEqual([[11, 47.6], [0, 34]]);
    // The line starts where the beam stands.
    expect((near.x / 100) * 105).toBeCloseTo(94);
    expect(shotLine(shots[0])).toBeNull();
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

describe("xgByMinute", () => {
  it("adds up each side's chances until the end and leaves own goals out", () => {
    const end = Math.max(90, ...shots.map((s) => s.time)), home = xgByMinute(shots, true, end), away = xgByMinute(shots, false, end);
    expect(home).toHaveLength(end + 1);
    expect([home[9], home[10], home[end]]).toEqual([0, 0.2, 0.2]);
    expect([away[89], away[end]]).toEqual([0, 0.8]);
  });
});
