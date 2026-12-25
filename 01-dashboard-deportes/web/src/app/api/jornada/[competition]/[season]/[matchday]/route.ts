import { getSql } from "@/lib/db";
import { getRound } from "@/lib/queries/immersive";
import { resolveRoute } from "@/lib/route-params";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
/** The shots of a whole matchday, for the table with every pitch. */
export async function GET(_request: Request, { params }: { params: Promise<{ competition: string; season: string; matchday: string }> }) {
  const { competition, season, matchday } = await params;
  const route = resolveRoute(competition, season), day = Number(matchday);
  if (!route || !/^\d{1,2}$/.test(matchday) || day < 1) return Response.json({ error: "Jornada inválida." }, { status: 400 });
  try {
    return Response.json({ day, matches: await getRound(getSql(), route.competition.code, route.season, day) }, { headers: { "Cache-Control": SHOT_CACHE } });
  } catch {
    return Response.json({ error: "La jornada no está disponible en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
