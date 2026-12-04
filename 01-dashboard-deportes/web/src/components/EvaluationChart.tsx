"use client";
import { useState } from "react";
import { type EvidenceBin, wilson } from "@/lib/model-evidence";

const number = (v: number, percent = false) =>
  `${(v * (percent ? 100 : 1)).toLocaleString("es-ES", { maximumFractionDigits: percent ? 1 : 2 })}${percent ? " %" : ""}`;
export function EvaluationChart({
  bins,
  reference = [],
  probabilities = true,
  title = "Probabilidad estimada frente a frecuencia real",
  unit = "",
}: {
  bins: EvidenceBin[];
  reference?: EvidenceBin[];
  probabilities?: boolean;
  title?: string;
  unit?: string;
}) {
  const [chosen, setChosen] = useState(0);
  if (!bins.length)
    return (
      <p className="mt-3 text-sm text-muted">
        Sin observaciones de prueba suficientes para dibujar este gráfico.
      </p>
    );
  const active = bins[Math.min(chosen, bins.length - 1)];
  const max = probabilities
    ? 1
    : Math.max(
        1,
        Math.ceil(Math.max(...bins.flatMap((b) => [b.predicted, b.observed]))),
      );
  const x = (n: number) => 62 + (n / max) * 480;
  const y = (n: number) => 312 - (n / max) * 255;
  const interval = probabilities ? wilson(active.observed, active.n) : null;
  return (
    <section
      className="mt-5 min-w-0 rounded-panel border border-border bg-card p-4 sm:p-5"
      aria-label={title}
    >
      <h3 className="display text-xl font-bold">{title}</h3>
      <p className="mt-2 text-sm text-muted">
        La diagonal indica coincidencia entre estimación y resultado medio
        observado. Cada punto agrupa observaciones de la prueba reservada; el
        tamaño indica su muestra. Selecciona un punto para leerlo.
      </p>
      <div
        className="mt-4 border-l-4 border-accent bg-surface-2 p-3 text-sm"
        aria-live="polite"
      >
        <strong>
          {number(active.predicted, probabilities)} estimado →{" "}
          {number(active.observed, probabilities)} observado
          {unit ? ` ${unit}` : ""}
        </strong>
        <p className="mt-1">
          {active.n.toLocaleString("es-ES")} observaciones
          {interval
            ? ` · Intervalo descriptivo del 95 %: ${number(interval[0], true)}–${number(interval[1], true)}`
            : ""}
          .
          {active.n < 30 ? " Muestra pequeña: evita conclusiones fuertes." : ""}
        </p>
      </div>
      <svg
        role="group"
        aria-label={`${title}. Ejes de cero a ${number(max, probabilities)}. Tabla de valores debajo.`}
        viewBox="0 0 600 380"
        className="mt-3 w-full max-w-3xl"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line
              x1="62"
              x2="542"
              y1={y(t * max)}
              y2={y(t * max)}
              stroke="var(--border)"
            />
            <text
              x="52"
              y={y(t * max) + 4}
              textAnchor="end"
              fontSize="12"
              fill="var(--muted)"
            >
              {number(t * max, probabilities)}
            </text>
            <text
              x={x(t * max)}
              y="336"
              textAnchor="middle"
              fontSize="12"
              fill="var(--muted)"
            >
              {number(t * max, probabilities)}
            </text>
          </g>
        ))}
        <line
          x1={x(0)}
          y1={y(0)}
          x2={x(max)}
          y2={y(max)}
          stroke="var(--muted)"
          strokeDasharray="5 5"
        />
        {reference.length > 0 && (
          <polyline
            points={reference
              .map((b) => `${x(b.predicted)},${y(b.observed)}`)
              .join(" ")}
            fill="none"
            stroke="#b45309"
            strokeWidth="2"
            strokeDasharray="7 3"
          />
        )}
        <polyline
          points={bins
            .map((b) => `${x(b.predicted)},${y(b.observed)}`)
            .join(" ")}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="3"
        />
        {bins.map((b, i) => (
          <g
            key={i}
            className="evaluation-node"
            role="button"
            tabIndex={0}
            aria-pressed={i === chosen}
            aria-label={`Grupo ${i + 1}: ${number(b.predicted, probabilities)} estimado, ${number(b.observed, probabilities)} observado, muestra ${b.n}`}
            onClick={() => setChosen(i)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setChosen(i);
              }
            }}
          >
            {probabilities && (
              <line
                x1={x(b.predicted)}
                x2={x(b.predicted)}
                y1={y(wilson(b.observed, b.n)[0])}
                y2={y(wilson(b.observed, b.n)[1])}
                stroke="var(--accent)"
                opacity=".55"
              />
            )}
            <circle
              cx={x(b.predicted)}
              cy={y(b.observed)}
              r={4 + 8 * Math.sqrt(b.n / Math.max(...bins.map((v) => v.n)))}
              fill="var(--accent)"
              stroke={i === chosen ? "var(--fg)" : "var(--card)"}
              strokeWidth="2"
            />
            <circle
              cx={x(b.predicted)}
              cy={y(b.observed)}
              r="16"
              fill="transparent"
            />
          </g>
        ))}
        <text x="65" y="32" fontSize="13" fill="var(--fg)">
          {probabilities ? "Frecuencia real" : `Valor medio real (${unit})`}
        </text>
        <text
          x="302"
          y="368"
          textAnchor="middle"
          fontSize="13"
          fill="var(--fg)"
        >
          {probabilities
            ? "Probabilidad estimada"
            : `Valor medio estimado (${unit})`}
        </text>
      </svg>
      <p className="text-xs text-muted">
        Línea continua: modelo
        {reference.length ? " · Discontinua ámbar: referencia" : ""}.{" "}
        {probabilities
          ? "Las barras representan incertidumbre de la frecuencia observada (Wilson); no la incertidumbre completa del modelo ni la dependencia entre tiros de un partido."
          : "Las medias por grupo pueden ocultar errores individuales; consulta también el MAE."}
      </p>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">
          Ver valores de evaluación en tabla
        </summary>
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de evaluación desplazable"
          className="overflow-x-auto"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th className="p-2">Fuente</th>
                <th className="p-2">Estimada</th>
                <th className="p-2">Observada</th>
                <th className="p-2">Muestra</th>
              </tr>
            </thead>
            <tbody>
              {[
                ...bins.map((b) => ({ ...b, source: "Modelo" })),
                ...reference.map((b) => ({ ...b, source: "Referencia" })),
              ].map((b, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="p-2">{b.source}</td>
                  <td className="num p-2">
                    {number(b.predicted, probabilities)}
                  </td>
                  <td className="num p-2">
                    {number(b.observed, probabilities)}
                  </td>
                  <td className="num p-2">{b.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
