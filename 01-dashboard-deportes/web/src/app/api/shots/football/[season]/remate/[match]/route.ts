import { parseSeason } from "@/lib/competitions";
import { getSql } from "@/lib/db";
import { getOneShot } from "@/lib/queries/immersive";
import { SHOT_CACHE } from "@/lib/shot-response";

export const dynamic = "force-dynamic";
export async function GET(request: Request, { params }: { params: Promise<{ season: string; match: string }> }) {
  const { season: raw, match } = await params;
  const season = parseSeason(raw), n = new URL(request.url).searchParams.get("n") ?? "";
  if (season === null || !/^\d{1,12}$/.test(match) || !/^\d{1,3}$/.test(n)) return Response.json({ error: "Petición inválida." }, { status: 400 });
  try {
    const found = await getOneShot(getSql(), season, Number(match), Number(n));
    return found ? Response.json(found, { headers: { "Cache-Control": SHOT_CACHE } }) : Response.json({ error: "Ese remate no existe." }, { status: 404 });
  } catch {
    return Response.json({ error: "Los tiros no están disponibles en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
