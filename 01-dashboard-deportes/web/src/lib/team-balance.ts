import type { TeamObservation } from "./statistics";

export type TeamBalance = { teamId: number; xg: number; against: number; origin: "provider" | "estimated" };

/** Expected goals for and against per match. One source only: provider and estimated values never mix. */
export function teamBalances(observations: TeamObservation[]): TeamBalance[] {
  const from = (origin: TeamBalance["origin"]) => {
    const teams = new Map<number, { xg: number; against: number; n: number }>();
    for (const o of observations) {
      const xg = o.metrics.xg, against = o.metrics.xga;
      if (o.origin !== origin || o.againstOrigin !== origin || xg == null || against == null) continue;
      const team = teams.get(o.teamId) ?? { xg: 0, against: 0, n: 0 };
      teams.set(o.teamId, { xg: team.xg + xg, against: team.against + against, n: team.n + 1 });
    }
    return [...teams].map(([teamId, t]) => ({ teamId, xg: t.xg / t.n, against: t.against / t.n, origin }));
  };
  const provider = from("provider"), estimated = from("estimated");
  return provider.length >= estimated.length ? provider : estimated;
}
