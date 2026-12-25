import Link from "@/components/Link";
import { FigureCell } from "./table-cells";
import { columnMax } from "@/lib/column-max";
import { PageIndex } from "./PageIndex";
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
  type NbaGame,
  type NbaMetrics,
} from "@/lib/nba";
import { NbaCoverage, NbaHeader } from "./NbaHeader";
import { NbaGameCards, NbaPlayersTable, NbaStar } from "./NbaWorkbench";
import { NbaTeamLogo } from "./TeamCrest";
import { NbaShotMap } from "./NbaShotMap";
import { Backdrop } from "./fondos/Backdrop";
import { clubColor, clubProfileVars } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { dayMonth } from "@/lib/es-format";
import logos from "@/lib/team-logos.json";
import { Folded } from "./fichas/Folded";
import { Mirror, type MirrorRow } from "./fichas/Mirror";
import { NbaFive } from "./fichas/NbaFive";
import { PlayerStrip, SeasonStrip } from "./fichas/SeasonStrip";

const PLAYER_BARS = [["pts", "Puntos"], ["reb", "Rebotes"], ["ast", "Asistencias"], ["min", "Minutos"]] as const;
const AVERAGES = [["pts", "Puntos por partido"], ["reb", "Rebotes"], ["ast", "Asistencias"], ["off_rating", "Rating ofensivo"], ["def_rating", "Rating defensivo"], ["pace", "Ritmo"]] as const;
const LEADERS = [["pts", "Puntos"], ["reb", "Rebotes"], ["ast", "Asistencias"], ["stl", "Robos"], ["blk", "Tapones"]] as const;
const logoOf = (id: number) => (logos.nba as Record<string, { src: string }>)[String(id)]?.src ?? null;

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
  /** The same game seen from one team. */
  const seenBy = (teamId: number, g: NbaGame) => {
    const home = g.homeId === teamId, rival = home ? g.awayId : g.homeId;
    return {
      id: g.id, rival: name(rival), crest: logoOf(rival), tla: data.teams.find((t) => t.id === rival)?.abbreviation ?? null,
      meta: `${home ? "En casa" : "Fuera"}, ${dayMonth(g.date)}`, href: `${base}/partido/${g.id}`,
      own: home ? g.homePts : g.awayPts, against: home ? g.awayPts : g.homePts,
    };
  };
  const rivalCrests = (played: { gameId: string; teamId: number }[]) => Object.fromEntries(played.map((l) => {
    const g = data.games.find((g) => g.id === l.gameId);
    return [l.gameId, g ? seenBy(l.teamId, g).crest : null];
  }));
  const teamBars = kind === "team"
    ? data.games.filter((g) => g.status === "finished" && g.homePts !== null && g.awayPts !== null)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((g) => {
          const { own, against, ...game } = seenBy(team!.id, g);
          const won = own! > against!;
          return { ...game, value: own! - against!, figure: `${own}–${against}`, tone: won ? "win" as const : "loss" as const, outcome: won ? "victoria" : "derrota" };
        })
    : [];
  const five = selected
    .filter((p) => p.metrics.min != null && p.metrics.gp)
    .sort((a, b) => b.metrics.min! * b.metrics.gp! - a.metrics.min! * a.metrics.gp!)
    .slice(0, 5)
    .sort((a, b) => (b.metrics.pts ?? 0) - (a.metrics.pts ?? 0));
  const side = (teamId: number) => ({
    name: data.teams.find((t) => t.id === teamId)?.name ?? name(teamId),
    color: clubColor("nba", { id: teamId }),
    logo: <NbaTeamLogo id={teamId} size={34} />,
  });
  const leader = (teamId: number, key: string) =>
    lines.filter((l) => l.teamId === teamId && l.metrics[key] != null).sort((a, b) => b.metrics[key]! - a.metrics[key]!)[0];
  const faceOff: MirrorRow[] = !game ? [] : lines.length
    ? LEADERS.map(([key, label]) => {
        const [left, right] = [leader(game.awayId, key), leader(game.homeId, key)];
        const text = (l: typeof left) => l && <>{l.metrics[key]} <Link href={`${base}/jugador/${l.playerId}`}>{data.players.find((p) => p.id === l.playerId)?.name ?? `Jugador ${l.playerId}`}</Link></>;
        return { label, left: left?.metrics[key] ?? null, right: right?.metrics[key] ?? null, leftText: text(left), rightText: text(right) };
      })
    : AVERAGES.map(([key, label]) => {
        const value = (id: number) => data.teams.find((t) => t.id === id)?.metrics[key] ?? null;
        return { label, left: value(game.awayId), right: value(game.homeId) };
      });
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
    <div className={`club-scope nba-studio ficha ficha-nba-${kind}`} style={game ? { ...profileTheme, ...vars({ "--left": side(game.awayId).color ?? "#5d6b63", "--right": side(game.homeId).color ?? "#8c9a92" }) } : profileTheme}>
      {kind === "player" && <Backdrop inside place="red" one={side(player!.teamId).color ?? undefined} two={(profileTheme["--club-secondary"] ?? "").startsWith("#") ? profileTheme["--club-secondary"] : undefined} />}
      {game && <Backdrop inside place="focos" one={side(game.awayId).color ?? "#5d6b63"} two={side(game.homeId).color ?? "#8c9a92"} />}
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
      <PageIndex
        sections={
          kind === "player"
            ? [
                { label: "Estadísticas", href: "#ficha-estadisticas" },
                { label: "Noche a noche", href: "#ficha-temporada" },
                { label: "Mapa de tiro", href: "#ficha-tiros" },
                { label: "Forma reciente", href: "#ficha-forma" },
                { label: "Partidos", href: "#ficha-partidos" },
                { label: "Fuente y cobertura", href: "#ficha-fuente" },
              ]
            : kind === "team"
              ? [
                  ...(teamBars.length ? [{ label: "Temporada", href: "#ficha-temporada" }] : []),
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
          {lines.length > 0 && <section id="ficha-temporada" className="mb-10 mt-8">
            <div className="ficha-head"><h2 className="display">La temporada, noche a noche</h2></div>
            <PlayerStrip
              label={`Partidos de ${player.name}`} metrics={PLAYER_BARS}
              games={lines.toSorted((a, b) => a.date.localeCompare(b.date)).map((l) => {
                const g = data.games.find((g) => g.id === l.gameId);
                return g
                  ? { ...seenBy(l.teamId, g), values: l.metrics }
                  : { id: l.gameId, rival: "Rival sin dato", meta: dayMonth(l.date), crest: null, tla: null, href: `${base}/partido/${l.gameId}`, values: l.metrics };
              })}
            />
          </section>}
          <div className="studio-nba-grid">{shotPanel}
          <div id="ficha-forma">
            <NbaTrends
              lines={lines}
              kind="player"
              season={season}
              crests={rivalCrests(lines)}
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
          <Folded count={lines.length} what="partidos"><div className="tabla overflow-x-auto rounded-panel border border-border bg-card">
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
                  ].map((h, i) => (
                    <th scope="col" key={h} className={i > 1 ? "tabla-num" : undefined}>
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
                          <FigureCell key={k} value={l.metrics[k]} max={columnMax(lines.map((x) => x.metrics[k]))} warn={k === "tov"}>
                            {nbaValue(l.metrics, k)}
                          </FigureCell>
                        ),
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div></Folded>
        </>
      )}
      {teamBars.length > 0 && (
        <section id="ficha-temporada" className="mb-10">
          <div className="ficha-head">
            <h2 className="display">La temporada, partido a partido</h2>
            <p>Cada barra es la diferencia de puntos. Pulsa una para ver el partido.</p>
          </div>
          <SeasonStrip label={`Partidos jugados por ${team!.name}`} bars={teamBars} />
        </section>
      )}
      {five.length === 5 && (
        <section className="mb-10">
          <div className="ficha-head"><h2 className="display">El quinteto que más juega</h2><p>Los cinco con más minutos esta temporada.</p></div>
          <NbaFive players={five} base={base} />
        </section>
      )}
      {kind === "team" && (
        <div id="ficha-forma">
          <NbaTrends
            lines={teamTrends}
            kind="team"
            season={season}
            crests={rivalCrests(teamTrends.map((l) => ({ gameId: l.gameId, teamId: team!.id })))}
            games={data.games}
            teams={data.teams}
          />
        </div>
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
          <Folded count={selected.length} what="jugadores">
          <NbaPlayersTable
            data={data}
            players={selected.toSorted(
              (a, b) => (b.metrics.pts ?? 0) - (a.metrics.pts ?? 0),
            )}
          />
          </Folded>
          <h2
            id="ficha-partidos"
            className="display mb-4 mt-8 text-2xl font-bold"
          >
            Partidos del equipo
          </h2>
          <details className="ficha-more">
            <summary>Ver próximos partidos y resultados</summary>
            <NbaGameCards data={data} teamIds={[team.id]} />
          </details>
        </>
      )}
      {kind === "game" && game && (
        <>
          <section
            id="ficha-partido"
            className="ficha-arena"
          >
            <p className="ficha-arena-date">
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
                  <NbaTeamLogo id={game.awayId} size={110} />
                </span>
                <span className="block">{name(game.awayId)}</span>
              </Link>
              <p className="ficha-arena-score">
                {game.homePts === null ? <span>contra</span> : [game.awayPts, game.homePts].map((pts, i) => (
                  <b key={i} data-won={(pts ?? 0) > ((i ? game.awayPts : game.homePts) ?? 0) || undefined}>{pts ?? "—"}</b>
                ))}
              </p>
              <Link
                className="display min-w-0 break-words text-right text-xl font-bold sm:text-3xl"
                href={`${base}/equipo/${game.homeId}`}
              >
                <span className="mb-3 inline-flex">
                  <NbaTeamLogo id={game.homeId} size={110} />
                </span>
                <span className="block">{name(game.homeId)}</span>
              </Link>
            </div>
          </section>
          <section className="mt-8">
            <h2 className="display mb-4 text-2xl font-bold">{lines.length ? "Los mejores de cada equipo" : "Cómo llega cada equipo"}</h2>
            <Mirror left={side(game.awayId)} right={side(game.homeId)} rows={faceOff} />
          </section>
          {prediction && <div className="mt-8"><NbaExplanation {...prediction} homeName={name(game.homeId)} /></div>}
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
              <div className="ficha-boxes">{[game.awayId, game.homeId].map((teamId) => (
                <section key={teamId} className="mb-6">
                  <h3 className="display mb-3 text-xl font-bold">
                    {name(teamId)}
                  </h3>
                  <div className="tabla overflow-x-auto rounded-panel border border-border bg-card">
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
                          ].map((h, i) => (
                            <th key={h} scope="col" className={i ? "tabla-num" : undefined}>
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
                                <FigureCell key={k} value={l.metrics[k]} max={columnMax(lines.map((x) => x.metrics[k]))} warn={k === "tov"}>
                                  {nbaValue(l.metrics, k)}
                                </FigureCell>
                              ))}
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}</div>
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
