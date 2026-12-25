import type { Trait } from "./player-analytics";

type Point = { x: number; y: number };

/** Places the players around the target: the angle only spreads them, the distance is how different they are. */
export function orbit(scores: number[]): Point[] {
  const away = scores.map((score) => 100 / Math.max(1, score) - 1), far = Math.max(...away, 0.0001);
  return away.map((d, i) => {
    const angle = (-90 + 28 + (360 / scores.length) * i) * (Math.PI / 180), r = Math.max(0.42, d / far);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  });
}

/** Smooth line that goes down through every row. */
export function thread(points: Point[], back = false): string {
  const list = back ? [...points].reverse() : points;
  return list.map(({ x, y }, i) => {
    if (!i) return `${back ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    const half = (list[i - 1].y + y) / 2;
    return `C${list[i - 1].x.toFixed(1)} ${half.toFixed(1)} ${x.toFixed(1)} ${half.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
}

/** The traits where both nearly match and the one that sets them apart, by their distance in the ranking. */
export function closest(traits: Trait[]): { alike: Trait[]; apart: Trait | null } {
  const gap = (t: Trait) => Math.abs(t.ownPlace - t.peerPlace);
  const order = [...traits].sort((a, b) => gap(a) - gap(b)), last = order.at(-1);
  return { alike: order.filter((t) => gap(t) <= 15).slice(0, 3), apart: last && gap(last) > 15 ? last : null };
}

/** Whether two club colours would be hard to tell apart as lines. */
export function alikeColours(a: string, b: string): boolean {
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [p, q] = [rgb(a), rgb(b)];
  return Math.hypot(...p.map((v, i) => v - q[i])) < 90;
}
