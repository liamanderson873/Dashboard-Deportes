import { metricValue, PLAYER_RATIOS, playerRows, type Metric, type PlayerData, type PlayerTeam } from "./player-analytics";
import type { StandingRow } from "./standings";
import { playerMetrics, teamMetrics, teamRanking, type TeamObservation } from "./statistics";
import { teamBalances } from "./team-balance";

/** Statistics where the first is the one with fewest. */
export const FEWER: ReadonlySet<string> = new Set([
  "ga", "xga", "fouls", "yellow", "red", "offsides", "errorsShot", "errorsGoal", "dispossessed", "possessionLost",
  "bigChancesMissed", "shotsOffTarget", "duelsLost", "aerialLost", "goalsConceded",
]);

/** A club per match, or a player per 90 minutes. Percentages are the ones of the whole season. */
export type Entry = { id: number; name: string; localId: number | null; values: Record<string, number> };
export type PlayerEntry = Entry & { position: string | null; minutes: number; teamId: number | null; team: string };

/** Every statistic of every club, per match. The xG comes from one source only, the one with more clubs. */
export function teamEntries(standings: StandingRow[], teams: PlayerTeam[], observations: TeamObservation[]): Entry[] {
  const origin = teamBalances(observations)[0]?.origin ?? "provider";
  const entries = new Map<number, Entry>(teams.map((t) => [t.id, { ...t, values: {} }]));
  const local = new Map(teams.flatMap((t) => (t.localId === null ? [] : [[t.localId, t.id]])));
  for (const { key, category } of teamMetrics) {
    for (const row of teamRanking(standings, teams, observations, { view: "teams", metric: key, mode: "game", origin, order: "desc", q: "", team: "", pos: "", min: "0" }).rows) {
      const entry = entries.get(category === "Resultados" ? local.get(row.id) ?? -1 : row.id);
      if (entry) entry.values[key] = row.value;
    }
  }
  return [...entries.values()].filter((e) => Object.keys(e.values).length > 0);
}

/** Tries a percentage needs before it says something. */
export const ENOUGH_TRIES = 20;
/** Every statistic of every player with at least one hour and a half, per 90 minutes. */
export function playerEntries(data: PlayerData): PlayerEntry[] {
  const teams = new Map(data.teams.map((t) => [t.id, t]));
  return playerRows(data).flatMap((row) => {
    if (row.minutes < 90) return [];
    const values: Record<string, number> = {};
    for (const { key } of playerMetrics) {
      const metric = key as Metric, value = metricValue(row, metric, "90"), tries = PLAYER_RATIOS[metric]?.[1];
      // Without the statistic in most of the minutes, or with a handful of tries, the figure misleads.
      if (value === null || row.coveredMinutes[metric] < row.minutes * 0.75 || (tries && (row.totals[tries] ?? 0) < ENOUGH_TRIES)) continue;
      values[key] = value;
    }
    const team = teams.get(row.teamIds.at(-1) ?? -1);
    return [{ id: row.player.id, name: row.player.name, position: row.player.position, minutes: row.minutes, teamId: team?.id ?? null, team: team?.name ?? "", localId: team?.localId ?? null, values }];
  });
}

const better = (key: string, a: number, b: number) => (FEWER.has(key) ? a - b : b - a);
/** Place of each one in a statistic, first the best. Ties share the place. */
export function placesOf(entries: readonly Entry[], key: string): Map<number, number> {
  const sorted = entries.filter((e) => e.values[key] !== undefined).sort((a, b) => better(key, a.values[key], b.values[key]));
  let place = 0;
  return new Map(sorted.map((e, i) => { if (!i || e.values[key] !== sorted[i - 1].values[key]) place = i + 1; return [e.id, place]; }));
}

export type CrossRow<T extends Entry = Entry> = T & { x: number; y: number; placeX: number; placeY: number; score: number };
export type Cross<T extends Entry = Entry> = { rows: CrossRow<T>[]; mean: [number, number]; r: number; line: (x: number) => number };
/** Two statistics face to face: first who stands out in both, and whether one goes with the other. */
export function crossOf<T extends Entry>(entries: readonly T[], keyX: string, keyY: string): Cross<T> | null {
  const both = entries.filter((e) => e.values[keyX] !== undefined && e.values[keyY] !== undefined), n = both.length;
  if (n < 3) return null;
  const xs = both.map((e) => e.values[keyX]), ys = both.map((e) => e.values[keyY]);
  const average = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / n, mx = average(xs), my = average(ys);
  const spread = (list: number[], m: number) => Math.sqrt(average(list.map((v) => (v - m) ** 2)));
  const sx = spread(xs, mx), sy = spread(ys, my), shared = average(xs.map((v, i) => (v - mx) * (ys[i] - my)));
  const placeX = placesOf(both, keyX), placeY = placesOf(both, keyY);
  const z = (key: string, v: number, m: number, s: number) => (s ? ((v - m) / s) * (FEWER.has(key) ? -1 : 1) : 0);
  const rows = both.map((e, i) => ({ ...e, x: xs[i], y: ys[i], placeX: placeX.get(e.id)!, placeY: placeY.get(e.id)!, score: z(keyX, xs[i], mx, sx) + z(keyY, ys[i], my, sy) }));
  return { rows: rows.sort((a, b) => b.score - a.score || a.id - b.id), mean: [mx, my], r: sx && sy ? shared / (sx * sy) : 0, line: (x) => my + (sx ? (shared / sx ** 2) * (x - mx) : 0) };
}

/** What one is among the first in, best place first. A place shared by many (nobody has seen a red card) says nothing. */
export function strengthsOf(entries: readonly Entry[], id: number, keys: readonly string[], most: number): { key: string; place: number; of: number }[] {
  return keys.flatMap((key) => {
    const places = placesOf(entries, key), place = places.get(id), level = [...places.values()].filter((p) => p === place).length;
    return place !== undefined && place <= most && level <= Math.max(1, places.size * 0.05) ? [{ key, place, of: places.size }] : [];
  }).sort((a, b) => a.place - b.place);
}

/** Round marks between two values, around `count` of them. */
export function scaleTicks(from: number, to: number, count: number): number[] {
  if (!(to > from)) return [from];
  const rough = (to - from) / count, power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * power).reduce((a, b) => (Math.abs(Math.log(b / rough)) < Math.abs(Math.log(a / rough)) ? b : a));
  const first = Math.ceil(from / step - 1e-9), last = Math.floor(to / step + 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}
