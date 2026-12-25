export type LeagueLook = {
  /** What is painted on the grass. */
  word: string;
  /** The same on a narrow screen. */
  short?: string;
  /** Colour of what is active, under white text, and of the lines around it. Muted: it marks, it does not fill. */
  lit: string;
  /** Badge of the league, from the provider of the matches. */
  logo?: string;
};

const logo = (id: number) => `https://sports.bzzoiro.com/img/league/${id}/`;

export const LOOKS: Record<string, LeagueLook> = {
  pd: { word: "LALIGA", lit: "#b34a38", logo: logo(3) },
  sd: { word: "SEGUNDA", lit: "#2b716d", logo: logo(38) },
  pl: { word: "PREMIER LEAGUE", short: "PREMIER", lit: "#533069", logo: logo(1) },
  sa: { word: "SERIE A", lit: "#2f649f", logo: logo(4) },
  bl1: { word: "BUNDESLIGA", lit: "#96282f", logo: logo(5) },
  fl1: { word: "LIGUE 1", lit: "#3a4a8c", logo: logo(6) },
  nba: { word: "NBA", lit: "#96562c" },
};

export const lookOf = (slug: string): LeagueLook => LOOKS[slug] ?? LOOKS.pd;

export const lookVars = (look: LeagueLook): Record<`--${string}`, string> => ({ "--lit": look.lit, "--league": look.lit });
