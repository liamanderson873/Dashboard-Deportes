// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PageIndex } from "./PageIndex";

vi.mock("next/link", () => ({ default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
afterEach(cleanup);

const sections = [{ label: "Clasificación", href: "#a" }, { label: "Puntos", href: "#b" }, { label: "Carrera", href: "#c" }];
const at = (id: string, top: number) => { document.getElementById(id)!.getBoundingClientRect = () => ({ top }) as DOMRect; };
const marked = () => screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current")).map((a) => a.textContent);

it("enseña todo lo que hay en la página y marca por dónde vas", async () => {
  render(<><PageIndex sections={sections} />{["a", "b", "c"].map((id) => <section key={id} id={id} />)}</>);
  expect(screen.getByRole("navigation", { name: "En esta página" }).querySelectorAll("a")).toHaveLength(3);
  at("a", 0); at("b", 900); at("c", 1800);
  fireEvent.scroll(window);
  await waitFor(() => expect(marked()).toEqual(["Clasificación"]));
  at("a", -900); at("b", 100); at("c", 900);
  fireEvent.scroll(window);
  await waitFor(() => expect(marked()).toEqual(["Puntos"]));
});
it("si algo carga tarde y empuja la página, te deja en lo que has pulsado hasta que te mueves tú", async () => {
  let grow = () => {};
  vi.stubGlobal("ResizeObserver", class { constructor(run: () => void) { grow = run; } observe() {} disconnect() {} });
  render(<><PageIndex sections={sections} />{["a", "b", "c"].map((id) => <section key={id} id={id} />)}</>);
  const back = vi.fn();
  document.getElementById("c")!.scrollIntoView = back;
  grow();
  expect(back).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("link", { name: "Carrera" }));
  grow();
  expect(back).toHaveBeenCalledTimes(1);
  fireEvent.wheel(window);
  grow();
  expect(back).toHaveBeenCalledTimes(1);
  // What has loaded also changes where you are, without any scrolling.
  at("a", -900); at("b", 100); at("c", 900);
  grow();
  await waitFor(() => expect(marked()).toEqual(["Puntos"]));
  vi.unstubAllGlobals();
});
it("con una sola parte no hace falta índice", () => {
  render(<PageIndex sections={sections.slice(0, 1)} />);
  expect(screen.queryByRole("navigation")).toBeNull();
});
