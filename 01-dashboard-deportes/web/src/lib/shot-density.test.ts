import { describe, expect, it } from "vitest";
import { hexBins, hexHeat } from "./shot-density";

const shot = (x: number, y: number, made = 0, probability: number | null = 0.5) => ({ x, y, made, probability });

describe("panal de tiros", () => {
  it("reparte cada tiro en la celda de centro más cercano, sin perder ninguno", () => {
    const shots = Array.from({ length: 400 }, (_, i) => shot(((i * 37) % 500) / 10 - 25, ((i * 53) % 470) / 10 - 5));
    const bins = hexBins(shots, 1.5);
    expect(bins.reduce((n, b) => n + b.count, 0)).toBe(400);
    for (const s of shots) expect(Math.min(...bins.map((b) => Math.hypot(b.x - s.x, b.y - s.y)))).toBeLessThanOrEqual(1.5 + 1e-9);
  });
  it("compara los aciertos con lo esperado solo en los tiros con estimación", () => {
    const [bin] = hexBins([shot(0, 0, 1), shot(0, 0, 1, null), shot(0, 0, 0)], 1.5);
    expect(bin).toMatchObject({ count: 3, made: 2, rated: 2, ratedMade: 1, expected: 1 });
    expect(hexHeat(bin)).toBe(0);
  });
  it("da más color cuanto más tiros respaldan la diferencia", () => {
    const heat = (n: number) => hexHeat(hexBins(Array.from({ length: n }, () => shot(0, 0, 1, 0.8)), 1.5)[0]);
    expect(heat(1)).toBeGreaterThan(0);
    expect(heat(20)).toBeGreaterThan(heat(1));
    expect(heat(500)).toBe(1);
  });
  it("rechaza una celda sin tamaño y omite coordenadas que faltan", () => {
    expect(() => hexBins([], 0)).toThrow(RangeError);
    expect(hexBins([shot(NaN, 2)], 1)).toEqual([]);
  });
});
