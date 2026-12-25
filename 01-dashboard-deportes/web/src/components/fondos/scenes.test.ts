import { expect, it } from "vitest";
import { COMPETITIONS } from "@/lib/competitions";
import { DRAWINGS, type Drawing, nameScene, pitchScene } from "./field";

const slugs = [...COMPETITIONS.map((c) => c.slug), "nba"];

it("cuts the grass of every league in its own way", () => {
  expect(new Set(slugs.map((slug) => nameScene(slug))).size).toBe(slugs.length);
  expect(new Set(COMPETITIONS.map(({ slug }) => pitchScene(slug, "campo"))).size).toBe(COMPETITIONS.length);
});

it("chalks a different drawing in every section", () => {
  const drawings = Object.keys(DRAWINGS) as Drawing[];
  expect(new Set(drawings.map((d) => pitchScene("pd", d))).size).toBe(drawings.length);
});
