/*
 * Turns what the provider says of a shot (where from, where to, body part, kind of
 * play and result) into a small play: who stands where and when. Metres, with x to
 * the shooter's right from the middle of the goal, y up and z away from the goal line.
 * Seconds count from the moment the ball is struck.
 */
import type { FootballShot } from "./football-events";
import { ballArc } from "./shot-camera";
import { CROSSBAR, GOAL_HALF_WIDTH, goalCrossing, shotPath, type Point3 } from "./shot-geometry";

export type Spot = [x: number, y: number, z: number];
export type Keeper = {
  from: Spot;
  /** Where the hands are when the ball gets there; null when it is not worth a move. */
  reach: Spot | null;
  /** Feet leave the ground sideways, or the hands go to the ball from where they are. */
  dive: boolean;
  /** Seconds after the strike at which the hands are at full stretch. */
  at: number;
};
export type Play = {
  gesture: "foot" | "head";
  /** 1 strikes with the right, -1 with the left. */
  side: 1 | -1;
  /** Seconds shown before the strike and after the ball arrives. */
  before: number;
  after: number;
  /** Seconds of flight. */
  flight: number;
  /** A ball that waits on the grass: penalties and free kicks. */
  still: boolean;
  start: Spot;
  end: Spot;
  /** Unit vector on the grass that the shooter runs along. */
  run: [x: number, z: number];
  ending: "goal" | "save" | "block" | "post" | "miss";
  keeper: Keeper;
  /** Player who stops the shot before the goalkeeper. */
  blocker: Spot | null;
  wall: Spot[];
};

const RADIUS = 0.12, HEADER = 2.08, WALL_AWAY = 9.15;
const clamp = (v: number, from: number, to: number) => Math.min(to, Math.max(from, v));
const spot = (p: Point3): Spot => [p.x - 34, Math.max(RADIUS, p.z), p.d];
const turn = ([x, z]: [number, number], angle: number): [number, number] => [x * Math.cos(angle) - z * Math.sin(angle), x * Math.sin(angle) + z * Math.cos(angle)];
const ENDINGS: Record<string, Play["ending"]> = { goal: "goal", save: "save", block: "block", "blocked-off-line": "block", post: "post" };

/** Null when the provider does not say where the ball went. */
export function recreate(shot: FootballShot): Play | null {
  const path = shotPath(shot);
  if (!path.end) return null;
  const gesture = shot.body === "head" ? "head" : "foot", side = shot.body === "left-foot" ? -1 : 1;
  const start = spot(path.start), end = spot(path.end), ending = ENDINGS[shot.outcome] ?? "miss";
  if (gesture === "head") start[1] = HEADER;
  // A stopped ball is known by its place on the grass; its height comes from where it was heading.
  if ((ending === "save" || ending === "block") && shot.gm) {
    const done = clamp(1 - end[2] / Math.max(0.5, start[2]), 0, 1);
    end[1] = clamp(start[1] + (goalCrossing(shot.gm).z - start[1]) * done, 0.15, 2.7);
  }
  const far = Math.hypot(end[0] - start[0], end[2] - start[2]);
  const toEnd: [number, number] = far > 0.05 ? [(end[0] - start[0]) / far, (end[2] - start[2]) / far] : [0, -1];
  const still = shot.situation === "penalty" || shot.situation === "free-kick";
  const flight = clamp(far / 17, 0.5, 1.7);

  const wall: Spot[] = [];
  const goalAway = Math.hypot(start[0], start[2]);
  if (shot.situation === "free-kick" && goalAway > 14 && goalAway < 34) {
    // Lined up on the near post, as walls are.
    const post = Math.sign(start[0]) * GOAL_HALF_WIDTH * 0.45, away = Math.hypot(start[0] - post, start[2]);
    const [dx, dz] = [(post - start[0]) / away, -start[2] / away], men = goalAway < 26 ? 4 : 3;
    for (let i = 0; i < men; i++) {
      const across = (i - (men - 1) / 2) * 0.56;
      wall.push([start[0] + dx * WALL_AWAY - dz * across, 0, start[2] + dz * WALL_AWAY + dx * across]);
    }
  }
  const inWall = wall.some(([x, , z]) => Math.hypot(x - end[0], z - end[2]) < 1.6);
  return {
    gesture, side, still, start, end, flight, ending, wall,
    before: still ? 1.55 : gesture === "head" ? 1.15 : 1,
    after: 1.7,
    // A right-footed player comes in from the left of the ball.
    run: gesture === "head" ? toEnd : turn(toEnd, (side * (still ? 32 : 24) * Math.PI) / 180),
    keeper: keeperOf(start, end, ending, flight, shot.situation === "penalty"),
    blocker: ending === "block" && !inWall ? [end[0], 0, end[2]] : null,
  };
}

function keeperOf(start: Spot, end: Spot, ending: Play["ending"], flight: number, penalty: boolean): Keeper {
  // Between the ball and the middle of the goal, a little off the line.
  const out = penalty ? 0.15 : ending === "save" ? clamp(end[2] + 0.1, 0.15, start[2] * 0.8) : clamp(start[2] * 0.12, 0.5, 1.9);
  const from: Spot = [clamp((start[0] * out) / Math.max(start[2], 1), -3, 3), 0, out];
  const wide = Math.abs(end[0]) - GOAL_HALF_WIDTH, over = end[1] - CROSSBAR;
  if (ending === "block" || (ending === "miss" && (wide > 0.9 || over > 0.8))) return { from, reach: null, dive: false, at: flight };
  if (ending === "save") return { from, reach: end, dive: Math.abs(end[0] - from[0]) > 0.75, at: flight };
  // Beaten: the hands fall short of the ball, on the side it went.
  // Never right on the line of the ball: it would go through the body.
  const to = Math.sign(end[0] - from[0] || 1);
  from[0] = end[0] - to * Math.max(0.8, Math.abs(end[0] - from[0]));
  const gap = end[0] - from[0], reach: Spot = [clamp(end[0] - to * 0.5, from[0] - 3.1, from[0] + 3.1), clamp(end[1] - 0.2, 0.2, 2.35), out];
  return { from, reach, dive: Math.abs(gap) > 0.9, at: flight + 0.08 };
}

/** Where the ball is before it is struck. */
function arriving({ start, run, still, gesture }: Play, t: number): Spot {
  if (still) return start;
  if (gesture === "head") {
    // Crossed from the nearest flank: the provider does not say who gave it.
    const k = clamp(1 + t / 1.15, 0, 1), side = start[0] < 0 ? -1 : 1;
    const from: Spot = [side * Math.min(33, Math.abs(start[0]) + 17), 0.6, Math.max(1, start[2] * 0.7)];
    return [from[0] + (start[0] - from[0]) * k, from[1] + (start[1] - from[1]) * k + 9.5 * k * (1 - k), from[2] + (start[2] - from[2]) * k];
  }
  return [start[0] + run[0] * 2.1 * t, start[1], start[2] + run[1] * 2.1 * t];
}

const NET = -1.85;
/** What happens once it arrives, step by step: it bounces, drops or stays in the gloves. */
function settling(play: Play, seconds: number): Spot {
  const { start, end, flight, ending, keeper } = play;
  if (ending === "save" && !keeper.dive) return end;
  const p: Spot = [...end], away = Math.sign(end[0] - start[0] || 1), v: Spot = [(end[0] - start[0]) / flight, 0, (end[2] - start[2]) / flight];
  if (ending === "goal" || ending === "miss") v[1] = (end[1] - start[1]) / flight - (end[1] > 1 ? 0.6 : 0);
  if (ending === "save") v.splice(0, 3, Math.sign(end[0] - keeper.from[0] || 1) * 2.4, 1.2, 1.3);
  if (ending === "block") v.splice(0, 3, away * 2.2, 3.2, 3.4);
  if (ending === "post") v.splice(0, 3, -v[0] * 0.35, 0.6, Math.abs(v[2]) * 0.45);
  const step = 1 / 120;
  for (let t = 0; t < seconds; t += step) {
    v[1] -= 9.8 * step;
    for (let i = 0; i < 3; i++) p[i] += v[i] * step;
    if (p[1] < RADIUS) { p[1] = RADIUS; v[1] = Math.abs(v[1]) * 0.5; v[0] *= 0.86; v[2] *= 0.86; }
    // The net keeps it; behind the goal, the boards do.
    if (ending === "goal" && p[2] < NET) { p[2] = NET; v[2] = 0.7; v[0] *= 0.15; v[1] *= 0.3; }
    if (ending === "goal") p[0] = clamp(p[0], -GOAL_HALF_WIDTH + RADIUS, GOAL_HALF_WIDTH - RADIUS);
    if (p[2] < -6.2) { p[2] = -6.2; v[2] = Math.abs(v[2]) * 0.3; }
  }
  return p;
}

/** Place of the ball at any moment of the play. */
export function ballAt(play: Play, t: number): Spot {
  if (t <= 0) return arriving(play, t);
  if (t >= play.flight) return settling(play, t - play.flight);
  const [a, b] = [play.start, play.end].map(([x, y, d]) => ({ x, d, z: y }));
  const p = ballArc(a, b, t / play.flight);
  return [p.x, p.z, p.d];
}
