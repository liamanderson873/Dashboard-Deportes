export type DensityBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};
export function densityBins(
  points: ReadonlyArray<{ x: number; y: number }>,
  size: number,
  bounds: DensityBounds,
) {
  const { minX, maxX, minY, maxY } = bounds;
  if (
    !Number.isFinite(size) ||
    size <= 0 ||
    ![minX, maxX, minY, maxY].every(Number.isFinite) ||
    maxX <= minX ||
    maxY <= minY
  )
    throw new RangeError("Invalid density grid");
  const bins = new Map<
    string,
    { x: number; y: number; width: number; height: number; count: number }
  >();
  for (const p of points) {
    if (
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      p.x < minX ||
      p.x > maxX ||
      p.y < minY ||
      p.y > maxY
    )
      continue;
    const col = Math.min(
        Math.ceil((maxX - minX) / size) - 1,
        Math.floor((p.x - minX) / size),
      ),
      row = Math.min(
        Math.ceil((maxY - minY) / size) - 1,
        Math.floor((p.y - minY) / size),
      ),
      key = `${col}:${row}`;
    const x = minX + col * size,
      y = minY + row * size;
    const bin = bins.get(key) ?? {
      x,
      y,
      width: Math.min(size, maxX - x),
      height: Math.min(size, maxY - y),
      count: 0,
    };
    bin.count++;
    bins.set(key, bin);
  }
  return [...bins.values()];
}
