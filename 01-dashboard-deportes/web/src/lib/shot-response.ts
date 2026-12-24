import { encodeCloud, type CloudShot } from "./shot-cloud";

/** The same answer for everyone until the next import, so browsers and the CDN may keep it. */
export const SHOT_CACHE = "public, max-age=3600, stale-while-revalidate=86400";

export async function cloudResponse(load: () => Promise<CloudShot[]>) {
  try {
    return new Response(encodeCloud(await load()), {
      headers: { "Content-Type": "application/octet-stream", "Cache-Control": SHOT_CACHE },
    });
  } catch {
    return Response.json(
      { error: "Los tiros no están disponibles en este momento." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
