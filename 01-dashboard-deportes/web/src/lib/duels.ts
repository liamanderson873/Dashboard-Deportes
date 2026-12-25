import type { SeasonResult } from "./season-table";

/** A slice of the ring, in turns from the top and clockwise. */
type Slice = [from: number, to: number];
export type Duel = SeasonResult & {
  /** Null in a draw. */
  winner: number | null;
  /** Where the match sits on the ring of each team. */
  at: Record<number, Slice>;
};
export type DuelTeam = { id: number; slice: Slice; won: number; drawn: number; lost: number };

const GAP = 0.006;

/** Teams around a ring, in the given order, each as wide as the matches it has played times its weight. */
export function duelWheel(order: number[], results: SeasonResult[], weight: (id: number) => number = () => 1): { teams: DuelTeam[]; duels: Duel[] } {
  const place = new Map(order.map((id, i) => [id, i]));
  const games = results.filter((r) => place.has(r.home) && place.has(r.away));
  const duels = games.map((r): Duel => ({ ...r, winner: r.hg === r.ag ? null : r.hg > r.ag ? r.home : r.away, at: {} }));
  const total = games.reduce((sum, r) => sum + weight(r.home) + weight(r.away), 0);
  const unit = total ? (1 - GAP * order.length) / total : 0;
  let from = 0;
  const teams = order.map((id) => {
    const own = duels.filter((d) => d.home === id || d.away === id), start = from;
    // Ribbons leave in the order their rivals come around the ring, so they cross as little as possible.
    const away = (d: Duel) => (place.get(d.home === id ? d.away : d.home)! - place.get(id)! + order.length) % order.length;
    own.sort((a, b) => away(b) - away(a) || a.date.localeCompare(b.date)).forEach((d) => { d.at[id] = [from, (from += unit * weight(id))]; });
    const slice: Slice = [start, from];
    from += GAP;
    const won = own.filter((d) => d.winner === id).length, drawn = own.filter((d) => d.winner === null).length;
    return { id, slice, won, drawn, lost: own.length - won - drawn };
  });
  return { teams, duels };
}
