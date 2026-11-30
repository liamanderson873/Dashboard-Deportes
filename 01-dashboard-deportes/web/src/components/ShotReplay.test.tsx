// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShotReplay } from "./ShotReplay";
import type { MappedShot } from "./FootballShotMap";
import { shotPath } from "@/lib/shot-geometry";
import { shooterCamera } from "@/lib/shot-camera";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const penalty: MappedShot = {
  key: "p",
  playerId: 1,
  x: 11.5,
  y: 50,
  home: true,
  minute: "45+2",
  outcome: "goal",
  ownGoal: false,
  xg: 0.79,
  estimated: false,
  body: "right-foot",
  gm: { y: 47, z: 12 },
  block: null,
  situation: "penalty",
  playerName: "Jugador",
  matchLabel: "A - B",
  matchId: 1,
};

const reducedMotion = (matches: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: matches && query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList,
  );

it("shows the penalty's card with its distance and situation in Spanish", () => {
  const { container } = render(
    <ShotReplay shot={penalty} rival="Elche" venue="Casa" onClose={() => {}} />,
  );
  const card = container.querySelector("dl")!;
  expect(card.textContent).toContain("11,0 m");
  expect(card.textContent).toContain("Penalti");
  expect(card.textContent).toContain("Pierna derecha");
  expect(card.textContent).toContain("Elche, en casa");
  expect(card.textContent).toContain("A media altura");
});

it("draws the ball at the projected end from the first render with reduced motion", () => {
  reducedMotion(true);
  const { container } = render(
    <ShotReplay shot={penalty} rival={null} venue={null} onClose={() => {}} />,
  );
  const { start, end } = shotPath(penalty);
  const [px, py] = shooterCamera(start, 960, 540).project(end!)!;
  const ball = container.querySelector("[data-ball]")!;
  expect(Number(ball.getAttribute("cx"))).toBeCloseTo(px, 0);
  expect(Number(ball.getAttribute("cy"))).toBeCloseTo(py, 0);
  expect(container.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 960 540");
  expect(container.querySelector("svg g")?.getAttribute("transform")).toMatch(
    /^translate\(-?[\d.]+ -?[\d.]+\) scale\([\d.]+\)$/,
  );
});

it("offers a replay button and moves focus to the title on open", () => {
  reducedMotion(false);
  render(<ShotReplay shot={penalty} rival={null} venue={null} onClose={() => {}} />);
  expect(screen.getByRole("button", { name: "Repetir tiro" })).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: /Gol, minuto 45\+2/ }));
});

it("hides the replay button with reduced motion, where it would do nothing", () => {
  reducedMotion(true);
  render(<ShotReplay shot={penalty} rival={null} venue={null} onClose={() => {}} />);
  expect(screen.queryByRole("button", { name: "Repetir tiro" })).toBeNull();
});

it.each([
  ["miss", "#ffffff", "8 6"],
  ["block", "#ffffff", "8 6"],
  ["save", "#ffd35a", null],
  ["goal", "#ffffff", null],
])("draws a %s trail like the map does", (outcome, stroke, dash) => {
  reducedMotion(true);
  const { container } = render(
    <ShotReplay shot={{ ...penalty, outcome }} rival={null} venue={null} onClose={() => {}} />,
  );
  const trail = container.querySelector("[data-trail]")!;
  expect(trail.getAttribute("stroke")).toBe(stroke);
  expect(trail.getAttribute("stroke-dasharray")).toBe(dash);
});

it("closes with Escape and with its button", async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<ShotReplay shot={penalty} rival={null} venue={null} onClose={onClose} />);
  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Cerrar repetición" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

it("cancels the animation frame on unmount", () => {
  reducedMotion(false);
  const cancel = vi.fn();
  vi.stubGlobal("requestAnimationFrame", () => 7);
  vi.stubGlobal("cancelAnimationFrame", cancel);
  const { unmount } = render(
    <ShotReplay shot={penalty} rival={null} venue={null} onClose={() => {}} />,
  );
  unmount();
  expect(cancel).toHaveBeenCalledWith(7);
});

it.each([
  ["assisted", "Jugada con asistencia"],
  ["some-new-value", "Otra situación"],
])("translates the situation %s without leaking provider values", (sit, text) => {
  const { container } = render(
    <ShotReplay shot={{ ...penalty, situation: sit }} rival={null} venue={null} onClose={() => {}} />,
  );
  const card = container.querySelector("dl")!.textContent!;
  expect(card).toContain(text);
  expect(card).not.toContain(sit);
});

it("describes a post hit as 'Al palo' instead of its geometric trajectory", () => {
  const { container } = render(
    <ShotReplay
      shot={{ ...penalty, outcome: "post", gm: { y: 44.9, z: 10 } }}
      rival={null}
      venue={null}
      onClose={() => {}}
    />,
  );
  const card = container.querySelector("dl")!.textContent!;
  expect(card).toContain("Al palo");
  expect(card).not.toContain("Fuera por un lado");
});

it("leaves focus alone when asked not to take it", () => {
  render(
    <ShotReplay shot={penalty} rival={null} venue={null} onClose={() => {}} focusTitle={false} />,
  );
  expect(document.activeElement).toBe(document.body);
});
