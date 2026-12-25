/**
 * Vertical positions for the labels at the end of each line: keeps the wanted
 * order and at least `gap` between neighbours, inside [min, max].
 */
export function spreadLabels(
  items: { id: string; y: number }[],
  gap: number,
  min: number,
  max: number,
): Map<string, number> {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  const ys = sorted.map((i) => Math.min(max, Math.max(min, i.y)));
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
  // If the pushes overflowed the bottom, shift the tail back up.
  for (let i = ys.length - 1; i >= 0; i--) {
    const limit = i === ys.length - 1 ? max : ys[i + 1] - gap;
    ys[i] = Math.min(ys[i], limit);
  }
  return new Map(sorted.map((it, i) => [it.id, ys[i]]));
}
