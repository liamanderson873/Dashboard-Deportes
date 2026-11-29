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
}: {
  context: LeagueContext;
  section: SectionId | null;
  title?: string;
  subtitle: string;
  /** Overrides the season links (the team page keeps the same team). */
  seasonNav?: { seasons: number[]; hrefFor: (season: number) => string };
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
      <header
        id="contenido"
        className="sport-hero football-hero on-ink flex scroll-mt-28 flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8"
      >
        <SportScene sport="football" />
        <div className="relative min-w-0">
          <p className="sport-kicker">
            <span className="sport-kicker-line" /> Fútbol · {competition.name}
          </p>
          <h1 className="display break-words text-[2.25rem] font-extrabold tracking-[-0.02em] text-on-ink md:text-[2.75rem] lg:text-5xl">
            {title ?? competition.name}
          </h1>
          <p className="num mt-2 text-[0.9375rem] text-on-ink-muted">
            {subtitle}
          </p>
        </div>
        <div className="relative shrink-0">
          <SeasonNav
            slug={competition.slug}
            seasons={seasonNav?.seasons ?? seasons}
            active={season}
            section={navSection}
            hrefFor={seasonNav?.hrefFor}
          />
        </div>
      </header>
      <div className="mb-6">
        <PageTrail
          base={`/${competition.slug}/${season}`}
          sport="Fútbol"
          league={`${competition.name} · ${season}-${String(season + 1).slice(-2)}`}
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
