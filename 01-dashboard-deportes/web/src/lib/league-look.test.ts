import { describe, expect, it } from "vitest";
import { contrastRatio } from "./club-colors";
import { COMPETITIONS } from "./competitions";
import { LOOKS, lookOf } from "./league-look";

const saturation = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const top = Math.max(r, g, b), low = Math.min(r, g, b), light = (top + low) / 2;
  return top === low ? 0 : (top - low) / (1 - Math.abs(2 * light - 1));
};

describe("aspecto de cada liga", () => {
  it("todas las ligas tienen el suyo y ninguno se repite", () => {
    const looks = COMPETITIONS.map((c) => lookOf(c.slug));
    for (const key of ["word", "lit", "logo"] as const) expect(new Set(looks.map((l) => l[key])).size, key).toBe(COMPETITIONS.length);
  });
  it.each(COMPETITIONS.map((c) => c.slug))("%s: tiene su logo", (slug) => {
    expect(lookOf(slug).logo).toMatch(/^https:\/\/sports\.bzzoiro\.com\/img\/league\/\d+\/$/);
  });
  it.each(Object.entries(LOOKS))("%s: su color se reconoce sin gritar y el texto blanco se lee encima", (_, look) => {
    expect(look.lit).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrastRatio("#ffffff", look.lit)).toBeGreaterThanOrEqual(4.5);
    expect(saturation(look.lit)).toBeLessThan(0.66);
  });
});
