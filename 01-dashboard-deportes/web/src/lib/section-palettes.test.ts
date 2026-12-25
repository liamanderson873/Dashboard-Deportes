import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./club-colors";
import { COMPETITIONS } from "./competitions";
import { lookOf } from "./league-look";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const block = css.split(":root:has([data-football-section]) {")[1]?.split("}")[0] ?? "";
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt((hex.length === 4 ? hex.replace(/[^#]/g, "$&$&") : hex).slice(i, i + 2), 16));
/** What the browser paints: the league alone, or mixed with a neutral. */
const painted = (name: string, league: string) => {
  const value = block.match(new RegExp(`--section-${name}:\\s*([^;]+);`))?.[1];
  if (value === "var(--league)") return league;
  const [, share, other] = value?.match(/^color-mix\(in srgb, var\(--league\) (\d+)%, (#[0-9a-f]+)\)$/) ?? [];
  if (!other) throw new Error(`Missing section ${name}`);
  const [a, b] = [rgb(league), rgb(other)];
  return `#${a.map((v, i) => Math.round(v * +share / 100 + b[i] * (1 - +share / 100)).toString(16).padStart(2, "0")).join("")}`;
};

describe.each(COMPETITIONS.map((c) => c.slug))("estadísticas y laboratorio de %s", (slug) => {
  it("se leen con el color de su liga", () => {
    const [base, deep, accent, readable, soft] = ["base", "deep", "accent", "readable", "soft"].map((n) => painted(n, lookOf(slug).lit));
    for (const [ink, ground] of [["#ffffff", base], ["#ffffff", deep], ["#ffffff", accent], [readable, "#ffffff"], [readable, soft], [deep, soft]])
      expect(contrastRatio(ink, ground), `${ink} sobre ${ground}`).toBeGreaterThanOrEqual(4.5);
  });
});
