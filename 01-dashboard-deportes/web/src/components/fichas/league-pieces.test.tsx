// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PlayerData } from "@/lib/player-analytics";
import type { StandingRow } from "@/lib/standings";
import type { TeamObservation } from "@/lib/statistics";
import { teamSheet } from "@/lib/team-sheet";
import { Cross } from "./Cross";
import { TeamSheet } from "./TeamSheet";

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia;
});
afterEach(cleanup);

const teams = [1, 2, 3, 4].map((id) => ({ id, name: `Club ${id}`, localId: null }));
// Four clubs play each other once: shots, fouls and xG grow with the number of the club.
const observations = [[1, 2], [3, 4], [1, 3], [2, 4], [1, 4], [2, 3]].flatMap(([home, away], matchId) => [home, away].map((teamId): TeamObservation => ({
  teamId, matchId, home: teamId === home, origin: "provider", againstOrigin: "provider",
  metrics: { shots: teamId * 4, fouls: teamId * 2, xg: teamId, xga: teamId === home ? away : home, possession: 40 + teamId * 5, boxTouches: 30 - teamId },
})));

it("la ficha de estadísticas dice cifra y puesto, cambia de aspecto y enfrenta con el rival elegido", async () => {
  const user = userEvent.setup();
  render(<TeamSheet sheet={teamSheet(teams, observations, 4)!} me={4} names={{ 1: "Uno", 2: "Dos", 3: "Tres", 4: "Cuatro" }} matches={[{ id: 3, label: "Jornada 2, fuera", score: "1–0", tone: "win", href: "/x" }]} />);
  expect(screen.getByRole("button", { name: /^Tiros: 16, 1\.º de 4/ })).toBeTruthy();
  // The matches follow the order they were played in, and the one with a page takes you there.
  expect(screen.getByRole("link", { name: /Jornada 2, fuera: 4 por 2 de Dos/ }).getAttribute("href")).toBe("/x");
  await user.click(within(screen.getByRole("group", { name: "Aspecto del juego" })).getByRole("button", { name: "Disciplina" }));
  // Fewer fouls is better: the one with most is the last.
  expect(screen.getByRole("button", { name: /^Faltas cometidas: 8, 4\.º de 4\. El primero, Uno, 2/ })).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Comparar con"), "Dos");
  expect(within(screen.getByRole("button", { name: /^Faltas cometidas/ })).getByText("4")).toBeTruthy();
});

it("el cruce cambia con los ejes y pone primero a quien destaca en las dos", async () => {
  const user = userEvent.setup(), data = { ready: true, players: [], teams, appearances: [], matches: [], imported: null } as PlayerData;
  const standings = teams.map((t) => ({ teamId: t.id, team: t.name, points: 0, won: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, played: 3 }) as StandingRow);
  render(<Cross data={data} standings={standings} observations={observations} shorts={{}} league="Liga de prueba" />);
  await user.selectOptions(screen.getByLabelText("De lado a lado"), "shots");
  await user.selectOptions(screen.getByLabelText("De abajo arriba"), "fouls");
  const chart = () => screen.getByRole("img", { name: /en Liga de prueba/ }).getAttribute("aria-label");
  expect(chart()).toMatch(/^Tiros y faltas cometidas/);
  expect(screen.getByText(/a más tiros, más faltas cometidas/)).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("De abajo arriba"), "xg");
  expect(chart()).toMatch(/Destacan en las dos: Club 4, 16 y 4/);
  await user.click(screen.getByRole("button", { name: "Girar" }));
  expect(chart()).toMatch(/^xG a favor y tiros/);
});
