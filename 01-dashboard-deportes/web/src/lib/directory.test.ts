import { expect, it } from "vitest";
import { findNames, type Listed } from "./directory";

const one = (over: Partial<Listed>): Listed => ({ kind: "player", name: "X", also: "", detail: "", href: `/${over.name}`, sport: "football", team: null, weight: 0, ...over });
const list = [
  one({ name: "Martin Ødegaard", weight: 900 }),
  one({ name: "Pedri", weight: 1200 }),
  one({ name: "João Pedro", weight: 1500 }),
  one({ name: "Pedro Neto", weight: 300 }),
  one({ kind: "team", name: "FC Barcelona", also: "Barça FCB" }),
  one({ name: "Estebano Barcelo", weight: 5000 }),
];
const names = (text: string, limit?: number) => findNames(list, text, limit).map((x) => x.name);

it("no distingue acentos ni letras de otros alfabetos", () => {
  expect(names("odegaard")).toEqual(["Martin Ødegaard"]);
  expect(names("ØDEGAARD")).toEqual(["Martin Ødegaard"]);
  expect(names("joao")).toEqual(["João Pedro"]);
});
it("los equipos van primero, también por su nombre corto", () => {
  expect(names("barc")).toEqual(["FC Barcelona", "Estebano Barcelo"]);
  expect(names("barça")).toEqual(["FC Barcelona"]);
});
it("entre jugadores manda empezar por lo escrito y después quién ha jugado más", () => {
  expect(names("ped")).toEqual(["João Pedro", "Pedri", "Pedro Neto"]);
  expect(names("edr")).toEqual(["João Pedro", "Pedri", "Pedro Neto"]);
  expect(names("ped", 2)).toHaveLength(2);
});
it("encuentra nombre y apellido en cualquier orden y no busca con una sola letra", () => {
  expect(names("neto pedro")).toEqual(["Pedro Neto"]);
  expect(names("p")).toEqual([]);
  expect(names("   ")).toEqual([]);
});
