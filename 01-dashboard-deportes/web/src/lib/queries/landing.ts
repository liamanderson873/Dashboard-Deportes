import type { Sql } from "postgres";
import { COMPETITIONS, formatSeason, pointsForWin, type CompetitionCode } from "@/lib/competitions";
import { footballZones } from "@/lib/football-zones";
import { seasonOutlook, type SeasonOutlook } from "@/lib/season-outlook";
import { pointsSeries, tableAfter } from "@/lib/season-table";
import { upcomingForecasts, type UpcomingForecast } from "@/lib/upcoming";
import type { Replay } from "@/lib/replay";
import { getFootballModelReport } from "./football-models";
import {
  getFeaturedGoals, getReplays, getScorerCards, getSeasonResults, getShotTotals,
  type FeaturedGoal, type ScorerCard, type ShotTotals,
} from "./immersive";
import { nbaSeasons } from "./nba";

export type RaceTeam = { id: number; name: string; short: string; points: number[] };
export type Landing = {
  league: string;
  base: string;
  season: number;
  seasonLabel: string;
  matches: { football: number; nba: number };
  totals: ShotTotals;
  /** The code of each club is what fits on the split-flap board. */
  goals: (FeaturedGoal & { homeCode: string; awayCode: string })[];
  race: RaceTeam[];
  replays: Replay[];
  forecasts: UpcomingForecast[];
  forecastDate: string | null;
  scorers: ScorerCard[];
  outlook: SeasonOutlook | null;
  relegation: { from: number; to: number } | null;
};

/** Everything the presentation shows. Null while a season has no shots to tell a story with. */
export async function getLanding(sql: Sql, code: CompetitionCode, season: number, now: string): Promise<Landing | null> {
  const competition = COMPETITIONS.find((c) => c.code === code)!;
  const [goals, totals, played, replays, scorers, report, codes, [football], nba] = await Promise.all([
    getFeaturedGoals(sql, code, season),
    getShotTotals(sql, season),
    getSeasonResults(sql, code, season),
    getReplays(sql, code, season),
    getScorerCards(sql, code, season),
    getFootballModelReport(sql, code, season),
    sql`SELECT id, tla FROM teams WHERE tla IS NOT NULL`,
    sql`SELECT count(*)::int AS n FROM bsd_matches WHERE season = ${season} AND status = 'finished'`,
    nbaMatches(sql, season),
  ]);
  if (!goals.length || !played.results.length) return null;
  const tla = new Map(codes.map((r) => [Number(r.id), String(r.tla)]));
  const codeOf = (team: Replay["home"]) =>
    (team.localId !== null && tla.get(team.localId)) || team.short.replace(/\s/g, "").slice(0, 3).toUpperCase();
  const winPoints = pointsForWin(code, season);
  const series = pointsSeries(played.teams, played.results, winPoints);
  const names = new Map(played.teams.map((t) => [t.id, t]));
  const relegation = footballZones(competition.slug, season, played.teams.length).find((z) => z.key === "rel");
  return {
    league: competition.name,
    base: `/${competition.slug}/${season}`,
    season,
    seasonLabel: formatSeason(season),
    matches: { football: football.n, nba },
    totals,
    goals: goals.map((g) => ({ ...g, homeCode: codeOf(g.home), awayCode: codeOf(g.away) })),
    race: tableAfter(played.teams, played.results, Infinity, winPoints).map((row) => ({ ...names.get(row.id)!, points: series.get(row.id)! })),
    // Nobody opens a single shot there, so its details stay on the server.
    replays: replays.map((r) => ({ ...r, shots: r.shots.map((shot) => ({ ...shot, raw: undefined })) })),
    forecasts: upcomingForecasts(report?.fixtures ?? [], played.teams, now, 4),
    forecastDate: report?.created ?? null,
    scorers,
    outlook: report && seasonOutlook(played.teams, played.results, report.fixtures),
    relegation: relegation ? { from: relegation.from, to: relegation.to } : null,
  };
}

async function nbaMatches(sql: Sql, season: number) {
  if (!(await nbaSeasons(sql)).includes(season)) return 0;
  const [row] = await sql`SELECT count(*)::int AS n FROM nba_games WHERE season = ${season} AND status = 'finished'`;
  return row.n as number;
}
