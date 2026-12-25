import { afterEach, expect, it, vi } from "vitest";
const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ getSql: () => ({}) }));
vi.mock("@/lib/queries/players", () => ({ getPositionData: query }));
import { GET } from "./route";
afterEach(() => vi.resetAllMocks());
const ask = (season: string, id: string) => GET(new Request("http://x"), { params: Promise.resolve({ season, id }) });

it("rejects anything that is not a season and a player", async () => {
  expect((await ask("26", "1")).status).toBe(400);
  expect((await ask("2026", "1;drop")).status).toBe(400);
  expect(query).not.toHaveBeenCalled();
});

it("answers with a cacheable comparison and hides the cause of a failure", async () => {
  query.mockResolvedValueOnce({ players: [], teams: [], appearances: [] });
  const good = await ask("2026", "7");
  expect(await good.json()).toEqual({ peers: { season: [], five: [] }, teams: [] });
  expect(good.headers.get("Cache-Control")).toContain("max-age=3600");
  query.mockRejectedValueOnce(new Error("postgresql://private:secret@host"));
  const failed = await ask("2026", "7");
  expect(failed.status).toBe(503);
  expect(failed.headers.get("Cache-Control")).toBe("no-store");
  expect(await failed.text()).not.toContain("secret");
});
