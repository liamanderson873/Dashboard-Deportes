// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FootballDataStatus } from "./FootballDataStatus";

afterEach(cleanup);
it("distinguishes calendar refresh from detail refresh and excludes unsafe outcomes", () => {
  render(<FootballDataStatus status={{ checkedAt: '2026-12-09T01:00:00Z', detailUpdatedAt: '2026-12-03T01:00:00Z', total: 10, resolved: 3, scheduled: 4, awaitingResult: 2, unavailable: 1 }} />);
  expect(screen.getByText('Con resultado evaluable').nextElementSibling?.textContent).toBe('3');
  expect(screen.getByText('En espera de resultado').nextElementSibling?.textContent).toBe('2');
  expect(screen.getByText('9/12/26, 2:00')).toBeTruthy();
  expect(screen.getByText(/Último detalle de partido importado/).textContent).toContain('3/12/26, 2:00');
  expect(screen.getByText(/1 pronósticos excluidos/)).toBeTruthy();
  expect(screen.getByText(/cuya hora de inicio importada/)).toBeTruthy();
});
it("does not invent a date when freshness is unknown", () => {
  render(<FootballDataStatus status={{ checkedAt: null, detailUpdatedAt: null, total: 0, resolved: 0, scheduled: 0, awaitingResult: 0, unavailable: 0 }} />);
  expect(screen.getByText('Sin fecha registrada')).toBeTruthy();
  expect(screen.queryByText(/cuya hora de inicio importada/)).toBeNull();
});
