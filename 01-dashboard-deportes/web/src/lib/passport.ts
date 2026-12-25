import { groundOn } from "./grounds";
import type { Result } from "./standings";
import type { TeamMatch } from "./team";

export type Visit = {
  match: number; rival: number; short: string;
  ground: string; city: string | null; date: string;
  /** As it was at that ground: the home team first. */
  score: [home: number, away: number] | null;
  result: Result | null;
};

/** Every ground a team plays at: the ones it has been to, in order, and then the ones to come. */
export const visitsOf = (matches: TeamMatch[]): Visit[] =>
  matches.filter((m) => !m.isHome).map(({ match, opponent, goalsFor, goalsAgainst, result }) => {
    const date = match.utcDate.toISOString(), ground = groundOn(opponent.id, date);
    return {
      match: match.id, rival: opponent.id, short: opponent.shortName, ground: ground?.name ?? opponent.shortName, city: ground?.city ?? null,
      date, score: result ? [goalsAgainst!, goalsFor!] as [number, number] : null, result,
    };
  }).sort((a, b) => Number(!a.score) - Number(!b.score) || a.date.localeCompare(b.date));

/** The name of a ground in one line, or in the two most even ones. */
export function stampLines(name: string): string[] {
  const words = name.split(" ");
  if (name.length <= 14 || words.length === 1) return [name];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  return cuts.reduce((best, cut) => (longest(cut) < longest(best) ? cut : best));
}
