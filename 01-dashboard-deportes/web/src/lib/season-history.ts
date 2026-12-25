import type { CompetitionCode } from "./competitions";

/** One team in one season: a letter per match (W, D or L), in order. */
export type SeasonRun = { id: number; season: number; competition: CompetitionCode; results: string };
/** Past results by competition, season and team, as `scripts/pack-history.mjs` writes them. */
export type HistoryFile = Partial<Record<CompetitionCode, Record<string, Record<string, string>>>>;

export const runKey = (run: Pick<SeasonRun, "id" | "season">) => `${run.id}-${run.season}`;

/** Points before the first match and after each one. */
export function climbOf(results: string, winPoints = 3): number[] {
  let total = 0;
  return [0, ...[...results].map((r) => (total += r === "W" ? winPoints : r === "D" ? 1 : 0))];
}

/** The database first; the file only adds the seasons that the database does not have. */
export function mergeRuns(stored: SeasonRun[], file: HistoryFile | null): SeasonRun[] {
  const known = new Set(stored.map((run) => `${run.competition}-${run.season}`));
  const added = Object.entries(file ?? {}).flatMap(([code, seasons]) =>
    Object.entries(seasons).filter(([season]) => !known.has(`${code}-${season}`)).flatMap(([season, teams]) =>
      Object.entries(teams).map(([id, results]) => ({ id: Number(id), season: Number(season), competition: code as CompetitionCode, results }))));
  return [...stored, ...added].sort((a, b) => b.season - a.season || a.id - b.id);
}

/** What to show first next to a season: the same team a year before, or the best team of the league now. */
export function firstRival(runs: SeasonRun[], me: SeasonRun): SeasonRun | undefined {
  const before = runs.filter((run) => run.id === me.id && run.season < me.season).sort((a, b) => b.season - a.season)[0];
  const points = (run: SeasonRun) => climbOf(run.results).at(-1)!;
  return before ?? runs.filter((run) => run.season === me.season && run.competition === me.competition && run.id !== me.id)
    .sort((a, b) => points(b) - points(a))[0];
}
