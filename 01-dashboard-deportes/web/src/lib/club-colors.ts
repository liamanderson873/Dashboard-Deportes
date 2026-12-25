import type { CSSProperties } from "react";
import { foldTableName } from "./fold-name";
import { CLUB_COLORS, COMPETITION_COLORS, type ClubEntry } from "./club-colors-data";
import logos from "./team-logos.json";

export type TeamKey = { id?: number | string | null; name?: string | null };
type Sport = "football" | "nba";

const FALLBACK_COMPETITION = "#8b929a";

function nameKey(text: string): string {
  return foldTableName(text).replace(/[.'’]/g, "").replace(/\s+/g, " ").trim();
}

const byName: Record<Sport, Map<string, string>> = {
  football: buildNameIndex("football"),
  nba: buildNameIndex("nba"),
};

function buildNameIndex(sport: Sport): Map<string, string> {
  const index = new Map<string, string>();
  const official = logos[sport] as Record<string, { name: string }>;
  const entries = CLUB_COLORS[sport] as Record<number, ClubEntry>;
  for (const [id, [color, ...aliases]] of Object.entries(entries)) {
    const names = [official[id]?.name, ...aliases].filter(Boolean) as string[];
    for (const name of names) {
      const key = nameKey(name);
      if (!index.has(key)) index.set(key, color);
    }
  }
  return index;
}

export function clubColor(sport: Sport, team: TeamKey): string | null {
  if (team.id != null) {
    const entry = (CLUB_COLORS[sport] as Record<string, ClubEntry>)[String(team.id)];
    if (entry) return entry[0];
  }
  if (team.name) return byName[sport].get(nameKey(team.name)) ?? null;
  return null;
}

/** The team with its id: data from the shot provider only brings names. */
export function footballClub(team: TeamKey): TeamKey {
  if (team.id != null || !team.name) return team;
  const key = nameKey(team.name), official = logos.football as Record<string, { name: string }>;
  const found = Object.entries(CLUB_COLORS.football as Record<string, ClubEntry>).find(([id, [, ...aliases]]) => [official[id]?.name, ...aliases].some((name) => name && nameKey(name) === key));
  return found ? { ...team, id: found[0] } : team;
}

export function competitionColor(slug: string): string {
  return COMPETITION_COLORS[slug] ?? FALLBACK_COMPETITION;
}

export function accentFor(sport: Sport, team: TeamKey | null, competition: string): string {
  return (team && clubColor(sport, team)) || competitionColor(competition);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function readableOn(color: string, background: string): boolean {
  return contrastRatio(color, background) >= 4.5;
}

/**
 * Every dark surface club accent text can sit on: the page (#17191c), page
 * and panel cards (#202328, #2a2e34) and the accent-soft tints. An accent must
 * read on all of them, not just the page, because .analysis-panel and hovered
 * rows put the same --accent on lighter graphite.
 */
export const DARK_SURFACES = [
  "#17191c",
  "#202328",
  "#2a2e34",
  "#2e2224",
  "#2e2320",
  "#33292b",
  "#342a28",
] as const;
const LIGHT_TEXT = "#f2f3f5";
const DARK_TEXT = "#121418";
const WHITE = "#ffffff";

/** A club colour lightened just enough to be told from a dark plate. */
export function onDark(color: string): string {
  let rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const hex = () => "#" + rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
  while (contrastRatio(hex(), "#0d1411") < 3) rgb = rgb.map((c) => c + (255 - c) * 0.12);
  return hex();
}

/** Inline style made only of CSS custom properties. */
export type ClubVars = CSSProperties & Record<`--${string}`, string>;

/**
 * The only way pages and components set club styling. --accent takes the club
 * colour only when it reads on every graphite surface (DARK_SURFACES), and
 * --club-accent repeats it so .analysis-panel can read the guarded value with
 * its own fallback. --club-ink only when it reads on
 * white (otherwise it resets, so nested rows do not inherit a neighbour's),
 * and --on-accent is whichever text colour contrasts more with --accent.
 */
export function clubVars(color: string | null): ClubVars {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return { "--club": "initial", "--club-ink": "initial" };
  const darkAccent = DARK_SURFACES.every((bg) => readableOn(color, bg))
    ? color
    : LIGHT_TEXT;
  let accent = color;
  while (!["#ffffff", "#dbe8df", "#eddfc9"].every((bg) => readableOn(accent, bg))) {
    accent = "#" + [1, 3, 5].map((i) => Math.floor(parseInt(accent.slice(i, i + 2), 16) * .9).toString(16).padStart(2, "0")).join("");
  }
  const onAccent =
    contrastRatio(DARK_TEXT, accent) >= contrastRatio(WHITE, accent)
      ? DARK_TEXT
      : WHITE;
  return {
    "--club": color,
    "--club-ink": readableOn(color, WHITE) ? color : "initial",
    "--accent": accent,
    "--club-readable": accent,
    "--club-accent": darkAccent,
    "--on-accent": onAccent,
  };
}

/** Secondary colours are reserved for the visited club, never league tables. */
const SECONDARY: Record<Sport, Record<string, string>> = {
  football: { "1000001403": "#17408f", "1000001460": "#f2b600", "1000001398": "#1c1f22", "1000001270": "#1d3f94", "81": "#164a99", "86": "#273b91", "78": "#193e80", "90": "#086a43", "5335": "#087443", "77": "#302b2b", "95": "#242b31", "94": "#174f9d" },
  nba: { "1610612747": "#552583", "1610612744": "#1d428a", "1610612738": "#005a2b", "1610612752": "#006bb6", "1610612739": "#6f263d" },
};

/** Clubs that play in white although their brand colour is another. */
const WHITE_SHIRTS = new Set(["7", "10", "18", "63", "73", "86", "95", "341", "516", "559", "1000001388", "1000001395", "1000001458"]);

/** What a drawn shirt wears: white body and brand sleeves for the clubs that play in white. */
export function shirtColors(team: TeamKey): { color: string | null; trim: string | null } {
  const brand = clubColor("football", team), id = String(team.id);
  return WHITE_SHIRTS.has(id) ? { color: "#ffffff", trim: brand } : { color: brand, trim: SECONDARY.football[id] ?? null };
}

export function clubProfileVars(sport: Sport, team: TeamKey): ClubVars {
  const color = clubColor(sport, team);
  const vars = clubVars(color);
  const secondary = SECONDARY[sport][String(team.id)] ?? color;
  return { ...vars, "--club-secondary": secondary ?? "initial", "--club-nav": secondary && readableOn(secondary, WHITE) ? secondary : vars["--accent"] ?? "initial" };
}

/**
 * For rows inside white surfaces: only the stripe colour and its readable ink.
 * Never --accent/--on-accent, so row text keeps the surface own accent.
 */
export function clubStripeVars(color: string | null): ClubVars {
  if (!color) return { "--club": "initial", "--club-ink": "initial" };
  return {
    "--club": color,
    "--club-ink": readableOn(color, WHITE) ? color : "initial",
  };
}

/**
 * For a match plate inside a white surface: the home club takes the left
 * stripe (and the ink, as in clubStripeVars), the away club the right stripe.
 */
export function matchStripeVars(
  home: string | null,
  away: string | null,
): ClubVars {
  return { ...clubStripeVars(home), "--club-away": away ?? "initial" };
}
