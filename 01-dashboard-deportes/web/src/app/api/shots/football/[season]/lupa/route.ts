import { parseSeason } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { getLensData } from "@/lib/queries/immersive";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ season: string }> }) {
  const season = parseSeason((await params).season);
  if (season === null) return Response.json({ error: "Temporada inválida." }, { status: 400 });
  try {
    return Response.json(await getLensData(getSql(), season), { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json({ error: "Los tiros no están disponibles en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
