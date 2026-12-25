import { expect, test } from "vitest";
import { box, hang, plot, rank, type RoomPlayer, type Spot } from "./squad-room";

const squad: RoomPlayer[] = Array.from({ length: 32 }, (_, i) => ({
  id: i + 1, name: `Jugador ${i}`, number: i + 1, position: i < 4 ? "G" : i < 14 ? "D" : i < 23 ? "M" : i < 31 ? "F" : null,
  age: i === 7 ? null : 18 + ((i * 7) % 18) + 0.3, country: "España", minutes: i % 4 === 3 ? 0 : (i * 211) % 1500, matches: 0,
  stats: { goals: i % 5 === 0 ? i : 0, assists: 0 },
}));
/** A crowded line may squeeze its shirts by an eighth. */
const room = (width: number) => ({ w: box(width).w * 0.88, h: box(width).h });
const overlaps = (spots: Map<number, Spot>, width: number) => {
  const { w, h } = room(width), list = [...spots.values()];
  return list.flatMap((a, i) => list.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < Math.min(w * a.scale, w * b.scale) * 0.98 && Math.abs(a.y - b.y) < Math.min(h * a.scale, h * b.scale) * 0.98)).length;
};

test("in every arrangement each shirt has its own room, at any width", () => {
  for (const width of [330, 520, 760, 860, 1180]) for (const layout of [hang(squad, width), plot(squad, width), rank(squad, "goals", width), rank(squad, "minutes", width)]) {
    expect([...layout.spots.keys()].toSorted((a, b) => a - b)).toEqual(squad.map((p) => p.id));
    expect(overlaps(layout.spots, width)).toBe(0);
    const { w, h } = room(width);
    for (const { x, y, scale } of layout.spots.values()) {
      expect(x).toBeGreaterThanOrEqual((w * scale) / 2 - 1);
      expect(x).toBeLessThanOrEqual(width - (w * scale) / 2 + 1);
      expect(y).toBeGreaterThanOrEqual((h * scale) / 2 - 1);
      expect(y).toBeLessThanOrEqual(layout.height - (h * scale) / 2 + 1);
    }
  }
});

test("the dressing room goes by position, whoever plays most first", () => {
  const { rails, spots } = hang(squad, 1180);
  expect(rails.map((r) => r.label)).toEqual(["Porteros", "Defensas", "Centrocampistas", "Delanteros", "Sin posición"]);
  const [first] = squad.filter((p) => p.position === "D").toSorted((a, b) => b.minutes - a.minutes), defenders = squad.filter((p) => p.position === "D").map((p) => ({ id: p.id, ...spots.get(p.id)! }));
  expect(defenders.toSorted((a, b) => a.y - b.y || a.x - b.x)[0].id).toBe(first.id);
});

test("a line that nearly fits is squeezed into one row instead of leaving a shirt alone", () => {
  const twelve = squad.slice(0, 12).map((p) => ({ ...p, position: "D" }));
  const rows = (width: number) => new Set([...hang(twelve, width).spots.values()].map((s) => s.y)).size;
  expect(rows(12 * 84)).toBe(1);
  expect(rows(12 * 75)).toBe(1);
  expect(rows(12 * 72)).toBe(2);
});

test("the ranking lifts the first ones by what they have and leaves the rest on the bench", () => {
  const { bars, spots } = rank(squad, "goals", 760);
  expect(bars.map((b) => b.value)).toEqual([30, 25, 20, 15, 10, 5]);
  expect(spots.get(31)!.y).toBeLessThan(spots.get(26)!.y);
  expect(spots.get(2)!.scale).toBeLessThan(1);
});

test("the plot puts older players to the right and those who play more higher up", () => {
  const { dots } = plot(squad, 860), at = (id: number) => dots.get(id)!, [a, b] = [squad[1], squad[5]];
  expect(at(a.id).x < at(b.id).x).toBe(a.age! < b.age!);
  expect(at(a.id).y > at(b.id).y).toBe(a.minutes < b.minutes);
  // Whoever has no known age, or has not played, waits apart.
  expect(squad.filter((p) => !dots.has(p.id)).map((p) => p.id)).toEqual(squad.filter((p) => p.age === null || !p.minutes).map((p) => p.id));
});
