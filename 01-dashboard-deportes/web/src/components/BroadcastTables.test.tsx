// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { StatisticsResults } from "./StatisticsResults";
import { PlayerTable } from "./PlayerTable";
import { aggregatePlayers, type PlayerData } from "@/lib/player-analytics";
import type { RankingResult, StatisticsState } from "@/lib/statistics";

// jsdom has no matchMedia; rows that move ask for it.
vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(cleanup);

const state: StatisticsState = {
  view: "players", metric: "goals", q: "", team: "", pos: "", min: "0",
  mode: "total", order: "desc", origin: "provider",
};
const result: RankingResult = {
  missing: 0, eligible: 1,
  rows: [{ id: 1, name: "Ana", value: 9, rank: 1, teamIds: [3], teamLabel: "Real Madrid", minutes: 900, covered: 10, matches: 10, localId: null }],
};
const sortedHeaders = (table: HTMLElement) =>
  within(table).getAllByRole("columnheader").filter((h) => h.hasAttribute("aria-sort"));

it("marks only the ranked column with aria-sort in the statistics table", () => {
  render(<StatisticsResults result={result} state={state} base="/pd/2026" label="Goles" localOf={() => null} />);
  const heads = sortedHeaders(screen.getByRole("table"));
  expect(heads).toHaveLength(1);
  expect(heads[0].textContent).toBe("Goles");
  expect(heads[0].getAttribute("aria-sort")).toBe("descending");
});

it("reports ascending when the ranking is reversed", () => {
  render(<StatisticsResults result={result} state={{ ...state, order: "asc" }} base="/pd/2026" label="Goles" localOf={() => null} />);
  expect(sortedHeaders(screen.getByRole("table"))[0].getAttribute("aria-sort")).toBe("ascending");
});

const data: PlayerData = {
  ready: true, imported: null, matches: [], appearances: [],
  teams: [{ id: 3, name: "Real Madrid", localId: 86 }],
  players: [{ id: 5, name: "Ana", position: "G", birth: null, nationality: null, teamIds: [3] }],
};

it("marks only the sorted metric column in the player table", () => {
  const rows = aggregatePlayers(data.players, data.appearances);
  render(<PlayerTable rows={rows} base="/pd/2026" teams={data.teams} per90={false} starred={[]} onStar={() => {}} sort="goals" />);
  const heads = sortedHeaders(screen.getByRole("table"));
  expect(heads).toHaveLength(1);
  expect(heads[0].getAttribute("aria-sort")).toBe("descending");
  expect(heads[0].textContent).toBe("Goles");
});

it("marks the minutes column when players are sorted by minutes", () => {
  const rows = aggregatePlayers(data.players, data.appearances);
  render(<PlayerTable rows={rows} base="/pd/2026" teams={data.teams} per90={false} starred={[]} onStar={() => {}} sort="minutes" />);
  const heads = sortedHeaders(screen.getByRole("table"));
  expect(heads).toHaveLength(1);
  expect(heads[0].textContent).toBe("Minutos");
});

it("sets the club colour on rows through custom properties only", () => {
  const rows = aggregatePlayers(data.players, data.appearances);
  render(<PlayerTable rows={rows} base="/pd/2026" teams={data.teams} per90={false} starred={[]} onStar={() => {}} sort="goals" />);
  const row = screen.getByRole("link", { name: "Ana" }).closest("tr")!;
  expect(row.getAttribute("style")).toMatch(/--club/);
  expect(row.getAttribute("style")).not.toMatch(/--accent|--on-accent/);
});

it("labels the player scroller so keyboards can reach it", () => {
  const rows = aggregatePlayers(data.players, data.appearances);
  render(<PlayerTable rows={rows} base="/pd/2026" teams={data.teams} per90={false} starred={[]} onStar={() => {}} sort="goals" />);
  const region = screen.getByRole("region");
  expect(region.getAttribute("aria-label")).toBeTruthy();
  expect(region.getAttribute("tabindex")).toBe("0");
});

it("labels the statistics scroller and keeps accent off its rows", () => {
  render(<StatisticsResults result={result} state={state} base="/pd/2026" label="Goles" localOf={() => null} />);
  expect(screen.getByRole("region", { name: "Ranking de Goles" })).toBeTruthy();
  const row = screen.getByRole("table").querySelector("tbody tr")!;
  expect(row.getAttribute("style")).not.toMatch(/--accent/);
});
