// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FootballShotMap, type MappedShot } from "./FootballShotMap";
import { modelShotXg, xgPercent } from "@/lib/football-xg";

afterEach(cleanup);
const shot: MappedShot = { key: "0", matchId: 1, matchLabel: "A - B", playerName: "Jugador",
  playerId: 1, x: 11, y: 50, home: true, minute: "45", outcome: "miss", ownGoal: false,
  xg: 0.2, estimated: false, body: "right-foot", situation: "regular", gm: null, block: null };

it("switches point size, selected detail and table without changing shots or their selection", async () => {
  const user = userEvent.setup();
  const { container } = render(<FootballShotMap shots={[shot]} coverage="1 partido" />);
  await user.selectOptions(screen.getByLabelText("Explorar un tiro"), "1:0");
  const radius = container.querySelector('[data-shot-key="1:0"] > circle')?.getAttribute("r");
  await user.click(screen.getByText("Ver tiros en tabla"));
  await user.selectOptions(screen.getByLabelText("Fuente de calidad del tiro"), "model");
  expect(container.querySelector('[data-shot-key="1:0"] > circle')?.getAttribute("r")).not.toBe(radius);
  expect(screen.getByRole("status").textContent).toContain("Probabilidad de gol · nuestro modelo");
  expect(screen.getByRole("status").textContent).toContain(xgPercent(modelShotXg(shot)));
  expect(within(screen.getByRole("table")).getByText(xgPercent(modelShotXg(shot)))).toBeTruthy();
  expect((screen.getByLabelText("Explorar un tiro") as HTMLSelectElement).value).toBe("1:0");
  await user.selectOptions(screen.getByLabelText("Fuente de calidad del tiro"), "provider");
  expect(within(screen.getByRole("table")).getByText("20 %")).toBeTruthy();
});

it("does not fall back to provider xG for an own goal", async () => {
  render(<FootballShotMap shots={[{ ...shot, ownGoal: true }]} coverage="1 partido" />);
  await userEvent.selectOptions(screen.getByLabelText("Fuente de calidad del tiro"), "model");
  expect(screen.getByText(/0 de 1 tiros con predicción/)).toBeTruthy();
  await userEvent.selectOptions(screen.getByLabelText("Explorar un tiro"), "1:0");
  expect(screen.getByRole("status").textContent).toContain("No disponible");
});
