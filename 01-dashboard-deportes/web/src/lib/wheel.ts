/** Distance to the eye of the curved walls, in pixels. */
export const FAR = 1300;
/** Where something lands when it stands on a wall that curves around the viewer. Each thing has its own vanishing point. */
export function onWall(turn: number, radius: number) {
  const near = (1 - Math.cos(turn)) * radius;
  return { x: (Math.sin(turn) * radius * FAR) / (FAR - near), near };
}

/** Steps from one place to another of a wheel of `n`, by the short way: from -n/2 to n/2. */
export function shortWay(from: number, to: number, n: number): number {
  const steps = (((to - from) % n) + n) % n;
  return steps > n / 2 ? steps - n : steps;
}
/** Which of the `n` is in front once the wheel has turned `at` places, in either direction. */
export const inFront = (at: number, n: number) => ((Math.round(at) % n) + n) % n;
/** The next one still to be chosen, going round from `from`; null when none is left. */
export function nextOpen(from: number, done: readonly boolean[]): number | null {
  for (let k = 1; k <= done.length; k++) { const i = (from + k) % done.length; if (!done[i]) return i; }
  return null;
}
