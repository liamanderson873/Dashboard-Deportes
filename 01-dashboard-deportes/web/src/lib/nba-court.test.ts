import { describe, expect, it } from "vitest";
import { chanceFrom, courtAreas, courtShots, hexagons, isThree, pointsPerShot } from "./nba-court";
import { decodeCloud, encodeCloud } from "./shot-cloud";

const shot = (x: number, y: number, made: boolean) => ({ x, y, made });

describe("NBA court", () => {
  it("knows the corner three is closer than the arc", () => {
    expect([isThree(22, 0), isThree(21.9, 0), isThree(0, 23.7), isThree(0, 23.75), isThree(22, 9)]).toEqual([true, false, false, true, true]);
  });
  it("reads feet back from the season file", () => {
    const [made, missed] = courtShots(decodeCloud(encodeCloud([{ x: 0, d: 25 * 0.3048, hit: false }, { x: 3.048, d: 0, hit: true }])));
    expect(made.made).toBe(true);
    expect(made.x).toBeCloseTo(10, 0);
    expect(missed.y).toBeCloseTo(25, 0);
  });
  it("keeps every close shot in one cell and drops thin cells", () => {
    const cells = hexagons([...Array(8)].map((_, i) => shot(0.1, 0.1, i < 4)).concat(shot(20, 20, true)));
    expect(cells).toEqual([{ x: 0, y: 0, shots: 8, made: 4, points: 8 }]);
  });
  it("never mixes twos and threes near the line", () => {
    const shots = [shot(0, 23, true), shot(0, 24, false), shot(0, 24.5, false)];
    expect(chanceFrom(shots, 0, 24)).toEqual({ shots: 2, chance: 0, value: 3 });
    expect(chanceFrom(shots, 0, 23)).toEqual({ shots: 1, chance: 1, value: 2 });
    expect(chanceFrom([], 0, 0).chance).toBe(0);
  });
  it("adds up points by area", () => {
    const shots = [shot(0, 1, true), shot(0, 25, true), shot(0, 12, false)];
    expect(courtAreas(shots).map((a) => a.perShot)).toEqual([2, 3, 0]);
    expect(pointsPerShot(shots)).toBeCloseTo(5 / 3);
    expect(pointsPerShot([])).toBe(0);
  });
});
