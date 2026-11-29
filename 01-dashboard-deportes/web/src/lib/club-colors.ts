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

const GRAPHITE = "#17191c";
const LIGHT_TEXT = "#f2f3f5";
const DARK_TEXT = "#121418";
const WHITE = "#ffffff";

/** Inline style made only of CSS custom properties. */
export type ClubVars = CSSProperties & Record<`--${string}`, string>;

/**
 * The only way pages and components set club styling. --accent takes the club
 * colour only when it reads on graphite, --club-ink only when it reads on
 * white (otherwise it resets, so nested rows do not inherit a neighbour's),
 * and --on-accent is whichever text colour contrasts more with --accent.
 */
export function clubVars(color: string | null): ClubVars {
  if (!color) return { "--club": "initial", "--club-ink": "initial" };
  const accent = readableOn(color, GRAPHITE) ? color : LIGHT_TEXT;
  const onAccent =
    contrastRatio(DARK_TEXT, accent) >= contrastRatio(WHITE, accent)
      ? DARK_TEXT
      : WHITE;
  return {
    "--club": color,
    "--club-ink": readableOn(color, WHITE) ? color : "initial",
    "--accent": accent,
    "--on-accent": onAccent,
  };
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
