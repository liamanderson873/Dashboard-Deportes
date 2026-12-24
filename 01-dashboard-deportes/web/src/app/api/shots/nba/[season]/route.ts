import { getSql } from "@/lib/db";
import { nbaSeasonParam } from "@/lib/nba";
import { getNbaCloud } from "@/lib/queries/immersive";
import { cloudResponse } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ season: string }> }) {
  const season = nbaSeasonParam((await params).season);
  if (season === null) return Response.json({ error: "Temporada inválida." }, { status: 400 });
  return cloudResponse(() => getNbaCloud(getSql(), season));
}
