// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { forExplorer } from "@/lib/player-payload";
import type { Appearance, Player, PlayerData } from "@/lib/player-analytics";
import { CompareFigures, CompareStage, PlayerCompare } from "./PlayerCompare";

const player = (id: number, name: string, team: number, position: string): Player => ({ id, name, position, nationality: "Spain", birth: "2000-01-01", teamIds: [team] });
/** Six matches each, with the same figures in every one. */
const league = (teams: PlayerData["teams"], players: [Player, Appearance["metrics"]][], numbers: Record<number, number>): PlayerData => ({
  ...forExplorer({
    ready: true, imported: null, matches: [], teams, players: players.map(([p]) => p),
    appearances: players.flatMap(([p, metrics]) => [1, 2, 3, 4, 5, 6].map((game) => ({ matchId: game, playerId: p.id, teamId: p.teamIds[0], date: `2026-11-0${game}`, minutes: 90, metrics }))),
  }),
  numbers,
});
const own = league([{ id: 10, name: "FC Barcelona", localId: 81 }, { id: 11, name: "Real Betis", localId: 90 }], [
  [player(1, "Lamine Yamal", 10, "F"), { goals: 1, assists: 2, fouls: 1 }],
  [player(2, "Raphinha", 10, "F"), { goals: 3, assists: 1, fouls: 2 }],
  [player(3, "Antony", 11, "F"), { goals: 2, assists: 0, fouls: 2 }],
  [player(5, "Pau López", 11, "G"), { goals: 0, saves: 4 }],
  [player(6, "Joan García", 10, "G"), { goals: 0, saves: 3 }],
], { 1: 10, 2: 11 });
const premier = league([{ id: 20, name: "Manchester City", localId: 65 }], [[player(7, "Erling Haaland", 20, "F"), { goals: 2 }]], { 7: 9 });
const show = (initial: Record<string, string> = {}) => render(
  <PlayerCompare data={own} base="/pd/2026" today="2026-12-25" initial={initial}><CompareStage title="Comparar jugadores" subtitle="LaLiga" season={null} /><CompareFigures /></PlayerCompare>,
);
const chosen = () => ["Primer jugador", "Segundo jugador"].map((label) => (screen.getByRole("combobox", { name: label }) as HTMLInputElement).value);
const choose = (label: string, option: string) => {
  const select = screen.getByLabelText(label) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((o) => o.text.startsWith(option))!.value } });
};
const rowOf = (name: string) => within(screen.getByRole("table")).getByRole("rowheader", { name }).closest("tr")!;
const answer = (body: unknown, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 503, json: async () => body }));

beforeEach(() => { Element.prototype.scrollIntoView ??= () => {}; window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("opens with the two first scorers of the league already compared", () => {
  show();
  expect(chosen()).toEqual(["Raphinha", "Antony"]);
  expect(screen.getByRole("table")).toBeTruthy();
  expect(location.search).toContain("a=2&b=3");
});

it("marks who is ahead in each statistic, with fewer fouls being better, and counts them", () => {
  show({ a: "1", b: "2" });
  const behind = (name: string) => [...rowOf(name).querySelectorAll("td")].map((td) => td.hasAttribute("data-behind"));
  expect(behind("Goles")).toEqual([true, false]);
  expect(behind("Asistencias")).toEqual([false, true]);
  // The same minutes, and nobody behind.
  expect(behind("Minutos")).toEqual([false, false]);
  expect(within(screen.getByRole("table")).getByText("Lamine Yamal, 1. Raphinha, 1.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Disciplina/ }));
  expect(behind("Faltas cometidas")).toEqual([false, true]);
});

it("suggests players of the position of the other one, and choosing one completes the comparison", () => {
  show({ a: "5" });
  const side = screen.getByRole("group", { name: "Segundo jugador" });
  expect(within(side).getByText("Con más paradas")).toBeTruthy();
  fireEvent.click(within(side).getByRole("button", { name: /Joan García/ }));
  expect(rowOf("Paradas").textContent).toContain("24");
  expect(screen.getByRole("button", { name: /Portería/ }).getAttribute("aria-pressed")).toBe("true");
});

it("changes both at once from the pairs of the league", () => {
  show({ a: "5" });
  fireEvent.click(screen.getByRole("button", { name: /^Asistencias/ }));
  expect(chosen()).toEqual(["Lamine Yamal", "Raphinha"]);
  expect(screen.getByRole("button", { name: /^Asistencias/ }).getAttribute("aria-pressed")).toBe("true");
});

it("shows the figures the pair is chosen for", () => {
  show({ a: "1", b: "2" });
  fireEvent.click(screen.getByRole("button", { name: /^Disciplina/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Paradas/ }));
  expect(chosen()).toEqual(["Pau López", "Joan García"]);
  expect(screen.getByRole("button", { name: /^Portería/ }).getAttribute("aria-pressed")).toBe("true");
});

it("does not draw a shared profile for a keeper and an outfield player", () => {
  show({ a: "5", b: "1" });
  expect(screen.getByText(/no hay perfil común/)).toBeTruthy();
  expect(screen.queryByRole("img", { name: /Remates/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Portería/ })).toBeTruthy();
});

it("asks for another league only when it is chosen, and compares with its players", async () => {
  const fetch = answer(premier);
  vi.stubGlobal("fetch", fetch);
  show({ a: "1" });
  expect(fetch).not.toHaveBeenCalled();
  choose("Liga del segundo jugador", "Premier League");
  await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/jugadores/pl/2026", expect.anything()));
  const field = await screen.findByRole("combobox", { name: "Segundo jugador" });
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
  show({ a: "1", b: "7", lb: "pl" });
  expect((await screen.findByRole("table")).textContent).toContain("Erling Haaland");
});

it("forgets the player when the league changes and says when the players do not arrive", async () => {
  vi.stubGlobal("fetch", answer({}, false));
  show({ a: "1", b: "2" });
  expect(screen.getByRole("table")).toBeTruthy();
  choose("Liga del segundo jugador", "Serie A");
  expect(screen.queryByRole("table")).toBeNull();
  expect((await screen.findByRole("alert")).textContent).toContain("Serie A");
});

it("finds a player by the club", () => {
  show();
  const field = screen.getByRole("combobox", { name: "Primer jugador" });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: "betis" } });
  expect(screen.getAllByRole("option").filter((o) => o.closest("[role=listbox]")).map((o) => o.textContent)).toEqual([expect.stringContaining("Antony"), expect.stringContaining("Pau López")]);
});
