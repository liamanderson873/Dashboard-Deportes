// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ResultsBoard } from "./ResultsBoard";

afterEach(cleanup);
const side = (name: string) => ({ name, crest: null, tla: name.slice(0, 3) });
const results = [{ href: "/pd/2026/partido/1", sides: [side("Barça"), side("Betis")], score: [5, 2] }];

it("reads every result once, although the tape repeats it", () => {
  render(<ResultsBoard results={results} />);
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link").textContent).toContain("Barça 5-2 Betis");
});

it("can be stopped", () => {
  render(<ResultsBoard results={results} />);
  const board = screen.getByRole("region", { name: "Últimos resultados" });
  fireEvent.click(screen.getByRole("button", { name: "Parar la cinta de resultados" }));
  expect(board.dataset.still).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Mover la cinta de resultados" }));
  expect(board.dataset.still).toBeUndefined();
});
