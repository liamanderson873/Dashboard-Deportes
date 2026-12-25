import { expect, it } from "vitest";
import type { PlayerMatch } from "./player-analytics";
import { teamForm } from "./team-form";

const match = (id: number, homeId: number, awayId: number, homeGoals: number | null, awayGoals: number | null, status = "finished"): PlayerMatch =>
  ({ id, homeId, awayId, home: "", away: "", date: `2026-09-${String(id).padStart(2, "0")}T18:00:00Z`, status, homeGoals, awayGoals, imported: null });

it("adds up a team's finished matches on both sides of the pitch", () => {
  const form = teamForm([match(3, 1, 4, null, null, "upcoming"), match(2, 3, 1, 1, 1), match(1, 1, 2, 3, 0), match(4, 2, 3, 5, 5)], 1);
  expect(form).toEqual({ played: 2, points: 2, scored: 2, conceded: 0.5, wins: 1, lastFive: 4 });
});

it("counts only the five latest matches in the recent points, whatever order they come in", () => {
  const wins = [1, 2, 3, 4, 5].map((id) => match(id, 1, 2, 1, 0));
  expect(teamForm([...wins, match(6, 1, 2, 0, 1)], 1)?.lastFive).toBe(12);
});

it("has nothing to say before the first match", () => {
  expect(teamForm([match(1, 1, 2, null, null, "upcoming")], 1)).toBeNull();
});
