// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { FootballProjectionTable } from "./FootballProjectionTable";
import type { FootballSimulation } from "@/lib/football-models";

afterEach(cleanup);
const simulation: FootballSimulation = { runs: 10000, tie_break_warning: "DG", teams: [
  {team_id:1,local_id:1,name:"A",expected_points:70,expected_wins:20,expected_draws:10,expected_losses:8,expected_position:1.9,champion:.6,relegation:0},
  {team_id:2,local_id:2,name:"B",expected_points:72,expected_wins:21,expected_draws:9,expected_losses:8,expected_position:1.6,champion:.4,relegation:0},
] };

it("shows final W-D-L, points, projected order and a distinct mean position", () => {
  render(<FootballProjectionTable simulation={simulation} base="/pd/2026" slug="pd" season={2026} objective="champion" />);
  const table=within(screen.getByRole("table",{name:/Clasificación proyectada al final/}));
  const first=within(table.getAllByRole("row")[1]);
  expect(first.getByRole("link",{name:"B"}).getAttribute("href")).toBe("/pd/2026/equipo/2");
  expect(first.getAllByRole("cell").map(cell=>cell.textContent)).toEqual(["1º","38","21,0","9,0","8,0","72,0","1,6","40 %"]);
  expect(screen.getByText(/Incluye lo ya jugado/)).toBeTruthy();
  expect(screen.getByRole("region",{name:/Tabla desplazable/}).getAttribute("tabindex")).toBe("0");
});

it("leaves missing legacy balances unavailable instead of inventing losses or wins", () => {
  render(<FootballProjectionTable simulation={{runs:10,tie_break_warning:"DG",teams:[{team_id:1,name:"A",expected_points:70,champion:1,relegation:0}]}} base="/pd/2026" slug="pd" season={2026} objective="champion" />);
  expect(screen.getByText(/todavía no incluye el balance final/)).toBeTruthy();
  const row=within(screen.getAllByRole("row")[1]);
  expect(row.getAllByRole("cell").map(cell=>cell.textContent)).toEqual(["1º","—","—","—","—","70,0","—","100 %"]);
});
