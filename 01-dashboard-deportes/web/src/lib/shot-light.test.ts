import { describe, expect, it } from "vitest";
import { apart, pillarHeight } from "./shot-light";

describe("columnas de los tiros", () => {
  it("sube con el xG y da una altura mínima sin dato", () => {
    expect(pillarHeight(0.8)).toBeGreaterThan(pillarHeight(0.1));
    expect(pillarHeight(null)).toBeGreaterThan(0.35);
  });
  it("deja en su sitio los tiros sueltos", () => {
    expect(apart([{ x: 34, d: 11 }, { x: 40, d: 20 }])).toEqual([{ x: 34, d: 11 }, { x: 40, d: 20 }]);
  });
  it("separa los penaltis sin alejarlos ni montarlos", () => {
    const spots = apart(Array.from({ length: 9 }, () => ({ x: 34, d: 11 })));
    for (const [i, a] of spots.entries()) {
      expect(Math.hypot(a.x - 34, a.d - 11)).toBeLessThan(2);
      for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.d - b.d)).toBeGreaterThan(0.9);
    }
  });
});
