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

it("keeps season photos, historic context and focus separate", async () => {
  const user = userEvent.setup();
  render(<ClubHero {...props} />);
  expect(screen.getByText("Pablo García celebra ante el Levante", { selector: "strong" })).toBeTruthy();
  await user.selectOptions(screen.getByLabelText("Fotografía"), "racing-equipo-levante-2026");
  expect(screen.getByText("El Racing celebra la remontada ante el Levante", { selector: "strong" })).toBeTruthy();
  expect(document.querySelector(".club-editorial-stage")?.getAttribute("data-framing")).toBe("group");
  const iconic = screen.getByRole("button", { name: "Momento icónico" });
  await user.click(iconic);
  expect(document.activeElement).toBe(iconic);
  expect(iconic.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("Munitis y Žigić, el Dúo Sacapuntos")).toBeTruthy();
  expect(screen.getByText(/Archivo publicado en 2009/)).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(props.title);
});

it("does not pass an old photo off as the selected season", () => {
  render(<ClubHero {...props} season={2025} />);
  expect(screen.getByText(/Todavía no hay una fotografía seleccionada para la temporada 2025-26/)).toBeTruthy();
  expect(screen.queryByText("Pablo García celebra ante el Levante")).toBeNull();
});

it("keeps a readable club identity when an image fails", () => {
  const { container } = render(<ClubHero {...props} />);
  fireEvent.error(container.querySelector(".club-editorial-photo img")!);
  expect(screen.getByText(/No se ha podido cargar/)).toBeTruthy();
  expect(container.querySelector(".club-editorial-stage.has-photo")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(props.title);
});
