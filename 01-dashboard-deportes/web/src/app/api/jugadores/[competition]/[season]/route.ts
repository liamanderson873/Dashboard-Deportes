import { getSql } from "@/lib/db";
import { forExplorer } from "@/lib/player-payload";
import { getPlayerData } from "@/lib/queries/players";
import { resolveRoute } from "@/lib/route-params";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
/** The players of a league with their totals, to compare them with those of another. */
export async function GET(_request: Request, { params }: { params: Promise<{ competition: string; season: string }> }) {
  const { competition, season } = await params, route = resolveRoute(competition, season);
  if (!route) return Response.json({ error: "Petición inválida." }, { status: 400 });
  try {
    const data = await getPlayerData(getSql(), route.competition.code, route.season);
    return Response.json(forExplorer(data), { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json({ error: "Los jugadores no están disponibles en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
