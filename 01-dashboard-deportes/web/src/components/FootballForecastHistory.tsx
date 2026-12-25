"use client";

import { MATCH_TIME_ZONE } from "@/lib/matches";
import Link from "@/components/Link";
import { useState } from "react";
import { historyScore, type FootballHistoryRow } from "@/lib/model-evidence";
const fmt = (n: number, digits = 2) =>
  n.toLocaleString("es-ES", { maximumFractionDigits: digits });
export function FootballForecastHistory({
  rows,
  base,
}: {
  rows: FootballHistoryRow[];
  base: string;
}) {
  const [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [limit, setLimit] = useState(25);
  const shown = rows.filter(
    (r) =>
      (filter === "all" ||
        (filter === "resolved"
          ? r.home_goals !== null
          : r.home_goals === null)) &&
      `${r.home} ${r.away}`
        .toLocaleLowerCase("es")
        .includes(search.toLocaleLowerCase("es")),
  );
  const score = historyScore(shown);
  return (
    <section
      className="rounded-panel border border-border bg-card p-5"
      aria-label="Historial de predicciones de fútbol"
    >
      <h2 className="display text-2xl">
        Predicciones registradas antes del partido
      </h2>
      <p className="mt-2 text-sm text-muted">
        Primera emisión prepartido por encuentro, conservada sin sobrescribirla. Fechas y horas de Madrid.
        El corte corresponde a la fecha de la instantánea del modelo. Los
        resultados se incorporan al importar partidos terminados; no se han
        reconstruido pronósticos pasados.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Estado del pronóstico
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setLimit(25);
            }}
            className="min-h-11 rounded-control border border-border bg-card px-3"
          >
            <option value="all">Todos</option>
            <option value="pending">Sin resultado importado</option>
            <option value="resolved">Con resultado</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Buscar equipo en historial
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(25);
            }}
            className="min-h-11 rounded-control border border-border bg-card px-3"
          />
        </label>
      </div>
      {score ? (
        <p className="mt-4 border-l-4 border-accent bg-surface-2 p-3 text-sm">
          <strong>{score.n} partidos resueltos en la selección</strong> · Brier
          multiclase: {fmt(score.brier, 4)} · Log loss: {fmt(score.logloss, 4)}{" "}
          · MAE de goles por equipo: {fmt(score.mae, 3)}. Brier multiclase suma
          el error de las tres probabilidades; no es comparable directamente al
          Brier binario de tiros.
        </p>
      ) : (
        <p className="mt-4 border-l-4 border-accent bg-surface-2 p-3 text-sm">
          Todavía no hay resultados importados para evaluar esta selección. Las
          métricas aparecerán cuando se disputen e importen estos partidos; no
          se muestran resultados de ejemplo.
        </p>
      )}
      <p className="mt-3 text-sm text-muted">
        {shown.length} pronósticos en la selección. Los encuentros pendientes o
        sin resultado importado no se cuentan en las métricas.
      </p>
      {score && <p className="mt-2 text-xs text-muted">Referencia sin información: asignar 1/3 a victoria, empate y derrota obtiene un Brier multiclase de {fmt(2 / 3, 4)}. Esta muestra describe los partidos evaluados; no garantiza el rendimiento futuro.</p>}
      {shown.length ? (
        <div className="mt-3 overflow-x-auto" role="region" tabIndex={0} aria-label="Tabla de pronósticos prepartido">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">
              Pronósticos prepartido y resultados posteriores
            </caption>
            <thead>
              <tr>
                {[
                  "Encuentro",
                  "Emisión y versión",
                  "Probabilidades 1 / X / 2",
                  "Goles estimados",
                  "Resultado",
                ].map((h) => (
                  <th key={h} className="p-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map((r) => (
                <tr key={r.match_id} className="border-t border-border">
                  <th scope="row" className="p-3 font-medium">
                    <Link
                      href={`${base}/partido/${r.match_id}`}
                      className="entity-link"
                    >
                      {r.home} – {r.away}
                    </Link>
                    <span className="mt-1 block text-xs text-muted">
                      Fecha al emitir: {" "}
                      {new Date(r.kickoff).toLocaleString("es-ES", {
                        timeZone: MATCH_TIME_ZONE,
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                    {r.current_kickoff && r.current_kickoff !== r.kickoff && <span className="mt-1 block text-xs text-muted">Fecha actual: {new Date(r.current_kickoff).toLocaleString("es-ES", { timeZone: MATCH_TIME_ZONE, dateStyle: "short", timeStyle: "short" })}</span>}
                  </th>
                  <td className="p-3 text-xs">
                    {new Date(r.issued_at).toLocaleString("es-ES", { timeZone: MATCH_TIME_ZONE })}
                    <span className="mt-1 block">
                      Corte: {new Date(r.data_cutoff).toLocaleString("es-ES", { timeZone: MATCH_TIME_ZONE })}
                    </span>
                    <code title={r.model_version}>
                      {r.model_version.slice(0, 10)}
                    </code>
                  </td>
                  <td className="num whitespace-nowrap p-3">
                    {[r.p_home, r.p_draw, r.p_away]
                      .map((n) => `${fmt(n * 100, 1)} %`)
                      .join(" / ")}
                  </td>
                  <td className="num p-3">
                    {fmt(r.home_rate)} – {fmt(r.away_rate)}
                  </td>
                  <td className="num p-3">
                    {r.home_goals === null
                      ? r.result_status === "unavailable" ? "Excluido de evaluación" : r.result_status === "scheduled" ? "Pendiente de disputarse" : "Sin resultado importado"
                      : `${r.home_goals} – ${r.away_goals}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-5 text-muted">
          No hay pronósticos registrados que coincidan con los filtros.
        </p>
      )}
      {shown.length > limit && (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-control border border-border px-4 font-semibold"
          onClick={() => setLimit(limit + 25)}
        >
          Mostrar 25 más
        </button>
      )}
    </section>
  );
}
