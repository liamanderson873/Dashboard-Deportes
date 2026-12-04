// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { FootballZonesLegend } from "./FootballZonesLegend";
import { FootballProjectionTable } from "./FootballProjectionTable";
import type { FootballSimulation } from "@/lib/football-models";

afterEach(cleanup);

it("names promotion, playoff and relegation bands with their exact Segunda positions", () => {
  render(<FootballZonesLegend slug="sd" season={2026} total={22} />);
  const legend=within(screen.getByRole("region",{name:"Zonas de clasificación"}));
  expect(legend.getByText("Ascenso directo",{exact:false}).textContent).toContain("1.º–2.º");
  expect(legend.getByText("Playoff de ascenso",{exact:false}).textContent).toContain("3.º–6.º");
  expect(legend.getByText("Descenso directo",{exact:false}).textContent).toContain("19.º–22.º");
  expect(screen.getByText(/no equivalen a ascender/)).toBeTruthy();
});

it("shows European competition names and warns that cup and UEFA allocations can alter them", () => {
  render(<FootballZonesLegend slug="fl1" season={2026} total={18} projected />);
  const legend=within(screen.getByRole("region",{name:"Zonas de la clasificación proyectada"}));
  expect(legend.getByText("Previa de Champions League",{exact:false})).toBeTruthy();
  expect(legend.getByText("Europa League",{exact:false})).toBeTruthy();
  expect(legend.getByText("Previa de Conference League",{exact:false})).toBeTruthy();
  expect(legend.getByText(/pueden cambiar por las copas/)).toBeTruthy();
});

it("does not give archive seasons current qualification colours", () => {
  render(<FootballZonesLegend slug="pd" season={2024} total={20} />);
  expect(screen.queryByRole("region")).toBeNull();
  expect(screen.getByText(/No hay zonas verificadas/)).toBeTruthy();
});

it("uses the same zone labels for projected table position badges and legend", () => {
  const simulation: FootballSimulation={runs:100,tie_break_warning:"DG",teams:Array.from({length:22},(_,index)=>({
    team_id:index+1,name:`Equipo ${index+1}`,expected_points:100-index,champion:index===0?1:0,relegation:0,
  }))};
  render(<FootballProjectionTable simulation={simulation} base="/sd/2026" slug="sd" season={2026} objective="direct_promotion" />);
  const rows=screen.getAllByRole("row");
  expect(rows[1].getAttribute("data-zone")).toBe("promo");
  expect(rows[3].getAttribute("data-zone")).toBe("playoff");
  expect(rows[7].getAttribute("data-zone")).toBeNull();
  expect(rows[19].getAttribute("data-zone")).toBe("rel");
  expect(within(rows[3]).getByText(/Playoff de ascenso/)).toBeTruthy();
});
