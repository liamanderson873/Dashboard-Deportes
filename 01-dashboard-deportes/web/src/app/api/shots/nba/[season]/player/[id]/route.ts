import { getSql } from "@/lib/db";
import { nbaSeasonParam } from "@/lib/nba";
import { getNbaPlayerShots } from "@/lib/queries/immersive";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ season: string; id: string }> }) {
  const { season: raw, id } = await params;
  const season = nbaSeasonParam(raw);
  if (season === null || !/^\d{1,12}$/.test(id)) return Response.json({ error: "Petición inválida." }, { status: 400 });
  try {
    const shots = await getNbaPlayerShots(getSql(), season, Number(id));
    return Response.json({ shots }, { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json(
      { error: "Los tiros no están disponibles en este momento." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
