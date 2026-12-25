"use client";
import { useEffect, useMemo, useState } from "react";
import { playerRows, type PlayerData } from "@/lib/player-analytics";
import type { StandingRow } from "@/lib/standings";
import {
  parseStatistics,
  playerRanking,
  teamRanking,
  playerMetrics,
  teamMetrics,
  statisticsQuery,
  isStatisticsPercentage,
  type StatisticsState,
  type TeamObservation,
} from "@/lib/statistics";
import { StatisticsResults } from "./StatisticsResults";
import { clubColor, clubVars } from "@/lib/club-colors";
const control =
  "min-h-11 min-w-0 rounded-control border border-border-strong bg-card px-3 text-sm";
export function StatisticsExplorer({
  data,
  standings,
  observations,
  base,
  initial,
}: {
  data: PlayerData;
  standings: StandingRow[];
  observations: TeamObservation[];
  base: string;
  initial: Record<string, string>;
}) {
  const [state, setState] = useState(() =>
    parseStatistics(new URLSearchParams(initial)),
  );
  useEffect(() => {
    const restore = () =>
      setState(parseStatistics(new URLSearchParams(window.location.search)));
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function change(patch: Partial<StatisticsState>) {
    const next = parseStatistics(new URLSearchParams({ ...state, ...patch }));
    setState(next);
    window.history.pushState(
      window.history.state,
      "",
      `${base}/estadisticas?${statisticsQuery(next)}`,
    );
    window.dispatchEvent(new Event("marcador-statistics-change"));
  }
  const definitions = state.view === "players" ? playerMetrics : teamMetrics;
  const selected = definitions.find((m) => m.key === state.metric)!;
  const categories = [...new Set(definitions.map((m) => m.category))];
  const allPlayers = useMemo(() => playerRows(data), [data]);
  const filteredPlayers = useMemo(() => state.team ? playerRows(data, "season", Number(state.team)) : allPlayers,
    [data, state.team, allPlayers]);
  const available = (key: string) =>
    state.view === "players"
      ? allPlayers.some((r) => r.totals[key as keyof typeof r.totals] !== null)
      : (["xg", "xga"].includes(key)
          ? (["provider", "estimated"] as const)
          : [state.origin]
        ).some(
          (origin) =>
            teamRanking(standings, data.teams, observations, {
              ...state,
              origin,
              metric: key,
              q: "",
              team: "",
              mode: "total",
            }).rows.length > 0,
        );
  const result =
    state.view === "players"
      ? playerRanking(data, state, filteredPlayers)
      : teamRanking(standings, data.teams, observations, state);
  const unavailable = !available(state.metric);
  const originMissing =
    state.view === "teams" &&
    ["xg", "xga"].includes(state.metric) &&
    teamRanking(standings, data.teams, observations, {
      ...state,
      q: "",
      team: "",
    }).rows.length === 0;
  const isResults = selected.category === "Resultados",
    percentage = isStatisticsPercentage(state.view, state.metric);
  const mode = percentage ? "%" : state.mode === "90" ? "por 90 min" : state.mode === "game" ? "por partido" : "total";
  const selectedTeam = data.teams.find((t) => t.id === Number(state.team));
  return (
    <section className={`mb-8${selectedTeam ? " club-filter-scope" : ""}`} style={clubVars(selectedTeam ? clubColor("football", { id: selectedTeam.localId, name: selectedTeam.name }) : null)} aria-label="Centro de estadísticas">
      <div className="statistics-heading">
        <div>
          <h2 className="display text-3xl font-bold">{selected.label}</h2>
          <details className="mt-1 text-sm text-muted"><summary>Sobre esta métrica</summary>{selected.note}</details>
        </div>
      </div>
      {initial.metric &&
        !(initial.view === "teams" ? teamMetrics : playerMetrics).some(
          (m) => m.key === initial.metric,
        ) && (
          <p role="status" className="mb-4 text-sm text-muted">
            La métrica del enlace no existe en esta vista. Se muestra{" "}
            {selected.label.toLowerCase()}.
          </p>
        )}
      <div className="statistics-controls">
        <label>
          <span>Vista</span>
          <select
            className={control}
            value={state.view}
            onChange={(e) =>
              change({
                view: e.target.value as StatisticsState["view"],
                metric: e.target.value === "teams" ? "points" : "goals",
                mode: "total",
                min: "0",
                pos: "",
              })
            }
          >
            <option value="players">Jugadores</option>
            <option value="teams">Equipos</option>
          </select>
        </label>
        <label>
          <span>Métrica</span>
          <select
            className={control}
            value={state.metric}
            onChange={(e) => change({ metric: e.target.value })}
          >
            {categories.map((c) => (
              <optgroup key={c} label={c}>
                {definitions
                  .filter((m) => m.category === c)
                  .map((m) => (
                    <option
                      key={m.key}
                      value={m.key}
                      disabled={!available(m.key)}
                    >
                      {m.label}
                      {!available(m.key) ? " (sin datos importados)" : ""}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          <span>Medida</span>
          <select
            className={control}
            disabled={percentage}
            value={percentage ? "total" : state.mode}
            onChange={(e) =>
              change({
                mode: e.target.value as StatisticsState["mode"],
                min: e.target.value === "90" ? "180" : "0",
              })
            }
          >
            <option value="total">{percentage ? "Porcentaje" : "Total"}</option>
            <option value="game">Por partido con dato</option>
            {state.view === "players" && <option value="90">Por 90 minutos</option>}
          </select>
        </label>
        <label>
          <span>Buscar nombre</span>
          <input
            className={control}
            type="search"
            value={state.q}
            onChange={(e) => change({ q: e.target.value })}
            placeholder="Nombre o apellido"
          />
        </label>
        {/* Secondary filters stay one click away so the ranking starts on the first screen. */}
        <details
          className="statistics-more"
          open={Boolean(
            state.team ||
            state.pos ||
            Number(state.min) > (state.mode === "90" ? 180 : 0) ||
            state.order === "asc" ||
            state.origin === "estimated",
          )}
        >
          <summary>Más filtros</summary>
          <div className="statistics-more-grid">
            <label>
              <span>Orden</span>
              <select
                className={control}
                value={state.order}
                onChange={(e) =>
                  change({ order: e.target.value as StatisticsState["order"] })
                }
              >
                <option value="desc">Mayor a menor</option>
                <option value="asc">Menor a mayor</option>
              </select>
            </label>
            <label>
              <span>Equipo</span>
              <select
                className={control}
                value={state.team}
                onChange={(e) => change({ team: e.target.value })}
              >
                <option value="">Todos los equipos</option>
                {data.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            {state.view === "players" ? (
              <>
                <label>
                  <span>Posición</span>
                  <select
                    className={control}
                    value={state.pos}
                    onChange={(e) => change({ pos: e.target.value })}
                  >
                    <option value="">Todas</option>
                    <option value="F">Delantero</option>
                    <option value="M">Centrocampista</option>
                    <option value="D">Defensa</option>
                    <option value="G">Portero</option>
                  </select>
                </label>
                <label>
                  <span>
                    Minutos mínimos {state.mode === "90" ? "cubiertos" : ""}
                  </span>
                  <input
                    className={control}
                    type="number"
                    min="0"
                    value={state.min}
                    onChange={(e) => change({ min: e.target.value })}
                  />
                </label>
              </>
            ) : null}
            {state.view === "teams" && ["xg", "xga"].includes(state.metric) && (
              <label>
                <span>Origen xG</span>
                <select
                  className={control}
                  value={state.origin}
                  onChange={(e) =>
                    change({
                      origin: e.target.value as StatisticsState["origin"],
                    })
                  }
                >
                  <option value="provider">Proveedor</option>
                  <option value="estimated">Estimado</option>
                </select>
              </label>
            )}
            <button
              className={`${control} text-accent`}
              type="button"
              onClick={() => change(parseStatistics(new URLSearchParams()))}
            >
              Restablecer filtros
            </button>
          </div>
        </details>
      </div>
      <div className="mb-5 flex flex-wrap justify-between gap-3 text-xs leading-relaxed text-muted">
        <p role="status">
          {result.rows.length}{" "}
          {state.view === "players" ? "jugadores" : "equipos"} con dato y{" "}
          {result.missing} sin dato, en {mode}.
        </p>
        <p>
          {isResults
            ? "Fuente: resultados de liga importados."
            : "Fuente: actuaciones importadas de BSD; la cobertura varía por métrica."}
          {data.imported
            ? ` Actualizado el ${new Date(data.imported).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })}.`
            : ""}
        </p>
      </div>
      {unavailable ? (
        <div className="statistics-empty">
          <h3 className="display text-xl font-bold">
            No hay datos importados para esta métrica
          </h3>
          <p>
            La ausencia de datos no equivale a cero. Puedes elegir otra métrica
            o temporada.
          </p>
          <button
            className={control}
            onClick={() =>
              change({
                metric:
                  definitions.find((m) => available(m.key))?.key ??
                  definitions[0].key,
              })
            }
          >
            Ver una métrica disponible
          </button>
        </div>
      ) : originMissing ? (
        <div className="statistics-empty">
          <h3 className="display text-xl font-bold">
            No hay xG importado con este origen
          </h3>
          <p>
            Cambia el selector Origen xG para consultar la otra fuente sin
            mezclarlas.
          </p>
        </div>
      ) : !result.rows.length ? (
        <div className="statistics-empty">
          <h3 className="display text-xl font-bold">
            Nadie cumple estos filtros
          </h3>
          <p>Prueba a reducir los minutos mínimos o restablecer los filtros.</p>
        </div>
      ) : (
        <StatisticsResults
          key={`${state.view}:${state.metric}`}
          result={result}
          state={state}
          base={base}
          label={`${selected.label} (${mode})`}
          localOf={(id) => data.teams.find((t) => t.id === id)?.localId ?? null}
        />
      )}
      <p className="mt-4 text-xs leading-relaxed text-subtle">
        El puesto corresponde a la muestra filtrada, no a una clasificación
        oficial. Los empates comparten puesto. Las cifras pueden diferir entre
        fuentes por cobertura o criterio. Algunos ceros pueden ser valores por defecto del proveedor; la cobertura indica presencia del campo. Por partido usa solo actuaciones jugadas o partidos con dato; por 90 usa sus minutos. En xG de equipos se separa el origen
        estimado del proveedor; los de origen desconocido no participan.
      </p>
    </section>
  );
}
