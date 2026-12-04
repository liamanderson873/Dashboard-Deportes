import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./club-colors";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const color = (block: string, name: string) => {
  const found = block.match(new RegExp(`--section-${name}:\\s*(#[0-9a-f]{6})`));
  if (!found) throw new Error(`Missing section ${name}`);
  return found[1];
};

describe.each(["estadisticas", "modelos"])("%s palette", section => {
  const escaped = `:root:has([data-football-section="${section}"]) {`;
  const block = css.split(escaped)[1]?.split("}")[0] ?? "";
  it("keeps surface text, accent buttons and the saturated page readable", () => {
    expect(contrastRatio("#ffffff", color(block, "base"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#ffffff", color(block, "deep"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#ffffff", color(block, "accent"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color(block, "readable"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color(block, "readable"), color(block, "soft"))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(color(block, "deep"), color(block, "soft"))).toBeGreaterThanOrEqual(4.5);
  });
});
