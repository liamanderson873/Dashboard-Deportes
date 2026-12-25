"use client";

import { useMemo } from "react";
import { decimal, shirtName } from "@/lib/es-format";
import type { ScorerCard } from "@/lib/queries/immersive";
import { EChart, INK, axis, safe, tooltip } from "./EChart";

/** Goals against expected goals. Players without xG are not drawn. */
export function FinishingChart({ players, highlighted = [], league, height = 470 }: {
  players: ScorerCard[];
  highlighted?: number[];
  league: string;
  height?: number | string;
}) {
  const drawn = useMemo(() => players.filter((p): p is ScorerCard & { xg: number } => p.xg !== null), [players]);
  const option = useMemo(() => (width: number) => {
    const byGap = [...drawn].sort((a, b) => b.goals - b.xg - (a.goals - a.xg));
    const top = [...drawn].sort((a, b) => b.goals - a.goals).slice(0, 3);
    const named = new Set([...highlighted, ...(width < 600 ? top : [...top, ...byGap.slice(0, 4), ...byGap.slice(-3)]).map((p) => p.id)]);
    const maxX = Math.ceil(Math.max(1, ...drawn.map((p) => p.xg)) / 2 + 0.2) * 2;
    const maxY = Math.ceil((Math.max(1, ...drawn.map((p) => p.goals)) + 1) / 2) * 2;
    const diagonal = Math.min(maxX, maxY);
    return {
      grid: { left: 34, right: 20, top: 34, bottom: 48 },
      xAxis: { ...axis("Goles esperados (xG)", "x"), max: maxX },
      yAxis: { ...axis("Goles", "y"), max: maxY },
      tooltip: {
        ...tooltip,
        trigger: "item",
        formatter: ({ data }: { data?: { player?: ScorerCard & { xg: number } } }) =>
          data?.player
            ? `<b>${safe(data.player.name)}</b>, ${safe(data.player.team)}<br>${data.player.goals} goles con ${decimal(data.player.xg, 1)} xG<br>${data.player.shots} remates`
            : "",
      },
      series: [{
        type: "scatter",
        symbolSize: 11,
        data: drawn.map((player) => ({
          value: [player.xg, player.goals],
          player,
          itemStyle: named.has(player.id)
            ? { color: highlighted.includes(player.id) ? INK.away : INK.accent, opacity: 1 }
            : { color: INK.muted, opacity: 0.38 },
          label: named.has(player.id) ? { show: true, position: player.xg > maxX * 0.7 ? "left" : "right" } : undefined,
        })),
        itemStyle: { borderColor: INK.surface, borderWidth: 1.2 },
        label: {
          show: false, color: INK.ink, fontSize: 14, textBorderColor: INK.surface, textBorderWidth: 4,
          formatter: ({ data }: { data: { player: ScorerCard } }) => shirtName(data.player.name),
        },
        labelLayout: { hideOverlap: true },
        markLine: {
          silent: true, symbol: "none", lineStyle: { color: INK.quiet, type: "solid", width: 1.5 },
          label: { show: width > 600, formatter: "Goles igual que xG", color: INK.muted, fontSize: 13, position: "insideEndTop" },
          data: [[{ coord: [0, 0] }, { coord: [diagonal, diagonal] }]],
        },
      }],
    };
  }, [drawn, highlighted]);
  return <EChart option={option} height={height} label={`Goles marcados frente a goles esperados de ${drawn.length} jugadores de ${league}`} />;
}
