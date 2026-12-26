// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TryShot } from "./TryShot";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("scores as often as the real shot did", () => {
  const random = vi.spyOn(Math, "random");
  const { container } = render(<TryShot probability={0.018} />);
  expect(container.querySelectorAll("[data-goal]")).toHaveLength(2);
  const shoot = screen.getByRole("button", { name: "Chutar" });
  random.mockReturnValue(0.019);
  fireEvent.click(shoot);
  expect(screen.getByRole("status").textContent).toContain("Fuera. Llevas 1 tiro y 0 goles.");
  expect(container.querySelector("[data-hit]")!.hasAttribute("data-goal")).toBe(false);
  random.mockReturnValue(0.017);
  fireEvent.click(shoot);
  expect(screen.getByRole("status").textContent).toContain("¡Gol! Llevas 2 tiros y 1 gol.");
  expect(container.querySelector("[data-hit]")!.hasAttribute("data-goal")).toBe(true);
});

it("does not promise goals when not even one in a hundred goes in", () => {
  const { container } = render(<TryShot probability={0.004} />);
  expect(container.querySelectorAll("[data-goal]")).toHaveLength(0);
  expect(container.textContent).toContain("De cada 100 tiros así no llega a entrar uno.");
  vi.spyOn(Math, "random").mockReturnValue(0);
  fireEvent.click(screen.getByRole("button", { name: "Chutar" }));
  expect(screen.getByRole("status").textContent).toContain("¡Gol!");
});
