import type { ReactNode } from "react";
import type { LeagueContext } from "@/lib/league-context";
import type { SectionId } from "@/lib/sections";
import { LeagueNav } from "./LeagueNav";
import { SeasonNav } from "./SeasonNav";
import { SectionNav } from "./SectionNav";
import { SportScene } from "./SportScene";
import { PageIndex, type IndexEntry } from "./PageIndex";
import { PageTrail } from "./PageTrail";
import { sectionHref } from "@/lib/sections";
import { es } from "@/lib/es";
import { SiteBand } from "./SiteBand";
import { StatisticsReturn } from "./StatisticsReturn";
import type { HeroCount } from "./immersive/HeroParts";
import type { Drawing } from "./fondos/field";
import { Pitch } from "./fondos/Pitch";
import { StandHeader } from "./StandHeader";
import { lookOf, lookVars } from "@/lib/league-look";
import { ClubHero, type ClubHeroIdentity } from "./ClubHero";

/** What each section draws in chalk on the pitch of the league; the rest leave its lines. */
const DRAWINGS: Partial<Record<SectionId, Drawing>> = {
  estadisticas: "relieve", modelos: "temporadas", jugadores: "pizarra", comparar: "pizarra", "mi-once": "pizarra",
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
  stage,
  index = [],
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
  /** Header of its own in place of the league's; it gets the season control. */
  stage?: (season: ReactNode) => ReactNode;
  /** What the page has, for the strip that stays in sight. */
  index?: IndexEntry[];
}) {
  const { competition, season, seasons, seasonsByCompetition } = context;
  const navSection = section ?? "clasificacion";
  const look = lookOf(competition.slug);
  const seasonControl = <SeasonNav slug={competition.slug} seasons={seasonNav?.seasons ?? seasons} active={season} section={navSection} hrefFor={seasonNav?.hrefFor} />;
  return (
    <>
      <style>{`:root{--league:${look.lit}}`}</style>
      {/* Team, player and match pages paint their own ground. */}
      {!club && !bug && <Pitch slug={competition.slug} drawing={DRAWINGS[navSection] ?? "campo"} />}
      <SiteBand style={lookVars(look)}>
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
        seasonControl={seasonControl}
      /> : bug ? <header
        id="contenido"
        className="sport-hero football-hero on-ink flex scroll-mt-28 flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8"
      >
        <SportScene sport="football" />
        <div className="relative min-w-0">
          <h1 className="sr-only">{title ?? competition.name}</h1>
          {bug}
          <p className="num mt-2 text-[0.9375rem] text-muted">
            {subtitle}
          </p>
        </div>
        <div className="relative flex shrink-0 flex-col gap-4 md:items-end">{seasonControl}</div>
      </header> : stage ? stage(seasonControl) : <StandHeader
        slug={competition.slug}
        title={title ?? competition.name}
        subtitle={subtitle}
        count={count}
        controls={seasonControl}
        clubs={context.clubs}
        results={context.latest?.map((m) => ({
          href: `/${competition.slug}/${season}/${context.matchPages?.[m.id] ? `partido/${context.matchPages[m.id]}` : `resultados/${m.matchday}`}`,
          sides: [m.home, m.away].map((t) => ({ name: t.shortName, crest: t.crest, tla: t.tla })),
          score: [m.homeGoals!, m.awayGoals!],
        }))}
        base={`/${competition.slug}/${season}`}
        home={section === "clasificacion" && !title}
        section={section === "estadisticas" || section === "modelos" ? section : undefined}
      />}
      <div className="page-top">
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
      <PageIndex sections={index} />
      <StatisticsReturn />
    </>
  );
}
