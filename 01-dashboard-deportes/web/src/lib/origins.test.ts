import { expect, it } from "vitest";
import { countryAt, countryName, landDots, originsOf } from "./origins";

const player = (id: number, nationality: string | null) => ({ id, name: `P${id}`, teamIds: [1], nationality });

it("groups players by country in Spanish, whatever name the provider uses", () => {
  const { list, unknown } = originsOf([player(1, "Spain"), player(2, "Côte d'Ivoire"), player(3, "Ivory Coast"), player(4, "USA"), player(5, null), player(6, "Atlantis")]);
  expect(list.map((o) => [o.name, o.players.length])).toEqual([["Costa de Marfil", 2], ["España", 1], ["Estados Unidos", 1]]);
  expect(unknown).toBe(2);
});

it("tells the four British teams apart", () => {
  expect(originsOf(["England", "Scotland", "Wales", "Northern Ireland"].map((n, i) => player(i, n))).list.map((o) => o.name).sort()).toEqual(["Escocia", "Gales", "Inglaterra", "Irlanda del Norte"]);
});

it("finds the country under a point, and nothing in the sea", () => {
  const madrid = countryAt(-3.7, 43.6);
  expect(countryName(madrid!)).toBe("España");
  expect(countryAt(-40, 40)).toBeNull();
  expect(landDots().filter((d) => d.country === madrid).length).toBeGreaterThan(50);
});
