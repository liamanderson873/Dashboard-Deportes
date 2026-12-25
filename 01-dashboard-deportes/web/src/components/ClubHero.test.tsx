// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClubHero } from "./ClubHero";
import Link from "next/link";

afterEach(cleanup);
const props = {
  club: { id: 5335, name: "Real Racing Club" }, season: 2026,
  title: "Real Racing Club", subtitle: "LaLiga 2026-27", seasonControl: <Link href="/pd/2025/equipo/5335">2025-26</Link>,
};
const gordon = { ...props, club: { id: 81, name: "FC Barcelona", player: { id: 711, number: 17 } }, title: "Anthony Gordon", subtitle: "Delantero, 25 años, Inglaterra" };

it("shows every photo of the club as a thumbnail and keeps focus on the chosen one", async () => {
  const user = userEvent.setup();
  render(<ClubHero {...props} />);
  expect(screen.getByText("Pablo García celebra ante el Levante", { selector: "strong" })).toBeTruthy();
  expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Esta temporada", "Esta temporada, 2", "Momento icónico"]);
  await user.click(screen.getByRole("button", { name: "Esta temporada, 2" }));
  expect(screen.getByText("El Racing celebra la remontada ante el Levante", { selector: "strong" })).toBeTruthy();
  const iconic = screen.getByRole("button", { name: "Momento icónico" });
  await user.click(iconic);
  expect(document.activeElement).toBe(iconic);
  expect(iconic.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("Munitis y Žigić, el Dúo Sacapuntos")).toBeTruthy();
  expect(screen.getByText(/Archivo publicado en 2009/)).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(props.title);
});

it("fills the width only with photos that are large and wide enough", async () => {
  const { container } = render(<ClubHero {...props} />);
  expect(container.querySelector("header")!.dataset.photo).toBe("wide");
  await userEvent.click(screen.getByRole("button", { name: "Momento icónico" }));
  expect(container.querySelector("header")!.dataset.photo).toBe("side");
});

it("does not pass an old photo off as the selected season", () => {
  render(<ClubHero {...props} season={2025} />);
  expect(screen.getByText(/Todavía no hay una fotografía seleccionada para la temporada 2025-26/)).toBeTruthy();
  expect(screen.queryByText("Pablo García celebra ante el Levante")).toBeNull();
});

it("keeps a readable club identity when an image fails", () => {
  const { container } = render(<ClubHero {...props} />);
  fireEvent.error(container.querySelector(".club-hero-photo img")!);
  expect(screen.getByText(/No se ha podido cargar/)).toBeTruthy();
  expect(container.querySelector(".club-hero-photo")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(props.title);
});

it("gives a player the club's shirt instead of a photo of other people", () => {
  const { container } = render(<ClubHero {...gordon} />);
  expect(container.querySelector(".club-hero-shirt")).toBeTruthy();
  expect(container.querySelector(".club-hero-photo")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Anthony Gordon");
  expect(screen.getByText("Delantero, 25 años, Inglaterra")).toBeTruthy();
  expect(screen.getByRole("link", { name: "2025-26" })).toBeTruthy();
  expect(screen.queryByText(/fotografía/i)).toBeNull();
});

it("shows the photo, with its credit, of a player who is in it", () => {
  const { container } = render(<ClubHero {...gordon} club={{ ...gordon.club, player: { id: 745, number: 10 } }} title="Lamine Yamal" />);
  expect(container.querySelector(".club-hero-photo")).toBeTruthy();
  expect(container.querySelector(".club-hero-shirt")).toBeNull();
  expect(screen.getByText("Raphinha y Lamine celebran en Riazor")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  // When it cannot be loaded, the shirt takes its place.
  fireEvent.error(container.querySelector(".club-hero-photo img")!);
  expect(container.querySelector(".club-hero-shirt")).toBeTruthy();
});
