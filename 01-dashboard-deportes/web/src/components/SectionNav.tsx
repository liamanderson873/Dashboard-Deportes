import { es } from "@/lib/es";
import { primarySection, sectionHref, type SectionId } from "@/lib/sections";
import { ToolNav } from "./ToolNav";
import { PrimaryNav } from "./PrimaryNav";

const primary = [
  { id: "liga", section: "clasificacion", label: "Liga" },
  { id: "partidos", section: "partidos", label: "Partidos" },
  { id: "jugadores", section: "jugadores", label: "Jugadores" },
  { id: "seguimiento", section: "seguimiento", label: "Seguimiento" },
  { id: "mi-once", section: "mi-once", label: "Mi once" },
] as const;

export function SectionNav({
  slug,
  season,
  active,
}: {
  slug: string;
  season: number;
  active: SectionId | null;
}) {
  const current = primarySection(active);
  return (
    <>
      <PrimaryNav
        label={es.nav.sections}
        sport="football"
        items={primary.map((item) => ({
          href: sectionHref(slug, season, item.section),
          label: item.label,
          icon: item.id,
          active: current === item.id,
        }))}
      />
      <ToolNav base={`/${slug}/${season}`} current={active ? sectionHref(slug, season, active) : undefined} />
    </>
  );
}
