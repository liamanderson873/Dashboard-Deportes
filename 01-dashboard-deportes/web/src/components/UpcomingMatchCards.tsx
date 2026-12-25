"use client";

import Link from "@/components/Link";
import { useState } from "react";
import type { PlayerData } from "@/lib/player-analytics";
import { isLiveMatch, matchViews } from "@/lib/player-browsing";
import { clubColor, matchStripeVars } from "@/lib/club-colors";
import { FootballTeamLogo } from "./TeamCrest";
import { ScorePill } from "./ScorePill";
import { pe } from "@/lib/players-es";

export function MatchCards({
  data,
  base,
  now,
}: {
  data: PlayerData;
  base: string;
  now: string;
}) {
  const groups = matchViews(data.matches, now);
  const [view, setView] = useState<keyof typeof groups>(
    groups.upcoming.length ? "upcoming" : "results",
  );
  const [limit, setLimit] = useState(12);
  const matches = groups[view];
  const labels = {
    upcoming: pe.upcomingMatches,
    results: pe.recentResults,
    season: pe.wholeSeason,
  };
  const next = groups.upcoming[0];
  const logo = (id: number, name: string, size = 30) => (
    <FootballTeamLogo
      id={data.teams.find((t) => t.id === id)?.localId ?? null}
      name={name}
      size={size}
    />
  );
  const colorOf = (id: number, name: string) => {
    const team = data.teams.find((t) => t.id === id);
    return clubColor("football", { id: team?.localId, name: team?.name ?? name });
  };
  return (
    <section id="calendario" className="mb-8">
      {next && (
        <Link
          href={`${base}/partido/${next.id}`}
          className="next-match mb-6 grid gap-5 bg-ink p-5 text-on-ink sm:grid-cols-[1fr_auto] sm:items-center sm:p-7"
          style={matchStripeVars(
            colorOf(next.homeId, next.home),
            colorOf(next.awayId, next.away),
          )}
        >
          <div>
            <p className="mb-3 text-sm font-semibold text-on-ink-muted">
              {isLiveMatch(next) ? pe.liveMatch : pe.nextMatch}
            </p>
            <p className="display text-2xl font-bold sm:text-3xl">
              <span className="inline-flex items-center gap-2">
                {logo(next.homeId, next.home, 40)}
                {next.home}
              </span>{" "}
              <span className="mx-1 text-lg font-normal text-on-ink-muted">
                vs
              </span>{" "}
              <span className="inline-flex items-center gap-2">
                {logo(next.awayId, next.away, 40)}
                {next.away}
              </span>
            </p>
            <p className="num mt-3 text-sm text-on-ink-muted">
              {new Date(next.date).toLocaleString("es-ES", {
                timeZone: "Europe/Madrid",
                weekday: "long",
                day: "numeric",
                month: "long",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          <span className="inline-flex min-h-11 items-center gap-3 text-sm font-semibold">
            Ver partido
          </span>
        </Link>
      )}
      <h2 className="display mb-4 text-2xl font-bold text-fg">
        Calendario y resultados
      </h2>
      <div
        className="mb-4 flex flex-wrap gap-2"
        role="group"
        aria-label={pe.matchView}
      >
        {(Object.keys(labels) as (keyof typeof labels)[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => {
              setView(id);
              setLimit(12);
            }}
            className={`min-h-11 rounded-control border px-3 py-2 text-sm font-semibold ${view === id ? "border-accent bg-accent-soft text-accent" : "border-border-strong bg-card hover:bg-surface-2"}`}
          >
            {labels[id]} ({groups[id].length})
          </button>
        ))}
      </div>
      <p role="status" className="mb-4 text-sm text-subtle">
        {view === "upcoming"
          ? pe.nearestFirst
          : view === "results"
            ? pe.newestFirst
            : pe.oldestFirst}
      </p>
      {!matches.length ? (
        <p className="rounded-panel border border-border bg-card p-5">
          {view === "upcoming" ? pe.noUpcoming : pe.noMatches}
        </p>
      ) : (
        <ul className="m-0 grid list-none gap-1.5 p-0 lg:grid-cols-2 lg:gap-x-2">
          {matches.slice(0, limit).map((match) => {
            const played =
              match.homeGoals !== null && match.awayGoals !== null;
            const status =
              match.status === "finished"
                ? null
                : isLiveMatch(match)
                  ? pe.liveMatch
                  : match.status === "postponed"
                    ? pe.postponedMatch
                    : ["cancelled", "canceled"].includes(match.status)
                      ? pe.cancelledMatch
                      : // A future kick-off already reads as pending.
                        Date.parse(match.date) < Date.parse(now)
                        ? pe.notPlayed
                        : null;
            return (
              <li key={match.id}>
                <Link
                  className="rotulo match-rotulo block"
                  style={matchStripeVars(
                    colorOf(match.homeId, match.home),
                    colorOf(match.awayId, match.away),
                  )}
                  href={`${base}/partido/${match.id}`}
                >
                  <span className="flex justify-between gap-3 pt-1 text-xs text-muted">
                    <span className="num">
                      {new Date(match.date).toLocaleDateString("es-ES", {
                        timeZone: "Europe/Madrid",
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                    {status ? <span>{status}</span> : null}
                  </span>
                  <span className="match-rotulo-line min-h-11 font-semibold">
                    <span className="flex min-w-0 items-center justify-end gap-2 text-right">
                      <span className="min-w-0 hyphens-auto leading-tight">{match.home}</span>
                      <span className="hidden shrink-0 sm:inline-flex">
                        {logo(match.homeId, match.home, 28)}
                      </span>
                    </span>
                    {played ? (
                      <ScorePill>
                        {match.homeGoals}–{match.awayGoals}
                      </ScorePill>
                    ) : (
                      <ScorePill pending>
                        {new Date(match.date).toLocaleTimeString("es-ES", {
                          timeZone: "Europe/Madrid",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </ScorePill>
                    )}
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="hidden shrink-0 sm:inline-flex">
                        {logo(match.awayId, match.away, 28)}
                      </span>
                      <span className="min-w-0 hyphens-auto leading-tight">{match.away}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {matches.length > limit && (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-control border border-border-strong bg-card px-4 py-2 text-sm font-semibold hover:bg-surface-2"
          onClick={() => setLimit((current) => current + 12)}
        >
          {pe.moreMatches} ({matches.length - limit})
        </button>
      )}
    </section>
  );
}
