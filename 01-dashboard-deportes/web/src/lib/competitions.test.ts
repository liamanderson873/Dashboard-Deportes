import { describe, expect, it } from "vitest";
import {
  COMPETITIONS,
  competitionBySlug,
  formatSeason,
  parseSeason,
  pointsForWin,
} from "@/lib/competitions";

describe("competitions", () => {
  it("test_competitions_are_the_six_leagues_in_order", () => {
    expect(COMPETITIONS.map((c) => [c.code, c.slug, c.name, c.country])).toEqual([
      ["PD", "pd", "LaLiga", "España"],
      ["SD", "sd", "Segunda División", "España"],
      ["PL", "pl", "Premier League", "Inglaterra"],
      ["SA", "sa", "Serie A", "Italia"],
      ["BL1", "bl1", "Bundesliga", "Alemania"],
      ["FL1", "fl1", "Ligue 1", "Francia"],
    ]);
  });

  it("test_competition_by_slug_is_case_insensitive_and_unknown_is_undefined", () => {
    expect(competitionBySlug("pd")?.code).toBe("PD");
    expect(competitionBySlug("BL1")?.code).toBe("BL1");
    expect(competitionBySlug("Fl1")?.name).toBe("Ligue 1");
    expect(competitionBySlug("xx")).toBeUndefined();
    expect(competitionBySlug("")).toBeUndefined();
  });

  it("test_format_season", () => {
    expect(formatSeason(2026)).toBe("2026-27");
    expect(formatSeason(2024)).toBe("2024-25");
    expect(formatSeason(2099)).toBe("2099-00");
  });

  it("test_parse_season_accepts_four_digit_years_in_range", () => {
    expect(parseSeason("2026")).toBe(2026);
    expect(parseSeason("1928")).toBe(1928);
    for (const bad of ["abc", "1799", "20260", "26", "", "2026.5", " 2026"]) {
      expect(parseSeason(bad)).toBeNull();
    }
  });
});

it("uses historical win points rather than modern scoring for every archive", () => {
  expect(pointsForWin("PD", 1994)).toBe(2);
  expect(pointsForWin("PD", 1995)).toBe(3);
  expect(pointsForWin("PL", 1980)).toBe(2);
  expect(pointsForWin("PL", 1981)).toBe(3);
  expect(pointsForWin("SA", 1993)).toBe(2);
  expect(pointsForWin("FL1", 1988)).toBe(3);
});
