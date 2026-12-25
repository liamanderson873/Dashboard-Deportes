export type CompetitionCode = "PD" | "SD" | "PL" | "SA" | "BL1" | "FL1";

export type Competition = {
  code: CompetitionCode;
  slug: string;
  name: string;
  country: string;
};

export const COMPETITIONS: readonly Competition[] = [
  { code: "PD", slug: "pd", name: "LaLiga", country: "España" },
  { code: "SD", slug: "sd", name: "Segunda División", country: "España" },
  { code: "PL", slug: "pl", name: "Premier League", country: "Inglaterra" },
  { code: "SA", slug: "sa", name: "Serie A", country: "Italia" },
  { code: "BL1", slug: "bl1", name: "Bundesliga", country: "Alemania" },
  { code: "FL1", slug: "fl1", name: "Ligue 1", country: "Francia" },
];

export const competitionByCode = (code: CompetitionCode): Competition => COMPETITIONS.find((c) => c.code === code)!;

export function competitionBySlug(slug: string): Competition | undefined {
  const wanted = slug.toLowerCase();
  return COMPETITIONS.find((c) => c.slug === wanted);
}

/** 2026 -> "2026-27"; 2099 -> "2099-00". */
export function formatSeason(startYear: number): string {
  const end = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${end}`;
}

/** Four-digit integer year between 1800 and 2100, otherwise null. */
export function parseSeason(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  return year >= 1800 && year <= 2100 ? year : null;
}

/** Historical league scoring; disciplinary deductions are not inferred. */
export function pointsForWin(code: CompetitionCode, season: number): number {
  const introduced = { PD: 1995, SD: 1995, PL: 1981, SA: 1994, BL1: 1995, FL1: 1994 };
  if (code === "FL1" && season === 1988) return 3;
  return season >= introduced[code] ? 3 : 2;
}
