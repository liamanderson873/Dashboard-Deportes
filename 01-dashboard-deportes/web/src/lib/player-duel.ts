import { FEWER } from "./league-cross";
import { metricValue, type Aggregate, type Metric, type MetricMode } from "./player-analytics";

/** Which of the two is ahead in a statistic, as it reads on the page. Nobody when it is unknown or the same. */
export function aheadIn(one: Aggregate, two: Aggregate, metric: Metric, mode: MetricMode): 0 | 1 | null {
  const [a, b] = [one, two].map((row) => { const v = metricValue(row, metric, mode); return v === null ? null : Math.round(v * 100); });
  if (a === null || b === null || a === b) return null;
  return a > b !== FEWER.has(metric) ? 0 : 1;
}

/** In how many of those statistics each one is ahead. */
export function tally(one: Aggregate, two: Aggregate, metrics: readonly Metric[], mode: MetricMode): [number, number] {
  const winners = metrics.map((metric) => aheadIn(one, two, metric, mode));
  return [winners.filter((w) => w === 0).length, winners.filter((w) => w === 1).length];
}
