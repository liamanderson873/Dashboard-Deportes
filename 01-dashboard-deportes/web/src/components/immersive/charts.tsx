"use client";

import { useMemo } from "react";
import { decimal, shirtName } from "@/lib/es-format";
import type { ScorerCard } from "@/lib/queries/immersive";
import { replayLength, type Replay, type ReplayShot } from "@/lib/replay";
import { footballCrestSrc } from "../TeamCrest";
import { EChart, INK, axis, safe, tooltip } from "./EChart";

type Named = { id: number; short: string };

/** Points after each match. Pinned teams wear a colour; the rest stay grey behind them. */
export function PointsChart({ teams, series, pinned, onToggle, height = 440 }: {
  teams: Named[];
  series: ReadonlyMap<number, number[]>;
  pinned: number[];
  onToggle?: (id: number) => void;
  height?: number;
}) {
  const option = useMemo(() => (width: number) => {
    const played = Math.max(1, ...teams.map((t) => (series.get(t.id)?.length ?? 1) - 1));
    return {
      grid: { left: 34, right: width < 600 ? 128 : 146, top: 36, bottom: 48 },
      xAxis: { ...axis("Partidos jugados", "x"), max: played, minInterval: 1 },
      yAxis: axis("Puntos", "y"),
      tooltip: {
        ...tooltip,
        trigger: "axis",
        axisPointer: { type: "line", lineStyle: { color: INK.quiet } },
        formatter: (items: { axisValue: number; seriesId: string; seriesName: string; value: number[] }[]) =>
          `<b>Tras ${items[0].axisValue} partidos</b><br>${items
            .filter((i) => pinned.includes(Number(i.seriesId)))
            .sort((a, b) => b.value[1] - a.value[1])
            .map((i) => `${safe(i.seriesName)}: <b>${i.value[1]}</b>`).join("<br>")}`,
      },
      series: teams.map((team) => {
        const slot = pinned.indexOf(team.id), on = slot >= 0;
        const color = on ? INK.series[slot % INK.series.length] : INK.quiet;
        const points = series.get(team.id) ?? [0];
        return {
          type: "line", id: String(team.id), name: team.short, z: on ? 5 : 1, data: points.map((y, x) => [x, y]),
          showSymbol: false, symbolSize: 8, triggerEvent: true,
          lineStyle: { width: on ? 2.6 : 1.1, color }, itemStyle: { color }, emphasis: { disabled: !on },
          endLabel: on ? { show: true, formatter: `${team.short} ${points.at(-1)}`, color: INK.ink, fontWeight: 600, fontSize: 16, distance: 8 } : undefined,
          labelLayout: { moveOverlap: "shiftY" },
        };
      }),
    };
  }, [teams, series, pinned]);
  const summary = pinned.map((id) => `${teams.find((t) => t.id === id)?.short}: ${series.get(id)?.at(-1)}`).join(", ");
  return (
    <EChart
      option={option}
      height={height}
      label={`Puntos acumulados por partido. ${summary}`}
      onClick={(event) => {
        const team = teams.find((t) => t.short === event.seriesName);
        if (team) onToggle?.(team.id);
      }}
    />
  );
}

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

export type AttackPoint = { id: number; short: string; localId: number | null; xg: number; against: number };
export function AttackDefenceChart({ teams }: { teams: AttackPoint[] }) {
  const option = useMemo(() => (width: number) => {
    const mean = (pick: (t: AttackPoint) => number) => teams.reduce((sum, t) => sum + pick(t), 0) / teams.length;
    const value = (name: string, side: "x" | "y") => ({
      ...axis(name, side), scale: true, axisLine: { show: false }, splitLine: { show: true, lineStyle: { color: INK.grid } },
      axisLabel: { color: INK.muted, fontSize: 14, formatter: (v: number) => decimal(v, 1) },
    });
    return {
      grid: { left: 40, right: 24, top: 40, bottom: 54 },
      xAxis: value("Goles esperados a favor, por partido", "x"),
      yAxis: { ...value("En contra (arriba, menos)", "y"), inverse: true, nameLocation: "start" },
      tooltip: {
        ...tooltip, trigger: "item",
        formatter: ({ data }: { data?: { team?: AttackPoint } }) => data?.team
          ? `<b>${safe(data.team.short)}</b><br>${decimal(data.team.xg)} a favor, ${decimal(data.team.against)} en contra` : "",
      },
      series: [{
        type: "scatter",
        symbolSize: width < 600 ? 24 : 34,
        data: teams.map((team) => ({
          value: [team.xg, team.against], team,
          ...(footballCrestSrc(team.localId) ? { symbol: `image://${footballCrestSrc(team.localId)}`, symbolKeepAspect: true } : {}),
        })),
        itemStyle: { color: INK.accent },
        emphasis: { scale: 1.35 },
        markLine: {
          silent: true, symbol: "none", label: { show: false }, lineStyle: { color: INK.muted, type: "dashed", width: 1.2 },
          data: [{ xAxis: mean((t) => t.xg) }, { yAxis: mean((t) => t.against) }],
        },
      }],
    };
  }, [teams]);
  return (
    <EChart
      option={option}
      height={480}
      label={`Goles esperados a favor y en contra por partido. ${teams.map((t) => `${t.short} ${decimal(t.xg)} y ${decimal(t.against)}`).join(", ")}`}
    />
  );
}


/** Expected goals adding up through a match; the dots are the goals. */
export function XgRaceChart({ match }: { match: Replay }) {
  const option = useMemo(() => (width: number) => {
    const end = replayLength(match);
    const side = (home: boolean) => {
      let xg = 0;
      const line: number[][] = [[0, 0]];
      const goals: { value: number[]; shot: ReplayShot }[] = [];
      for (const shot of match.shots.filter((s) => s.home === home)) {
        if (!shot.own) xg += shot.xg ?? 0;
        line.push([shot.time, xg]);
        if (shot.goal) goals.push({ value: [shot.time, xg], shot });
      }
      line.push([end, xg]);
      return { line, goals, xg };
    };
    const home = side(true), away = side(false);
    const top = Math.max(1, Math.ceil(Math.max(home.xg, away.xg) * 1.1));
    const series = (name: string, data: ReturnType<typeof side>, color: string) => [
      {
        type: "line", step: "end", name, data: data.line, showSymbol: false,
        lineStyle: { width: 2.4, color }, itemStyle: { color },
        endLabel: { show: true, formatter: `${name} ${decimal(data.xg)}`, color: INK.ink, fontWeight: 600, fontSize: 15, distance: 8 },
        labelLayout: { moveOverlap: "shiftY" },
      },
      {
        type: "scatter", name: `${name}, goles`, data: data.goals, symbolSize: 13, z: 6,
        itemStyle: { color, borderColor: INK.surface, borderWidth: 2 },
        label: {
          show: width > 520, position: "top", distance: 6, color: INK.ink, fontSize: 14, textBorderColor: INK.surface, textBorderWidth: 4,
          formatter: ({ data: d }: { data: { shot: ReplayShot } }) => (d.shot.player ? shirtName(d.shot.player) : ""),
        },
        labelLayout: { hideOverlap: true },
        tooltip: {
          formatter: ({ data: d }: { data: { shot: ReplayShot } }) =>
            `<b>${safe(d.shot.player || "Sin nombre")}</b>, minuto ${d.shot.label}<br>${d.shot.xg === null ? "sin xG" : `${decimal(d.shot.xg)} xG`}`,
        },
      },
    ];
    return {
      grid: { left: 38, right: width < 600 ? 122 : 156, top: 34, bottom: 48 },
      xAxis: { ...axis("Minuto", "x"), max: end, interval: 15 },
      yAxis: { ...axis("xG acumulado", "y"), max: top, axisLabel: { color: INK.muted, fontSize: 14, formatter: (v: number) => decimal(v, 1) } },
      tooltip: { ...tooltip, trigger: "item" },
      series: [...series(match.home.short, home, INK.home), ...series(match.away.short, away, INK.away)],
    };
  }, [match]);
  const total = (home: boolean) => decimal(match.shots.reduce((sum, s) => sum + (s.home === home && !s.own ? (s.xg ?? 0) : 0), 0));
  return <EChart option={option} height={330} label={`Goles esperados acumulados: ${match.home.short} ${total(true)}, ${match.away.short} ${total(false)}`} />;
}
