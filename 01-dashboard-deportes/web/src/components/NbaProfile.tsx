import Link from "next/link";
import { ProfileNav } from "./ProfileNav";
import { NbaTrends } from "./NbaTrends";
import { NbaExplanation } from "./NbaExplanation";
import { getPredictionExplanation } from "@/lib/queries/nba-lab";
import { notFound } from "next/navigation";
import { getSql } from "@/lib/db";
import {
  getNbaData,
  getNbaGameLines,
  getNbaShots,
  getNbaTeamTrendLines,
} from "@/lib/queries/nba";
import {
  nbaDate,
  nbaLabel,
  nbaSeasonParam,
  nbaValue,
  type NbaMetrics,
} from "@/lib/nba";
import { NbaCoverage, NbaHeader } from "./NbaHeader";
import { NbaGameCards, NbaPlayersTable, NbaStar } from "./NbaWorkbench";
import { NbaTeamLogo } from "./TeamCrest";
import { NbaShotMap } from "./NbaShotMap";
import { clubColor, clubProfileVars } from "@/lib/club-colors";

function StatTiles({ metrics, keys }: { metrics: NbaMetrics; keys: string[] }) {
  const cards = (selected: string[]) =>
    selected.map((key) => (
      <div key={key} className="stat-card bg-card p-4 sm:p-5">
        <p className="eyebrow">{nbaLabel[key] ?? key}</p>
        <p className="score mt-3 text-4xl">{nbaValue(metrics, key)}</p>
      </div>
    ));
  return (
    <div id="ficha-estadisticas" className="my-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards(keys.slice(0, 4))}
      </div>
      {keys.length > 4 && (
        <details className="mt-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-accent">
            Más estadísticas: {keys.length - 4} métricas avanzadas +
          </summary>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {cards(keys.slice(4))}
          </div>
        </details>
      )}
    </div>
  );
}

export async function NbaProfile({
  params,
  kind,
}: {
  params: Promise<{ season: string; id: string }>;
  kind: "player" | "team" | "game";
}) {
  const { season: raw, id } = await params,
    season = nbaSeasonParam(raw);
  if (
    season === null ||
    !(kind === "game" ? /^\d{10}$/ : /^[1-9]\d{0,11}$/).test(id)
  )
    notFound();
  const sql = getSql(),
    data = await getNbaData(sql, season, {kind, id});
  const player = data.players.find((p) => p.id === Number(id)),
    team = data.teams.find((t) => t.id === Number(id)),
    game = data.games.find((g) => g.id === id);
  if (
    (kind === "player" && !player) ||
    (kind === "team" && !team) ||
    (kind === "game" && !game)
  )
    notFound();
  const [lines, shotData, teamTrends, prediction] = await Promise.all([
    getNbaGameLines(sql, season, kind, id),
    getNbaShots(sql, season, kind, id),
    kind === "team"
      ? getNbaTeamTrendLines(sql, season, Number(id))
      : Promise.resolve([]),
    kind === "game"
      ? getPredictionExplanation(sql, season, id)
      : Promise.resolve(null),
  ]);
  const base = `/nba/${season}`;
  const name = (teamId: number) =>
    data.teams.find((t) => t.id === teamId)?.name ?? `Equipo ${teamId}`;
  const title =
    kind === "player"
      ? player!.name
      : kind === "team"
        ? team!.name
        : "Centro de partido NBA";
  const section =
    kind === "player" ? "jugadores" : kind === "team" ? "liga" : "partidos";
  const selected =
    kind === "team" ? data.players.filter((p) => p.teamId === team!.id) : [];
  const profileTheme = clubProfileVars("nba", {
    id: kind === "team" ? team?.id : kind === "player" ? player?.teamId : null,
  });
  const shotPanel = (
      <div id="ficha-tiros">
        <NbaShotMap
          color={clubColor("nba", {
            id: kind === "team" ? team?.id : kind === "player" ? player?.teamId : null,
          })}
          players={data.players}
          season={season}
          shots={shotData.shots}
          total={shotData.total}
          recentGameIds={
            kind === "game"
              ? undefined
              : [...new Set(lines.map((l) => l.gameId))]
          }
        />
      </div>
  );
  return (
    <div className="club-scope nba-studio" style={profileTheme}>
      <NbaHeader
        data={data}
        active={section}
        title={title}
        subtitle={
          kind === "player" && player
            ? `${name(player.teamId)}${player.position ? `, posición ${player.position}` : ""}, ${nbaValue(player.metrics, "age")} años`
            : undefined
        }
        actions={
          kind === "player" && player ? (
            <NbaStar id={player.id} name={player.name} />
          ) : undefined
        }
        team={
          kind === "team"
            ? team
            : kind === "player"
              ? data.teams.find((t) => t.id === player?.teamId)
              : undefined
        }
      />
      <ProfileNav
        sections={
          kind === "player"
            ? [
                { label: "Estadísticas", href: "#ficha-estadisticas" },
                { label: "Forma reciente", href: "#ficha-forma" },
                { label: "Partidos", href: "#ficha-partidos" },
                { label: "Mapa de tiro", href: "#ficha-tiros" },
                { label: "Fuente y cobertura", href: "#ficha-fuente" },
              ]
            : kind === "team"
              ? [
                  { label: "Forma reciente", href: "#ficha-forma" },
                  { label: "Estadísticas", href: "#ficha-estadisticas" },
                  { label: "Plantilla", href: "#ficha-plantilla" },
                  { label: "Partidos", href: "#ficha-partidos" },
                  { label: "Mapa de tiro", href: "#ficha-tiros" },
                ]
              : [
                  { label: "Partido y jugadores", href: "#ficha-partido" },
                  { label: "Mapa de tiro", href: "#ficha-tiros" },
                ]
        }
        links={
          kind === "player" && player
            ? [
                {
                  label: "Ver su equipo",
                  href: `${base}/equipo/${player.teamId}`,
                },
                {
                  label: "Comparar este jugador",
                  href: `${base}/jugadores?tab=compare&a=${player.id}`,
                },
                {
                  label: "Mapa de jugadores",
                  href: `${base}/jugadores?tab=chart`,
                },
              ]
            : kind === "team" && team
              ? [
                  {
                    label: "Comparar su plantilla",
                    href: `${base}/jugadores?team=${team.id}`,
                  },
                  { label: "Simulador de playoffs", href: `${base}/modelos` },
                ]
              : [
                  { label: "Calendario NBA", href: `${base}/partidos` },
                  { label: "Simulador de playoffs", href: `${base}/modelos` },
                ]
        }
      />
      {kind === "player" && player && (
        <>
          <StatTiles
            metrics={player.metrics}
            keys={[
              "pts",
              "reb",
              "ast",
              "min",
              "ts_pct",
              "usg_pct",
              "off_rating",
              "def_rating",
            ]}
          />
          <p className="text-xs text-subtle">
            {player.metrics.stats_unavailable === 1
              ? "Este jugador figura en la plantilla, pero aún no dispone de agregados de temporada en la fuente. Los datos ausentes se muestran como —."
              : player.metrics.stats_from_logs === 1
                ? "Medias calculadas a partir de las actuaciones disponibles; el proveedor aún no incluye este perfil en sus agregados de temporada."
                : "Medias de temporada por partido."}{" "}
            Los ratings del jugador describen la eficiencia de su equipo
            mientras está en pista.
          </p>
          <div className="studio-nba-grid">{shotPanel}
          <div id="ficha-forma">
            <NbaTrends
              lines={lines}
              kind="player"
              season={season}
              games={data.games}
              teams={data.teams}
            />
          </div>
          </div>
          <h2
            id="ficha-partidos"
            className="display mb-3 mt-6 text-2xl font-bold"
          >
            Registro de partidos
          </h2>
          <p className="mb-3 text-xs text-subtle">
            {lines.length} registros individuales disponibles; el total de
            partidos de la ficha puede tener otra cobertura.
          </p>
          <div className="overflow-x-auto rounded-panel border border-border bg-card">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Actuaciones de {player.name}
              </caption>
              <thead className="bg-surface-2">
                <tr>
                  {[
                    "Fecha",
                    "Partido",
                    "MIN",
                    "PTS",
                    "REB",
                    "AST",
                    "ROB",
                    "TAP",
                    "PÉR",
                  ].map((h) => (
                    <th scope="col" key={h} className="whitespace-nowrap p-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const g = data.games.find((g) => g.id === l.gameId);
                  return (
                    <tr
                      key={`${l.gameId}-${l.teamId}`}
                      className="border-t border-border"
                    >
                      <td className="whitespace-nowrap p-3">
                        {nbaDate(l.date)}
                      </td>
                      <th scope="row" className="min-w-52 p-3">
                        <Link
                          href={`${base}/partido/${l.gameId}`}
                          className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
                        >
                          {g
                            ? `${name(g.awayId)} @ ${name(g.homeId)}`
                            : l.gameId}
                        </Link>
                      </th>
                      {["min", "pts", "reb", "ast", "stl", "blk", "tov"].map(
                        (k) => (
                          <td key={k} className="num p-3">
                            {nbaValue(l.metrics, k)}
                          </td>
                        ),
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {kind === "team" && (
        <div id="ficha-forma">
          <NbaTrends
            lines={teamTrends}
            kind="team"
            season={season}
            games={data.games}
            teams={data.teams}
          />
        </div>
      )}
      {kind === "game" && prediction && game && (
        <NbaExplanation {...prediction} homeName={name(game.homeId)} />
      )}
      {kind === "team" && team && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Conferencia {team.conference}, {team.metrics.w ?? "—"} victorias
              y {team.metrics.l ?? "—"} derrotas
            </p>
            <NbaStar id={team.id} name={team.name} kind="teams" />
          </div>
          <StatTiles
            metrics={team.metrics}
            keys={[
              "pts",
              "reb",
              "ast",
              "pace",
              "off_rating",
              "def_rating",
              "net_rating",
              "efg_pct",
            ]}
          />
          <h2
            id="ficha-plantilla"
            className="display mb-4 mt-8 text-2xl font-bold"
          >
            Jugadores con estadísticas
          </h2>
          <NbaPlayersTable
            data={data}
            players={selected.toSorted(
              (a, b) => (b.metrics.pts ?? 0) - (a.metrics.pts ?? 0),
            )}
          />
          <h2
            id="ficha-partidos"
            className="display mb-4 mt-8 text-2xl font-bold"
          >
            Partidos del equipo
          </h2>
          <NbaGameCards data={data} teamIds={[team.id]} />
        </>
      )}
      {kind === "game" && game && (
        <>
          <section
            id="ficha-partido"
            className="rounded-panel bg-ink p-5 text-on-ink sm:p-8"
          >
            <p className="mono mb-6 text-xs text-on-ink-muted">
              {nbaDate(game.date)},{" "}
              {game.status === "finished"
                ? "partido terminado"
                : "programado, hora no disponible"}
            </p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-7">
              <Link
                className="display min-w-0 break-words text-left text-xl font-bold sm:text-3xl"
                href={`${base}/equipo/${game.awayId}`}
              >
                <span className="mb-3 inline-flex">
                  <NbaTeamLogo id={game.awayId} size={48} />
                </span>
                <span className="block">{name(game.awayId)}</span>
              </Link>
              <p className="score whitespace-nowrap text-3xl sm:text-5xl">
                {game.awayPts ?? "—"}{" "}
                <span className="font-normal text-on-ink-muted">:</span>{" "}
                {game.homePts ?? "—"}
              </p>
              <Link
                className="display min-w-0 break-words text-right text-xl font-bold sm:text-3xl"
                href={`${base}/equipo/${game.homeId}`}
              >
                <span className="mb-3 inline-flex">
                  <NbaTeamLogo id={game.homeId} size={48} />
                </span>
                <span className="block">{name(game.homeId)}</span>
              </Link>
            </div>
          </section>
          {!lines.length ? (
            <p className="mt-5 rounded-panel border border-border bg-card p-5 text-muted">
              {game.status === "scheduled"
                ? "Las estadísticas individuales aparecerán cuando se juegue el partido y se actualicen los datos."
                : "No hay registros individuales disponibles para este encuentro."}
            </p>
          ) : (
            <>
              <h2 className="display mb-4 mt-8 text-2xl font-bold">
                Estadísticas individuales del partido
              </h2>
              {[game.awayId, game.homeId].map((teamId) => (
                <section key={teamId} className="mb-6">
                  <h3 className="display mb-3 text-xl font-bold">
                    {name(teamId)}
                  </h3>
                  <div className="overflow-x-auto rounded-panel border border-border bg-card">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">
                        Box score de {name(teamId)}
                      </caption>
                      <thead className="bg-surface-2">
                        <tr>
                          {[
                            "Jugador",
                            "MIN",
                            "PTS",
                            "REB",
                            "AST",
                            "ROB",
                            "TAP",
                            "PÉR",
                          ].map((h) => (
                            <th key={h} scope="col" className="p-3">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {lines
                          .filter((l) => l.teamId === teamId)
                          .toSorted(
                            (a, b) =>
                              (b.metrics.pts ?? 0) - (a.metrics.pts ?? 0),
                          )
                          .map((l) => (
                            <tr
                              key={l.playerId}
                              className="border-t border-border"
                            >
                              <th scope="row" className="min-w-40 p-3">
                                <Link
                                  className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline"
                                  href={`${base}/jugador/${l.playerId}`}
                                >
                                  {data.players.find((p) => p.id === l.playerId)
                                    ?.name ?? `Jugador ${l.playerId}`}
                                </Link>
                              </th>
                              {[
                                "min",
                                "pts",
                                "reb",
                                "ast",
                                "stl",
                                "blk",
                                "tov",
                              ].map((k) => (
                                <td key={k} className="num p-3">
                                  {nbaValue(l.metrics, k)}
                                </td>
                              ))}
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </>
          )}
        </>
      )}
      <div id="ficha-fuente">
        <NbaCoverage data={data} />
      </div>
      {kind !== "player" && shotPanel}
    </div>
  );
}
