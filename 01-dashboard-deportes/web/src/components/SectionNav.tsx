import { competitionBySlug, formatSeason } from "@/lib/competitions";
import { es } from "@/lib/es";
import { lookOf, lookVars } from "@/lib/league-look";
import { FOOTBALL_AREAS } from "@/lib/navigation";
import { primarySection, type SectionId } from "@/lib/sections";
import { PrimaryNav } from "./PrimaryNav";

export function SectionNav({ slug, season, active }: { slug: string; season: number; active: SectionId | null }) {
  const league = competitionBySlug(slug);
  return (
    <PrimaryNav
      areas={FOOTBALL_AREAS}
      base={`/${slug}/${season}`}
      current={primarySection(active)}
      label={es.nav.sections}
      sport="football"
      style={lookVars(lookOf(slug))}
      place={league && { slug, name: league.name, detail: `${league.country}, ${formatSeason(season)}` }}
    />
  );
}
