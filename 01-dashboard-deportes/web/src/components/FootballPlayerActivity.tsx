"use client";
import Link from "next/link";
import { usePlotWidth } from "./usePlotWidth";
import { useState } from "react";
import type { FootballActivity } from "@/lib/football-events";
import { fmt } from "@/lib/players-es";
import { clubColor } from "@/lib/club-colors";
import logos from "@/lib/team-logos.json";
import { FootballShotMap, type MappedShot } from "./FootballShotMap";
import { LowerThird } from "./LowerThird";
import { shotRival } from "./MatchCentre";
const crests = logos.football as Record<string, { src: string }>;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3);
const control =
  "min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-sm";
export function FootballPlayerActivity({
  activity,
  name,
  base,
  team = null,
}: {
  activity: FootballActivity[];
  name: string;
  base: string;
  // Club del jugador para el rótulo bajo el mapa (escudo y franja).
  team?: { name: string; localId: number | null } | null;
}) {
  const [limit, setLimit] = useState("5"),
    [match, setMatch] = useState("");
  const { ref: chartRef, width: chartWidth } = usePlotWidth(
    activity.length > 0,
  );
  const recent = limit === "all" ? activity : activity.slice(0, Number(limit));
  const selected = recent.filter((r) => !match || String(r.matchId) === match);
  // Los autogoles no son tiros del jugador: fuera del mapa. El lado del tiro
  // (s.home) dice si su equipo jugaba en casa y, por tanto, quién era el rival.
  const shots: MappedShot[] = selected.flatMap((r) =>
    r.shots
      .filter((s) => !s.ownGoal)
      .map((s) => ({
        ...s,
        playerName: name,
        matchHref: `${base}/partido/${r.matchId}`,
        matchId: r.matchId,
        matchLabel: `${r.home} – ${r.away} (${r.date.slice(0, 10)})`,
        ...shotRival(s, r),
      })),
  );
  // Rótulo: cifras de los tiros que muestra el mapa (partidos elegidos arriba).
  const goals = shots.filter((s) => s.outcome === "goal").length,
    xg = shots.reduce((a, s) => a + (s.xg ?? 0), 0),
    hasXg = shots.some((s) => s.xg !== null);
  const chart = [...selected].reverse(),
    max = Math.max(
      10,
      Math.ceil(
        Math.max(
          0,
          ...chart.flatMap((r) => [
            r.passing.attempted ?? 0,
            r.passing.completed ?? 0,
          ]),
        ) / 10,
      ) * 10,
    );
  const covered = selected.filter(
      (r) => r.passing.attempted !== null && r.passing.completed !== null,
    ),
    total = covered.reduce((a, r) => a + (r.passing.attempted ?? 0), 0),
    complete = covered.reduce((a, r) => a + (r.passing.completed ?? 0), 0);
  return (
    <section id="ficha-actividad" className="mb-8">
      <div className="mb-4">
        <h2 className="display text-2xl font-bold">Tiros y pases</h2>
        <p className="mt-2 text-sm text-muted">
          Explora partidos jugados de esta temporada. Estos filtros afectan a
          los dos gráficos siguientes.
        </p>
      </div>
      <div className="mb-5 flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Partidos analizados
          <select
            className={control}
            value={limit}
            onChange={(e) => {
              setLimit(e.target.value);
              setMatch("");
            }}
          >
            <option value="5">Últimos 5 partidos</option>
            <option value="10">Últimos 10 partidos</option>
            <option value="all">Toda la temporada</option>
          </select>
        </label>
        <label className="flex max-w-full flex-col gap-1 text-sm">
          Filtrar por partido
          <select
            className={control}
            value={match}
            onChange={(e) => setMatch(e.target.value)}
          >
            <option value="">Todos los seleccionados</option>
            {recent.map((r) => (
              <option key={r.matchId} value={r.matchId}>
                {r.date.slice(0, 10)}, {r.home} – {r.away}
              </option>
            ))}
          </select>
        </label>
      </div>
      <h3 className="mb-3 text-lg font-semibold">Mapa de tiros</h3>
      <FootballShotMap
        shots={shots}
        coverage={`${selected.filter((r) => r.shotCoverage).length}/${selected.length} partidos con mapa de tiros del proveedor (puede ser parcial).`}
      />
      <div className="mt-4">
        <LowerThird
          crest={team?.localId ? (crests[String(team.localId)]?.src ?? null) : null}
          tla={team ? initials(team.name) : null}
          title={team ? `${name}, ${team.name}` : name}
          color={
            team ? clubColor("football", { id: team.localId, name: team.name }) : null
          }
          figures={[
            { label: "Tiros", value: String(shots.length) },
            { label: "Goles", value: String(goals) },
            { label: "xG proveedor", value: fmt(hasXg ? xg : null, 2) },
          ]}
        />
      </div>
      <div
        ref={chartRef}
        className="football-pass-chart mt-6 rounded-panel border border-border bg-card p-4 sm:p-5"
      >
        <h3 className="display text-xl font-bold">Pases por partido</h3>
        <p className="mt-2 text-sm text-muted">
          {fmt(total ? (100 * complete) / total : null, 1)}% de precisión
          conjunta en {covered.length} de {selected.length} partidos con ambos
          contadores. Calculada como completados / intentados de esos partidos.
        </p>
        {chart.length > 0 ? (
          <svg
            role="group"
            aria-label="Pases intentados y completados por partido, de más antiguo a más reciente. Cifras exactas en la tabla."
            viewBox={`0 0 ${chartWidth} 240`}
            height={240}
            className="mt-4 max-h-72 w-full"
          >
            <title>Volumen de pases por partido</title>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line
                  x1="40"
                  x2={chartWidth - 10}
                  y1={200 - t * 160}
                  y2={200 - t * 160}
                  stroke="var(--border)"
                />
                <text
                  x="33"
                  y={204 - t * 160}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--muted)"
                >
                  {fmt(t * max, Number.isInteger(t * max) ? 0 : 1)}
                </text>
              </g>
            ))}
            {chart.map((r, i) => {
              const x = 45 + (i * (chartWidth - 60)) / chart.length,
                w = Math.min(36, (chartWidth - 75) / chart.length),
                p = r.passing;
              return (
                <g key={r.matchId}>
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`Seleccionar partido ${r.date.slice(0, 10)}: ${r.home} – ${r.away}, ${fmt(p.attempted, 0)} pases intentados, ${fmt(p.completed, 0)} completados` }
                  onClick={() => setMatch(String(r.matchId))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setMatch(String(r.matchId));
                    }
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x={x}
                    y="40"
                    width={w}
                    height="160"
                    fill="transparent"
                  />
                  <title id={`pass-title-${r.matchId}`}>{`Seleccionar partido ${r.date.slice(0, 10)}: ${r.home} – ${r.away}. ${fmt(p.attempted, 0)} intentados, ${fmt(p.completed, 0)} completados, ${fmt(p.accuracy, 1)}%`}</title>
                  {p.attempted !== null && (
                    <rect
                      x={x}
                      y={200 - (p.attempted / max) * 160}
                      width={w}
                      height={(p.attempted / max) * 160}
                      fill="var(--fg)"
                      opacity=".2"
                    />
                  )}
                  {p.completed !== null && (
                    <rect
                      x={x}
                      y={200 - (p.completed / max) * 160}
                      width={w * 0.55}
                      height={(p.completed / max) * 160}
                      fill="var(--accent)"
                    />
                  )}
                </g>
                  {p.attempted === null && (
                    <text aria-hidden="true" x={x} y="195" fontSize="11" fill="var(--muted)">
                      ?
                    </text>
                  )}
                  {chart.length <= 10 && p.attempted !== null && <text aria-hidden="true" x={x + w / 2} y={Math.max(28, 192 - (p.attempted / max) * 160)} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--accent)">{fmt(p.attempted, 0)}</text>}
                  {(chart.length <= 10 ||
                    i === 0 ||
                    i === chart.length - 1) && (
                    <text aria-hidden="true" x={x} y="220" fontSize="10" fill="var(--muted)">
                      {r.date.slice(5, 10)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        ) : (
          <p className="py-6 text-muted">
            Todavía no hay partidos jugados importados para este jugador.
          </p>
        )}
        <p className="text-xs text-subtle">
          Pulsa una barra para filtrar los dos gráficos por ese partido. Barra
          ancha y clara: intentados. Barra estrecha de color: completados. ?: sin dato. Eje vertical:
          número de pases. No son trayectorias: el proveedor no facilita origen
          y destino de cada pase. Los contadores dependen de la cobertura de la
          fuente.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Registro de pases por partido</caption>
            <thead>
              <tr>
                {["Partido", "Intentados", "Completados", "Precisión"].map(
                  (h) => (
                    <th className="p-2" key={h}>
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {chart.map((r) => (
                <tr key={r.matchId} className="border-t border-border">
                  <th scope="row" className="p-2">
                    <Link
                      className="text-accent hover:underline"
                      href={`${base}/partido/${r.matchId}`}
                    >
                      {r.home} – {r.away}
                    </Link>
                    <span className="block text-xs font-normal text-subtle">
                      {r.date.slice(0, 10)}
                    </span>
                  </th>
                  <td className="num p-2">{fmt(r.passing.attempted, 0)}</td>
                  <td className="num p-2">{fmt(r.passing.completed, 0)}</td>
                  <td className="num p-2">
                    {fmt(r.passing.accuracy, 1)}
                    {r.passing.accuracy !== null ? "%" : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
