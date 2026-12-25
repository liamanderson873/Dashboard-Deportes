import { describe, expect, it } from "vitest";
import { areaOf, areaPlaces, FOOTBALL_AREAS, navigationContext, navigationGroups, NBA_AREAS } from "./navigation";

const all = (base: string, nba: boolean) => navigationGroups(base, nba).flatMap((group) => group.items);

describe("navigation context", () => {
  it("keeps the sport, competition and season on deep pages", () => {
    expect(navigationContext("/nba/2025/jugador/201939", true)).toBe("/nba/2025");
    expect(navigationContext("/pl/2024/equipo/57", false)).toBe("/pl/2024");
    expect(navigationContext("/acerca", false)).toBe("/pd/2026");
  });
});

describe("sección de cada página", () => {
  it.each([
    ["/pd/2026", "liga"], ["/pd/2026/equipo/81", "liga"], ["/pd/2026/comparar", "liga"], ["/pd/2026/resultados", "partidos"], ["/pd/2026/partido/9", "partidos"],
    ["/pd/2026/jugador/9", "jugadores"], ["/pd/2026/mi-once", "seguimiento"], ["/pd/2026/modelos", "modelos"], ["/acerca", "liga"], ["/", "liga"],
  ])("%s está en %s", (path, area) => expect(areaOf(FOOTBALL_AREAS, path)).toBe(area));
  it("y en la NBA", () => expect(areaOf(NBA_AREAS, "/nba/2026/quinteto")).toBe("seguimiento"));
});

describe("mapa del sitio", () => {
  it("lleva a todas las herramientas sin salir de la temporada", () => {
    const href = (nba: boolean, base: string, label: string) => all(base, nba).find((item) => item.label === label)?.href;
    expect(href(true, "/nba/2025", "Mapa de jugadores")).toBe("/nba/2025/jugadores?tab=chart");
    expect(href(false, "/pl/2024", "Comparar jugadores")).toBe("/pl/2024/jugadores?tab=comparar");
    expect(href(false, "/pl/2024", "Quién ha ganado a quién")).toBe("/pl/2024/partidos#duelos");
    expect(href(false, "/pl/2024", "La carrera de la temporada")).toBe("/pl/2024#carrera");
  });
  it.each([["fútbol", false], ["NBA", true]] as const)("%s: no repite destinos y agrupa por sección", (_, nba) => {
    const base = nba ? "/nba/2026" : "/pd/2026", hrefs = all(base, nba).map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(navigationGroups(base, nba).map((group) => group.label)).toEqual([...(nba ? NBA_AREAS : FOOTBALL_AREAS).map((area) => area.label), "Marcador"]);
  });
  it("el menú lateral enseña las páginas que cuelgan de cada sección, no sus partes", () => {
    const places = (id: string) => areaPlaces(FOOTBALL_AREAS.find((area) => area.id === id)!, "/pd/2026");
    expect(places("liga")).toEqual([{ label: "Comparar equipos", href: "/pd/2026/comparar" }]);
    expect(places("partidos")).toEqual([{ label: "Por jornada", href: "/pd/2026/resultados" }]);
    expect(places("estadisticas")).toEqual([]);
  });
});
