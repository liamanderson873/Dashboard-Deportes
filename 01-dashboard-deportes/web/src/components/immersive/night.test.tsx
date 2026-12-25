// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { NIGHT_KEY, NIGHT_SCRIPT } from "@/lib/night";
import { NightToggle } from "./NightToggle";

const root = document.documentElement;
/** The page as the server sends it, once its first script has run. */
const open = () => { root.dataset.night = ""; new Function(NIGHT_SCRIPT)(); return "night" in root.dataset; };
beforeEach(() => { localStorage.clear(); window.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("abre a oscuras salvo para quien eligió la luz de día", () => {
  expect(open()).toBe(true);
  // Saved when the page still opened light: it is not a choice against the dark one.
  localStorage.setItem("marcador.night.v1", "0");
  expect(open()).toBe(true);
  localStorage.setItem(NIGHT_KEY, "1");
  expect(open()).toBe(true);
  localStorage.setItem(NIGHT_KEY, "0");
  expect(open()).toBe(false);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  expect(open()).toBe(true);
});

it("el botón sale marcado desde el servidor y recuerda el cambio en la visita siguiente", async () => {
  expect(renderToString(<NightToggle />)).toContain('aria-pressed="true"');
  open();
  render(<NightToggle />);
  await userEvent.click(screen.getByRole("button", { name: "Partido de noche" }));
  expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe("false");
  expect(open()).toBe(false);
});
