"use client";
import Link from "next/link";
import { densityBins } from "@/lib/shot-density";
import { useState } from "react";
import type { FootballShot } from "@/lib/football-events";
import { fmt } from "@/lib/players-es";
export const shotOutcome = (s: FootballShot) =>
  s.ownGoal
    ? "Autogol"
    : ({
        goal: "Gol",
        save: "Parado",
        miss: "Fuera",
        block: "Bloqueado",
        post: "Al poste",
      }[s.outcome] ?? "Sin clasificar");
export type MappedShot = FootballShot & {
  playerName: string;
  playerHref?: string;
  matchHref?: string;
  matchLabel: string;
  matchId: number;
};
const input =
  "min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-sm";
export function FootballShotMap({
  shots,
  coverage,
}: {
  shots: MappedShot[];
  coverage: string;
}) {
  const [view, setView] = useState("shots");
  const [outcome, setOutcome] = useState(""),
    [selected, setSelected] = useState("");
  const outcomes = [...new Set(shots.map(shotOutcome))];
  const effectiveOutcome = outcomes.includes(outcome) ? outcome : "";
  const visible = shots.filter(
    (s) => !effectiveOutcome || shotOutcome(s) === effectiveOutcome,
  );
  const bins = densityBins(visible, 5, {
      minX: 0,
      maxX: 100,
      minY: 0,
      maxY: 100,
    }),
    maxCount = Math.max(1, ...bins.map((b) => b.count));
  const active = visible.find((s) => `${s.matchId}:${s.key}` === selected);
  const describe = (s: MappedShot) =>
    `${s.playerName} · ${s.matchLabel} · ${s.minute}′ · ${shotOutcome(s)} · xG ${fmt(s.xg, 2)}`;
  return (
    <div className="analysis-panel rounded-panel border border-border p-4 sm:p-5">
      <div className="analysis-heading">
        <div>
          <p className="eyebrow">Lectura espacial</p>
          <h3 className="display mt-1 text-xl font-bold">
            Dónde se generan las ocasiones
          </h3>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Vista del mapa
          <select
            className={input}
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            <option value="shots">Tiros individuales</option>
            <option value="density">Densidad de tiros</option>
          </select>
        </label>
      </div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-muted">
          {coverage}
          <span className="mt-1 block font-semibold text-fg">
            {visible.length} tiros localizados
          </span>
        </p>
        <label className="flex flex-col gap-1 text-sm">
          Resultado del tiro
          <select
            className={input}
            value={effectiveOutcome}
            onChange={(e) => setOutcome(e.target.value)}
          >
            <option value="">Todos los resultados</option>
            {outcomes.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
      {visible.length > 0 ? (
        <>
          <svg
            role="group"
            aria-label={`Mapa de ${visible.length} tiros; detalles en el selector y la tabla`}
            viewBox="-4 -4 108 78"
            className="max-h-[480px] w-full rounded-control bg-accent-soft"
          >
            <title>Posiciones originales de los tiros</title>
            <g stroke="var(--accent)" strokeWidth=".4" fill="none">
              <rect width="100" height="70" />
              <path d="M50 0v70 M0 15h16v40H0 M100 15H84v40h16 M0 25h5v20H0 M100 25h-5v20h5" />
              <circle cx="50" cy="35" r="9" />
            </g>
            {view === "density"
              ? bins.map((b) => (
                  <rect
                    key={`${b.x}:${b.y}`}
                    x={b.x}
                    y={b.y * 0.7}
                    width={b.width}
                    height={b.height * 0.7}
                    fill="var(--accent)"
                    opacity={0.15 + (0.75 * b.count) / maxCount}
                  >
                    <title>{b.count} tiros en esta celda</title>
                  </rect>
                ))
              : visible.map((s) => {
                  const key = `${s.matchId}:${s.key}`,
                    goal = s.outcome === "goal" && !s.ownGoal;
                  return (
                    <g
                      key={key}
                      role="button"
                      tabIndex={0}
                      aria-label={describe(s)}
                      aria-pressed={selected === key}
                      onClick={() => setSelected(key)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(key);
                        }
                      }}
                      className="cursor-pointer focus:outline-2 focus:outline-accent"
                    >
                      <circle
                        cx={s.x}
                        cy={s.y * 0.7}
                        r="3"
                        fill="transparent"
                      />
                      {goal ? (
                        <rect
                          x={s.x - 1.4}
                          y={s.y * 0.7 - 1.4}
                          width="2.8"
                          height="2.8"
                          fill="var(--accent)"
                          stroke="var(--fg)"
                          strokeWidth={selected === key ? 0.7 : 0.2}
                        />
                      ) : (
                        <circle
                          cx={s.x}
                          cy={s.y * 0.7}
                          r={s.xg === null ? 1 : 1 + Math.sqrt(s.xg) * 1.8}
                          fill={s.home ? "var(--fg)" : "var(--loss)"}
                          fillOpacity=".75"
                          stroke={
                            selected === key ? "var(--accent)" : "var(--card)"
                          }
                          strokeWidth={selected === key ? 0.8 : 0.3}
                        />
                      )}
                      <title>{describe(s)}</title>
                    </g>
                  );
                })}
          </svg>
          {view === "density" && (
            <p className="density-legend mt-3">
              <span>Menos</span>
              <i aria-hidden="true" />
              <span>Más · máximo {maxCount} tiros/celda</span>
            </p>
          )}
          <p className="mt-3 text-xs text-subtle">
            {view === "density"
              ? "Densidad = frecuencia de tiros por celda, no probabilidad de gol ni porcentaje de acierto. "
              : "■ Gol · ● Otros tiros. Tinta: local · Rojo: visitante. Tamaño del círculo según xG; los goles usan un cuadrado fijo."}
          </p>
          <label className="mt-4 flex flex-col gap-1 text-sm">
            Explorar un tiro
            <select
              className={input}
              value={active ? selected : ""}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">Selecciona un punto o un tiro</option>
              {visible.map((s) => (
                <option
                  key={`${s.matchId}:${s.key}`}
                  value={`${s.matchId}:${s.key}`}
                >
                  {describe(s)}
                </option>
              ))}
            </select>
          </label>
          <p role="status" className="mt-3 min-h-12 text-sm">
            {active ? (
              <>
                {describe(active)}
                {active.playerHref && <Link className="entity-link ml-3 inline-flex min-h-11 items-center" href={active.playerHref}>Ver ficha de {active.playerName}</Link>}
                {active.matchHref && <Link className="entity-link ml-3 inline-flex min-h-11 items-center" href={active.matchHref}>Ver partido</Link>}
                <span className="mt-1 block text-subtle">
                  {active.xg === null
                    ? "xG no disponible"
                    : `xG: probabilidad de gol estimada para un tiro de estas características (${active.estimated === true ? "estimación del proveedor" : active.estimated === false ? "dato del proveedor" : "origen no indicado"}).`}
                </span>
              </>
            ) : (
              "Pulsa un punto o usa el selector para ver su detalle."
            )}
          </p>
        </>
      ) : (
        <p role="status" className="py-8 text-sm text-muted">
          No hay tiros localizados para esta selección. Consulta la cobertura:
          un mapa vacío no confirma que no se tirase.
        </p>
      )}
      <p className="mt-3 text-xs text-subtle">
        Coordenadas originales del proveedor, sin unificar la dirección de
        ataque. Se excluyen las tandas de penaltis. El mapa puede ser parcial y
        no sustituye al marcador ni al total de tiros.
      </p>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">
          Ver tabla de tiros ({visible.length})
        </summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Detalle de los tiros localizados
            </caption>
            <thead>
              <tr>
                {[
                  "Partido",
                  "Jugador",
                  "Minuto",
                  "Resultado",
                  "xG",
                  "Origen xG",
                ].map((h) => (
                  <th className="p-2" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr
                  key={`${s.matchId}:${s.key}`}
                  className="border-t border-border"
                >
                  <td className="p-2">{s.matchHref?<Link className="entity-link" href={s.matchHref}>{s.matchLabel}</Link>:s.matchLabel}</td>
                  <td className="p-2">{s.playerHref?<Link className="entity-link" href={s.playerHref}>{s.playerName}</Link>:s.playerName}</td>
                  <td className="p-2">{s.minute}′</td>
                  <td className="p-2">{shotOutcome(s)}</td>
                  <td className="num p-2">{fmt(s.xg, 2)}</td>
                  <td className="p-2">
                    {s.xg === null
                      ? "—"
                      : s.estimated === true
                        ? "Estimado"
                        : s.estimated === false
                          ? "Proveedor"
                          : "No indicado"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
