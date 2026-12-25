import { getSql } from "@/lib/db";
import { findNames } from "@/lib/directory";
import { getDirectory } from "@/lib/queries/directory";

export const dynamic = "force-dynamic";

/** Teams and players whose name matches `q`, for Explorar. */
export async function GET(request: Request) {
  const text = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 60);
  try {
    return Response.json(findNames(await getDirectory(getSql()), text), { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return Response.json({ error: "La búsqueda no está disponible en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
