/** Lanes that run together around a spiral, from the outside in, like an athletics track that never closes. */
export type Track = {
  /** Outer edge of the first lane at the start line. */
  radius: number;
  lane: number;
  lanes: number;
  /** How much the track closes in one whole turn. */
  pitch: number;
  turns: number;
};

/** The widest lanes that fit in `radius` and leave `core` free in the middle and `gap` between one turn and the next. */
export function trackFor(radius: number, core: number, lanes: number, turns: number, gap: number): Track {
  const lane = (radius - core - turns * gap) / (lanes * (turns + 1));
  return { radius, lane, lanes, pitch: lanes * lane + gap, turns };
}

/** The largest track for a square of `size`, and how far from the middle of the square its centre goes: a spiral leans to the side it starts on. */
export function trackIn(size: number, core: number, lanes: number, turns: number, gap: number): { track: Track; x: number; y: number } {
  const k = 4 * (turns + 1), radius = (size / 2 + (gap - core) / k) / (1 - 1 / k), track = trackFor(radius, core, lanes, turns, gap);
  return { track, x: -track.pitch / 4, y: track.pitch / 4 };
}

/** A point of the track: `turn` counts whole turns clockwise from the top and `across` counts lanes from the outer edge. */
export function trackPoint(track: Track, turn: number, across: number): [x: number, y: number] {
  const r = track.radius - across * track.lane - turn * track.pitch, angle = turn * 2 * Math.PI;
  return [Math.sin(angle) * r, -Math.cos(angle) * r];
}

/** Where each runner's mark goes: at the end of its line, or a little ahead when another one is already there. */
export function spread(track: Track, ends: number[], size: number): number[] {
  const placed: [number, number][] = [], out = ends.map(() => 0);
  // From the front to the back, so whoever leads stays exactly at its place.
  for (const i of ends.map((_, i) => i).sort((a, b) => ends[b] - ends[a] || a - b)) {
    let turn = ends[i], at = trackPoint(track, turn, i + 0.5);
    const tight = () => placed.some(([x, y]) => Math.hypot(x - at[0], y - at[1]) < size);
    while (tight()) at = trackPoint(track, (turn += 0.004), i + 0.5);
    placed.push(at);
    out[i] = turn;
  }
  return out;
}
