import { describe, it, expect } from "vitest";
import { footballShots, passing, teamStat } from "./football-events";
describe("football event data", () => {
  it("rejects invalid geometry and shootouts, preserving original direction and zero xG", () => {
    const good = {
      pos: { x: 7.6, y: 46.8 },
      home: false,
      player_id: 12,
      type: "goal",
      min: 90,
      added: 4,
      xg: 0,
      xg_estimated: false,
    };
    expect(
      footballShots([
        good,
        { ...good, pos: { x: 101, y: 30 } },
        { ...good, home: null },
        { ...good, sit: "shootout" },
        { ...good, pos: { x: null, y: 0 } },
      ]),
    ).toEqual([
      expect.objectContaining({
        x: 7.6,
        y: 46.8,
        minute: "90+4",
        xg: 0,
        estimated: false,
        playerId: 12,
      }),
    ]);
  });
  it("keeps missing xG unknown, rejects out of range xG and marks own goals", () => {
    const raw = {
      pos: { x: 50, y: 50 },
      home: true,
      player_id: 2,
      type: "goal",
      sit: "own-goal",
      xg: 2,
    };
    expect(footballShots([raw])[0]).toMatchObject({
      xg: null,
      estimated: null,
      ownGoal: true,
    });
    expect(footballShots({})).toEqual([]);
  });
  it("marks provider own goals (gtype own) without changing home or position", () => {
    const real = {
      gm: { x: 0, y: 49.3, z: 30.4 },
      xg: 0.678,
      min: 48,
      pos: { x: 4.5, y: 51.7, z: 0 },
      sit: "regular",
      home: true,
      type: "goal",
      gtype: "own",
      player_id: 1768,
    };
    expect(footballShots([real])[0]).toMatchObject({
      ownGoal: true,
      home: true,
      x: 4.5,
      gm: { y: 49.3, z: 30.4 },
    });
  });
  it("exposes goal-mouth and block points and situation, null when missing or not finite", () => {
    const base = {
      pos: { x: 90, y: 40 },
      home: true,
      player_id: 7,
      type: "miss",
      min: 33,
    };
    expect(
      footballShots([
        {
          ...base,
          gm: { y: 47, z: 10 },
          block: { x: 3, y: 52 },
          sit: "corner",
        },
      ])[0],
    ).toMatchObject({
      gm: { y: 47, z: 10 },
      block: { x: 3, y: 52 },
      situation: "corner",
    });
    expect(
      footballShots([
        { ...base, gm: { y: null, z: 10 }, block: { x: Infinity, y: 5 } },
      ])[0],
    ).toMatchObject({ gm: null, block: null, situation: null });
    expect(footballShots([base])[0]).toMatchObject({
      gm: null,
      block: null,
      situation: null,
    });
  });
  it("derives accuracy from valid pass counts without treating absence as zero", () => {
    expect(passing({ total_pass: 10, accurate_pass: 8 })).toEqual({
      attempted: 10,
      completed: 8,
      accuracy: 80,
    });
    expect(passing({ total_pass: 0, accurate_pass: 0 })).toEqual({
      attempted: 0,
      completed: 0,
      accuracy: null,
    });
    expect(passing({ total_pass: 5, accurate_pass: 9 })).toEqual({
      attempted: 5,
      completed: null,
      accuracy: null,
    });
    expect(passing({})).toEqual({
      attempted: null,
      completed: null,
      accuracy: null,
    });
  });
  it("reads nested xG and halves without replacing an absent half with totals", () => {
    const root = {
      stats: {
        home: { passes: 0, xg: { actual: 1.2, estimated: true } },
        first_half: { home: { passes: 20 } },
      },
    };
    expect(teamStat(root, "all", "home", "passes")).toBe(0);
    expect(teamStat(root, "all", "home", "xg")).toBe(1.2);
    expect(teamStat(root, "first_half", "home", "passes")).toBe(20);
    expect(teamStat(root, "second_half", "home", "passes")).toBeNull();
  });
});
