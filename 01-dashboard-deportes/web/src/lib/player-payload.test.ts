import { expect, it, test } from "vitest";
import { aggregatePlayers, playerRows, similarPlayers, type PlayerData } from "./player-analytics";
import { forExplorer, forProfile } from "./player-payload";

const data: PlayerData = {
  ready: true, imported: null, teams: [], matches: [],
  players: [1,2,3,4,5].map(id => ({ id, name: String(id), nationality: null, birth: null, position: "M", teamIds: [1,2] })),
  appearances: Array.from({length: 32}, (_,i) => ({
    playerId: 1 + Math.floor(i/8), matchId: i % 8, date: "2026-10-10",
    teamId: i%8 < 3 ? 1 : 2, minutes: 90,
    metrics: { shots: i, goals: i % 3, tackles: i, assists: i%2 ? null : i, passes: 50, completedPasses: i },
  })),
};
test("preserves transfer, recent form, weighted ratios, missing values and coverage", () => {
  const payload = forExplorer(data);
  expect(payload.appearances).toHaveLength(0);
  expect(payload.coverage?.covered).toBe(8);
  for (const period of ["five","season"] as const)
    for (const team of [undefined,1,2,3])
      expect(playerRows(payload, period, team)).toEqual(aggregatePlayers(data.players, data.appearances, period, team));
});
test("profiles retain comparisons without unrelated match logs", () => {
  const profile = forProfile(data, 1);
  expect(profile.appearances).toHaveLength(8);
  expect(profile.players).toHaveLength(1);
  const rows = aggregatePlayers(data.players, data.appearances);
  expect(profile.peers?.season).toEqual(similarPlayers(rows[0], rows));
});

it("ranks a profile against players of the same position without sending them", () => {
  const appearance = (playerId: number, matchId: number, goals: number) =>
    ({ matchId, playerId, teamId: 1, date: "2026-09-01", minutes: 90, metrics: { goals } });
  const people = [1, 2, 3].map((id) => ({ id, name: `P${id}`, position: "F", birth: null, nationality: null, teamIds: [1] }));
  const matches = Array.from({ length: 6 }, (_, i) => i);
  const profile = forProfile({
    ready: true, imported: null, matches: [], teams: [], players: people,
    appearances: people.flatMap((p) => matches.map((m) => appearance(p.id, m, p.id))),
  }, 3);
  expect(profile.ranks?.goals).toEqual({ value: 100, size: 3 });
  expect(profile.ranks?.shots).toBeNull();
  expect(profile.players).toHaveLength(1);
});
