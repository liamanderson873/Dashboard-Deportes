import { expect, it } from "vitest";
import { decimal, fullSurname, share, shirtName, thousands } from "./es-format";

it("groups four-digit numbers and keeps the decimals asked for", () => {
  expect(thousands(4000)).toBe("4.000");
  expect(decimal(2.5)).toBe("2,50");
  expect(decimal(3, 1)).toBe("3,0");
});
it("never rounds a small share to 0 % or a large one to 100 %", () => {
  expect([0, 0.004, 0.5, 0.996, 1].map(share)).toEqual(["0 %", "<1 %", "50 %", ">99 %", "100 %"]);
});
it("uses the first name when the last word is Júnior", () => {
  expect(shirtName("Vinícius Júnior")).toBe("Vinícius");
  expect(shirtName("Lamine Yamal")).toBe("Yamal");
  expect(shirtName("Raphinha")).toBe("Raphinha");
});
it("keeps the particles of a surname for the back of the shirt", () => {
  expect(["Virgil van Dijk", "Micky van de Ven", "Robin Le Normand", "Alexis Mac Allister", "Iñigo Ruiz de Galarreta", "Jan Paul van Hecke"].map(fullSurname))
    .toEqual(["van Dijk", "van de Ven", "Le Normand", "Mac Allister", "Ruiz de Galarreta", "van Hecke"]);
  expect(["Anthony Gordon", "Raphinha", "Vinícius Júnior", "Jon De Orue Otamendi", "De Silva"].map(fullSurname)).toEqual(["Gordon", "Raphinha", "Vinícius", "Otamendi", "Silva"]);
});
