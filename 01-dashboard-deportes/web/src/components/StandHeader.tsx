import Link from "@/components/Link";
import type { ReactNode } from "react";
import type { SeasonClub } from "@/lib/queries/standings";
import { lookOf, lookVars } from "@/lib/league-look";
import { HeroFigure, HeroTitle, type HeroCount } from "./immersive/HeroParts";
import { TeamCrest } from "./TeamCrest";
import { PaintedName } from "./PaintedName";
import { ResultsBoard, type BoardResult } from "./ResultsBoard";

/** Header of a section: the league painted on its grass, where you are, and the way to every club. */
export function StandHeader({ slug, title, subtitle, count, controls, clubs, results, base, home = false, section }: {
  slug: string;
  title: string;
  subtitle: string;
  count?: HeroCount;
  controls: ReactNode;
  clubs?: SeasonClub[];
  results?: BoardResult[];
  base: string;
  /** The league's own page: the grass already says its name. */
  home?: boolean;
  section?: string;
}) {
  return (
    <header id="contenido" data-home={home || undefined} data-football-section={section} className={`stand full-bleed ${slug === "nba" ? "nba-hero" : "football-hero"}`} style={lookVars(lookOf(slug))}>
      <div className="stand-field"><PaintedName slug={slug} /></div>
      {!!results?.length && <ResultsBoard results={results} />}
      <div className="stand-plate">
        <div className="min-w-0">
          <h1 className={home ? "sr-only" : "display break-words"}>{home ? title : <HeroTitle text={title} />}</h1>
          <p className="num">{subtitle}</p>
        </div>
        <div className="stand-side">{count && <HeroFigure count={count} />}{controls}</div>
        {!!clubs?.length && (
          <nav aria-label="Clubes de la temporada">
            <ul className="stand-clubs">
              {clubs.map((club) => <li key={club.id}><Link href={`${base}/equipo/${club.id}`} aria-label={club.name} title={club.name}><TeamCrest crest={club.crest} tla={club.tla} size={34} /></Link></li>)}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
