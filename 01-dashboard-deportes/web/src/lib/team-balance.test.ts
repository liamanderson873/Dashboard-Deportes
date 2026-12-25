import { expect, it } from "vitest";
import type { TeamObservation } from "./statistics";
import { teamBalances } from "./team-balance";

const row = (teamId: number, origin: string, xg: number | null, xga: number | null) =>
  ({ teamId, matchId: 1, origin, againstOrigin: origin, metrics: { xg, xga } }) as unknown as TeamObservation;

it("averages per match, skips missing values and never mixes sources", () => {
  expect(teamBalances([
    row(1, "provider", 2, 1), row(1, "provider", 1, 0.5), row(1, "provider", null, 1), row(1, "estimated", 9, 9), row(2, "provider", 1, 2),
  ])).toEqual([
    { teamId: 1, xg: 1.5, against: 0.75, origin: "provider" }, { teamId: 2, xg: 1, against: 2, origin: "provider" },
  ]);
});
