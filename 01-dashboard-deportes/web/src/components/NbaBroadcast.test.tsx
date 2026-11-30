// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NbaShotMap } from "./NbaShotMap";
import { NbaStandings } from "./NbaStandings";
import { clubColor } from "@/lib/club-colors";
import type { NbaData, NbaShot } from "@/lib/nba";

afterEach(cleanup);

const shot = (id: number, made: number): NbaShot => ({
  id,
  gameId: "0022600001",
  playerId: 1,
  teamId: 1,
  x: 0,
  y: 8,
  distance: 8,
  period: 1,
  seconds: 100,
  value: 2,
  made,
  probability: 0.5,
});

it("draws made shots as white dots and misses as grey crosses", () => {
  const { container } = render(
    <NbaShotMap shots={[shot(1, 1), shot(2, 0), shot(3, 0)]} total={3} />,
  );
  const made = container.querySelectorAll('[data-mark="made"]');
  const missed = container.querySelectorAll('[data-mark="missed"]');
  expect(made).toHaveLength(1);
  expect(made[0].getAttribute("fill")).toBe("#ffffff");
  expect(missed).toHaveLength(2);
  expect(
    [...missed[0].querySelectorAll("path")].some(
      (p) => p.getAttribute("stroke") === "#9aa1ab",
    ),
  ).toBe(true);
});

it("tints the key with the team colour at 35 percent", () => {
  const { container } = render(
    <NbaShotMap shots={[shot(1, 1)]} total={1} color="#552583" />,
  );
  const section = container.querySelector("section")!;
  expect(section.getAttribute("style")).toContain("--club: #552583");
  const zone = [...container.querySelectorAll("rect")].find(
    (r) => r.getAttribute("fill-opacity") === "0.35",
  );
  expect(zone?.getAttribute("fill")).toContain("var(--club");
});

it("marks play-in and direct-access rows with fixed, shape-distinct marks", async () => {
  const team = (id: number, w: number) => ({
    id,
    name: `Equipo ${id}`,
    abbreviation: "XXX",
    conference: "Este",
    metrics: { w, l: 0, gp: w, w_pct: w / 100 },
  });
  const data = {
    season: 2026,
    seasons: [2026],
    teams: Array.from({ length: 12 }, (_, i) => team(i + 1, 100 - i)),
    players: [],
    games: [],
    models: {},
    sources: [],
    shotCount: 0,
    playerGameCount: 0,
  } as unknown as NbaData;
  const { container } = render(<NbaStandings data={data} />);
  const cells = (zone: string) =>
    [...container.querySelectorAll(`[data-zone="${zone}"] > [role="cell"]:first-child`)];
  expect(cells("direct")).toHaveLength(6);
  expect(cells("playin")).toHaveLength(4);
  for (const c of cells("direct")) expect(c.className).toContain("zone-solid");
  for (const c of cells("playin")) expect(c.className).toContain("zone-dashed");
  expect(container.innerHTML).not.toContain("var(--accent)");
  expect(container.querySelectorAll(".zone-chip .zone-key")).toHaveLength(2);
});

it("renders NBA standings as club-coloured plates linking to each team", async () => {
  const lakers = 1610612747;
  const color = clubColor("nba", { id: lakers });
  const team = (id: number, name: string, w: number) => ({
    id,
    name,
    abbreviation: "XXX",
    conference: "Oeste",
    metrics: { w, l: 10 - w, gp: 10, w_pct: w / 10 },
  });
  const data = {
    season: 2026,
    seasons: [2026],
    teams: [team(lakers, "Los Angeles Lakers", 8), team(2, "Otro", 3)],
    players: [],
    games: [],
    models: {},
    sources: [],
    shotCount: 0,
    playerGameCount: 0,
  } as unknown as NbaData;
  render(<NbaStandings data={data} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Conferencia Oeste" }),
  );
  const row = screen
    .getAllByRole("row")
    .find((r) => r.textContent?.includes("Lakers"))!;
  expect(row.className).toContain("rotulo");
  expect(row.parentElement?.getAttribute("style")).toContain(
    `--club: ${color}`,
  );
  expect(
    screen.getByRole("link", { name: /Lakers/ }).getAttribute("href"),
  ).toBe(`/nba/2026/equipo/${lakers}`);
});
