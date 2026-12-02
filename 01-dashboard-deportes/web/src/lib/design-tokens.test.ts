import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { clubVars, contrastRatio as contrast } from "./club-colors";
import { CLUB_COLORS } from "./club-colors-data";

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
    new RegExp(`--${name}:\\s*[^;\\n]*?(#[0-9a-fA-F]{6})`),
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
  expect(panelToken("on-accent")).toBe("#ffffff");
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

  it("uses the approved light sport surface", () => {
    expect(token("bg", theme)).toBe(theme === "football" ? "#dbe8df" : "#eddfc9");
  });
});

function blockAfter(selector: string): string {
  const at = css.indexOf(selector);
  if (at < 0) throw new Error(`${selector} not found`);
  return css.slice(at + selector.length).split("}")[0];
}

it("keeps leader names and metadata readable over every club tint", () => {
  // Two classes outrank the white-surface :is() list (which includes a span).
  const block = blockAfter("\n.ranking-card.ranking-card-leader {");
  const mix = (color: string) => "#" + [1, 3, 5].map((i) =>
    Math.round(parseInt(color.slice(i, i + 2), 16) * .22 + parseInt("#0f1113".slice(i, i + 2), 16) * .78)
      .toString(16).padStart(2, "0"),
  ).join("");
  for (const sport of Object.values(CLUB_COLORS))
    for (const [color] of Object.values(sport))
      for (const name of ["fg", "muted", "subtle", "accent"])
        expect(contrast(read(block, name), mix(color)), `${name} on ${color} leader`).toBeGreaterThanOrEqual(4.5);
});
// The NBA rule only overrides the accent; the rest comes from the base rule.
function panelBlock(theme: string): string {
  const base = blockAfter("\n.analysis-panel {");
  return theme === "nba"
    ? blockAfter(':root:has([data-sport="nba"]) .analysis-panel {') + base
    : base;
}
const PANEL_TEXT_DARK = ["fg", "muted", "subtle", "accent", "loss"];
const PANEL_BG_DARK = ["bg", "card", "surface-2", "accent-soft"];
const allClubColours = Object.values(CLUB_COLORS).flatMap((sport) =>
  Object.values(sport).map(([color]) => color),
);

describe.each(["football", "nba"])("%s dark analysis surfaces", (theme) => {
  it("keeps reading labels and chart details above AA contrast", () => {
    const block = panelBlock(theme);
    const get = (name: string) => read(block, name);
    for (const text of PANEL_TEXT_DARK)
      for (const bg of PANEL_BG_DARK)
        expect(
          contrast(get(text), get(bg)),
          `${text} on ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
  });

  // The hex fallback alone is not enough: inside a club scope the panel accent
  // is whatever clubVars put in --club-accent, so every club must pass too.
  it("reads the guarded club accent, never the raw --club", () => {
    const block = panelBlock(theme);
    expect(block).toMatch(/--accent:\s*var\(--club-accent,/);
    expect(block).not.toMatch(/--accent:\s*var\(--club,/);
    const get = (name: string) => read(block, name);
    expect(allClubColours.length).toBeGreaterThan(100);
    for (const color of allClubColours) {
      const accent = clubVars(color)["--club-accent"];
      expect(accent, color).toMatch(/^#[a-f0-9]{6}$/i);
      for (const bg of PANEL_BG_DARK)
        expect(
          contrast(accent, get(bg)),
          `${color} accent on panel ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

// Chelsea's blue (1.94:1 on graphite) and Villa's claret must never reach
// panel text or focus rings.
it("test_dark_club_colour_falls_back_to_light_accent", () => {
  for (const color of ["#034694", "#670e36"]) {
    const vars = clubVars(color);
    expect(vars["--club"]).toBe(color);
    expect(contrast(vars["--accent"], "#dbe8df")).toBeGreaterThanOrEqual(4.5);
    expect(vars["--club-accent"]).toBe("#f2f3f5");
  }
  expect(css).not.toMatch(/\.analysis-panel[^{]*\{[^}]*--accent:\s*var\(--club,/);
});
