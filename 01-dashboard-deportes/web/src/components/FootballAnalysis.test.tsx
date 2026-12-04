// @vitest-environment jsdom
import { beforeAll, afterEach, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FootballShotMap } from "./FootballShotMap";
import { FootballPlayerActivity } from "./FootballPlayerActivity";
import { FootballMatchStats } from "./FootballMatchStats";
import { shotRival } from "./MatchCentre";
import type { FootballActivity } from "@/lib/football-events";
import type { MappedShot } from "./FootballShotMap";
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
      colors={{ home: "#a50044", away: null }}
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

const mapped = (over: Partial<MappedShot> & { key: string }): MappedShot => ({
  ...activity[5].shots[0],
  matchId: 105,
  playerName: "P",
  matchLabel: "A · B",
  ...over,
});
const pair = [
  mapped({ key: "g", outcome: "goal", minute: "12", gm: { y: 50, z: 10 } }),
  mapped({
    key: "m",
    outcome: "miss",
    minute: "40",
    x: 20,
    y: 30,
    gm: { y: 60, z: 20 },
  }),
];

it("draws each located shot on the pitch with its line to where it went", () => {
  render(<FootballShotMap shots={pair} coverage="1/1" />);
  const svg = screen.getByRole("group", { name: /Mapa de 2 tiros/ });
  expect(within(svg).getAllByRole("button")).toHaveLength(2);
  const goal = within(svg).getByRole("button", { name: "Minuto 12: Gol" });
  const miss = within(svg).getByRole("button", { name: "Minuto 40: Fuera" });
  expect(goal.querySelector("line")?.getAttribute("stroke")).toBe("#ffffff");
  expect(miss.querySelector("line")?.hasAttribute("stroke-dasharray")).toBe(
    true,
  );
  expect(screen.queryByText("Densidad de tiros")).toBeNull();
});

it("selects a shot with Enter and dims the rest; Escape clears it", async () => {
  const user = userEvent.setup();
  render(<FootballShotMap shots={pair} coverage="1/1" />);
  const goal = screen.getByRole("button", { name: "Minuto 12: Gol" });
  goal.focus();
  await user.keyboard("{Enter}");
  expect(goal.getAttribute("aria-pressed")).toBe("true");
  expect(
    screen
      .getByRole("button", { name: "Minuto 40: Fuera" })
      .getAttribute("opacity"),
  ).toBe("0.25");
  await user.keyboard("{Escape}");
  expect(goal.getAttribute("aria-pressed")).toBe("false");
});

it("selects a shot with Space and a second click deselects it", async () => {
  const user = userEvent.setup();
  render(<FootballShotMap shots={pair} coverage="1/1" />);
  const miss = screen.getByRole("button", { name: "Minuto 40: Fuera" });
  miss.focus();
  await user.keyboard(" ");
  expect(miss.getAttribute("aria-pressed")).toBe("true");
  await user.click(miss);
  expect(miss.getAttribute("aria-pressed")).toBe("false");
  expect(miss.querySelector(".shot-focus")).toBeTruthy();
});

it("does not dim the pitch when the chosen shot is not drawn", async () => {
  const user = userEvent.setup();
  render(
    <FootballShotMap
      shots={[...pair, mapped({ key: "u", outcome: "unknown", minute: "77" })]}
      coverage="1/1"
    />,
  );
  await user.selectOptions(screen.getByLabelText("Explorar un tiro"), "105:u");
  expect(
    screen
      .getByRole("button", { name: "Minuto 12: Gol" })
      .hasAttribute("opacity"),
  ).toBe(false);
});

it("opens the shooter-perspective replay for a drawn shot and returns focus on close", async () => {
  const user = userEvent.setup();
  render(
    <FootballShotMap
      shots={[{ ...pair[0], rival: "Elche", venue: "Fuera" }, pair[1]]}
      coverage="1/1"
    />,
  );
  const goal = screen.getByRole("button", { name: "Minuto 12: Gol" });
  await user.click(goal);
  const title = screen.getByRole("heading", { name: "Gol, minuto 12" });
  expect(document.activeElement).toBe(title);
  expect(
    screen.getByRole("region", { name: "Gol, minuto 12" }).textContent,
  ).toContain("Elche, fuera");
  await user.click(screen.getByRole("button", { name: "Cerrar repetición" }));
  expect(screen.queryByRole("heading", { name: "Gol, minuto 12" })).toBeNull();
  expect(goal.getAttribute("aria-pressed")).toBe("false");
  expect(document.activeElement).toBe(goal);
});

it("keeps focus on the shot picker when a replay opens from it", async () => {
  const user = userEvent.setup();
  render(<FootballShotMap shots={pair} coverage="1/1" />);
  const picker = screen.getByLabelText("Explorar un tiro");
  await user.selectOptions(picker, "105:g");
  expect(screen.getByRole("heading", { name: "Gol, minuto 12" })).toBeTruthy();
  expect(document.activeElement).toBe(picker);
  await user.selectOptions(picker, "105:m");
  expect(screen.getByRole("heading", { name: "Fuera, minuto 40" })).toBeTruthy();
  expect(document.activeElement).toBe(picker);
});

it("does not open a replay for a shot without an end point", async () => {
  const user = userEvent.setup();
  render(
    <FootballShotMap shots={[mapped({ key: "n", minute: "5" })]} coverage="1/1" />,
  );
  await user.click(screen.getByRole("button", { name: "Minuto 5: Gol" }));
  expect(screen.queryByRole("button", { name: "Repetir tiro" })).toBeNull();
});

it("filters the pitch to goals only", async () => {
  const user = userEvent.setup();
  render(<FootballShotMap shots={pair} coverage="1/1" />);
  await user.selectOptions(screen.getByLabelText("Resultado del tiro"), "Goles");
  const svg = screen.getByRole("group", { name: /Mapa de 1 tiros/ });
  expect(within(svg).getAllByRole("button")).toHaveLength(1);
});

it("shows the coverage text and no pitch when there are no shots", () => {
  const { container } = render(
    <FootballShotMap shots={[]} coverage="0/3 partidos" />,
  );
  expect(container.querySelector("svg")).toBeNull();
  expect(screen.getByText(/0\/3 partidos/)).toBeTruthy();
});

it("lists an unclassified shot in the table but not on the pitch", () => {
  render(
    <FootballShotMap
      shots={[...pair, mapped({ key: "u", outcome: "unknown", minute: "77" })]}
      coverage="1/1"
    />,
  );
  const svg = screen.getByRole("group", { name: /Mapa de 2 tiros/ });
  expect(within(svg).queryByRole("button", { name: /Minuto 77/ })).toBeNull();
  const table = screen.getByRole("table", {
    name: "Detalle de los tiros localizados",
  });
  expect(within(table).getByText("77′")).toBeTruthy();
});

it("leaves own goals out of the player's shot map", async () => {
  const user = userEvent.setup();
  const withOwn = activity.map((r, i) =>
    i === 5
      ? {
          ...r,
          shots: [...r.shots, { ...r.shots[0], key: "1", ownGoal: true }],
        }
      : r,
  );
  render(
    <FootballPlayerActivity activity={withOwn} name="Jugador" base="/pd/2026" />,
  );
  await user.selectOptions(screen.getByLabelText("Partidos analizados"), "all");
  expect(screen.getByText("1 tiros localizados")).toBeTruthy();
});

it("sums the shown shots in the lower third under the map", async () => {
  const user = userEvent.setup();
  const withMiss = activity.map((r, i) =>
    i === 5
      ? {
          ...r,
          shots: [
            ...r.shots,
            { ...r.shots[0], key: "1", outcome: "miss", xg: 0.15 },
            { ...r.shots[0], key: "2", ownGoal: true, xg: 0.9 },
          ],
        }
      : r,
  );
  const { container } = render(
    <FootballPlayerActivity
      activity={withMiss}
      name="Jugador"
      base="/pd/2026"
      team={{ name: "Chelsea FC", localId: 61 }}
    />,
  );
  const plate = () => container.querySelector(".lower-third") as HTMLElement;
  const figure = (label: string) =>
    within(plate()).getByText(label).nextElementSibling?.textContent;
  expect(plate().textContent).toContain("Jugador, Chelsea FC");
  // Últimos 5 partidos: el partido con tiros queda fuera.
  expect(figure("Tiros")).toBe("0");
  expect(figure("xG proveedor")).toBe("—");
  await user.selectOptions(screen.getByLabelText("Partidos analizados"), "all");
  // El autogol no es un tiro del jugador: ni cuenta ni suma xG.
  expect(figure("Tiros")).toBe("2");
  expect(figure("Goles")).toBe("1");
  expect(figure("xG proveedor")).toBe("0,35");
  // Franja del club, nunca su acento (el rótulo es blanco).
  expect(plate().style.getPropertyValue("--club")).toBe("#034694");
  expect(plate().style.getPropertyValue("--accent")).toBe("");
});

const sides = {
  home: { name: "Local FC", color: "#d81920" },
  away: { name: "Visita CF", color: "#1d4ed8" },
};
const twoSided = [
  mapped({ key: "h", outcome: "goal", minute: "12", home: true, gm: { y: 50, z: 10 } }),
  mapped({ key: "a", outcome: "goal", minute: "30", home: false, gm: { y: 50, z: 10 } }),
];
const fills = (label: string) =>
  [...screen.getByRole("button", { name: label }).querySelectorAll("circle")].map(
    (c) => c.getAttribute("fill"),
  );

it("filters by side with a pressed-state button group", async () => {
  const user = userEvent.setup();
  render(<FootballShotMap shots={twoSided} coverage="1/1" sides={sides} />);
  const svg = () => screen.getByRole("group", { name: /Mapa de/ });
  expect(within(svg()).getAllByRole("button")).toHaveLength(2);
  const homeBtn = screen.getByRole("button", { name: "Local FC" });
  expect(
    screen.getByRole("button", { name: "Ambos" }).getAttribute("aria-pressed"),
  ).toBe("true");
  await user.click(homeBtn);
  expect(homeBtn.getAttribute("aria-pressed")).toBe("true");
  const marks = within(svg()).getAllByRole("button");
  expect(marks).toHaveLength(1);
  expect(marks[0].getAttribute("aria-label")).toBe("Minuto 12: Gol");
  await user.click(screen.getByRole("button", { name: "Visita CF" }));
  expect(
    within(svg()).getByRole("button", { name: "Minuto 30: Gol" }),
  ).toBeTruthy();
});

it("clears the selected shot when a side or outcome filter hides it", async () => {
  const user = userEvent.setup();
  const shots = [
    ...twoSided,
    mapped({ key: "m", outcome: "miss", minute: "40", home: true, gm: { y: 30, z: 10 } }),
  ];
  render(<FootballShotMap shots={shots} coverage="1/1" sides={sides} />);
  const picker = () => screen.getByLabelText("Explorar un tiro") as HTMLSelectElement;
  await user.selectOptions(picker(), "105:a");
  await user.click(screen.getByRole("button", { name: "Local FC" }));
  await user.click(screen.getByRole("button", { name: "Ambos" }));
  // Al volver a "Ambos" el tiro visitante ya no reaparece seleccionado.
  expect(picker().value).toBe("");
  await user.selectOptions(picker(), "105:m");
  await user.selectOptions(screen.getByLabelText("Resultado del tiro"), "Gol");
  await user.selectOptions(screen.getByLabelText("Resultado del tiro"), "");
  expect(picker().value).toBe("");
  // Un filtro que sigue mostrando el tiro lo mantiene.
  await user.selectOptions(picker(), "105:h");
  await user.selectOptions(screen.getByLabelText("Resultado del tiro"), "A puerta");
  expect(picker().value).toBe("105:h");
});

it("labels and draws a shot blocked off the line like a block", () => {
  render(
    <FootballShotMap
      shots={[mapped({ key: "b", outcome: "blocked-off-line", minute: "70", gm: { y: 50, z: 10 } })]}
      coverage="1/1"
    />,
  );
  const mark = screen.getByRole("button", { name: "Minuto 70: Bloqueado en la línea" });
  expect(mark.querySelector("line")?.getAttribute("stroke-dasharray")).toBe("1 .7");
});

it("shows no side buttons without sides", () => {
  render(<FootballShotMap shots={twoSided} coverage="1/1" />);
  expect(screen.queryByRole("button", { name: "Ambos" })).toBeNull();
});

it("fills each shot dot with its side colour", () => {
  render(<FootballShotMap shots={twoSided} coverage="1/1" sides={sides} />);
  expect(fills("Minuto 12: Gol")).toContain("#d81920");
  expect(fills("Minuto 30: Gol")).toContain("#1d4ed8");
});

it("draws a real-shaped own goal inside the goal in the colour of the side it counts for", () => {
  // Forma real del proveedor (gtype own): home ya es el equipo beneficiado, x pequeña, gm presente.
  const own = mapped({
    key: "o",
    outcome: "goal",
    minute: "48",
    home: true,
    ownGoal: true,
    x: 4.5,
    y: 51.7,
    gm: { y: 49.3, z: 30.4 },
  });
  render(<FootballShotMap shots={[own]} coverage="1/1" sides={sides} />);
  expect(fills("Minuto 48: Autogol")).toContain("#d81920");
  const g = screen.getByRole("button", { name: "Minuto 48: Autogol" });
  expect(g.querySelector("line")).not.toBeNull();
  const d0 = Number(g.querySelector("line")!.getAttribute("y1"));
  expect(d0).toBeLessThan(5);
  expect(Number(g.querySelector("line")!.getAttribute("y2"))).toBeLessThan(1);
});

it("reports side changes to the parent", async () => {
  const user = userEvent.setup();
  const seen: string[] = [];
  render(
    <FootballShotMap shots={twoSided} coverage="1/1" sides={sides} onSideChange={(s) => seen.push(s)} />,
  );
  await user.click(screen.getByRole("button", { name: "Visita CF" }));
  expect(seen).toEqual(["away"]);
});
it("fills each side of the comparison bars with its club colour", () => {
  const { container } = render(
    <FootballMatchStats
      home="A"
      away="B"
      colors={{ home: "#a50044", away: "#004d98" }}
      stats={{ stats: { home: { passes: 10 }, away: { passes: 30 } } }}
    />,
  );
  const bars = container.querySelectorAll(".club-bar");
  expect(bars).toHaveLength(2);
  expect(bars[0].getAttribute("style")).toContain("--club: #a50044");
  expect(bars[1].getAttribute("style")).toContain("--club: #004d98");
});

it("gives match-page shots a rival and venue for the replay card", () => {
  const match = { home: "Chelsea", away: "Aston Villa" };
  expect(shotRival({ home: true }, match)).toEqual({ rival: "Aston Villa", venue: "Casa" });
  expect(shotRival({ home: false }, match)).toEqual({ rival: "Chelsea", venue: "Fuera" });
});
