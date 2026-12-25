import { competitionBySlug, parseSeason } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { getPlayerShots } from "@/lib/queries/immersive";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ season: string; id: string }> }) {
  const { season: raw, id } = await params;
  const season = parseSeason(raw);
  const competition = competitionBySlug(new URL(request.url).searchParams.get("liga") ?? "");
  if (season === null || !competition || !/^\d{1,12}$/.test(id))
    return Response.json({ error: "Petición inválida." }, { status: 400 });
  try {
    const shots = await getPlayerShots(getSql(), competition.code, season, Number(id));
    return Response.json({ shots }, { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json(
      { error: "Los tiros no están disponibles en este momento." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
