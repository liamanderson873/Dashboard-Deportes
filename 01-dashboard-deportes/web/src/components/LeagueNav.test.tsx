// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { COMPETITIONS } from "@/lib/competitions";
import { LeagueNav } from "./LeagueNav";

vi.mock("next/link", () => ({ default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
afterEach(cleanup);

const seasons = Object.fromEntries(COMPETITIONS.map((c) => [c.code, [2026]]));

it("cada liga lleva su logo y, si no carga, sus iniciales", () => {
  render(<LeagueNav activeSlug="pd" season={2026} seasonsByCompetition={seasons} />);
  const tab = screen.getByRole("link", { name: "Premier League" }), logo = tab.querySelector("img")!;
  expect(logo.getAttribute("src")).toContain("/img/league/1/");
  expect(document.querySelectorAll(".league-logo img")).toHaveLength(COMPETITIONS.length);
  fireEvent.error(logo);
  expect(tab.querySelector("img")).toBeNull();
  expect(tab.querySelector(".league-logo")!.textContent).toBe("PRE");
});
