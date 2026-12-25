// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Link from "./Link";

vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean | null }) => <a data-ahead={String(prefetch)} {...props} />,
}));
afterEach(cleanup);

it("asks for the page only when the pointer reaches the link", () => {
  const over = vi.fn();
  render(<Link href="/pd/2026" onMouseEnter={over}>LaLiga</Link>);
  const link = screen.getByRole("link", { name: "LaLiga" });
  expect(link.dataset.ahead).toBe("false");
  fireEvent.mouseEnter(link);
  expect(link.dataset.ahead).toBe("null");
  expect(over).toHaveBeenCalledOnce();
});

it("never asks ahead where the link forbids it", () => {
  render(<Link href="/nba/2026" prefetch={false}>NBA</Link>);
  const link = screen.getByRole("link", { name: "NBA" });
  fireEvent.mouseEnter(link);
  expect(link.dataset.ahead).toBe("false");
});
