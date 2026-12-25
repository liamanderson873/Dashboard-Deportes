import { forProfile } from "@/lib/player-payload";
import { notFound } from "next/navigation";
import { LeagueHeader } from "@/components/LeagueHeader";
import { PlayerProfile } from "@/components/PlayerProfile";
import { Backdrop } from "@/components/fondos/Backdrop";
import { clothFor } from "@/lib/cloth";
import { clubProfileVars } from "@/lib/club-colors";
import { getSql } from "@/lib/db";
import { loadLeagueContext } from "@/lib/league-context";
import { playerLine } from "@/lib/players-es";
import { getPlayerData, getPlayerActivity, getShirtNumbers } from "@/lib/queries/players";
import { resolveRoute } from "@/lib/route-params";
export const dynamic = "force-dynamic";
export default async function PlayerPage({
  params,
}: {
  params: Promise<{ competition: string; season: string; playerId: string }>;
}) {
  const { competition, season, playerId } = await params,
    route = resolveRoute(competition, season);
  if (!route || !/^\d{1,12}$/.test(playerId)) notFound();
  const sql = getSql();
  const [context, data, numbers] = await Promise.all([
    loadLeagueContext(sql, competition, season),
    getPlayerData(sql, route.competition.code, route.season),
    getShirtNumbers(sql, route.competition.code, route.season),
  ]);
  const player = data.players.find((p) => p.id === Number(playerId));
  if (!player) notFound();
  const activity = await getPlayerActivity(
    sql,
    route.competition.code,
    route.season,
    player.id,
    player.position === "G",
  );
  const base = `/${context.competition.slug}/${context.season}`;
  // Club of the player's latest appearance, else the first squad membership.
  const latest = data.appearances
    .filter((a) => a.playerId === player.id)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const team = data.teams.find(
    (t) => t.id === (latest?.teamId ?? player.teamIds[0]),
  );
  const theme = clubProfileVars("football", { id: team?.localId, name: team?.name });
  const today = new Date().toISOString().slice(0, 10);
  const dye = clothFor({ id: team?.localId, name: team?.name });
  return (
    <div className="club-scope player-studio ficha ficha-jugador" style={theme}>
      <Backdrop inside place="trama" one={dye.base} two={dye.thread === "#ffffff" ? dye.second : dye.thread} />
      <LeagueHeader
        context={context}
        section="jugadores"
        title={player.name}
        club={team?.localId ? { id: team.localId, name: team.name, player: { id: player.id, number: numbers.get(player.id) ?? null } } : undefined}
        subtitle={playerLine(player, today)}
      />
      <PlayerProfile
        activity={activity}
        data={forProfile(data, player.id)}
        id={player.id}
        base={base}
      />
    </div>
  );
}
