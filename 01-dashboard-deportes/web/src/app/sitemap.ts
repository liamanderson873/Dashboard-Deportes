import type { MetadataRoute } from "next";
import { COMPETITIONS } from "@/lib/competitions";
import { PUBLISHED_SEASON, SITE_URL } from "@/lib/site";

// Teams, players and matches are reachable from these pages.
// Favourites and line-ups live in the visitor's browser, so they stay out.
export default function sitemap(): MetadataRoute.Sitemap {
  const football = COMPETITIONS.flatMap(({ slug }) =>
    ["", "/estadisticas", "/jugadores", "/partidos", "/modelos"].map(
      (section) => `/${slug}/${PUBLISHED_SEASON}${section}`,
    ),
  );
  const nba = ["", "/jugadores", "/partidos", "/modelos"].map(
    (section) => `/nba/${PUBLISHED_SEASON}${section}`,
  );
  return ["/", ...football, ...nba, "/estado", "/acerca"].map((path) => ({ url: SITE_URL + path }));
}
