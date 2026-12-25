// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { SectionNav } from "./SectionNav";

const url = vi.hoisted(() => ({ path: "", search: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => url.path, useSearchParams: () => new URLSearchParams(url.search) }));
beforeEach(() => { url.path = "/pd/2026/mi-once"; url.search = ""; });
afterEach(cleanup);

const rail = () => within(screen.getByRole("navigation", { name: "Secciones" }));
const current = () => rail().getAllByRole("link").filter((a) => a.getAttribute("aria-current")).map((a) => [a.textContent, a.getAttribute("aria-current")]);

it("enseña las seis secciones con lo que cuelga de cada una", () => {
  render(<SectionNav slug="pd" season={2026} active="mi-once" />);
  const names = rail().getAllByRole("link").map((a) => a.textContent);
  expect(names.filter((n) => ["Liga", "Partidos", "Estadísticas", "Jugadores", "Laboratorio", "Mi espacio"].includes(n!))).toHaveLength(6);
  expect(rail().getByRole("link", { name: "Comparar equipos" }).getAttribute("href")).toBe("/pd/2026/comparar");
  expect(rail().getByRole("link", { name: "Mi once" }).getAttribute("href")).toBe("/pd/2026/mi-once");
});
it("marca la sección y, dentro, la página en la que estás", () => {
  render(<SectionNav slug="pd" season={2026} active="mi-once" />);
  expect(current()).toEqual([["Mi espacio", "location"], ["Mi once", "page"]]);
});
it("distingue las vistas de una misma página por su dirección", () => {
  url.path = "/pd/2026/jugadores"; url.search = "vista=album&min=180";
  render(<SectionNav slug="pd" season={2026} active="jugadores" />);
  expect(current()).toEqual([["Jugadores", "location"], ["Álbum de cromos", "page"]]);
});
it("en pantallas estrechas lleva lo de la sección en una fila propia", () => {
  render(<SectionNav slug="pd" season={2026} active="mi-once" />);
  const row = within(screen.getByRole("navigation", { name: "Mi espacio" }));
  expect(row.getAllByRole("link").map((a) => a.textContent)).toEqual(["Seguimiento", "Mi once"]);
});
