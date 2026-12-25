"use client";
import Link from "@/components/Link";
import { FigureCell, WhoCell } from "./table-cells";
import { FootballTeamLogo } from "./TeamCrest";
import { columnMax } from "@/lib/column-max";
import { clubColor, clubStripeVars } from "@/lib/club-colors";
import { useMemo, useState } from "react";
import { FootballShotMap, sideOf, type Side } from "./FootballShotMap";
import { FootballMatchStats } from "./FootballMatchStats";
import { PageIndex } from "./PageIndex";
import { footballShots, type FootballShot } from "@/lib/football-events";
import { fmt, pe } from "@/lib/players-es";
import type { PlayerData, PlayerMatch } from "@/lib/player-analytics";
import type { MatchEnrichment } from "@/lib/queries/players";
import { replayShots, type Replay } from "@/lib/replay";
import { teamForm } from "@/lib/team-form";
import { matchEvents } from "@/lib/timeline";
import { ReplayStage } from "./immersive/MatchReplay";
import { XgClimb } from "./fichas/XgClimb";
import { Folded } from "./fichas/Folded";
import { Mirror } from "./fichas/Mirror";
import { LineupsPitch, type LineupPlayer } from "./fichas/LineupsPitch";
import { MatchTimeline } from "./fichas/MatchTimeline";
type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Bag) : {};
const list = (v: unknown): Bag[] => (Array.isArray(v) ? v.map(bag) : []);
const control =
  "min-h-11 rounded-control border border-border-strong bg-card px-3 text-sm";
/**
 * Rival and venue for the replay card, seen from the team the shot counted
 * for. In the provider data `home` of an own goal is already the benefiting
 * side, so the same rule names the team that conceded it as the rival, the
 * same side the map colours the mark with (sideOf).
 */
export function shotRival(
  s: Pick<FootballShot, "home">,
  match: Pick<PlayerMatch, "home" | "away">,
): { rival: string; venue: "Casa" | "Fuera" } {
  return s.home
    ? { rival: match.away, venue: "Casa" }
    : { rival: match.home, venue: "Fuera" };
}
export function MatchCentre({
  match,
  data,
  enrichment,
  base,
  sides,
  shirts,
}: {
  match: PlayerMatch;
  data: PlayerData;
  enrichment: MatchEnrichment;
  base: string;
  sides: { home: Side; away: Side };
  shirts?: Record<"home" | "away", { color: string | null; trim: string | null }>;
}) {
  const [player, setPlayer] = useState("");
  const allShots = footballShots(enrichment.stats.shotmap);
  const shots = allShots.filter(
    (s) => !player || s.playerId === Number(player),
  );
  const ids = [
    ...new Set(
      allShots.flatMap((s) => (s.playerId === null ? [] : [s.playerId])),
    ),
  ];
  const lineups = bag(enrichment.lineups.lineups);
  const appearance = data.appearances.filter(
    (a) => a.matchId === match.id && a.minutes !== null && a.minutes > 0,
  );
  const playerName = (id: unknown) =>
    data.players.find((p) => p.id === Number(id))?.name ?? `Jugador #${id}`;
  const playerLink = (id: unknown, name: string) =>
    data.players.some((p) => p.id === Number(id)) ? (
      <Link
        className="text-accent hover:underline"
        href={`${base}/jugador/${id}`}
      >
        {name}
      </Link>
    ) : (
      <span>{name}</span>
    );
  const events = matchEvents(list(enrichment.incidents.incidents), playerName);
  const replay = useMemo<Replay | null>(() => {
    const shots = replayShots(footballShots(enrichment.stats.shotmap), new Map(data.players.map((p) => [p.id, p.name])));
    if (!shots.length || match.homeGoals === null || match.awayGoals === null) return null;
    const team = (id: number, name: string) => ({ localId: data.teams.find((t) => t.id === id)?.localId ?? null, name, short: name });
    return {
      id: match.id, date: match.date, shots, homeGoals: match.homeGoals, awayGoals: match.awayGoals,
      home: team(match.homeId, match.home), away: team(match.awayId, match.away),
    };
  }, [enrichment, data, match]);
  const eleven = (side: "home" | "away") => {
    const lineup = bag(lineups[side]);
    return {
      name: match[side],
      shirt: shirts?.[side] ?? { color: sides[side].color, trim: null },
      formation: typeof lineup.formation === "string" ? lineup.formation : null,
      players: list(lineup.players).map((p): LineupPlayer => ({
        id: Number(p.id),
        name: String(p.name ?? playerName(p.id)),
        position: typeof p.position === "string" ? p.position : null,
        number: typeof p.jersey_number === "number" ? p.jersey_number : null,
        href: data.players.some((q) => q.id === Number(p.id)) ? `${base}/jugador/${p.id}` : undefined,
      })),
      bench: list(lineup.substitutes),
    };
  };
  const home = eleven("home"), away = eleven("away");
  // Before kick-off there is nothing to show of the match itself, only how each team arrives.
  const pending = match.status !== "finished" && !allShots.length && !events.length && !appearance.length;
  const lined = home.players.length > 0 && away.players.length > 0;
  const form = { home: teamForm(data.matches, match.homeId), away: teamForm(data.matches, match.awayId) };
  const faceOff = ([
    ["Puntos por partido", "points"], ["Goles a favor por partido", "scored"], ["Goles en contra por partido", "conceded"],
    ["Victorias", "wins"], ["Puntos en los últimos cinco", "lastFive"], ["Partidos jugados", "played"],
  ] as const).map(([label, key]) => ({ label, left: form.home?.[key] ?? null, right: form.away?.[key] ?? null }));
  return (
    <>
      <p className="num mb-6 flex flex-wrap gap-x-5 gap-y-1 text-xs text-subtle">
        <span>
          {new Date(match.date).toLocaleString("es-ES", {
            timeZone: "Europe/Madrid",
            dateStyle: "long",
            timeStyle: "short",
          })}
        </span>
        <span>{pe.source}</span>
        {match.imported && (
          <span>
            {pe.updated}:{" "}
            {new Date(match.imported).toLocaleString("es-ES", {
              timeZone: "Europe/Madrid",
              dateStyle: "long",
              timeStyle: "short",
            })}
          </span>
        )}
      </p>
      <PageIndex
        sections={pending ? [
          { label: "Cómo llegan", href: "#ficha-previa" },
          ...(lined ? [{ label: "Alineaciones", href: "#ficha-alineaciones" }] : []),
        ] : [
          ...(replay ? [{ label: "Repetición", href: "#ficha-repeticion" }] : []),
          { label: "Comparativa", href: "#ficha-comparativa" },
          { label: "Tiros", href: "#ficha-tiros" },
          { label: "Alineaciones", href: "#ficha-alineaciones" },
          { label: "Incidencias", href: "#ficha-incidencias" },
          { label: "Jugadores", href: "#ficha-jugadores" },
        ]}
        links={[
          { label: "Todos los partidos", href: `${base}/partidos` },
          { label: "Explorar jugadores", href: `${base}/jugadores` },
        ]}
      />
      {replay && (
        <section id="ficha-repeticion" className="mk ficha-replay" aria-label="El partido, tiro a tiro">
          <ReplayStage match={replay} />
          <div className="mk-dark">
            <h2>Ocasiones a lo largo del partido</h2>
            <XgClimb match={replay} />
          </div>
        </section>
      )}
      {pending && (
        <section id="ficha-previa" className="mb-8">
          <h2 className="display mb-4 text-2xl font-bold">Cómo llega cada equipo</h2>
          <Mirror left={sides.home} right={sides.away} rows={faceOff} />
          <p className="mt-4 max-w-[65ch] text-sm text-muted">
            Esta temporada, en esta competición. Los tiros, los eventos y las estadísticas aparecerán cuando se juegue el partido y se importen sus datos.
          </p>
        </section>
      )}
      {!pending && <FootballMatchStats
        stats={enrichment.stats}
        home={match.home}
        away={match.away}
        colors={{ home: sides.home.color, away: sides.away.color }}
      />}
      {!pending && <section id="ficha-tiros" className="mb-8">
        <h2 className="display mb-4 text-2xl font-bold">Mapa de tiros</h2>
        <div className="mb-3 flex flex-wrap gap-3">
          <label className="flex max-w-full flex-col gap-1 text-sm">
            Jugador
            <select
              className={`${control} max-w-full`}
              value={player}
              onChange={(e) => setPlayer(e.target.value)}
            >
              <option value="">Todos los jugadores</option>
              {ids
                .map((id) => (
                  <option key={id} value={id}>
                    {playerName(id)}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <FootballShotMap
          shots={shots.map((s) => ({
            ...s,
            matchId: match.id,
            matchLabel: `${match.home} – ${match.away}`,
            playerName: playerName(s.playerId),
            playerHref: data.players.some(p=>p.id===s.playerId)?`${base}/jugador/${s.playerId}`:undefined,
            matchHref: `${base}/partido/${match.id}`,
            ...shotRival(s, match),
            club: s.home ? match.home : match.away,
          }))}
          sides={sides}
          onSideChange={(side) => {
            if (
              side &&
              player &&
              !allShots.some(
                (s) => s.playerId === Number(player) && sideOf(s) === side,
              )
            )
              setPlayer("");
          }}
          coverage={
            allShots.length
              ? "Mapa disponible del proveedor; la cobertura puede ser parcial."
              : "Sin tiros localizados importados para este partido."
          }
        />
      </section>}
      {(!pending || lined) && <section id="ficha-alineaciones" className="mb-8">
        <h2 className="display mb-4 text-2xl font-bold">{pe.lineups}</h2>
        <p className="mb-3 text-sm text-muted">
          {enrichment.lineups.lineup_status === "confirmed"
            ? pe.confirmed
            : enrichment.lineups.lineup_status === "predicted"
              ? pe.predicted
              : pe.unknownLineups}
        </p>
        {lined && <LineupsPitch home={home} away={away} />}
        <div className="ficha-benches">
          {[home, away].map((team) => (
            <div key={team.name}>
              <h3>{team.name}<span>{team.formation ?? "Dibujo sin confirmar"}</span></h3>
              {team.bench.length > 0 && (
                <details>
                  <summary>{pe.bench}</summary>
                  <ul>
                    {team.bench.map((p) => <li key={String(p.id)}>{playerLink(p.id, String(p.name ?? playerName(p.id)))}</li>)}
                  </ul>
                </details>
              )}
            </div>
          ))}
        </div>
      </section>}
      {!pending && <section id="ficha-incidencias" className="mb-8">
        <h2 className="display mb-4 text-2xl font-bold">{pe.incidents}</h2>
        {!events.length ? <p>{pe.noIncidents}</p> : (
          <MatchTimeline events={events} home={sides.home} away={sides.away} link={playerLink} />
        )}
      </section>}
      {!pending && <><h2 id="ficha-jugadores" className="display mb-4 text-2xl font-bold">
        Estadísticas individuales
      </h2>
      <Folded count={appearance.length} what="jugadores"><div className="tabla overflow-x-auto rounded-panel border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2">
            <tr>
              {[
                pe.player,
                pe.minutes,
                pe.metrics.goals,
                pe.metrics.assists,
                pe.metrics.shots,
                pe.metrics.passes,
              ].map((h, i) => (
                <th scope="col" className={i > 0 ? "tabla-num" : undefined} key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {appearance.map((a) => {
              const team = data.teams.find((t) => t.id === a.teamId);
              return (
              <tr key={a.playerId} style={clubStripeVars(team ? clubColor("football", { id: team.localId, name: team.name }) : null)}>
                <WhoCell name={playerName(a.playerId)} href={`${base}/jugador/${a.playerId}`} note={team?.name}
                  badge={team && <FootballTeamLogo id={team.localId} name={team.name} size={34} />} />
                <FigureCell value={a.minutes} max={columnMax(appearance.map((x) => x.minutes))}>{fmt(a.minutes, 0)}</FigureCell>
                {(["goals", "assists", "shots", "passes"] as const).map((k) => (
                  <FigureCell key={k} value={a.metrics[k]} max={columnMax(appearance.map((x) => x.metrics[k]))}>
                    {fmt(a.metrics[k])}
                  </FigureCell>
                ))}
              </tr>
              );
            })}
          </tbody>
        </table>
        {!appearance.length && <p className="p-4">{pe.empty}</p>}
      </div></Folded></>}
    </>
  );
}
