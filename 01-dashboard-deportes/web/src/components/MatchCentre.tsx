"use client";
import Link from "next/link";
import { useState } from "react";
import { FootballShotMap } from "./FootballShotMap";
import { FootballMatchStats } from "./FootballMatchStats";
import { ProfileNav } from "./ProfileNav";
import { footballShots } from "@/lib/football-events";
import { fmt, pe } from "@/lib/players-es";
import type { PlayerData, PlayerMatch } from "@/lib/player-analytics";
import type { MatchEnrichment } from "@/lib/queries/players";
type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Bag) : {};
const list = (v: unknown): Bag[] => (Array.isArray(v) ? v.map(bag) : []);
const control =
  "min-h-11 rounded-control border border-border-strong bg-card px-3 text-sm";
export function MatchCentre({
  match,
  data,
  enrichment,
  base,
}: {
  match: PlayerMatch;
  data: PlayerData;
  enrichment: MatchEnrichment;
  base: string;
}) {
  const [side, setSide] = useState(""),
    [player, setPlayer] = useState("");
  const allShots = footballShots(enrichment.stats.shotmap);
  const shots = allShots.filter(
    (s) =>
      (!side || (side === "home" ? s.home : !s.home)) &&
      (!player || s.playerId === Number(player)),
  );
  const ids = [
    ...new Set(
      allShots.flatMap((s) => (s.playerId === null ? [] : [s.playerId])),
    ),
  ];
  const lineups = bag(enrichment.lineups.lineups),
    incidents = list(enrichment.incidents.incidents).sort(
      (a, b) =>
        (Number(a.minute) || 0) - (Number(b.minute) || 0) ||
        (Number(a.added_time) || 0) - (Number(b.added_time) || 0),
    );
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
  return (
    <>
      <section className="mb-8 rounded-panel border border-border bg-card p-5 text-center">
        <p className="mono text-xs text-subtle">
          {new Date(match.date).toLocaleString("es-ES", {
            timeZone: "Europe/Madrid",
          })}
        </p>
        <div className="my-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <h2 className="display break-words text-xl font-bold sm:text-3xl">
            {match.home}
          </h2>
          <p className="score whitespace-nowrap text-4xl sm:text-6xl">
            {match.homeGoals ?? "—"}–{match.awayGoals ?? "—"}
          </p>
          <h2 className="display break-words text-xl font-bold sm:text-3xl">
            {match.away}
          </h2>
        </div>
        <p className="text-sm text-muted">
          {match.status === "finished" ? "Finalizado" : pe.notPlayed} ·{" "}
          {pe.source}
        </p>
        {match.imported && (
          <p className="mt-2 text-xs text-subtle">
            {pe.updated}:{" "}
            {new Date(match.imported).toLocaleString("es-ES", {
              timeZone: "Europe/Madrid",
            })}
          </p>
        )}
      </section>
      <ProfileNav
        sections={[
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
      <FootballMatchStats
        stats={enrichment.stats}
        home={match.home}
        away={match.away}
      />
      <section id="ficha-tiros" className="mb-8">
        <h2 className="display mb-4 text-2xl font-bold">Mapa de tiros</h2>
        <div className="mb-3 flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Equipo
            <select
              className={control}
              value={side}
              onChange={(e) => {
                setSide(e.target.value);
                setPlayer("");
              }}
            >
              <option value="">Todos los equipos</option>
              <option value="home">{match.home}</option>
              <option value="away">{match.away}</option>
            </select>
          </label>
          <label className="flex max-w-full flex-col gap-1 text-sm">
            Jugador
            <select
              className={`${control} max-w-full`}
              value={player}
              onChange={(e) => setPlayer(e.target.value)}
            >
              <option value="">Todos los jugadores</option>
              {ids
                .filter(
                  (id) =>
                    !side ||
                    allShots.some(
                      (s) =>
                        s.playerId === id &&
                        (side === "home" ? s.home : !s.home),
                    ),
                )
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
            matchLabel: `${match.home} · ${match.away}`,
            playerName: playerName(s.playerId),
            playerHref: data.players.some(p=>p.id===s.playerId)?`${base}/jugador/${s.playerId}`:undefined,
            matchHref: `${base}/partido/${match.id}`,
          }))}
          coverage={
            allShots.length
              ? "Mapa disponible del proveedor; la cobertura puede ser parcial."
              : "Sin tiros localizados importados para este partido."
          }
        />
      </section>
      <section id="ficha-alineaciones" className="mb-8">
        <h2 className="display mb-4 text-2xl font-bold">{pe.lineups}</h2>
        <p className="mb-3 text-sm text-muted">
          {enrichment.lineups.lineup_status === "confirmed"
            ? pe.confirmed
            : enrichment.lineups.lineup_status === "predicted"
              ? pe.predicted
              : pe.unknownLineups}
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {(["home", "away"] as const).map((side) => {
            const lineup = bag(lineups[side]);
            return (
              <div
                key={side}
                className="rounded-panel border border-border bg-card p-4"
              >
                <h3 className="mb-3 font-bold">
                  {side === "home" ? match.home : match.away} ·{" "}
                  {String(lineup.formation ?? "—")}
                </h3>
                <ul className="space-y-2">
                  {list(lineup.players).map((p) => (
                    <li
                      key={String(p.id)}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span className="num w-6 text-subtle">
                        {String(p.jersey_number ?? "—")}
                      </span>
                      {playerLink(p.id, String(p.name ?? playerName(p.id)))}
                    </li>
                  ))}
                </ul>
                {list(lineup.substitutes).length > 0 && (
                  <details className="mt-3">
                    <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
                      {pe.bench}
                    </summary>
                    <ul className="space-y-2">
                      {list(lineup.substitutes).map((p) => (
                        <li className="text-sm" key={String(p.id)}>
                          {playerLink(p.id, String(p.name ?? playerName(p.id)))}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <section id="ficha-incidencias" className="mb-8">
        <h2 className="display mb-4 text-2xl font-bold">{pe.incidents}</h2>
        {!incidents.length ? (
          <p>{pe.noIncidents}</p>
        ) : (
          <ol className="divide-y divide-border rounded-panel border border-border bg-card px-4">
            {incidents
              .filter((i) =>
                ["goal", "card", "substitution"].includes(String(i.type)),
              )
              .map((i, index) => (
                <li className="flex gap-4 py-3 text-sm" key={index}>
                  <span className="mono w-14 shrink-0">
                    {String(i.minute ?? "—")}
                    {i.added_time ? `+${i.added_time}` : ""}′
                  </span>
                  <span>
                    {i.type === "substitution"
                      ? `Cambio: ${i.player_out ?? playerName(i.player_out_id)} → ${i.player_in ?? playerName(i.player_in_id)}`
                      : i.type === "goal"
                        ? `Gol · ${i.player ?? playerName(i.player_id)}`
                        : `${i.card_type === "red" ? "Roja" : i.card_type === "yellowRed" ? "Segunda amarilla" : "Amarilla"} · ${i.player ?? playerName(i.player_id)}`}
                  </span>
                </li>
              ))}
          </ol>
        )}
      </section>
      <h2 id="ficha-jugadores" className="display mb-4 text-2xl font-bold">
        Estadísticas individuales
      </h2>
      <div className="overflow-x-auto rounded-panel border border-border bg-card">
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
              ].map((h) => (
                <th className="p-3" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {appearance.map((a) => (
              <tr className="border-t border-border" key={a.playerId}>
                <th className="p-3">
                  <Link
                    className="text-accent hover:underline"
                    href={`${base}/jugador/${a.playerId}`}
                  >
                    {playerName(a.playerId)}
                  </Link>
                </th>
                <td className="num p-3">{fmt(a.minutes, 0)}</td>
                {(["goals", "assists", "shots", "passes"] as const).map((k) => (
                  <td className="num p-3" key={k}>
                    {fmt(a.metrics[k])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!appearance.length && <p className="p-4">{pe.empty}</p>}
      </div>
    </>
  );
}
