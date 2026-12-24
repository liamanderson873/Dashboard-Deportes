import type { ReactNode } from "react";
import type { LeagueContext } from "@/lib/league-context";
import type { SectionId } from "@/lib/sections";
import { LeagueNav } from "./LeagueNav";
import { SeasonNav } from "./SeasonNav";
import { SectionNav } from "./SectionNav";
import { SportScene } from "./SportScene";
import { PageTrail } from "./PageTrail";
import { sectionHref } from "@/lib/sections";
import { es } from "@/lib/es";
import { SiteBand } from "./SiteBand";
import { StatisticsReturn } from "./StatisticsReturn";
import { HeroFigure, HeroPhoto, HeroTitle, type HeroCount, type HeroPhotoName } from "./immersive/HeroParts";
import { ClubHero, type ClubHeroIdentity } from "./ClubHero";

const PHOTOS: Partial<Record<SectionId, HeroPhotoName>> = {
  clasificacion: "stadium", partidos: "stand", resultados: "stand", estadisticas: "shots",
  jugadores: "goals", modelos: "grass", seguimiento: "tunnel",
};

/**
 * Shell of every league page: the ink band with the league tabs, the page
 * header (the page's only h1, subtitle and season control) and the section tabs.
 */
export function LeagueHeader({
  context,
  section,
  title,
  subtitle,
  seasonNav,
  bug,
  club,
  count,
}: {
  context: LeagueContext;
  section: SectionId | null;
  title?: string;
  subtitle: string;
  /** Overrides the season links (the team page keeps the same team). */
  seasonNav?: { seasons: number[]; hrefFor: (season: number) => string };
  /** Score bug shown in place of the visible title; the h1 stays for screen readers. */
  bug?: ReactNode;
  club?: ClubHeroIdentity;
  /** One figure of the season, on flaps beside the title. */
  count?: HeroCount;
}) {
  const { competition, season, seasons, seasonsByCompetition } = context;
  const navSection = section ?? "clasificacion";
  return (
    <>
      <SiteBand>
        <LeagueNav
          activeSlug={competition.slug}
          season={season}
          section={navSection}
          seasonsByCompetition={seasonsByCompetition}
        />
      </SiteBand>
      {club ? <ClubHero
        key={`${club.id}-${season}`}
        club={club}
        season={season}
        title={title ?? club.name}
        subtitle={subtitle}
        seasonControl={<SeasonNav slug={competition.slug} seasons={seasonNav?.seasons ?? seasons}
          active={season} section={navSection} hrefFor={seasonNav?.hrefFor} />}
      /> : <header
        id="contenido"
        data-football-section={section === "estadisticas" || section === "modelos" ? section : undefined}
        className="sport-hero football-hero on-ink flex scroll-mt-28 flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8"
      >
        {bug ? <SportScene sport="football" /> : <HeroPhoto name={PHOTOS[navSection] ?? "stadium"} />}
        <div className="relative min-w-0">
          <h1
            className={
              bug
                ? "sr-only"
                : "display break-words text-[2.25rem] text-fg md:text-[2.75rem] lg:text-5xl"
            }
          >
            {bug ? (title ?? competition.name) : <HeroTitle text={title ?? competition.name} />}
          </h1>
          {bug}
          <p className="num mt-2 text-[0.9375rem] text-muted">
            {subtitle}
          </p>
        </div>
        <div className="relative flex shrink-0 flex-col gap-4 md:items-end">
          {count && <HeroFigure count={count} />}
          <SeasonNav
            slug={competition.slug}
            seasons={seasonNav?.seasons ?? seasons}
            active={season}
            section={navSection}
            hrefFor={seasonNav?.hrefFor}
          />
        </div>
      </header>}
      <div className="mb-6">
        <PageTrail
          base={`/${competition.slug}/${season}`}
          sport="Fútbol"
          league={`${competition.name} ${season}-${String(season + 1).slice(-2)}`}
          title={title ?? competition.name}
          section={es.sections[navSection]}
          sectionPath={sectionHref(
            competition.slug,
            season,
            navSection,
          ).replace(`/${competition.slug}/${season}`, "")}
        />
        <SectionNav slug={competition.slug} season={season} active={section} />
      </div>
      <StatisticsReturn />
    </>
  );
}
