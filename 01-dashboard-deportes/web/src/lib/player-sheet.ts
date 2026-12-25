import { ENOUGH_TRIES, type Entry } from "./league-cross";
import { metricKeys, metricValue, PLAYER_RATIOS, RANK_MINUTES, type Aggregate, type Metric, type MetricMode, type PlayerTeam } from "./player-analytics";

/** What is told of a player, by aspect of the game. */
export const PLAYER_ASPECTS: readonly { id: string; label: string; keys: readonly Metric[] }[] = [
  { id: "ataque", label: "Ataque", keys: ["goals", "xg", "assists", "xa", "shots", "shotsOnTarget", "blockedShots", "bigChancesMissed", "woodwork"] },
  { id: "pase", label: "Pase", keys: ["keyPasses", "bigChancesCreated", "passes", "completedPasses", "passAccuracy", "crosses", "completedCrosses", "crossAccuracy", "longBalls", "completedLongBalls", "longBallAccuracy"] },
  { id: "balon", label: "Con el balón", keys: ["touches", "dribbles", "dribblesAttempted", "dribbleAccuracy", "ballCarries", "progressiveCarries", "foulsWon", "possessionLost", "dispossessed"] },
  { id: "defensa", label: "Defensa", keys: ["recoveries", "tackles", "tacklesWon", "interceptions", "clearances", "blocks", "duelsWon", "duelsLost", "aerialWon", "aerialLost", "errorsShot", "errorsGoal"] },
  { id: "disciplina", label: "Disciplina", keys: ["fouls", "yellow", "red", "offsides"] },
  { id: "porteria", label: "Portería", keys: ["saves", "shotsInsideSaved", "goalsConceded", "highClaims", "punches"] },
];

export type SheetPlayer = {
  id: number; name: string; team: string; localId: number | null; minutes: number; matches: number;
  /** One per statistic, in the order of `metricKeys`; null when it says nothing. */
  totals: (number | null)[];
  /** Minutes and matches with the statistic, only where some are missing. */
  gaps: Record<number, [minutes: number, matches: number]>;
};
const round = (v: number) => Math.round(v * 100) / 100;

/** The players of a position that have played enough to be compared. */
export function sheetField(rows: readonly Aggregate[], teams: readonly PlayerTeam[]): SheetPlayer[] {
  return rows.filter((r) => r.minutes >= RANK_MINUTES).map((row) => {
    const team = teams.find((t) => t.id === row.teamIds.at(-1)), gaps: SheetPlayer["gaps"] = {};
    const totals = metricKeys.map((key, i) => {
      const total = row.totals[key], tries = PLAYER_RATIOS[key]?.[1];
      if (total === null || row.coveredMinutes[key] < row.minutes * 0.75 || (tries && (row.totals[tries] ?? 0) < ENOUGH_TRIES)) return null;
      if (row.coveredMinutes[key] !== row.minutes) gaps[i] = [row.coveredMinutes[key], row.coveredMatches[key]];
      return round(total);
    });
    return { id: row.player.id, name: row.player.name, team: team?.name ?? "", localId: team?.localId ?? null, minutes: row.minutes, matches: row.matches, totals, gaps };
  });
}

/** The same players counted in total, per match or per 90 minutes. */
export function fieldEntries(field: readonly SheetPlayer[], mode: MetricMode): Entry[] {
  return field.map(({ id, name, localId, minutes, matches, totals, gaps }) => {
    const values: Record<string, number> = {};
    metricKeys.forEach((key, i) => {
      if (totals[i] === null) return;
      const [covered, games] = gaps[i] ?? [minutes, matches];
      values[key] = metricValue({ totals: { [key]: totals[i] }, coveredMinutes: { [key]: covered }, coveredMatches: { [key]: games } } as unknown as Aggregate, key, mode)!;
    });
    return { id, name, localId, values };
  });
}
