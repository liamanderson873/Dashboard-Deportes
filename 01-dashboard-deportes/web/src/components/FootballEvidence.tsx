"use client";
import { useState } from "react";
import { evidenceBins, finite, record } from "@/lib/model-evidence";
import { EvaluationChart } from "./EvaluationChart";

const fmt = (n: unknown, digits = 3) =>
  finite(n)
    ? n.toLocaleString("es-ES", { maximumFractionDigits: digits })
    : "—";
export function MetricComparison({
  entries,
  metric,
  label,
}: {
  entries: { name: string; value: unknown; n?: unknown }[];
  metric: string;
  label: string;
}) {
  const rows = entries.filter((r) => finite(r.value) && r.value >= 0);
  const max = Math.max(0.001, ...rows.map((r) => Number(r.value))) * 1.15;
  return (
    <section className="mt-4" aria-label={label}>
      <h4 className="font-semibold">{label}</h4>
      <p className="mt-1 text-xs text-muted">
        Menor {metric} indica menor error. Comparación sobre la misma prueba,
        salvo muestra indicada.
      </p>
      <div className="mt-3 space-y-3">
        {rows.map((r) => (
          <div
            key={r.name}
            className="grid grid-cols-[minmax(100px,1fr)_2fr_65px] items-center gap-3 text-sm"
          >
            <span>{r.name}</span>
            <meter
              aria-label={`${metric} ${r.name}`}
              className="h-4 w-full accent-accent"
              min="0"
              max={max}
              value={Number(r.value)}
            />
            <strong className="num text-right">{fmt(r.value)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FootballEvidence({
  title,
  model,
}: {
  title: string;
  model: Record<string, unknown> | null;
}) {
  const [outcome, setOutcome] = useState("home");
  if (!model)
    return (
      <details className="rounded-panel border border-border bg-card p-5">
        <summary className="min-h-11 cursor-pointer text-lg font-bold">
          {title}
        </summary>
        <p className="mt-3 text-sm text-muted">
          Todavía no hay una evaluación publicada con datos suficientes para
          este modelo.
        </p>
      </details>
    );
  const test = record(model.test),
    baseline = record(model.baseline),
    form = record(model.recent_form_baseline);
  const isRegression = finite(test.mae),
    split = record(model.split);
  const metrics = isRegression
    ? [
        ["MAE", test.mae],
        ["RMSE", test.rmse],
        ["Muestra", test.n],
      ]
    : [
        ["Brier", test.brier],
        ["AUC", test.auc],
        ["Muestra", test.n],
      ];
  const outcomes = record(record(model.test_outcomes).calibration);
  const outcomeBaseline = record(record(model.baseline_outcomes).calibration);
  const labels: Record<string, string> = {
    distance: "Distancia",
    angle: "Ángulo",
    lateral: "Separación lateral",
    minute: "Minuto",
    home: "Localía",
    body: "Parte del cuerpo",
    situation: "Situación",
  };
  return (
    <details className="rounded-panel border border-border bg-card p-5">
      <summary className="min-h-11 cursor-pointer text-lg font-bold">
        {title}
      </summary>
      <p className="mt-3 text-sm text-muted">
        Resultados de una prueba posterior al entrenamiento, reservada antes de
        seleccionar o ajustar el modelo de producción. Evaluación conjunta de
        las competiciones disponibles; no es una puntuación particular de esta
        liga.
      </p>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {metrics.map(([name, value]) => (
          <div
            key={String(name)}
            className="min-w-0 border-l-4 border-accent bg-surface-2 p-3"
          >
            <p className="text-xs text-muted">{String(name)}</p>
            <p className="num mt-1 text-xl font-bold">{fmt(value)}</p>
          </div>
        ))}
      </div>
      <MetricComparison
        label="Modelo frente a referencias"
        metric={isRegression ? "MAE" : "Brier"}
        entries={[
          { name: "Modelo", value: isRegression ? test.mae : test.brier },
          {
            name: "Constante",
            value: isRegression ? baseline.mae : baseline.brier,
          },
          ...(isRegression
            ? [{ name: "Forma reciente", value: form.mae }]
            : []),
        ]}
      />
      {isRegression ? (
        <EvaluationChart
          bins={evidenceBins(record(model.diagnostics).bins, false)}
          probabilities={false}
          title="Estimación frente al resultado medio"
          unit={title.includes("Remates") ? "remates" : "goles"}
        />
      ) : (
        <EvaluationChart
          bins={evidenceBins(test.calibration)}
          reference={evidenceBins(baseline.calibration)}
        />
      )}
      {Object.keys(outcomes).length > 0 && (
        <div className="mt-5">
          <label className="text-sm font-semibold">
            Resultado evaluado
            <select
              className="ml-3 min-h-11 max-w-full rounded-control border border-border bg-card px-3"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            >
              <option value="home">Victoria local</option>
              <option value="draw">Empate</option>
              <option value="away">Victoria visitante</option>
            </select>
          </label>
          <EvaluationChart
            key={outcome}
            bins={evidenceBins(outcomes[outcome])}
            reference={evidenceBins(outcomeBaseline[outcome])}
            title="Calibración del resultado del partido"
          />
        </div>
      )}
      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">
          Variables, separación temporal y límites
        </summary>
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de evaluación desplazable"
          className="overflow-x-auto"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Separación temporal de datos</caption>
            <thead>
              <tr>
                <th className="p-2">Partición</th>
                <th className="p-2">Desde</th>
                <th className="p-2">Hasta</th>
                <th className="p-2">Filas</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Entrenamiento", "train"],
                ["Validación", "validation"],
                ["Prueba", "test"],
              ].map(([label, key]) => {
                const part = record(split[key]);
                return (
                  <tr key={key} className="border-t border-border">
                    <th className="p-2">{label}</th>
                    <td className="p-2">
                      {typeof part.from === "string"
                        ? part.from.slice(0, 10)
                        : "—"}
                    </td>
                    <td className="p-2">
                      {typeof part.to === "string" ? part.to.slice(0, 10) : "—"}
                    </td>
                    <td className="num p-2">{fmt(part.rows, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 break-words text-sm text-muted">
          Variables:{" "}
          {Array.isArray(model.features)
            ? model.features
                .map((f) => labels[String(f)] ?? String(f).replaceAll("_", " "))
                .join(", ")
            : "Sin detalle"}
          .
        </p>
        <p className="mt-2 text-sm text-muted">
          Método/selección:{" "}
          {String(model.method ?? model.selection ?? "Sin detalle")}.{" "}
          {isRegression
            ? "MAE y RMSE se expresan en las unidades de la variable objetivo."
            : "Brier mide error de probabilidades; AUC mide ordenación y no es un porcentaje de aciertos."}
        </p>
        {typeof model.coordinate_warning === "string" && (
          <p className="mt-2 text-sm text-muted">{model.coordinate_warning}</p>
        )}
      </details>
    </details>
  );
}

export function XgComparison({
  model,
}: {
  model: Record<string, unknown> | null;
}) {
  const [dimension, setDimension] = useState("distance"),
    [group, setGroup] = useState("");
  const data = record(model?.provider_comparison),
    overall = record(data.overall);
  const groups = (Array.isArray(data.groups) ? data.groups : [])
    .map(record)
    .filter((g) => g.dimension === dimension);
  const active = groups.find((g) => g.label === group) ?? overall;
  const own = record(active.own),
    provider = record(active.provider);
  return (
    <section
      className="rounded-panel border border-border bg-card p-5"
      aria-label="Comparativa de xG"
    >
      <h2 className="display text-2xl">Nuestro xG frente al proveedor</h2>
      <p className="mt-2 text-sm text-muted">
        Prueba reservada global: solo tiros con valor de ambas fuentes y
        resultado conocido. La versión evaluada de nuestro modelo se ajustó sin
        estos tiros; es anterior al reajuste de producción. Desconocemos con qué
        datos se entrenó el proveedor; la comparación no demuestra independencia
        ni una ventaja general.
      </p>
      <p className="mt-3 font-semibold">
        {fmt(data.paired, 0)} de {fmt(data.total, 0)} tiros de prueba
        emparejados.
      </p>
      {!finite(data.paired) || data.paired === 0 ? (
        <p className="mt-4 text-muted">
          No hay datos emparejados suficientes para esta comparación.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-3">
            <label className="text-sm">
              Agrupar por
              <select
                aria-label="Agrupar por"
                className="ml-2 min-h-11 rounded-control border border-border bg-card px-3"
                value={dimension}
                onChange={(e) => {
                  setDimension(e.target.value);
                  setGroup("");
                }}
              >
                <option value="distance">Distancia</option>
                <option value="angle">Ángulo de apertura de portería</option>
                <option value="situation">Situación</option>
              </select>
            </label>
            <label className="text-sm">
              Grupo
              <select
                aria-label="Grupo"
                className="ml-2 min-h-11 rounded-control border border-border bg-card px-3"
                value={groups.some((g) => g.label === group) ? group : ""}
                onChange={(e) => setGroup(e.target.value)}
              >
                <option value="">Todos los tiros emparejados</option>
                {groups.map((g) => (
                  <option key={String(g.label)} value={String(g.label)}>
                    {String(g.label)} ({String(g.n)})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-4 text-sm">
            Muestra del grupo: <strong>{fmt(active.n, 0)}</strong> · Diferencia
            absoluta media entre fuentes:{" "}
            <strong>
              {fmt(
                finite(active.difference) ? active.difference * 100 : null,
                1,
              )}{" "}
              puntos porcentuales
            </strong>
            . Una discrepancia grande no prueba por sí sola cuál acierta más.
          </p>
          {finite(active.n) && active.n < 30 && (
            <p className="mt-2 text-sm font-semibold">
              Muestra pequeña; resultados descriptivos inestables.
            </p>
          )}
          <MetricComparison
            label="Error sobre los mismos tiros"
            metric="Brier"
            entries={[
              { name: "Nuestro modelo", value: own.brier },
              { name: "Proveedor", value: provider.brier },
            ]}
          />
          <EvaluationChart
            key={`${dimension}:${group}`}
            bins={evidenceBins(own.calibration)}
            reference={evidenceBins(provider.calibration)}
            title="Calibración de ambas fuentes en la misma muestra"
          />
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabla de resultados desplazable"
            className="mt-4 overflow-x-auto"
          >
            <table className="w-full text-left text-sm">
              <caption className="mb-2 text-left font-semibold">
                Probabilidad media y frecuencia de gol del grupo
              </caption>
              <thead>
                <tr>
                  <th className="p-2">Nuestro modelo</th>
                  <th className="p-2">Proveedor</th>
                  <th className="p-2">Goles observados</th>
                  <th className="p-2">Muestra</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border">
                  {[active.mean_own, active.mean_provider, active.observed].map(
                    (v, i) => (
                      <td key={i} className="num p-2">
                        {fmt(finite(v) ? v * 100 : null, 1)} %
                      </td>
                    ),
                  )}
                  <td className="num p-2">{fmt(active.n, 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
