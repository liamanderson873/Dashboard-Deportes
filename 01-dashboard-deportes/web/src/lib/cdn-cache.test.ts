import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

async function cached(path: string, snapshot: string) {
  vi.stubEnv("MARCADOR_SNAPSHOT", snapshot);
  vi.resetModules();
  const rules = await (await import("../../next.config")).default.headers!();
  return rules.some((rule) => rule.headers.some((h) => h.key === "Vercel-CDN-Cache-Control")
    && new RegExp(`^${rule.source}$`).test(path));
}

it.each(["/", "/pd/2026", "/pd/2026/equipo/81", "/nba/2026/partidos", "/api/shots/football/2026/lupa", "/api/jornada/pd/2026/17"])(
  "keeps %s in the CDN of the demo", async (path) => expect(await cached(path, "1")).toBe(true));

it.each(["/api/health", "/api/buscar", "/api/nba/2026/simulate", "/_next/static/a.js", "/photos/clubs/a.jpg"])(
  "leaves %s alone", async (path) => expect(await cached(path, "1")).toBe(false));

it("keeps nothing when the pages read a live database", async () => expect(await cached("/pd/2026", "")).toBe(false));
