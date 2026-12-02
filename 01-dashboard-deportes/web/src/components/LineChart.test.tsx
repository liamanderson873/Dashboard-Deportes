// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LineChart } from "./LineChart";

afterEach(cleanup);
it("updates the selected values and exact data while comparing seasons", async () => {
  const user = userEvent.setup();
  render(<LineChart ariaLabel="Puntos acumulados" xLabel="Partido" yLabel="Puntos" series={[
    { id: "current", label: "2026-27", highlight: true, points: [{ x: 1, y: 1 }, { x: 2, y: 4 }] },
    { id: "past", label: "2025-26", highlight: false, points: [{ x: 1, y: 3 }] },
  ]} />);
  const selector = screen.getByLabelText("Partido destacado");
  await user.selectOptions(selector, "1");
  expect(document.activeElement).toBe(selector);
  const values = within(screen.getByRole("status", { name: "Valores del partido destacado" }));
  expect(values.getByText("1")).toBeTruthy();
  expect(values.getByText("3")).toBeTruthy();
  await user.selectOptions(selector, "2");
  expect(values.getByText("4")).toBeTruthy();
  expect(values.getByText("—")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "2025-26" }));
  expect(values.queryByText("2025-26")).toBeNull();
  expect(screen.getByRole("button", { name: /2026-27/ }).hasAttribute("disabled")).toBe(true);
  await user.click(screen.getByText("Ver los valores en tabla"));
  expect(screen.getByRole("table", { name: "Puntos acumulados, valores exactos" }).textContent).toContain("4");
});
