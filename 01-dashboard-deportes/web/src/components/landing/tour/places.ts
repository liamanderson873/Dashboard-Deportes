/** Where the shots of the story are drawn, in pixels of the screen. Metres in, pixels out. */
export type Point = [x: number, y: number];
export type Places = {
  /** From the centre, positive to the right when facing the goal, and to the goal line. */
  pitch: (x: number, d: number) => Point;
  /** From the centre of the goal, and above the ground. */
  mouth: (x: number, z: number) => Point;
  /** From the hoop: sideways, up and towards the middle of the court. Also the pixels of one metre there. */
  court: (x: number, up: number, d: number) => [...Point, number];
};

type Vec = [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n, a[2] / n]; };
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** A camera over the court: `scale` is the pixels that one metre takes at one metre, `at` where its target falls. */
function camera(eye: Vec, target: Vec, scale: number, at: Point): Places["court"] {
  const ahead = unit(minus(target, eye)), right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead);
  return (x, y, z) => {
    const from = minus([x, y, z], eye), metre = scale / dot(from, ahead);
    return [at[0] + dot(from, right) * metre, at[1] - dot(from, up) * metre, metre];
  };
}

export function placesFor(width: number, height: number, narrow: boolean): Places {
  if (narrow) {
    const metre = width / 47, goal = (width * 0.9) / 7.32;
    return {
      pitch: (x, d) => [width / 2 + x * metre, 104 + d * metre],
      mouth: (x, z) => [width / 2 + x * goal, height * 0.5 - z * goal],
      court: camera([0, 21, 16.5], [0, 0, 4.4], Math.min(width * 1.5, height * 0.9), [width / 2, height * 0.4]),
    };
  }
  const metre = height / 50, goal = Math.min((width * 0.46) / 7.32, (height * 0.42) / 2.44);
  return {
    pitch: (x, d) => [width - 78 - d * metre, (height - 60) / 2 + x * metre],
    mouth: (x, z) => [width * 0.71 + x * goal, height * 0.64 - z * goal],
    court: camera([-5.5, 13, 19], [0, 0.4, 5.4], Math.min(height * 1.42, width * 0.82), [width * 0.71, height * 0.56]),
  };
}
