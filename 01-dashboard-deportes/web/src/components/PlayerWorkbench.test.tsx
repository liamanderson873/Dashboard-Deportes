// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forExplorer } from "@/lib/player-payload";
import type { Player, PlayerData } from "@/lib/player-analytics";
import { PlayerWorkbench } from "./PlayerWorkbench";

const player = (id: number, name: string, team: number, position: string, nationality: string | null, birth: string): Player => ({ id, name, position, nationality, birth, teamIds: [team] });
const league = (teams: PlayerData["teams"], players: Player[]): PlayerData => forExplorer({
  ready: true, imported: null, matches: [], teams, players,
  appearances: players.flatMap((p) => [1, 2, 3].map((game) => ({ matchId: game, playerId: p.id, teamId: p.teamIds[0], date: `2026-11-0${game}`, minutes: 90, metrics: { goals: p.id % 4 } }))),
});
const own = league([{ id: 10, name: "FC Barcelona", localId: 81 }, { id: 11, name: "Real Betis", localId: 90 }], [
  player(1, "Lamine Yamal", 10, "F", "Spain", "2007-07-13"),
  player(2, "Raphinha", 10, "F", "Brazil", "1996-12-14"),
  player(3, "Antony", 11, "F", "Brazil", "2000-02-24"),
  player(5, "Pau López", 11, "G", "Spain", "1994-12-13"),
]);
const premier = league([{ id: 20, name: "Manchester City", localId: 65 }], [player(7, "Erling Haaland", 20, "F", "Norway", "2000-07-21")]);
const show = (initial: Record<string, string>) => render(<PlayerWorkbench data={own} base="/pd/2026" today="2026-12-25" now="2026-12-25T10:00:00Z" initial={initial} />);
const cards = () => screen.queryAllByRole("button", { name: /Dar la vuelta al cromo de/ }).map((b) => b.getAttribute("aria-label")!.replace("Dar la vuelta al cromo de ", "")).sort();
const choose = (label: string | RegExp, option: string) => {
  const select = screen.getByLabelText(label) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((o) => o.text.startsWith(option))!.value } });
};

beforeEach(() => { Element.prototype.scrollIntoView ??= () => {}; window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("the album", () => {
  it("filters by club, country and position, and combines them", async () => {
    show({ vista: "album" });
    expect(cards()).toEqual(["Antony", "Lamine Yamal", "Pau López", "Raphinha"]);
    choose("País", "Brasil");
    await waitFor(() => expect(cards()).toEqual(["Antony", "Raphinha"]));
    choose("Equipo", "FC Barcelona");
    await waitFor(() => expect(cards()).toEqual(["Raphinha"]));
    expect(location.search).toContain("pais=Brazil");
    fireEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));
    await waitFor(() => expect(cards()).toHaveLength(4));
    choose("Posición", "Portería");
    await waitFor(() => expect(cards()).toEqual(["Pau López"]));
  });

  it("offers only the countries that the other filters leave, with how many there are", () => {
    show({ vista: "album", team: "11" });
    expect(within(screen.getByLabelText("País")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Todos", "Brasil (1)", "España (1)"]);
    expect(within(screen.getByLabelText("Posición")).getAllByRole("option").map((o) => o.textContent)).toEqual(["Todos", "Portería (1)", "Defensa (0)", "Centro del campo (0)", "Ataque (1)"]);
    expect(screen.getByText(/jugadores de 4, con 180 minutos o más/).textContent).toMatch(/^2 /);
  });
});

describe("comparing players", () => {
  const answer = (body: unknown, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 503, json: async () => body }));

  it("asks for another league only when it is chosen, and compares with its players", async () => {
    const fetch = answer(premier);
    vi.stubGlobal("fetch", fetch);
    show({ tab: "comparar", a: "1" });
    expect(fetch).not.toHaveBeenCalled();
    choose("Liga del segundo jugador", "Premier League");
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/jugadores/pl/2026", expect.anything()));
    const field = await screen.findByLabelText("Segundo jugador");
    await waitFor(() => expect(field).toHaveProperty("disabled", false));
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "haal" } });
    fireEvent.click(screen.getByRole("option", { name: /Erling Haaland/ }));
    const table = await screen.findByRole("table");
    expect(within(table).getByRole("link", { name: "Lamine Yamal" }).getAttribute("href")).toBe("/pd/2026/jugador/1");
    expect(within(table).getByRole("link", { name: "Erling Haaland" }).getAttribute("href")).toBe("/pl/2026/jugador/7");
    expect(table.textContent).toContain("Manchester City, Premier League");
    expect(screen.getByText(/LaLiga y Premier League/)).toBeTruthy();
    expect(location.search).toContain("lb=pl");
  });

  it("opens a comparison between leagues from its address", async () => {
    vi.stubGlobal("fetch", answer(premier));
    show({ tab: "comparar", a: "1", b: "7", lb: "pl" });
    expect((await screen.findByRole("table")).textContent).toContain("Erling Haaland");
  });

  it("forgets the player when the league changes and says when the players do not arrive", async () => {
    vi.stubGlobal("fetch", answer({}, false));
    show({ tab: "comparar", a: "1", b: "2" });
    expect(screen.getByRole("table")).toBeTruthy();
    choose("Liga del segundo jugador", "Serie A");
    expect(screen.queryByRole("table")).toBeNull();
    expect((await screen.findByRole("alert")).textContent).toContain("Serie A");
  });

  it("finds a player by the club", () => {
    show({ tab: "comparar" });
    const field = screen.getByLabelText("Primer jugador");
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "betis" } });
    expect(screen.getAllByRole("option").filter((o) => o.closest("[role=listbox]")).map((o) => o.textContent)).toEqual([expect.stringContaining("Antony"), expect.stringContaining("Pau López")]);
  });
});
