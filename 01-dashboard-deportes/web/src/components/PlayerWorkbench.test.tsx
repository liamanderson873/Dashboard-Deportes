// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
const show = (initial: Record<string, string>) => render(<PlayerWorkbench data={own} base="/pd/2026" today="2026-12-25" now="2026-12-25T10:00:00Z" initial={initial} />);
const cards = () => screen.queryAllByRole("button", { name: /Dar la vuelta al cromo de/ }).map((b) => b.getAttribute("aria-label")!.replace("Dar la vuelta al cromo de ", "")).sort();
const choose = (label: string | RegExp, option: string) => {
  const select = screen.getByLabelText(label) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((o) => o.text.startsWith(option))!.value } });
};

beforeEach(() => { Element.prototype.scrollIntoView ??= () => {}; window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never; });
afterEach(() => { cleanup(); });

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
