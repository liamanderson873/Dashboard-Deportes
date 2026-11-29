import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { contrastRatio as contrast } from "./club-colors";

const css = readFileSync(
  fileURLToPath(new URL("../app/globals.css", import.meta.url)),
  "utf8",
);

const baseTokens = css.match(/:root \{([^}]+)\}/)![1];
const nbaTokens = css.match(
  /:root:has\(\[data-sport="nba"\]\) \{([^}]+)\}/,
)![1];
const panelRule = css.match(
  /:is\(([^)]*)\):where\(:not\(\.analysis-panel \*\)\) \{([^}]+)\}/,
)!;
const panelSelectors = panelRule[1];
const panelTokens = panelRule[2];

// A token is a hex colour or var(--x, #hex); the hex fallback is what renders
// when the page sets no club colour.
function read(block: string, name: string): string {
  const m = block.match(
    new RegExp(`--${name}:\\s*(?:var\\(--[a-z-]+,\\s*)?(#[0-9a-fA-F]{6})`),
  );
  if (!m) throw new Error(`token --${name} not found`);
  return m[1];
}
function token(name: string, theme = "football"): string {
  return read(theme === "nba" ? nbaTokens + baseTokens : baseTokens, name);
}
function panelToken(name: string, theme = "football"): string {
  const hasOwn = new RegExp(`--${name}:`).test(panelTokens);
  return hasOwn ? read(panelTokens, name) : token(name, theme);
}

// Text on the graphite page, as [text, background].
const TEXT_PAIRS: [string, string][] = [
  ["fg", "bg"],
  ["fg", "surface-2"],
  ["muted", "bg"],
  ["muted", "surface-2"],
  ["subtle", "bg"],
  ["subtle", "surface-2"],
  ["accent", "bg"],
  ["accent", "surface-2"],
  ["accent", "accent-soft"],
  ["fg", "accent-soft"],
  ["on-ink", "ink"],
  ["on-ink-muted", "ink"],
];

// Text inside white panels (.bg-card, .rotulo), which redefine the text tokens.
const PANEL_TEXT = ["fg", "muted", "subtle", "accent"];
const PANEL_BG = ["card", "surface-2", "accent-soft"];

// Text on a filled accent (bg-accent text-on-accent), page and white panels.
it("test_text_on_accent_fill_meets_wcag_aa_contrast", () => {
  for (const theme of ["football", "nba"]) {
    expect(
      contrast(token("on-accent", theme), token("accent", theme)),
      `page on-accent on accent (${theme})`,
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(panelToken("on-accent", theme), panelToken("accent", theme)),
      `panel on-accent on accent (${theme})`,
    ).toBeGreaterThanOrEqual(4.5);
  }
});

// Every surface that paints var(--card) must sit in the single scope rule, and
// the rule must not apply inside the dark .analysis-panel.
it("test_white_surfaces_share_one_scope_rule_and_skip_analysis_panel", () => {
  for (const sel of [
    ".bg-card",
    ".rotulo",
    ".evolution-chart",
    ".selection-card",
    ".chart-legend-button",
    ".explore-dialog",
  ])
    expect(panelSelectors, sel).toContain(sel);
  expect(css.match(/--on-accent: #ffffff/g)).toHaveLength(1);
});

// Labels stay in sentence case and key figures share the italic display face.
it("test_labels_are_never_uppercase_and_figures_are_italic", () => {
  expect(css).not.toMatch(/text-transform:\s*uppercase/);
  const score = css.match(/\n\.score \{([^}]+)\}/)![1];
  expect(score).toContain("font-style: italic");
  expect(score).toContain("font-weight: 800");
});

// Tokens of the old light theme are gone.
it("test_old_theme_tokens_are_removed", () => {
  for (const name of ["hero-art", "sport-light", "court", "court-line", "zone-bottom"])
    expect(css, name).not.toMatch(new RegExp(`--${name}:`));
});

// White letters on filled chips and buttons.
const WHITE_ON = ["win", "draw", "loss"];

describe.each(["football", "nba"])("%s design tokens", (theme) => {
  it("test_every_text_pair_meets_wcag_aa_contrast", () => {
    for (const [text, background] of TEXT_PAIRS) {
      expect(
        contrast(token(text, theme), token(background, theme)),
        `--${text} on --${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("test_text_inside_white_panels_meets_wcag_aa_contrast", () => {
    for (const text of PANEL_TEXT)
      for (const bg of PANEL_BG)
        expect(
          contrast(panelToken(text, theme), panelToken(bg, theme)),
          `panel --${text} on --${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
    expect(token("card", theme)).toBe("#ffffff");
  });

  it("test_white_text_on_result_chips_meets_wcag_aa_contrast", () => {
    for (const fill of WHITE_ON) {
      expect(
        contrast("#ffffff", token(fill, theme)),
        `white on --${fill}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("test_page_is_dark_graphite", () => {
    expect(token("bg", theme)).toBe("#17191c");
  });
});

describe.each(["football", "nba"])("%s dark analysis surfaces", (theme) => {
  it("keeps reading labels and chart details above AA contrast", () => {
    const selector =
      theme === "nba"
        ? ':root:has([data-sport="nba"]) .analysis-panel {'
        : ".analysis-panel {";
    const block = css
      .slice(css.indexOf(selector) + selector.length)
      .split("}")[0];
    const get = (name: string) => read(block, name);
    for (const text of ["fg", "muted", "subtle", "accent", "loss"])
      for (const bg of ["bg", "card", "surface-2", "accent-soft"])
        expect(
          contrast(get(text), get(bg)),
          `${text} on ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
  });
});
