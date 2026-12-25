import Link from "@/components/Link";
import { clubColor, clubStripeVars } from "@/lib/club-colors";
import { es } from "@/lib/es";
import { formatMatchDate, kickoffLabel, plateStatus } from "@/lib/matches";
import { teamHref } from "@/lib/sections";
import type { TeamMatch } from "@/lib/team";
import { ScorePill } from "./ScorePill";
import { TeamCrest } from "./TeamCrest";

const COLOR = { W: "bg-win", D: "bg-draw", L: "bg-loss" } as const;

function Item({
  t,
  slug,
  season,
  detailId,
}: {
  t: TeamMatch;
  slug: string;
  season: number;
  detailId?: number;
}) {
  const { match, opponent } = t;
  const label = plateStatus(match.status);
  return (
    <li
      className="rotulo team-match-rotulo"
      style={clubStripeVars(
        clubColor("football", { id: opponent.id, name: opponent.name }),
      )}
    >
      <span className="num text-xs text-muted">
        {match.matchday !== null
          ? es.team.matches.matchday(match.matchday)
          : ""}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="num text-xs text-muted">
          {formatMatchDate(match.utcDate)}
        </span>
        <Link
          href={teamHref(slug, season, opponent.id)}
          title={opponent.name}
          className="flex min-h-11 min-w-0 items-center gap-2 text-[0.9375rem] font-semibold text-fg hover:underline hover:underline-offset-2"
        >
          <span className="w-4 shrink-0 text-xs font-normal text-muted">
            {t.isHome ? es.team.matches.home : es.team.matches.away}
          </span>
          <TeamCrest crest={opponent.crest} tla={opponent.tla} size={24} />
          <span className="min-w-0 hyphens-auto leading-tight">
            {opponent.shortName}
          </span>
        </Link>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {t.result !== null ? (
          <span className="flex items-center gap-2">
            <ScorePill>
              {t.goalsFor}–{t.goalsAgainst}
            </ScorePill>
            <span
              aria-hidden="true"
              className={`inline-flex size-[18px] items-center justify-center rounded-[4px] text-xs font-bold leading-none text-white ${COLOR[t.result]}`}
            >
              {es.form.letters[t.result]}
            </span>
            <span className="sr-only">{es.form.results[t.result]}</span>
          </span>
        ) : (
          <ScorePill pending>{kickoffLabel(match)}</ScorePill>
        )}
        {detailId && (
          <Link
            href={`/${slug}/${season}/partido/${detailId}`}
            className="inline-flex min-h-11 items-center text-xs font-semibold text-fg underline underline-offset-4"
          >
            Ver análisis
          </Link>
        )}
        {label ? <span className="text-xs text-muted">{label}</span> : null}
      </div>
    </li>
  );
}

function Group({
  title,
  items,
  slug,
  season,
  detailLinks = {},
}: {
  title: string;
  items: TeamMatch[];
  slug: string;
  season: number;
  detailLinks?: Record<number, number>;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 text-base font-semibold text-muted">{title}</h3>
      <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 lg:grid-cols-2">
        {items.map((t) => (
          <Item
            key={t.match.id}
            t={t}
            slug={slug}
            season={season}
            detailId={detailLinks[t.match.id]}
          />
        ))}
      </ul>
    </section>
  );
}

export function TeamMatchList({
  slug,
  season,
  matches,
  detailLinks = {},
}: {
  slug: string;
  season: number;
  detailLinks?: Record<number, number>;
  matches: TeamMatch[];
}) {
  const played = matches.filter((t) => t.result !== null).reverse();
  const upcoming = matches.filter((t) => t.result === null);
  return (
    <div className="flex flex-col gap-6">
      <Group
        title={es.team.matches.played}
        items={played}
        slug={slug}
        season={season}
        detailLinks={detailLinks}
      />
      <Group
        title={es.team.matches.upcoming}
        items={upcoming}
        slug={slug}
        season={season}
        detailLinks={detailLinks}
      />
    </div>
  );
}
