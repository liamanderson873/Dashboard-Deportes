import { replayAt, type Replay, type ReplayShot, type ReplayTeam } from "./replay";

export type RoundTeam = ReplayTeam & { code: string };
export type RoundMatch = Pick<Replay, "id" | "shots"> & { home: RoundTeam; away: RoundTeam };
export type Round = { day: number; matches: RoundMatch[] };

/** Metres each pitch takes on the table, its gap and its board included, and how much the depth shrinks seen from the stand. */
const SEAT_WIDE = 123, SEAT_DEEP = 114, FLAT = 0.66, BOARD = 70;
/** Order in which the rows take the pitches left over, so the table stays even. */
const SPARE: Record<string, number[]> = { "2,1": [1], "3,1": [1], "3,2": [0, 2], "4,1": [2], "4,2": [1, 2], "4,3": [1, 2, 3] };
/** How many pitches go in each row, from the back of the table to the front: whatever draws them biggest in that room, and among equals the table that fills it. */
export function roundRows(n: number, width: number, height: number): number[] {
  if (width < 700 || n < 5) return Array.from({ length: Math.ceil(n / 2) }, (_, i) => Math.min(2, n - i * 2));
  const tables = [2, 3, 4].map((rows) => {
    const spare = SPARE[`${rows},${n % rows}`] ?? [], table = Array.from({ length: rows }, (_, r) => Math.floor(n / rows) + (spare.includes(r) ? 1 : 0));
    return { table, size: Math.min(width / (Math.max(...table) * SEAT_WIDE), (height - BOARD) / (rows * SEAT_DEEP * FLAT)) };
  });
  return tables.reduce((best, t) => (t.size > best.size * 0.88 && (t.size > best.size || best.table.length === 2) ? t : best)).table;
}

export const roundLength = (matches: RoundMatch[]) => Math.max(90, ...matches.map((m) => m.shots.at(-1)?.time ?? 0)) + 1.5;

/** Minutes a goal stays lit. */
export const NEWS = 6;

/** Every board of the round once the clock reaches `minute`. */
export function roundAt(matches: RoundMatch[], minute: number) {
  const boards = matches.map((match) => {
    const { shown, home, away } = replayAt(match.shots, minute), last = shown.findLast((s) => s.goal);
    return { home: home.goals, away: away.goals, shots: shown.length, latest: last && minute - last.time < NEWS ? last : null };
  });
  return { boards, goals: boards.reduce((n, b) => n + b.home + b.away, 0), shots: boards.reduce((n, b) => n + b.shots, 0) };
}

const slimShot = ({ time, label, home, goal, own, outcome, xg, x, y, player }: ReplayShot): ReplayShot => ({
  time, label, home, goal, own, outcome, xg, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, player,
});
/** What the stage needs of each match, to send it to the browser. */
export const slimRound = (matches: RoundMatch[]): RoundMatch[] =>
  matches.map(({ id, home, away, shots }) => ({ id, home, away, shots: shots.map(slimShot) }));
