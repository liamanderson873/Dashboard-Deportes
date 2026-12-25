import {StatisticsContextLink} from "./StatisticsContextLink";
import Link from "@/components/Link";
import { COMPETITIONS, type CompetitionCode } from "@/lib/competitions";
import { lookOf } from "@/lib/league-look";
import { LeagueLogo } from "./LeagueLogo";
import { es } from "@/lib/es";
import { targetSeason } from "@/lib/route-params";
import { sectionHref, type SectionId } from "@/lib/sections";

/** The band takes the colour of the league under the pointer. */
const BANDS = COMPETITIONS.map((c, i) => `.league-tabs:has(li:nth-child(${i + 1}) a:hover){--band:${lookOf(c.slug).lit}}`).join("");

export function LeagueNav({
  activeSlug,
  season,
  section = "clasificacion",
  seasonsByCompetition,
}: {
  activeSlug: string;
  season: number;
  section?: SectionId;
  seasonsByCompetition: Partial<Record<CompetitionCode, number[]>>;
}) {
  return (
    <nav aria-label={es.nav.leagues}>
      <style href="league-bands" precedence="medium">{BANDS}</style>
      <ul className="league-tabs scroll-row scroll-fade m-0 flex list-none p-0">
        {COMPETITIONS.map((c) => {
          const active = c.slug === activeSlug;
          const target = targetSeason(seasonsByCompetition[c.code], season);
          if (target === null) {
            return (
              <li key={c.code} className="shrink-0">
                <span
                  aria-disabled="true"
                  title={es.nav.leagueWithoutData}
                  className="cursor-not-allowed opacity-60"
                >
                  <LeagueLogo slug={c.slug} size={30} />
                  {c.name}
                  <span className="sr-only"> ({es.nav.leagueWithoutData})</span>
                </span>
              </li>
            );
          }
          const Destination = section === "estadisticas" ? StatisticsContextLink : Link;
          return (
            <li key={c.code} className="shrink-0">
              <Destination
                href={sectionHref(c.slug, target, section)}
                aria-current={active ? "page" : undefined}
              >
                <LeagueLogo slug={c.slug} size={30} />
                {c.name}
              </Destination>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
