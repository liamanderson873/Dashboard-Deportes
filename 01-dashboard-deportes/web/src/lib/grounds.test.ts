import { expect, test } from "vitest";
import { groundOf, groundOn } from "./grounds";

test("the ground is the one of this season, not the one the provider remembers", () => {
  expect(groundOf(62)).toEqual({ name: "Hill Dickinson Stadium", city: "Liverpool", founded: 1878 });
  expect(groundOf(524)?.founded).toBe(1970);
  expect(groundOf(2)?.name).toBe("SNP Arena");
});

test("Rayo received its first three rivals in Leganés", () => {
  expect(groundOn(87, "2026-09-15T19:00:00.000Z")).toMatchObject({ name: "Ontime Butarque", city: "Leganés" });
  expect(groundOn(87, "2026-10-24T14:15:00.000Z")?.name).toBe("Estadio de Vallecas");
  // Leganés itself does not move.
  expect(groundOn(745, "2026-09-15T19:00:00.000Z")?.name).toBe("Ontime Butarque");
});

test("a club nobody has checked has no ground", () => {
  expect(groundOf(999999)).toBeNull();
  expect(groundOn(999999, "2026-09-15")).toBeNull();
});
