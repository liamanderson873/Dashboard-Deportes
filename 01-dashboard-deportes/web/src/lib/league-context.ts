import { notFound } from "next/navigation";
import type { Sql } from "postgres";
import type { Competition, CompetitionCode } from "@/lib/competitions";
import {
  getAvailableSeasons,
  getSeasonClubs,
  getSeasonsByCompetition,
  type SeasonClub,
} from "@/lib/queries/standings";
import { getLatestResults } from "@/lib/queries/matches";
import { getEnrichedMatchLinks } from "@/lib/queries/players";
import type { MatchRow } from "@/lib/matches";
import { resolveRoute } from "@/lib/route-params";

export type LeagueContext = {
  competition: Competition;
  season: number;
  seasons: number[];
  seasonsByCompetition: Partial<Record<CompetitionCode, number[]>>;
  /** Clubs of the season, for the row of crests in the header. */
  clubs?: SeasonClub[];
  /** Last results, for the board beside the pitch. */
  latest?: MatchRow[];
  /** Match page of each result: they come from two providers, each with its own ids. */
  matchPages?: Record<number, number>;
};

/** Validates the route and loads what the shared header needs; 404s otherwise. */
export async function loadLeagueContext(
  sql: Sql,
  slug: string,
  rawSeason: string,
): Promise<LeagueContext> {
  const route = resolveRoute(slug, rawSeason);
  if (!route) notFound();
  const [seasons, seasonsByCompetition, clubs, latest, matchPages] = await Promise.all([
    getAvailableSeasons(sql, route.competition.code),
    getSeasonsByCompetition(sql),
    getSeasonClubs(sql, route.competition.code, route.season),
    getLatestResults(sql, route.competition.code, route.season),
    getEnrichedMatchLinks(sql, route.competition.code, route.season),
  ]);
  if (!seasons.includes(route.season)) notFound();
  return { ...route, seasons, seasonsByCompetition, clubs, latest, matchPages };
}
