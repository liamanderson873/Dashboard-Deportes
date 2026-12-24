"use client";

import { useState } from "react";
import { vars } from "@/lib/css-vars";
import { isPlayerPercentage, metricValue, RANK_MINUTES, type Aggregate, type Metric, type MetricMode, type Rank } from "@/lib/player-analytics";
import { fmt, pe, positionLabel } from "@/lib/players-es";
import { playerMetrics } from "@/lib/statistics";
import { Segmented } from "../immersive/kit";

const CATEGORIES = [...new Set(playerMetrics.map((m) => m.category))];

/** Every figure of the player by category, each with its place among the players of the position. */
export function MetricBoard({ row, mode, ranks }: { row: Aggregate; mode: MetricMode; ranks?: Record<Metric, Rank> }) {
  const [category, setCategory] = useState(row.player.position === "G" && CATEGORIES.includes("Portería") ? "Portería" : CATEGORIES[0]);
  const rivals = positionLabel(row.player.position).toLowerCase();
  return (
    <div className="mk ficha-board">
      <Segmented label="Categoría de las estadísticas" value={category} onChange={setCategory} options={CATEGORIES.map((c) => [c, c] as const)} />
      <ul>
        {playerMetrics.filter((m) => m.category === category).map((m) => {
          const metric = m.key as Metric, rank = ranks?.[metric];
          return (
            <li key={metric}>
              <span>{pe.metrics[metric]}</span>
              <strong>{fmt(metricValue(row, metric, mode))}{isPlayerPercentage(metric) ? " %" : ""}</strong>
              <i aria-hidden="true">{rank && <i style={vars({ "--w": rank.value / 100 })} />}</i>
              <small>
                {rank ? `Más que ${Math.round(rank.value)} de cada 100 en su posición` : "Sin comparación"}
                {row.coveredMatches[metric] < row.matches && <span> · {row.coveredMatches[metric]}/{row.matches} {pe.observed}</span>}
              </small>
            </li>
          );
        })}
      </ul>
      <p className="mk-note">La barra compara la temporada por 90 minutos con los demás jugadores en su posición ({rivals}) que pasan de {RANK_MINUTES} minutos. En faltas, tarjetas, goles encajados o pérdidas, más no es mejor.</p>
    </div>
  );
}
