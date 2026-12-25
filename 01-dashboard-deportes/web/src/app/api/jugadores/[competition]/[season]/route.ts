import { getSql } from "@/lib/db";
import { forExplorer } from "@/lib/player-payload";
import { getPlayerData, getShirtNumbers } from "@/lib/queries/players";
import { resolveRoute } from "@/lib/route-params";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
/** The players of a league with their totals, to compare them with those of another. */
export async function GET(_request: Request, { params }: { params: Promise<{ competition: string; season: string }> }) {
  const { competition, season } = await params, route = resolveRoute(competition, season);
  if (!route) return Response.json({ error: "Petición inválida." }, { status: 400 });
  try {
    const sql = getSql(), { competition: { code }, season: year } = route;
    const [data, numbers] = await Promise.all([getPlayerData(sql, code, year), getShirtNumbers(sql, code, year)]);
    return Response.json({ ...forExplorer(data), numbers: Object.fromEntries(numbers) }, { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json({ error: "Los jugadores no están disponibles en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
