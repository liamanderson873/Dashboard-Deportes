import { describe, expect, it } from "vitest";
import { alikeColours, closest, orbit, thread } from "./alike";

const trait = (metric: "goals" | "shots" | "tackles", ownPlace: number, peerPlace: number) => ({ metric, own: 1, peer: 1, ownPlace, peerPlace });

describe("jugadores similares en imagen", () => {
  it("aleja más a quien menos se parece", () => {
    const far = orbit([90, 70, 60]).map((p) => Math.hypot(p.x, p.y));
    expect(far[2]).toBeCloseTo(1);
    expect(far[1]).toBeLessThan(far[2]);
    expect(far[0]).toBeLessThan(far[1]);
  });
  it("no se rompe si todos son idénticos", () => {
    for (const p of orbit([100, 100])) expect(Number.isFinite(p.x + p.y)).toBe(true);
  });
  it("cuenta en qué coinciden y qué los separa", () => {
    const { alike, apart } = closest([trait("goals", 90, 40), trait("shots", 80, 82), trait("tackles", 20, 30)]);
    expect(alike.map((t) => t.metric)).toEqual(["shots", "tackles"]);
    expect(apart?.metric).toBe("goals");
    expect(closest([trait("shots", 80, 82)]).apart).toBeNull();
  });
  it("une todos los puntos, también al volver", () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 20 }, { x: 5, y: 40 }];
    expect(thread(points)).toMatch(/^M0\.0 0\.0C.*5\.0 40\.0$/);
    expect(thread(points, true)).toMatch(/^L5\.0 40\.0C.*0\.0 0\.0$/);
  });
  it("avisa de colores que se confunden", () => {
    expect(alikeColours("#a50044", "#aa0a40")).toBe(true);
    expect(alikeColours("#a50044", "#1d4f9c")).toBe(false);
  });
});
