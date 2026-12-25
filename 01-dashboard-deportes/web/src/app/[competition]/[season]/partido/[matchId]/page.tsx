import { notFound } from "next/navigation";
import { LeagueHeader } from "@/components/LeagueHeader";
import { ScoreBug } from "@/components/ScoreBug";
import { ClubCloth } from "@/components/fichas/ClubCloth";
import { MatchCentre } from "@/components/MatchCentre";
import { clothFor } from "@/lib/cloth";
import { clubColor, clubVars, shirtColors } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { getSql } from "@/lib/db";
import { loadLeagueContext } from "@/lib/league-context";
import { getMatchEnrichment, getPlayerData } from "@/lib/queries/players";
import { resolveRoute } from "@/lib/route-params";
import { pe } from "@/lib/players-es";
import logos from "@/lib/team-logos.json";
export const dynamic = "force-dynamic";
export default async function MatchPage({
  params,
}: {
  params: Promise<{ competition: string; season: string; matchId: string }>;
}) {
  const { competition, season, matchId } = await params,
    route = resolveRoute(competition, season);
  if (!route || !/^\d{1,12}$/.test(matchId)) notFound();
  const sql = getSql();
  const [context, data, enrichment] = await Promise.all([
    loadLeagueContext(sql, competition, season),
    getPlayerData(sql, route.competition.code, route.season, {game: Number(matchId)}),
    getMatchEnrichment(
      sql,
      route.competition.code,
      route.season,
      Number(matchId),
    ),
  ]);
  const match = data.matches.find((m) => m.id === Number(matchId));
  if (!match || !enrichment) notFound();
  const base = `/${context.competition.slug}/${context.season}`;
  // The page takes the home club's colour; both colours go in the score bug.
  const home = data.teams.find((t) => t.id === match.homeId);
  const club = clubColor("football", {
    id: home?.localId,
    name: home?.name ?? match.home,
  });
  const away = data.teams.find((t) => t.id === match.awayId);
  const awayColor = clubColor("football", {
    id: away?.localId,
    name: away?.name ?? match.away,
  });
  const shirt = (t: typeof home, name: string, fallback: string) => {
    const kit = shirtColors({ id: t?.localId, name: t?.name ?? name });
    return { ...kit, color: kit.color ?? fallback };
  };
  const bugTeam = (
    t: typeof home,
    name: string,
    color: string | null,
  ) => ({
    name,
    color,
    tla: null,
    crest:
      (t?.localId != null
        ? (logos.football as Record<string, { source: string }>)[
            String(t.localId)
          ]?.source
        : null) ?? null,
  });
  return (
    <div className="club-scope ficha ficha-partido" style={{ ...clubVars(club), ...vars({ "--rival": awayColor ?? "#c2570c" }) }}>
      <ClubCloth cloth={clothFor({ id: home?.localId, name: match.home })} rival={clothFor({ id: away?.localId, name: match.away })} />
      <LeagueHeader
        context={context}
        section="partidos"
        title={`${match.home} – ${match.away}`}
        subtitle={`${context.competition.name}, temporada ${context.season}-${String(context.season + 1).slice(-2)}`}
        bug={
          <ScoreBug
            competition={context.competition.name}
            home={bugTeam(home, match.home, club)}
            away={bugTeam(away, match.away, awayColor)}
            score={
              match.homeGoals !== null && match.awayGoals !== null
                ? [match.homeGoals, match.awayGoals]
                : null
            }
            status={match.status === "finished" ? "Finalizado" : pe.notPlayed}
          />
        }
      />
      <MatchCentre
        match={match}
        data={{
          ...data,
          appearances: data.appearances.filter((a) => a.matchId === match.id),
        }}
        enrichment={enrichment}
        base={base}
        sides={{
          // The same two colours the replay uses when a club has none registered.
          home: { name: match.home, color: club ?? "#2a66b8" },
          away: { name: match.away, color: awayColor ?? "#c2570c" },
        }}
        shirts={{ home: shirt(home, match.home, "#2a66b8"), away: shirt(away, match.away, "#c2570c") }}
      />
    </div>
  );
}
