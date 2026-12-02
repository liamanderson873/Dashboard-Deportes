"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  type NbaData,
  type NbaPlayer,
  nbaValue,
  nbaLabel,
  foldName,
} from "@/lib/nba";
import { NbaTeamLogo } from "./TeamCrest";
import { NbaScatter } from "./NbaScatter";
import { Picker, button, control } from "./NbaShared";
import { NbaStar } from "./NbaStar";
import { clubColor, clubVars } from "@/lib/club-colors";

export function NbaPlayersTable({
  data,
  players,
  sortState,
  onSortChange,
}: {
  data: NbaData;
  players: NbaPlayer[];
  sortState?: {key:string; ascending:boolean};
  onSortChange?: (value: {key:string; ascending:boolean}) => void;
}) {
  const [limit, setLimit] = useState(50);
  const [localSort, setLocalSort] = useState<{key:string; ascending:boolean} | null>(null);
  const sort = sortState ?? localSort;
  const setSort = onSortChange ?? setLocalSort;
  const columns = ["Jugador", "Equipo", "Pos.", "PJ", "MIN", "PTS", "REB", "AST", "TS%", "Uso%", "Seguir"];
  const metricKeys = [null, null, null, "gp", "min", "pts", "reb", "ast", "ts_pct", "usg_pct", null];
  const ordered = sort ? players.toSorted((a,b) => {
    const av = a.metrics[sort.key], bv = b.metrics[sort.key];
    if (av == null) return bv == null ? 0 : 1;
    if (bv == null) return -1;
    return (sort.ascending ? 1 : -1) * (av - bv);
  }) : players;
  const max = Object.fromEntries(["pts", "reb", "ast", "ts_pct", "usg_pct"].map(k => [k, Math.max(0,...players.map(p => p.metrics[k] ?? 0))]));
  return (
    <div className="data-table-shell player-data-table overflow-x-auto rounded-panel border border-border bg-card">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Estadísticas de jugadores NBA, medias por partido
        </caption>
        <thead className="bg-surface-2">
          <tr>
            {columns.map((h,index) => {
              const key = metricKeys[index];
              return <th key={h} scope="col" aria-sort={key && sort?.key === key ? sort.ascending ? "ascending" : "descending" : undefined} className="whitespace-nowrap px-3 py-3">
                {key ? <button type="button" className="table-sort" aria-label={`Ordenar por ${h}`} onClick={() => {setSort({key, ascending: sort?.key === key ? !sort.ascending : false}); setLimit(50);}}>{h}<span aria-hidden="true">{sort?.key === key ? sort.ascending ? "↑" : "↓" : "↕"}</span></button> : h}
              </th>;
            })}
          </tr>
        </thead>
        <tbody>
          {ordered.slice(0, limit).map((player) => (
            <tr
              key={player.id}
              className="border-t border-border hover:bg-surface-2/50"
            >
              <th scope="row" className="min-w-44 px-3 py-3">
                <Link
                  className="font-semibold text-accent hover:underline"
                  href={`/nba/${data.season}/jugador/${player.id}`}
                >
                  {player.name}
                </Link>
              </th>
              <td className="px-3 py-3">
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <NbaTeamLogo
                    id={player.teamId}
                    abbreviation={
                      data.teams.find((t) => t.id === player.teamId)
                        ?.abbreviation ?? "VAR"
                    }
                    size={28}
                  />
                  {data.teams.find((t) => t.id === player.teamId)
                    ?.abbreviation ?? "Varios"}
                </span>
              </td>
              <td className="px-3 py-3">{player.position ?? "—"}</td>
              {["gp", "min", "pts", "reb", "ast", "ts_pct", "usg_pct"].map(
                (k) => (
                  <td key={k} className={`num whitespace-nowrap px-3 py-3 ${k === "pts" ? "table-key-metric" : ""}`}>
                    {nbaValue(player.metrics, k)}
                    {player.metrics[k] != null && max[k] > 0 && <span className="metric-track" aria-hidden="true"><i style={{width:`${Math.max(0,player.metrics[k]! / max[k] * 100)}%`}} /></span>}
                  </td>
                ),
              )}
              <td className="px-3 py-1">
                <NbaStar id={player.id} name={player.name} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="table-footnote">Pulsa una cabecera numérica para ordenar. Las barras son relativas al máximo de cada columna en la muestra filtrada; — indica que no hay dato.</p>
      {!players.length && (
        <p role="status" className="p-5 text-muted">
          No hay jugadores con estos filtros.
        </p>
      )}
      {players.length > limit && (
        <button
          type="button"
          className={`${button} m-3`}
          onClick={() => setLimit((n) => n + 50)}
        >
          Mostrar más jugadores ({players.length - limit} restantes)
        </button>
      )}
    </div>
  );
}
export function NbaPlayers({
  data,
  initial = {},
}: {
  data: NbaData;
  initial?: Record<string, string>;
}) {
  const [tab, setTab] = useState(
    initial.tab === "compare"
      ? "compare"
      : initial.tab === "chart"
        ? "chart"
        : "explore",
  );
  const [chartVisited, setChartVisited] = useState(initial.tab === "chart");
  const [q, setQ] = useState(initial.q ?? ""),
    [team, setTeam] = useState(initial.team ?? ""),
    [position, setPosition] = useState(initial.pos ?? ""),
    [sort, setSort] = useState(initial.sort ?? "pts");
  const [ascending, setAscending] = useState(initial.dir === "asc");
  const [comparisonGroup, setComparisonGroup] = useState("all");
  const [a, setA] = useState(initial.a ?? ""),
    [b, setB] = useState(initial.b ?? "");
  useEffect(() => {
    if (tab === "chart") return;
    const query = new URLSearchParams({
      tab,
      q,
      team,
      pos: position,
      sort,
      dir: ascending ? "asc" : "desc",
      a,
      b,
    });
    window.history.replaceState(
      window.history.state,
      "",
      `/nba/${data.season}/jugadores?${query}`,
    );
  }, [data.season, tab, q, team, position, sort, ascending, a, b]);
  const players = data.players
    .filter(
      (p) =>
        foldName(p.name).includes(foldName(q)) &&
        (!team || p.teamId === Number(team)) &&
        (!position || p.position?.includes(position)),
    )
    .toSorted((a,b) => {
      const av = a.metrics[sort], bv = b.metrics[sort];
      if (av == null) return bv == null ? a.name.localeCompare(b.name) : 1;
      if (bv == null) return -1;
      return (ascending ? 1 : -1) * (av - bv) || a.name.localeCompare(b.name);
    });
  const one = data.players.find((p) => p.id === Number(a)),
    two = data.players.find((p) => p.id === Number(b));
  const selectedTeam = data.teams.find((t) => t.id === Number(team));
  return (
    <section className={selectedTeam ? "club-filter-scope" : undefined} style={clubVars(selectedTeam ? clubColor("nba", selectedTeam) : null)} aria-label="Explorador de jugadores NBA">
      <div
        className="mb-5 flex flex-wrap gap-2"
        role="group"
        aria-label="Análisis de jugadores NBA"
      >
        {[
          ["explore", "Explorar"],
          ["compare", "Comparar jugadores"],
          ["chart", "Mapa de jugadores"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              if (id === "chart") setChartVisited(true);
            }}
            className={`${button} ${tab === id ? "!border-accent !bg-accent-soft !text-accent" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div hidden={tab !== "chart"}>
        {chartVisited && (
          <NbaScatter data={data} initial={initial} active={tab === "chart"} />
        )}
      </div>
      {tab === "explore" ? (
        <>
          <div className="mb-5 grid gap-3 rounded-panel border border-border bg-surface-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-2">
              <span className="eyebrow">Buscar jugador</span>
              <input
                type="search"
                className={control}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nombre o apellido"
              />
            </label>
            <label className="flex min-w-0 flex-col gap-2">
              <span className="eyebrow">Equipo</span>
              <select
                className={control}
                value={team}
                onChange={(e) => setTeam(e.target.value)}
              >
                <option value="">Todos los equipos</option>
                {data.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="eyebrow">Posición</span>
              <select
                className={control}
                value={position}
                onChange={(e) => setPosition(e.target.value)}
              >
                <option value="">Todas</option>
                <option value="G">Exterior (G)</option>
                <option value="F">Alero o ala-pívot (F)</option>
                <option value="C">Pívot (C)</option>
              </select>
            </label>
            <label className="flex flex-col gap-2">
              <span className="eyebrow">Ordenar por</span>
              <select
                className={control}
                value={sort}
                onChange={(e) => {setSort(e.target.value); setAscending(false);}}
              >
                {[
                  "gp",
                  "pts",
                  "reb",
                  "ast",
                  "stl",
                  "blk",
                  "min",
                  "ts_pct",
                  "usg_pct",
                  "net_rating",
                ].map((k) => (
                  <option key={k} value={k}>
                    {nbaLabel[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p role="status" className="mb-3 text-sm text-muted">
            {players.length} jugadores. Medias por partido; TS% y uso según NBA
            Stats.
          </p>
          <NbaPlayersTable data={data} players={players} sortState={{key:sort,ascending}} onSortChange={value => {setSort(value.key);setAscending(value.ascending);}} />
        </>
      ) : tab === "compare" ? (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            <Picker
              label="Primer jugador"
              data={data}
              value={a}
              onChange={setA}
            />
            <Picker
              label="Segundo jugador"
              data={data}
              value={b}
              onChange={setB}
            />
          </div>
          {!one || !two ? (
            <p className="rounded-panel border border-border bg-card p-6 text-muted">
              Busca dos jugadores por nombre para comparar su rendimiento.
            </p>
          ) : one.id === two.id ? (
            <p role="status">Elige dos jugadores diferentes.</p>
          ) : (
            <div className="analysis-panel rounded-panel border border-border p-4 sm:p-6">
              <div className="mb-6 grid grid-cols-2 gap-4">
                <h2 className="display text-xl font-bold"><Link className="entity-link" href={`/nba/${data.season}/jugador/${one.id}`}>{one.name}</Link></h2>
                <h2 className="display text-right text-xl font-bold">
                  <Link className="entity-link" href={`/nba/${data.season}/jugador/${two.id}`}>{two.name}</Link>
                </h2>
              </div>
              <label className="mb-5 flex max-w-xs flex-col gap-2 text-xs">
                Métricas de la comparación
                <select
                  className={control}
                  value={comparisonGroup}
                  onChange={(e) => setComparisonGroup(e.target.value)}
                >
                  <option value="all">Todas</option>
                  <option value="volume">Volumen por partido</option>
                  <option value="efficiency">Eficiencia y ratings</option>
                </select>
              </label>
              {[
                "pts",
                "reb",
                "ast",
                "ts_pct",
                "efg_pct",
                "usg_pct",
                "off_rating",
                "def_rating",
                "net_rating",
              ]
                .filter(
                  (key) =>
                    comparisonGroup === "all" ||
                    (comparisonGroup === "volume"
                      ? ["pts", "reb", "ast"].includes(key)
                      : !["pts", "reb", "ast"].includes(key)),
                )
                .map((key) => {
                  const max = Math.max(
                    Math.abs(one.metrics[key] ?? 0),
                    Math.abs(two.metrics[key] ?? 0),
                    1,
                  );
                  return (
                    <div key={key} className="mb-5">
                      <p className="mb-2 text-center text-xs font-semibold text-subtle">
                        {nbaLabel[key]}
                      </p>
                      <div className="grid grid-cols-2 gap-4">
                        {[one, two].map((p, index) => (
                          <div key={p.id}>
                            <span
                              className={`num mb-1 block font-semibold ${index ? "text-right" : ""}`}
                            >
                              {nbaValue(p.metrics, key)}
                            </span>
                            <div
                              className={`flex h-2 overflow-hidden rounded-full bg-surface-2 ${index ? "justify-end" : ""}`}
                            >
                              <span
                                className={`h-full rounded-full ${index ? "bg-on-ink-muted" : "bg-accent"}`}
                                style={{
                                  width: `${(Math.abs(p.metrics[key] ?? 0) / max) * 100}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              <p className="mt-6 text-xs leading-relaxed text-subtle">
                OffRtg y DefRtg del jugador reflejan la eficiencia del equipo
                mientras está en pista. Un DefRtg menor es mejor; las barras
                indican magnitud, no una nota de calidad. NetRtg puede ser
                negativo.
              </p>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
