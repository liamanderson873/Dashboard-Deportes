import { expect, it } from "vitest";
import { playerLine } from "./players-es";

it("says role, age and country, and skips what is not known", () => {
  expect(playerLine({ position: "F", birth: "2001-02-24", nationality: "England" }, "2026-12-25")).toBe("Delantero, 25 años, Inglaterra");
  expect(playerLine({ position: "G", birth: null, nationality: null }, "2026-12-25")).toBe("Portero");
  expect(playerLine({ position: null, birth: "2001-02-24", nationality: null }, "2026-12-25")).toBe("25 años");
});
