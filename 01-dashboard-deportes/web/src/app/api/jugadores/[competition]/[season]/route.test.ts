import { afterEach, expect, it, vi } from "vitest";
const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ getSql: () => ({}) }));
vi.mock("@/lib/queries/players", () => ({ getPlayerData: query, getShirtNumbers: async () => new Map([[8, 9]]) }));
import { GET } from "./route";
afterEach(() => vi.resetAllMocks());
const ask = (competition: string, season: string) => GET(new Request("http://x"), { params: Promise.resolve({ competition, season }) });
const league = {
  ready: true, imported: null, teams: [{ id: 5, name: "Manchester City", localId: 65 }],
  players: [{ id: 8, name: "Erling Haaland", position: "F", birth: null, nationality: "Norway", teamIds: [5] }],
  appearances: [{ matchId: 1, playerId: 8, teamId: 5, date: "2026-11-01", minutes: 90, metrics: { goals: 2 } }],
  matches: [{ id: 1, homeId: 5, awayId: 6, home: "Manchester City", away: "Otro", date: "2026-11-01", status: "finished", homeGoals: 2, awayGoals: 0, imported: null }],
};

it("rejects a league or a season that do not exist", async () => {
  expect((await ask("xx", "2026")).status).toBe(400);
  expect((await ask("pl", "26")).status).toBe(400);
  expect(query).not.toHaveBeenCalled();
});

it("answers with the players of the league and their totals, without the matches one by one", async () => {
  query.mockResolvedValueOnce(league);
  const answer = await ask("pl", "2026"), body = await answer.json();
  expect(query).toHaveBeenCalledWith({}, "PL", 2026);
  expect(answer.headers.get("Cache-Control")).toContain("max-age=3600");
  expect(body.players).toEqual(league.players);
  expect(body.teams).toEqual(league.teams);
  expect(body.summaries.season[8].slice(0, 2)).toEqual([90, 1]);
  expect(body.numbers).toEqual({ 8: 9 });
  expect(body.appearances).toEqual([]);
});

it("hides the cause of a failure", async () => {
  query.mockRejectedValueOnce(new Error("postgresql://private:secret@host"));
  const failed = await ask("pl", "2026");
  expect(failed.status).toBe(503);
  expect(failed.headers.get("Cache-Control")).toBe("no-store");
  expect(await failed.text()).not.toContain("secret");
});
