export type HexShot = { x: number; y: number; made: number; probability: number | null };
export type Hex = {
  key: string;
  x: number;
  y: number;
  count: number;
  made: number;
  /** Shots the model rates, and the baskets it expects from them. */
  rated: number;
  expected: number;
  /** Baskets of the rated shots only, to compare like with like. */
  ratedMade: number;
};

/** Shots grouped in a honeycomb of cells `r` feet from centre to corner. */
export function hexBins(shots: readonly HexShot[], r: number): Hex[] {
  if (!(r > 0)) throw new RangeError("Invalid hexagon size");
  const wide = Math.sqrt(3) * r, high = 1.5 * r, bins = new Map<string, Hex>();
  for (const s of shots) {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
    // Odd rows are half a cell to the right: the nearest centre is in one of the two rows around.
    const near = [Math.floor(s.y / high), Math.floor(s.y / high) + 1].map((row) => {
      const shift = row % 2 ? 0.5 : 0, col = Math.round(s.x / wide - shift);
      const x = (col + shift) * wide, y = row * high;
      return { key: `${col}:${row}`, x, y, away: (x - s.x) ** 2 + (y - s.y) ** 2 };
    });
    const { key, x, y } = near[0].away <= near[1].away ? near[0] : near[1];
    const bin = bins.get(key) ?? { key, x, y, count: 0, made: 0, rated: 0, expected: 0, ratedMade: 0 };
    bin.count++;
    bin.made += s.made;
    if (s.probability !== null) { bin.rated++; bin.expected += s.probability; bin.ratedMade += s.made; }
    bins.set(key, bin);
  }
  return [...bins.values()];
}

/** How far above or below the model a cell scores, from -1 to 1. A handful of shots says little, so it stays near 0. */
export const hexHeat = (hex: Hex) =>
  hex.rated ? Math.max(-1, Math.min(1, (hex.ratedMade - hex.expected) / (hex.rated + 6) / 0.12)) : 0;
