// @vitest-environment jsdom
import { afterEach, beforeAll, it, expect } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScenarioComparison } from "./ScenarioComparison";
import type { SimRow } from "@/lib/nba-simulator";
import { NbaShotMap } from "./NbaShotMap";
import { NbaTrends } from "./NbaTrends";
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
});
afterEach(cleanup);
it("selects a game from the trend and keeps the game identity across metric changes", async () => {
  const user = userEvent.setup();
  render(
    <NbaTrends
      season={2026}
      kind="player"
      lines={[
        {
          gameId: "0022600001",
          date: "2026-11-01",
          metrics: { pts: 20, reb: 5 },
        },
        {
          gameId: "0022600002",
          date: "2026-11-02",
          metrics: { pts: 30, reb: null },
        },
      ]}
    />,
  );
  await user.selectOptions(screen.getByLabelText("Vista del gráfico"), "line");
  expect((screen.getByLabelText("Vista del gráfico") as HTMLSelectElement).value).toBe("line");
  await user.selectOptions(
    screen.getByLabelText("Partido destacado"),
    "0022600001",
  );
  expect(
    screen
      .getByRole("link", { name: "Abrir análisis del partido" })
      .getAttribute("href"),
  ).toBe("/nba/2026/partido/0022600001");
  await user.selectOptions(screen.getByLabelText("Estadística"), "reb");
  expect(
    screen
      .getByRole("link", { name: "Abrir análisis del partido" })
      .getAttribute("href"),
  ).toContain("0022600001");
  await user.selectOptions(
    screen.getByLabelText("Partido destacado"),
    "0022600002",
  );
  expect(
    screen.getByRole("status", { name: "Detalle del partido" }).textContent,
  ).toContain("Sin dato");
});

it("shows baseline and scenario differences in percentage points, including zero and negative changes", () => {
  const rows = [
    { teamId: 1, champion: 0.1, cupChampion: 0 },
    { teamId: 2, champion: 0, cupChampion: 0.2 },
  ] as SimRow[];
  const baseline = [
    { teamId: 1, champion: 0.2, cupChampion: 0.1 },
    { teamId: 2, champion: 0, cupChampion: 0.1 },
  ] as SimRow[];
  render(
    <ScenarioComparison
      rows={rows}
      baseline={baseline}
      teams={[]}
      mode="playoffs"
      selectedTeam=""
      season={2026}
    />,
  );
  expect(screen.getByText(/−10.*pp/)).toBeTruthy();
  expect(screen.getByText(/^0 pp$/)).toBeTruthy();
  expect(screen.getAllByRole("link")[0].getAttribute("href")).toBe(
    "/nba/2026/equipo/1",
  );
});

it("opens shot details by touching a marker and by keyboard, linking to its game", async () => {
  const user = userEvent.setup();
  const shots = [
    {
      id: 1,
      gameId: "0022600001",
      playerId: 1,
      teamId: 1,
      x: 0,
      y: 5,
      distance: 5,
      period: 1,
      seconds: 50,
      value: 2,
      made: 1,
      probability: 0.5,
    },
    {
      id: 2,
      gameId: "0022600002",
      playerId: 1,
      teamId: 1,
      x: 10,
      y: 10,
      distance: 15,
      period: 2,
      seconds: 60,
      value: 3,
      made: 0,
      probability: null,
    },
  ];
  render(<NbaShotMap shots={shots} total={2} season={2026} />);
  await user.click(screen.getByRole("button", { name: /Seleccionar tiro 1:/ }));
  expect(
    screen.getByRole("status", { name: "Detalle del lanzamiento" }).textContent,
  ).toContain("Acierto");
  expect(
    screen.getByRole("link", { name: /Ver partido/ }).getAttribute("href"),
  ).toBe("/nba/2026/partido/0022600001");
  screen.getByRole("button", { name: /Seleccionar tiro 2:/ }).focus();
  await user.keyboard("{Enter}");
  expect(
    screen.getByRole("status", { name: "Detalle del lanzamiento" }).textContent,
  ).toContain("No disponible");
  expect(
    screen.getByRole("link", { name: /Ver partido/ }).getAttribute("href"),
  ).toBe("/nba/2026/partido/0022600002");
});

it("hydrates the server-rendered scatter without regenerating the chart", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const { act } = await import("react");
  const { renderToString } = await import("react-dom/server");
  const { hydrateRoot } = await import("react-dom/client");
  const { ScatterChart } = await import("./NbaScatterChart");
  const { numericAxis } = await import("@/lib/nba-visuals");
  const p = {
    player: {
      id: 1,
      name: "Jugador uno",
      teamId: 1,
      position: "G",
      metrics: {},
    },
    x: 20,
    y: 60,
  };
  const chart = (
    <ScatterChart
      points={[p]}
      x="pts"
      y="ts_pct"
      id="hydration-chart"
      selected="1"
      activePoint={p}
      width={640}
      height={420}
      top={26}
      bottom={60}
      left={58}
      right={20}
      pw={562}
      xAxis={numericAxis([20])}
      yAxis={numericAxis([60])}
      sx={(v) => v}
      sy={(v) => v}
      meanX={20}
      meanY={60}
      format={(v) => String(v)}
      onKeys={() => {}}
      nearest={() => undefined}
      setHovered={() => {}}
      setSelected={() => {}}
    />
  );
  const host = document.createElement("div");
  document.body.append(host);
  host.innerHTML = renderToString(chart);
  const errors: unknown[] = [];
  let root: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(host, chart, {
      onRecoverableError: (e) => errors.push(e),
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  await act(async () => root.unmount());
  host.remove();
  expect(errors).toEqual([]);
});
