// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SectionNav } from "./SectionNav";
import { navigationDestinations } from "@/lib/navigation";
import { ScorersTable } from "./ScorersTable";
import { StandingsTable } from "./StandingsTable";
import { LineChart } from "./LineChart";
import { NbaPlayers, NbaPlayersTable } from "./NbaPlayers";
import type { NbaData } from "@/lib/nba";
import type { StandingRow } from "@/lib/standings";

// jsdom has no matchMedia; rows that move ask for it.
vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
afterEach(cleanup);

it("keeps the NBA ordering menu and shared URL aligned with a table header sort", async () => {
  const user = userEvent.setup();
  const data: NbaData = {
    season: 2026,
    seasons: [2026],
    teams: [],
    players: [],
    games: [],
    models: {},
    sources: [],
    shotCount: 0,
    playerGameCount: 0,
  };
  render(<NbaPlayers data={data} />);
  await user.click(screen.getByRole("button", { name: "Ordenar por AST" }));
  expect(
    (screen.getByRole("combobox", { name: "Ordenar por" }) as HTMLSelectElement)
      .value,
  ).toBe("ast");
  expect(new URLSearchParams(location.search).get("sort")).toBe("ast");
  await user.click(screen.getByRole("button", { name: "Ordenar por AST" }));
  expect(new URLSearchParams(location.search).get("dir")).toBe("asc");
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Ordenar por" }),
    "pts",
  );
  expect(new URLSearchParams(location.search).get("dir")).toBe("desc");
});

it("sorts NBA player metrics with missing values last and reverses the sort", async () => {
  const user = userEvent.setup();
  const players = [
    {
      id: 1,
      name: "Sin dato",
      teamId: 0,
      position: null,
      metrics: { pts: null },
    },
    { id: 2, name: "Veinte", teamId: 0, position: null, metrics: { pts: 20 } },
    { id: 3, name: "Diez", teamId: 0, position: null, metrics: { pts: 10 } },
  ];
  const data: NbaData = {
    season: 2026,
    seasons: [2026],
    teams: [],
    players,
    games: [],
    models: {},
    sources: [],
    shotCount: 0,
    playerGameCount: 0,
  };
  render(<NbaPlayersTable data={data} players={players} />);
  await user.click(screen.getByRole("button", { name: "Ordenar por PTS" }));
  expect(
    within(screen.getAllByRole("row")[1]).getByText("Veinte"),
  ).toBeTruthy();
  expect(
    within(screen.getAllByRole("row")[3]).getByText("Sin dato"),
  ).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Ordenar por PTS" }));
  expect(within(screen.getAllByRole("row")[1]).getByText("Diez")).toBeTruthy();
  expect(
    within(screen.getAllByRole("row")[3]).getByText("Sin dato"),
  ).toBeTruthy();
});

it.each(["jugadores", "seguimiento", "mi-once", "partidos"] as const)(
  "keeps scorers and comparison reachable from %s",
  (active) => {
    render(<SectionNav slug="pl" season={2025} active={active} />);
    const primary = within(
      screen.getByRole("navigation", { name: "Secciones" }),
    );
    expect(
      primary.getByRole("link", { name: "Estadísticas" }).getAttribute("href"),
    ).toBe("/pl/2025/estadisticas");
    // Secondary tools live in the Explorar menu, which lists every destination.
    expect(
      navigationDestinations("/pl/2025", false).find(
        (d) => d.label === "Comparar jugadores",
      )?.href,
    ).toBe("/pl/2025/jugadores?tab=comparar");
  },
);

it("finds a scorer without accents and resets without changing the original rank", async () => {
  const user = userEvent.setup();
  render(
    <ScorersTable
      slug="pd"
      season={2026}
      rows={[
        {
          rank: 1,
          playerId: 1,
          player: "Álvaro",
          goals: 9,
          assists: 1,
          penalties: null,
          playedMatches: 7,
          position: null,
          nationality: null,
          team: null,
        },
        {
          rank: 2,
          playerId: 2,
          player: "Pedro",
          goals: 7,
          assists: null,
          penalties: 0,
          playedMatches: 6,
          position: null,
          nationality: null,
          team: null,
        },
      ]}
    />,
  );
  await user.type(
    screen.getByRole("searchbox", { name: "Buscar goleador o equipo" }),
    "alvaro",
  );
  const table = within(screen.getByRole("table"));
  expect(table.getByText("Álvaro")).toBeTruthy();
  expect(table.queryByText("Pedro")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Restablecer tabla" }));
  expect(table.getByText("Pedro")).toBeTruthy();
});

it("orders football teams by attack while retaining their league position", async () => {
  const user = userEvent.setup();
  const rows: StandingRow[] = [
    {
      position: 1,
      teamId: 1,
      team: "Uno",
      shortName: "Uno",
      tla: null,
      crest: null,
      played: 5,
      won: 4,
      drawn: 0,
      lost: 1,
      goalsFor: 6,
      goalsAgainst: 1,
      goalDifference: 5,
      points: 12,
      form: [],
    },
    {
      position: 2,
      teamId: 2,
      team: "Dos",
      shortName: "Dos",
      tla: null,
      crest: null,
      played: 5,
      won: 3,
      drawn: 0,
      lost: 2,
      goalsFor: 10,
      goalsAgainst: 4,
      goalDifference: 6,
      points: 9,
      form: [],
    },
  ];
  render(<StandingsTable slug="pd" season={2026} rows={rows} />);
  await user.selectOptions(
    screen.getByLabelText("Ordenar equipos"),
    "goalsFor",
  );
  const first = screen.getAllByRole("row")[1];
  expect(within(first).getByRole("link", { name: "Dos" })).toBeTruthy();
  expect(within(first).getAllByRole("cell")[0].textContent).toContain("2");
});

it("isolates a season in the evolution chart and restores it from the legend", async () => {
  const user = userEvent.setup();
  const { container } = render(
    <LineChart
      series={[
        {
          id: "a",
          label: "2026/27",
          highlight: true,
          points: [
            { x: 1, y: 3 },
            { x: 2, y: 6 },
          ],
        },
        {
          id: "b",
          label: "2025/26",
          highlight: false,
          points: [
            { x: 1, y: 1 },
            { x: 2, y: 4 },
          ],
        },
      ]}
      ariaLabel="Evolución"
      xLabel="Partido"
      yLabel="Puntos"
    />,
  );
  await user.click(screen.getByRole("button", { name: /2025\/26/ }));
  expect(container.querySelector('[data-series="b"]')).toBeNull();
  expect(container.querySelector('[data-series="a"]')).toBeTruthy();
  await user.click(screen.getByRole("button", { name: /2025\/26/ }));
  expect(container.querySelector('[data-series="b"]')).toBeTruthy();
});

it("shows the summary of a club after a click anywhere on its row except the name", () => {
  const row = (teamId: number, team: string, points: number) => ({
    position: teamId, teamId, team, shortName: team, tla: null, crest: null, played: 1, won: 0, drawn: 0, lost: 1,
    goalsFor: 0, goalsAgainst: 1, goalDifference: -1, points, form: [], recent: [],
  });
  render(<StandingsTable slug="pd" season={2026} rows={[row(1, "Alfa", 3), row(2, "Beta", 1)]} />);
  const summary = document.getElementById("club-summary")!;
  const beta = screen.getByRole("link", { name: "Beta" });
  expect(summary.textContent).toContain("Alfa");
  fireEvent.click(beta);
  expect(summary.textContent).toContain("Alfa");
  fireEvent.click(beta.closest("[role=row]")!.querySelector("[role=cell]")!);
  expect(document.getElementById("club-summary")!.textContent).toContain("Beta");
  expect(screen.getByRole("button", { name: "1 puntos. Resumen de Beta" }).getAttribute("aria-pressed")).toBe("true");
});
