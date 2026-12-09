export type EvidenceBin = { n: number; predicted: number; observed: number };
export const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
export const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
export function evidenceBins(
  value: unknown,
  probabilities = true,
): EvidenceBin[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const b = record(item);
    return Number.isInteger(b.n) &&
      Number(b.n) > 0 &&
      finite(b.predicted) &&
      finite(b.observed) &&
      b.predicted >= 0 &&
      b.observed >= 0 &&
      (!probabilities || (b.predicted <= 1 && b.observed <= 1))
      ? [{ n: Number(b.n), predicted: b.predicted, observed: b.observed }]
      : [];
  });
}
/** Binomial Wilson interval for descriptive frequency uncertainty, not model uncertainty. */
export function wilson(observed: number, n: number): [number, number] {
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    observed < 0 ||
    observed > 1 ||
    !Number.isFinite(observed)
  )
    throw new Error("Invalid bin");
  const z = 1.96,
    denominator = 1 + (z * z) / n;
  const centre = (observed + (z * z) / (2 * n)) / denominator;
  const half =
    (z * Math.sqrt((observed * (1 - observed)) / n + (z * z) / (4 * n * n))) /
    denominator;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}
export type FootballHistoryRow = {
  match_id: number;
  home: string;
  away: string;
  kickoff: string;
  issued_at: string;
  data_cutoff: string;
  model_version: string;
  home_rate: number;
  away_rate: number;
  p_home: number;
  p_draw: number;
  p_away: number;
  home_goals: number | null;
  away_goals: number | null;
  result_status?: "resolved" | "scheduled" | "awaiting_result" | "unavailable";
  current_kickoff?: string | null;
};
export type FootballForecastStatus = {
  checkedAt: string | null;
  detailUpdatedAt: string | null;
  total: number;
  resolved: number;
  scheduled: number;
  awaitingResult: number;
  unavailable: number;
};
export function historyScore(rows: FootballHistoryRow[]) {
  const resolved = rows.filter(
    (r) => r.home_goals !== null && r.away_goals !== null,
  );
  if (!resolved.length) return null;
  const scores = resolved.map((r) => {
    const actual =
      r.home_goals! > r.away_goals! ? 0 : r.home_goals === r.away_goals ? 1 : 2;
    const probabilities = [r.p_home, r.p_draw, r.p_away];
    return {
      brier: probabilities.reduce(
        (s, p, i) => s + (p - Number(i === actual)) ** 2,
        0,
      ),
      logloss: -Math.log(Math.max(1e-15, probabilities[actual])),
      mae:
        (Math.abs(r.home_rate - r.home_goals!) +
          Math.abs(r.away_rate - r.away_goals!)) /
        2,
    };
  });
  return {
    n: resolved.length,
    brier: scores.reduce((s, r) => s + r.brier, 0) / scores.length,
    logloss: scores.reduce((s, r) => s + r.logloss, 0) / scores.length,
    mae: scores.reduce((s, r) => s + r.mae, 0) / scores.length,
  };
}
