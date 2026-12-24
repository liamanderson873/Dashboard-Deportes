import type { ShotCloud } from "./shot-cloud";

/** Feet from the hoop: x to the right, y away from the baseline. */
const FEET = 0.3048;
const CORNER = 22, ARC = 23.75, ARC_START = 8.95;
const RIM = 4;
/** Half court drawn on screen. */
export const COURT = { minY: -5.3, maxY: 30 } as const;

export const isThree = (x: number, y: number) => (y <= ARC_START ? Math.abs(x) >= CORNER : Math.hypot(x, y) >= ARC);

export type CourtShot = { x: number; y: number; made: boolean };
export function courtShots(cloud: ShotCloud): CourtShot[] {
  return Array.from({ length: cloud.count }, (_, i) => ({
    x: cloud.xy[i * 2] / 100 / FEET, y: cloud.xy[i * 2 + 1] / 100 / FEET, made: i < cloud.hits,
  }));
}

export type Hexagon = { x: number; y: number; shots: number; made: number; points: number };
/** Shots grouped in hexagons of `radius` feet; cells with fewer than `min` shots say nothing. */
export function hexagons(shots: CourtShot[], radius = 1, min = 8): Hexagon[] {
  const width = Math.sqrt(3) * radius, height = 1.5 * radius;
  const cells = new Map<string, Hexagon>();
  for (const s of shots) {
    if (s.y < COURT.minY || s.y > COURT.maxY || Math.abs(s.x) > 25) continue;
    const near = Math.floor(s.y / height);
    let best: { row: number; column: number; x: number; y: number; d: number } | null = null;
    for (const row of [near, near + 1]) {
      const shift = (row & 1) * (width / 2);
      const column = Math.round((s.x - shift) / width);
      const x = column * width + shift, y = row * height, d = Math.hypot(s.x - x, s.y - y);
      if (!best || d < best.d) best = { row, column, x, y, d };
    }
    const { row, column, x, y } = best!;
    const key = `${column},${row}`;
    const cell = cells.get(key) ?? { x, y, shots: 0, made: 0, points: 0 };
    cell.shots++;
    if (s.made) {
      cell.made++;
      cell.points += isThree(s.x, s.y) ? 3 : 2;
    }
    cells.set(key, cell);
  }
  return [...cells.values()].filter((c) => c.shots >= min);
}

/** Real accuracy of the shots of the same value within `reach` feet. */
export function chanceFrom(shots: CourtShot[], x: number, y: number, reach = 2.6) {
  const three = isThree(x, y);
  let taken = 0, made = 0;
  for (const s of shots) {
    if (isThree(s.x, s.y) !== three || Math.hypot(s.x - x, s.y - y) >= reach) continue;
    taken++;
    if (s.made) made++;
  }
  return { shots: taken, chance: taken ? made / taken : 0, value: three ? 3 : 2 };
}

export type CourtArea = { area: "rim" | "three" | "other"; shots: number; made: number; perShot: number };
export function courtAreas(shots: CourtShot[]): CourtArea[] {
  const sums = { rim: [0, 0], three: [0, 0], other: [0, 0] };
  for (const s of shots) {
    const sum = sums[isThree(s.x, s.y) ? "three" : Math.hypot(s.x, s.y) < RIM ? "rim" : "other"];
    sum[0]++;
    if (s.made) sum[1]++;
  }
  return (["rim", "three", "other"] as const).map((area) => {
    const [taken, made] = sums[area];
    return { area, shots: taken, made, perShot: taken ? (made * (area === "three" ? 3 : 2)) / taken : 0 };
  });
}
export const pointsPerShot = (shots: CourtShot[]) =>
  shots.length ? shots.reduce((sum, s) => sum + (s.made ? (isThree(s.x, s.y) ? 3 : 2) : 0), 0) / shots.length : 0;
