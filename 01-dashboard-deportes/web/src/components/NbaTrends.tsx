"use client";
import Link from "@/components/Link";
import { numericAxis } from "@/lib/nba-visuals";
import { usePlotWidth } from "./usePlotWidth";
import { useState } from "react";
import { nbaDate, nbaFormat, type NbaGame, type NbaTeam } from "@/lib/nba";
import {
  trendValue,
  trendLabels,
  type TrendLine,
  type TrendMetric,
} from "@/lib/nba-trends";
export function NbaTrends({
  lines,
  kind,
  season,
  games = [],
  teams = [],
  crests = {},
}: {
  lines: TrendLine[];
  kind: "team" | "player";
  season: number;
  games?: NbaGame[];
  teams?: NbaTeam[];
  /** The badge of the rival in each game. */
  crests?: Record<string, string | null>;
}) {
  const [selectedGame, setSelectedGame] = useState("");
  const [visual, setVisual] = useState<"bars" | "line">("bars");
  const [window, setWindow] = useState("10"),
    [metric, setMetric] = useState<TrendMetric>("pts");
  const sorted = lines.toSorted(
    (a, b) => b.date.localeCompare(a.date) || b.gameId.localeCompare(a.gameId),
  );
  const recent = window === "season" ? sorted : sorted.slice(0, Number(window)),
    baseline = trendValue(sorted, metric),
    current = trendValue(recent, metric);
  const keys: TrendMetric[] =
    kind === "team"
      ? ["pts", "off_est", "def_est", "pace_est", "efg_pct"]
      : ["pts", "reb", "ast", "min", "efg_pct", "ts_pct"];
  const series = recent
    .toReversed()
    .map((l) => ({ ...l, value: trendValue([l], metric) }));
  const selected =
    series.find((p) => p.gameId === selectedGame) ?? series.at(-1);
  const match = games.find((g) => g.id === selected?.gameId);
  const matchName = match
    ? `${teams.find((t) => t.id === match.homeId)?.abbreviation ?? match.homeId} contra ${teams.find((t) => t.id === match.awayId)?.abbreviation ?? match.awayId}`
    : selected
      ? nbaDate(selected.date)
      : "";
  const points = series.filter((l) => l.value !== null);
  const axis = numericAxis([...series.map((l) => l.value), baseline]);
  const bars = visual === "bars" && series.length <= 10;
  const { ref, width } = usePlotWidth(sorted.length > 0);
  const height = 360,
    left = 48,
    right = 12,
    top = 34,
    bottom = 62;
  const sx = (i: number) =>
    left +
    (bars ? (i + 0.5) / series.length : series.length > 1 ? i / (series.length - 1) : 0.5) *
      (width - left - right);
  const sy = (value: number) =>
    height -
    bottom -
    ((value - axis.min) / axis.span) * (height - top - bottom);
  const dateTicks = [
    ...new Set([
      0,
      ...(width >= 480 ? [Math.floor((series.length - 1) / 2)] : []),
      series.length - 1,
    ]),
  ];
  const compactDate = (date: string) =>
    new Date(date + "T12:00:00Z").toLocaleDateString("es-ES", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    });
  const segments = series
    .reduce<{ x: number; y: number }[][]>((groups, p, i) => {
      if (p.value === null) {
        if (groups.at(-1)?.length) groups.push([]);
      } else {
        if (!groups.length) groups.push([]);
        groups.at(-1)!.push({ x: sx(i), y: sy(p.value) });
      }
      return groups;
    }, [])
    .filter((g) => g.length > 1);
  if (!sorted.length)
    return (
      <p className="my-5 text-sm text-muted">
        Sin registros suficientes para comparar tendencias.
      </p>
    );
  return (
    <section
      aria-label="Tendencias recientes"
      className="trend-chart analysis-panel my-7 p-4 sm:p-5"
    >
      <h2 className="display mb-4 text-2xl font-bold">
        Forma reciente frente a la temporada
      </h2>
      <div className="mb-5 flex flex-wrap gap-4">
        <label className="flex min-w-0 flex-col gap-2">
          <span className="eyebrow">Periodo</span>
          <select
            className="min-h-11 rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm"
            value={window}
            onChange={(e) => setWindow(e.target.value)}
          >
            <option value="5">Últimos 5 partidos</option>
            <option value="10">Últimos 10 partidos</option>
            <option value="season">Temporada registrada</option>
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-2">
          <span className="eyebrow">Estadística</span>
          <select
            className="min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm"
            value={metric}
            onChange={(e) => setMetric(e.target.value as TrendMetric)}
          >
            {keys.map((k) => (
              <option key={k} value={k}>
                {trendLabels[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-2">
          <span className="eyebrow">Vista del gráfico</span>
          <select className="min-h-11 rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm" value={visual} onChange={(event) => setVisual(event.target.value as "bars" | "line")}>
            <option value="bars">Barras por partido</option>
            <option value="line">Línea de evolución</option>
          </select>
        </label>
      </div>
      <div className="trend-read">
        {[
          ["Periodo seleccionado", current],
          ["Media de temporada", baseline],
          [
            "Diferencia",
            current === null || baseline === null ? null : current - baseline,
          ],
        ].map(([label, value]) => (
          <div key={String(label)} className="trend-metric-plate">
            <p>{label}</p>
            <p className="score">
              {value === null ? "—" : nbaFormat(Number(value))}
            </p>
          </div>
        ))}
      </div>
      <div className="studio-chart-layout trend-chart-panel p-4 sm:p-5 mb-5">
        <div ref={ref} className="min-w-0">
          {!!points.length && (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              width="100%"
              height={height}
              role="group"
              aria-label={`${trendLabels[metric]} por partido. Eje vertical de ${axis.min} a ${axis.max}. Línea discontinua: media de temporada. Valores exactos en la tabla inferior.`}
            >
              <g>
                {axis.ticks.map((value) => (
                  <g key={value}>
                    <path
                      d={`M${left} ${sy(value)}H${width - right}`}
                      stroke="var(--border)"
                      strokeDasharray={value === 0 ? undefined : "3 4"}
                    />
                    <text
                      x={left - 10}
                      y={sy(value) + 4}
                      textAnchor="end"
                      fontSize="14"
                      className="num"
                      fill="var(--muted)"
                    >
                      {nbaFormat(value, axis.step < 1 ? 2 : 0)}
                    </text>
                  </g>
                ))}
              </g>
              <text x={left} y="14" fontSize="14" fill="var(--muted)">
                {metric.endsWith("pct")
                  ? "Porcentaje (%)"
                  : metric === "min"
                    ? "Minutos"
                    : metric.includes("est")
                      ? trendLabels[metric]
                      : metric === "pts"
                        ? "Puntos"
                        : metric === "ast"
                          ? "Asistencias"
                          : "Rebotes"}
              </text>
              <path
                d={`M${left} ${top}V${height - bottom}H${width - right}`}
                stroke="var(--border-strong)"
                fill="none"
              />
              {baseline !== null && (
                <path
                  d={`M${left} ${sy(baseline)}H${width - right}`}
                  stroke="var(--subtle)"
                  strokeDasharray="6 5"
                />
              )}
              {!bars && segments.filter(segment => segment.length > 1).map((segment, i) => <polygon key={`area-${i}`} points={`${segment[0].x},${height-bottom} ${segment.map(p => `${p.x},${p.y}`).join(" ")} ${segment[segment.length-1].x},${height-bottom}`} fill="var(--accent)" opacity="0.12" aria-hidden="true" />)}
              {!bars && segments.map((segment, i) => (
                <g key={i} fill="none" strokeLinejoin="round" strokeLinecap="round">
                  {[["var(--club, var(--accent))", 11], ["#fff", 3]].map(([ink, wide]) => (
                    <polyline key={ink} points={segment.map((p) => `${p.x},${p.y}`).join(" ")} stroke={String(ink)} strokeWidth={wide} />
                  ))}
                </g>
              ))}
              {series.map((p, i) =>
                p.value === null ? null : (
                  <g
                    key={p.gameId}
                    role="button"
                    tabIndex={0}
                    aria-label={`Seleccionar partido del ${nbaDate(p.date)}: ${nbaFormat(p.value)}`}
                    aria-pressed={selected?.gameId === p.gameId}
                    onClick={() => setSelectedGame(p.gameId)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedGame(p.gameId);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    {bars && <>
                      <rect x={sx(i) - Math.min(86, (width - left - right) / series.length * .74) / 2} y={sy(p.value)} width={Math.min(86, (width - left - right) / series.length * .74)} height={Math.max(0, sy(0) - sy(p.value))} fill="var(--club, var(--accent))" fillOpacity={baseline !== null && p.value < baseline ? .3 : 1} stroke={selected?.gameId === p.gameId ? "var(--fg)" : "var(--club, var(--accent))"} strokeWidth={selected?.gameId === p.gameId ? 3 : 1.5} />
                      <rect x={sx(i) - 22} y={top} width="44" height={height - bottom - top} fill="transparent" />
                    </>}
                    {selected?.gameId === p.gameId && (
                      <line
                        x1={sx(i)}
                        x2={sx(i)}
                        y1={top}
                        y2={height - bottom}
                        stroke="var(--accent)"
                        strokeDasharray="3 5"
                        opacity=".4"
                      />
                    )}
                    <circle
                      cx={sx(i)}
                      cy={sy(p.value)}
                      r="22"
                      fill="transparent"
                    />
                    {!bars && <circle
                      cx={sx(i)}
                      cy={sy(p.value)}
                      r={selected?.gameId === p.gameId ? 6 : 4.5}
                      fill="var(--club-secondary, var(--accent))"
                      stroke="var(--surface, white)"
                      strokeWidth="2"
                    >
                      <title>{`${nbaDate(p.date)}: ${nbaFormat(p.value)}`}</title>
                    </circle>}
                    {series.length <= 10 &&
                      (width - left - right) / Math.max(1, series.length - 1) >
                        38 && (
                        <text
                          x={sx(i)}
                          y={
                            sy(p.value) - (baseline !== null && Math.abs(sy(p.value) - sy(baseline)) < 18 ? 24 : 10)
                          }
                          textAnchor="middle"
                          fontSize="17"
                          fontWeight="800"
                          fill="var(--fg)"
                          className="num"
                        >
                          {nbaFormat(p.value)}
                        </text>
                      )}
                  </g>
                ),
              )}
              {bars && baseline !== null && <path d={`M${left} ${sy(baseline)}H${width - right}`} stroke="#ffd35a" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" pointerEvents="none" />}
              {bars && series.map((p, i) => { const src = crests[p.gameId]; return src && <image key={p.gameId} href={src} x={sx(i) - 14} y={height - bottom + 7} width="28" height="28" />; })}
              {dateTicks.map(
                (i) =>
                  series[i] && (
                    <text
                      key={i}
                      x={sx(i)}
                      y={height - bottom + (bars ? 54 : 25)}
                      textAnchor={
                        i === 0
                          ? "start"
                          : i === series.length - 1
                            ? "end"
                            : "middle"
                      }
                      fontSize="14"
                      fill="var(--muted)"
                    >
                      {compactDate(series[i].date)}
                    </text>
                  ),
              )}
            </svg>
          )}
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-subtle">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-6" style={{background: bars ? "var(--club, var(--accent))" : "var(--accent)"}} />
              {bars ? "Barras: valor en cada partido" : "Línea: valor en cada partido"}
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-6 border-t-2 border-dashed border-subtle"
              />
              Media de temporada: {nbaFormat(baseline)}
            </span>
          </p>
          {visual === "bars" && !bars && <p className="mt-2 text-xs text-muted">La temporada completa se muestra como línea para que todos los partidos se distingan.</p>}
        </div>
        <aside className="selection-card">
          <p className="eyebrow mb-3">Un partido, en detalle</p>
          <label className="flex flex-col gap-2 text-xs">
            Partido destacado
            <select
              className="min-h-11 w-full rounded-control border border-border-strong bg-card px-2 text-fg"
              value={selected?.gameId ?? ""}
              onChange={(e) => setSelectedGame(e.target.value)}
            >
              {series.map((p) => (
                <option key={p.gameId} value={p.gameId}>
                  {nbaDate(p.date)}
                </option>
              ))}
            </select>
          </label>
          <div role="status" aria-label="Detalle del partido" className="mt-5">
            <h3 className="display text-xl font-bold">{matchName}</h3>
            <p className="score mt-4 text-4xl">
              {selected?.value == null ? "Sin dato" : nbaFormat(selected.value)}
            </p>
            <p className="mt-2 text-xs text-subtle">{trendLabels[metric]}</p>
            <p className="mt-4 text-xs text-muted">
              {selected?.value != null && baseline !== null
                ? `${selected.value >= baseline ? "+" : ""}${nbaFormat(selected.value - baseline)} frente a la media de temporada`
                : "La fuente no aporta esta métrica para el partido seleccionado."}
            </p>
          </div>
          {selected && (
            <Link
              aria-label="Abrir análisis del partido"
              className="mt-5 inline-flex min-h-11 items-center font-semibold text-sm text-accent hover:underline"
              href={`/nba/${season}/partido/${selected.gameId}`}
            >
              Abrir análisis del partido
            </Link>
          )}
        </aside>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-subtle">
        {recent.length} de {sorted.length} partidos disponibles; {points.length}{" "}
        con la métrica seleccionada. Los registros sin esa cifra dejan un hueco
        en la línea. eFG% y TS% se calculan con los intentos acumulados, no
        promediando porcentajes. Los ratings y pace de equipo son estimaciones
        de box score, ajustadas por posesiones y minutos; no son los ratings
        oficiales del panel.
      </p>
      <div className="overflow-x-auto">
        <table className="trend-comparison-table w-full text-left text-sm">
          <caption className="sr-only">
            Comparación de cinco, diez y todos los partidos
          </caption>
          <thead>
            <tr>
              <th className="py-3">Estadística</th>
              <th className="p-3">Últimos 5</th>
              <th className="p-3">Últimos 10</th>
              <th className="p-3"><span className="sm:hidden" title="Temporada">Temp.</span><span className="hidden sm:inline">Temporada</span></th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k} className="border-t border-border">
                <th scope="row" className="py-3 font-medium">
                  {trendLabels[k]}
                </th>
                {[sorted.slice(0, 5), sorted.slice(0, 10), sorted].map(
                  (slice, i) => (
                    <td key={i} className="num p-3">
                      {nbaFormat(trendValue(slice, k))}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="mt-4">
        <summary className="min-h-11 text-sm font-semibold">
          Valores del gráfico por partido
        </summary>
        <div className="mt-3 max-h-80 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="py-2">Fecha</th>
                <th>{trendLabels[metric]}</th>
              </tr>
            </thead>
            <tbody>
              {recent.toReversed().map((l) => (
                <tr key={l.gameId} className="border-t border-border">
                  <th scope="row" className="py-2 font-normal">
                    {nbaDate(l.date)}
                  </th>
                  <td className="num">{nbaFormat(trendValue([l], metric))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
