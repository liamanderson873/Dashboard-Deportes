import { describe, expect, it } from "vitest";
import { contrastRatio } from "./club-colors";
import { footballZoneFor, footballZones } from "./football-zones";

describe("verified football table zones", () => {
  it("separates the Ligue 1 Champions places from the qualifying place", () => {
    expect(footballZoneFor(3, 18, "fl1", 2026)?.key).toBe("cl");
    expect(footballZoneFor(4, 18, "fl1", 2026)?.key).toBe("clq");
    expect(footballZoneFor(5, 18, "fl1", 2026)?.key).toBe("el");
    expect(footballZoneFor(6, 18, "fl1", 2026)?.key).toBe("uecl");
    expect(footballZoneFor(7, 18, "fl1", 2026)).toBeNull();
  });

  it("distinguishes German relegation playoff and direct relegation", () => {
    expect(footballZoneFor(15, 18, "bl1", 2026)).toBeNull();
    expect(footballZoneFor(16, 18, "bl1", 2026)?.key).toBe("relq");
    expect(footballZoneFor(17, 18, "bl1", 2026)?.key).toBe("rel");
    expect(footballZoneFor(18, 18, "bl1", 2026)?.key).toBe("rel");
  });

  it("marks Segunda's two direct promotions, four playoff places and four relegations", () => {
    expect([1, 2].map(position => footballZoneFor(position, 22, "sd", 2026)?.key)).toEqual(["promo", "promo"]);
    expect([3, 4, 5, 6].map(position => footballZoneFor(position, 22, "sd", 2026)?.key)).toEqual(Array(4).fill("playoff"));
    expect(footballZoneFor(18, 22, "sd", 2026)).toBeNull();
    expect([19, 20, 21, 22].map(position => footballZoneFor(position, 22, "sd", 2026)?.key)).toEqual(Array(4).fill("rel"));
  });

  it("uses LaLiga's published bands without importing last season's additional UEFA place", () => {
    expect(footballZoneFor(4, 20, "pd", 2026)?.key).toBe("cl");
    expect(footballZoneFor(5, 20, "pd", 2026)?.key).toBe("el");
    expect(footballZoneFor(6, 20, "pd", 2026)?.key).toBe("uecl");
    expect(footballZoneFor(7, 20, "pd", 2026)).toBeNull();
  });

  it("does not invent a Premier League Conference place that depends on the cups", () => {
    expect(footballZones("PL", 2026, 20).some(zone => zone.key === "uecl")).toBe(false);
    expect(footballZoneFor(6, 20, "pl", 2026)).toBeNull();
  });

  it("leaves historical, partial, unknown and invalid positions neutral", () => {
    expect(footballZones("pd", 2025, 20)).toEqual([]);
    expect(footballZones("pd", 2026, 18)).toEqual([]);
    expect(footballZones("unknown", 2026, 20)).toEqual([]);
    for (const position of [0, -1, 20.5, 21, NaN, Infinity]) {
      expect(footballZoneFor(position, 20, "pd", 2026)).toBeNull();
    }
  });

  it("keeps every zone's text colour readable on white and ranges disjoint", () => {
    for (const [slug, total] of [["pd", 20], ["pl", 20], ["sa", 20], ["bl1", 18], ["fl1", 18], ["sd", 22]] as const) {
      const positions = new Set<number>();
      for (const zone of footballZones(slug, 2026, total)) {
        expect(contrastRatio(zone.color, "#ffffff"), zone.label).toBeGreaterThanOrEqual(4.5);
        for (let position = zone.from; position <= zone.to; position++) {
          expect(positions.has(position)).toBe(false);
          positions.add(position);
        }
      }
    }
  });
});
