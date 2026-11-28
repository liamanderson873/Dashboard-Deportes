import Link from "next/link";
import { es } from "@/lib/es";
import { primarySection, sectionHref, type SectionId } from "@/lib/sections";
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
  const secondary: SectionId[] =
    current === "liga"
      ? ["clasificacion", "goleadores", "comparar"]
      : current === "partidos"
        ? ["partidos", "resultados"]
        : [];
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
      {!!secondary.length && (
        <nav
          aria-label="Vistas de la sección"
          className="mt-2 border-b border-border"
        >
          <ul className="m-0 flex list-none gap-5 p-0">
            {secondary.map((id) => (
              <li key={id}>
                <Link
                  href={sectionHref(slug, season, id)}
                  aria-current={active === id ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center border-b-2 text-sm font-medium ${active === id ? "border-accent text-accent" : "border-transparent text-muted hover:text-fg"}`}
                >
                  {id === "partidos"
                    ? "Calendario"
                    : id === "resultados"
                      ? "Por jornada"
                      : id === "comparar"
                        ? "Comparar equipos"
                        : es.sections[id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
