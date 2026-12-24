import { parseSeason } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { getFootballCloud } from "@/lib/queries/immersive";
import { cloudResponse } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ season: string }> }) {
  const season = parseSeason((await params).season);
  if (season === null) return Response.json({ error: "Temporada inválida." }, { status: 400 });
  return cloudResponse(() => getFootballCloud(getSql(), season));
}
