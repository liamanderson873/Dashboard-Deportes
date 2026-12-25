/** One goal of the season, small enough to send hundreds: [minute, added time, match, scored by the home side, own goal, player]. */
export type ClockGoal = readonly [minute: number, added: number, match: number, home: 0 | 1, own: 0 | 1, player: string];
export type ClockTeam = { id: number; localId: number | null; name: string; short: string };
export type ClockMatch = { id: number; home: number; away: number; score: readonly [number, number] };
export type GoalClockData = { teams: ClockTeam[]; matches: ClockMatch[]; goals: ClockGoal[] };

/** Slices the dial keeps for the added time of each half. */
const FIRST_ADDED = 5, SECOND_ADDED = 9;
export const SLICES = 90 + FIRST_ADDED + SECOND_ADDED;
/** Where the second half begins on the dial. */
export const HALF = 45 + FIRST_ADDED;

/** Slice of the dial of a goal, from 0: the added time of each half has a place of its own. */
export function sliceOf(minute: number, added = 0): number {
  if (minute <= 45) return added > 0 && minute === 45 ? 44 + Math.min(added, FIRST_ADDED) : Math.max(1, minute) - 1;
  return added > 0 && minute >= 90 ? HALF + 44 + Math.min(added, SECOND_ADDED) : HALF + Math.min(minute, 90) - 46;
}
/** What a watch would say at a slice. */
export function sliceLabel(slice: number): string {
  if (slice < 45) return `${slice + 1}′`;
  if (slice < HALF) return `45+${slice - 44}′`;
  return slice < HALF + 45 ? `${slice - HALF + 46}′` : `90+${slice - HALF - 44}′`;
}

export type PlacedGoal = { index: number; slice: number; /** Place in the pile of its slice, from 0. */ level: number; scorer: number; loser: number };
/** Every goal on its slice, piled up in the order they were scored. With a club, only its goals, and those it conceded on a pile apart. */
export function placeGoals({ goals, matches }: GoalClockData, club: number | null): PlacedGoal[] {
  const piles = new Map<string, number>();
  return goals.flatMap(([minute, added, match, home], index) => {
    const m = matches[match], [scorer, loser] = home ? [m.home, m.away] : [m.away, m.home];
    if (club !== null && scorer !== club && loser !== club) return [];
    const slice = sliceOf(minute, added), pile = `${slice}${club !== null && loser === club ? "-" : ""}`, level = piles.get(pile) ?? 0;
    piles.set(pile, level + 1);
    return [{ index, slice, level, scorer, loser }];
  });
}

export type ClubCount = { id: number; goals: number };
const ranked = (counts: Map<number, number>): ClubCount[] => [...counts].map(([id, goals]) => ({ id, goals })).sort((a, b) => b.goals - a.goals || a.id - b.id);
/** What happens in the stretch of the dial from one slice to another, both included. */
export function stretchOf(placed: PlacedGoal[], from: number, to: number) {
  const scored = new Map<number, number>(), conceded = new Map<number, number>();
  const inside = placed.filter((g) => g.slice >= from && g.slice <= to);
  for (const g of inside) {
    scored.set(g.scorer, (scored.get(g.scorer) ?? 0) + 1);
    conceded.set(g.loser, (conceded.get(g.loser) ?? 0) + 1);
  }
  return { goals: inside, scored: ranked(scored), conceded: ranked(conceded) };
}
