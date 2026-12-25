import { parseSeason } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { alikeEverywhere } from "@/lib/player-payload";
import { getPositionData } from "@/lib/queries/players";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
/** Who plays like this player in the six leagues. */
export async function GET(_request: Request, { params }: { params: Promise<{ season: string; id: string }> }) {
  const { season: raw, id } = await params;
  const season = parseSeason(raw);
  if (season === null || !/^\d{1,12}$/.test(id)) return Response.json({ error: "Petición inválida." }, { status: 400 });
  try {
    const data = await getPositionData(getSql(), season, Number(id));
    return Response.json(alikeEverywhere(data, Number(id)), { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json({ error: "La comparación no está disponible en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
