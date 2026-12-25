import Link from "@/components/Link";
import { clubColor, matchStripeVars } from "@/lib/club-colors";
import { es } from "@/lib/es";
import {
  groupByDay,
  isPlayed,
  kickoffLabel,
  plateStatus,
  type MatchRow,
  type TeamRef,
} from "@/lib/matches";
import { teamHref } from "@/lib/sections";
import { ScorePill } from "./ScorePill";
import { TeamCrest } from "./TeamCrest";

function TeamLink({
  team,
  slug,
  season,
  side,
}: {
  team: TeamRef;
  slug: string;
  season: number;
  side: "home" | "away";
}) {
  const crest = <TeamCrest crest={team.crest} tla={team.tla} size={28} />;
  // Phones show the three-letter code, as a TV score bug does.
  const name = team.tla ? (
    <>
      <span className="sm:hidden" aria-hidden="true">
        {team.tla}
      </span>
      <span className="sr-only min-w-0 truncate sm:not-sr-only">
        {team.shortName}
      </span>
    </>
  ) : (
    <span className="min-w-0 truncate">{team.shortName}</span>
  );
  return (
    <Link
      href={teamHref(slug, season, team.id)}
      title={team.name}
      className={`flex min-h-11 min-w-0 items-center gap-2 text-[0.9375rem] font-semibold text-fg hover:underline hover:underline-offset-2 ${
        side === "home" ? "justify-end text-right" : "justify-start"
      }`}
    >
      {side === "home" ? (
        <>
          {name}
          {crest}
        </>
      ) : (
        <>
          {crest}
          {name}
        </>
      )}
    </Link>
  );
}

const color = (team: TeamRef) =>
  clubColor("football", { id: team.id, name: team.name });

// Optional detail IDs are resolved through the explicit provider mapping.
function MatchItem({
  m,
  slug,
  season,
  detailId,
}: {
  m: MatchRow;
  slug: string;
  season: number;
  detailId?: number;
}) {
  const played = isPlayed(m);
  const label = plateStatus(m.status);
  const halfTime =
    played && m.homeHtGoals !== null && m.awayHtGoals !== null
      ? `(${m.homeHtGoals}-${m.awayHtGoals})`
      : null;
  return (
    <li
      className="rotulo match-rotulo"
      style={matchStripeVars(color(m.home), color(m.away))}
    >
      <div className="match-rotulo-line">
        <TeamLink team={m.home} slug={slug} season={season} side="home" />
        <div className="flex flex-col items-center gap-0.5">
          {played ? (
            <ScorePill>
              <span aria-hidden="true">
                {m.homeGoals}–{m.awayGoals}
              </span>
              <span className="sr-only">
                {es.results.score(
                  m.home.shortName,
                  m.homeGoals ?? 0,
                  m.away.shortName,
                  m.awayGoals ?? 0,
                )}
              </span>
            </ScorePill>
          ) : (
            <ScorePill pending>{kickoffLabel(m)}</ScorePill>
          )}
          {halfTime ? (
            <span
              className="num text-xs leading-tight text-muted"
              title={es.results.halfTime}
            >
              <span className="sr-only">{es.results.halfTime} </span>
              {halfTime}
            </span>
          ) : null}
          {label ? (
            <span className="text-center text-xs leading-tight text-muted">
              {label}
            </span>
          ) : null}
        </div>
        <TeamLink team={m.away} slug={slug} season={season} side="away" />
      </div>
      {detailId && (
        <div className="text-center">
          <Link
            className="inline-flex min-h-11 items-center text-xs font-semibold text-fg underline underline-offset-4"
            href={`/${slug}/${season}/partido/${detailId}`}
          >
            Ver análisis del partido
          </Link>
        </div>
      )}
    </li>
  );
}

export function MatchList({
  slug,
  season,
  matches,
  headingLevel = 2,
  detailLinks = {},
}: {
  slug: string;
  season: number;
  matches: MatchRow[];
  headingLevel?: 2 | 3;
  detailLinks?: Record<number, number>;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div className="flex flex-col gap-6">
      {groupByDay(matches).map((g) => (
        <section key={g.day}>
          <Heading className="display mb-2 text-lg text-fg">
            {g.day.charAt(0).toUpperCase() + g.day.slice(1)}
          </Heading>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {g.matches.map((m) => (
              <MatchItem
                key={m.id}
                m={m}
                slug={slug}
                season={season}
                detailId={detailLinks[m.id]}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
