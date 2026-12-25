/** Metres of the column that stands for a chance. A sure goal is as high as three crossbars. */
export const pillarHeight = (xg: number | null) => 0.35 + 7 * (xg ?? 0.03);

/** Shots from the same spot, such as penalties, are set side by side so that all of them can be seen and picked. */
export function apart<T extends { x: number; d: number }>(points: T[], gap = 0.95): { x: number; d: number }[] {
  const placed: { x: number; d: number }[] = [];
  for (const { x, d } of points) {
    let spot = { x, d };
    for (let i = 0; placed.some((p) => Math.hypot(p.x - spot.x, p.d - spot.d) < gap) && i < 90; i++) {
      // Rings of 6, 12, 18... places around the real one.
      const ring = i < 6 ? 1 : i < 18 ? 2 : i < 36 ? 3 : i < 60 ? 4 : 5, first = 3 * ring * (ring - 1);
      const angle = ((i - first) / (6 * ring)) * 2 * Math.PI;
      spot = { x: x + Math.cos(angle) * gap * ring, d: Math.max(0.3, d + Math.sin(angle) * gap * ring) };
    }
    placed.push(spot);
  }
  return placed;
}
