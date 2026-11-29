// @vitest-environment jsdom
import { beforeAll, afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FootballShotMap } from "./FootballShotMap";
import { FootballPlayerActivity } from "./FootballPlayerActivity";
import { FootballMatchStats } from "./FootballMatchStats";
import type { FootballActivity } from "@/lib/football-events";
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
});
afterEach(cleanup);
const activity: FootballActivity[] = Array.from({ length: 6 }, (_, i) => ({
  matchId: 100 + i,
  date: `2026-11-${String(20 - i).padStart(2, "0")}`,
  home: "A",
  away: "B",
  shotCoverage: true,
  shots:
    i === 5
      ? [
          {
            key: "0",
            playerId: 1,
            x: 10,
            y: 50,
            home: true,
            minute: "50",
            outcome: "goal",
            ownGoal: false,
            xg: 0.2,
            estimated: false,
            body: "head",
            gm: null,
            block: null,
            situation: null,
          },
        ]
      : [],
  passing: { attempted: 10, completed: 8, accuracy: 80 },
}));
it("filters by played games including games without shots and lets keyboard users select a shot", async () => {
  const user = userEvent.setup();
  render(
    <FootballPlayerActivity
      activity={activity}
      name="Jugador"
      base="/pd/2026"
    />,
  );
  expect(screen.getByText("0 tiros localizados")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Partidos analizados"), "all");
  expect(screen.getByText("1 tiros localizados")).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Explorar un tiro"), "105:0");
  expect(screen.getByRole("status").textContent).toContain(
    "probabilidad de gol",
  );
  await user.selectOptions(screen.getByLabelText("Filtrar por partido"), "100");
  expect(screen.getByText("0 tiros localizados")).toBeTruthy();
  expect(
    within(
      screen.getByRole("table", { name: "Registro de pases por partido" }),
    ).getAllByRole("row"),
  ).toHaveLength(2);
  await user.selectOptions(screen.getByLabelText("Partidos analizados"), "5");
  expect(
    (screen.getByLabelText("Filtrar por partido") as HTMLSelectElement).value,
  ).toBe("");
});
it("shows exact zero, missing half data and actual half values separately", async () => {
  const user = userEvent.setup();
  render(
    <FootballMatchStats
      home="A"
      away="B"
      stats={{
        stats: {
          home: { passes: 0 },
          away: { passes: 30 },
          first_half: { home: { passes: 15 }, away: { passes: 20 } },
        },
      }}
    />,
  );
  const row = screen.getByText("Pases intentados").parentElement!;
  expect(row.textContent).toBe("0Pases intentados30");
  await user.selectOptions(
    screen.getByLabelText("Tramo del partido"),
    "first_half",
  );
  expect(row.textContent).toBe("15Pases intentados20");
  await user.selectOptions(
    screen.getByLabelText("Tramo del partido"),
    "second_half",
  );
  expect(row.textContent).toBe("—Pases intentados—");
});

it("clears an unavailable outcome when the parent selects another match", async () => {
  const user = userEvent.setup();
  const shot = {
    ...activity[5].shots[0],
    matchId: 105,
    playerName: "P",
    matchLabel: "A · B",
  };
  const { rerender } = render(
    <FootballShotMap shots={[shot]} coverage="1/1" />,
  );
  await user.selectOptions(screen.getByLabelText("Resultado del tiro"), "Gol");
  rerender(
    <FootballShotMap
      shots={[{ ...shot, outcome: "miss", matchId: 106 }]}
      coverage="1/1"
    />,
  );
  expect(screen.getByText("1 tiros localizados")).toBeTruthy();
  expect(
    (screen.getByLabelText("Resultado del tiro") as HTMLSelectElement).value,
  ).toBe("");
});

it("links passing chart selection to the player match filter", async () => {
  const user = userEvent.setup();
  render(
    <FootballPlayerActivity
      activity={activity}
      name="Jugador"
      base="/pd/2026"
    />,
  );
  await user.click(
    screen.getByRole("button", { name: /Seleccionar partido 2026-11-20/ }),
  );
  expect(
    (screen.getByLabelText("Filtrar por partido") as HTMLSelectElement).value,
  ).toBe("100");
});
