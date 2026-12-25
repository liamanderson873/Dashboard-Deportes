import { describe, expect, it } from "vitest";
import type { FootballShot } from "./football-events";
import { ballAt, recreate } from "./recreation";

const shot = (more: Partial<FootballShot> = {}): FootballShot => ({
  key: "a", playerId: 1, x: 11.5, y: 50, home: true, minute: "10", outcome: "goal", ownGoal: false, xg: 0.7, estimated: false,
  body: "right-foot", gm: { y: 47, z: 12 }, block: null, situation: "penalty", ...more,
});

describe("recreate", () => {
  it("strikes from the real spot towards the real point of the goal", () => {
    const play = recreate(shot())!;
    expect(play.start).toEqual([0, 0.12, 11]);
    expect(play.end[0]).toBeCloseTo(2.29, 2);
    expect(play.end[1]).toBeCloseTo(0.77, 2);
    expect(ballAt(play, 0)).toEqual(play.start);
    ballAt(play, play.flight).forEach((v, i) => expect(v).toBeCloseTo(play.end[i], 5));
  });

  it("has nothing to show when the provider does not say where it went", () => {
    expect(recreate(shot({ gm: null }))).toBeNull();
  });

  it("follows the body part: left foot, right foot or header", () => {
    expect(recreate(shot())!.side).toBe(1);
    expect(recreate(shot({ body: "left-foot" }))!.side).toBe(-1);
    const header = recreate(shot({ body: "head", situation: "corner" }))!;
    expect(header.gesture).toBe("head");
    expect(header.start[1]).toBeGreaterThan(1.8);
    expect(ballAt(header, -0.8)[1]).toBeGreaterThan(header.start[1]);
  });

  it("puts the gloves on the ball only when it was saved", () => {
    const saved = recreate(shot({ outcome: "save", block: { x: 1, y: 52 } }))!;
    expect(saved.keeper.reach).toEqual(saved.end);
    const beaten = recreate(shot())!;
    expect(beaten.keeper.reach).not.toBeNull();
    expect(Math.abs(beaten.keeper.reach![0] - beaten.end[0])).toBeGreaterThan(0.3);
    const straight = recreate(shot({ gm: { y: 50, z: 30 } }))!;
    expect(Math.abs(straight.keeper.from[0] - straight.end[0])).toBeGreaterThan(0.7);
    expect(recreate(shot({ outcome: "miss", gm: { y: 40, z: 60 } }))!.keeper.reach).toBeNull();
  });

  it("lines up a wall at 9.15 m only for a direct free kick near the goal", () => {
    const kick = recreate(shot({ situation: "free-kick", x: 23, y: 40 }))!;
    const middle = kick.wall.reduce((sum, [x, , z]) => [sum[0] + x / kick.wall.length, sum[1] + z / kick.wall.length], [0, 0]);
    expect(Math.hypot(middle[0] - kick.start[0], middle[1] - kick.start[2])).toBeCloseTo(9.15, 1);
    expect(recreate(shot())!.wall).toEqual([]);
    expect(recreate(shot({ situation: "free-kick", x: 45 }))!.wall).toEqual([]);
  });

  it("keeps the ball in the net after a goal and out of it otherwise", () => {
    const goal = recreate(shot())!;
    const rest = ballAt(goal, goal.flight + 1.5);
    expect(rest[2]).toBeLessThan(0);
    expect(rest[2]).toBeGreaterThanOrEqual(-1.86);
    expect(rest[1]).toBeGreaterThanOrEqual(0.12);
    const post = recreate(shot({ outcome: "post", gm: { y: 45.2, z: 12 } }))!;
    expect(ballAt(post, post.flight + 0.6)[2]).toBeGreaterThan(0.5);
  });

  it("stands a rival where the shot was blocked", () => {
    const play = recreate(shot({ outcome: "block", situation: "assisted", block: { x: 6, y: 51 } }))!;
    expect(play.blocker![2]).toBeCloseTo(play.end[2], 5);
    expect(play.keeper.reach).toBeNull();
  });
});
