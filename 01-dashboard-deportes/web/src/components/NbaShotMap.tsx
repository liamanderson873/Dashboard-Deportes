"use client";

import Link from "@/components/Link";
import { hexBins, hexHeat, type Hex } from "@/lib/shot-density";
import { shotDifficulty } from "@/lib/nba-visuals";
import { shotZone, shotZoneLabels, zoneSummary } from "@/lib/nba-trends";
import { useId, useState } from "react";
import { clubVars } from "@/lib/club-colors";
import { type NbaShot, type NbaPlayer, nbaFormat } from "@/lib/nba";

// Parquet planks: a texture, kept close in tone so the shot marks read on top.
const PARQUET_A = "#c99a62";
const PARQUET_B = "#bf8f58";
const MISS = "#9aa1ab";
const HALO = "#17191c";
const HEX = 1.35;
const CORNERS = Array.from({ length: 6 }, (_, i) => [Math.sin((i * Math.PI) / 3), Math.cos((i * Math.PI) / 3)]);
const hexagon = (x: number, y: number, r: number) => `M${CORNERS.map(([a, b]) => `${(x + a * r).toFixed(2)} ${(y + b * r).toFixed(2)}`).join("L")}Z`;
/** Blue below what the model expects, gold above it, pale grey in between. */
const heatColour = (heat: number) => `color-mix(in oklab, ${heat < 0 ? "#3f8cff" : "#ffb21a"} ${Math.round(Math.abs(heat) * 100)}%, #cfd6d2)`;
const perCent = (part: number, all: number) => `${nbaFormat((100 * part) / all)} %`;
const hexText = (b: Hex) => `${b.count} ${b.count === 1 ? "tiro" : "tiros"}, ${perCent(b.made, b.count)} de acierto${b.rated ? `, el modelo esperaba ${perCent(b.expected, b.rated)}` : ""}`;

export function NbaShotMap({
  shots,
  total,
  recentGameIds,
  season,
  players = [],
  color = null,
}: {
  color?: string | null;
  shots: NbaShot[];
  total: number;
  season?: number;
  players?: NbaPlayer[];
  recentGameIds?: string[];
}) {
  const clip = `court-${useId().replace(/:/g, "")}`;
  // With many shots the marks pile up, so the honeycomb comes first.
  const [mode, setMode] = useState<"outcome" | "quality" | "density">(shots.length > 80 ? "density" : "outcome");
  const [near, setNear] = useState<Hex | null>(null);
  const [selectedShot, setSelectedShot] = useState("");
  const [fullCourt, setFullCourt] = useState(false);
  const [value, setValue] = useState(""),
    [limit, setLimit] = useState(50);
  const [zone, setZone] = useState(""),
    [period, setPeriod] = useState("all");
  const allowed =
    recentGameIds && period !== "all"
      ? new Set(recentGameIds.slice(0, Number(period)))
      : null;
  const base = shots.filter(
    (s) =>
      (!value || s.value === Number(value)) &&
      (!allowed || allowed.has(s.gameId)),
  );
  const filtered = base.filter((s) => !zone || shotZone(s) === zone);
  const zones = zoneSummary(base);
  const drawn = filtered.filter((s) => fullCourt || s.y <= 41.75);
  const selected = filtered.find((s) => String(s.id) === selectedShot);
  const bins = mode === "density" ? hexBins(drawn, HEX) : [];
  // One crowded cell under the rim must not shrink all the others.
  const crowd = Math.max(2, bins.map((b) => b.count).sort((a, b) => b - a)[Math.floor(bins.length / 25)] ?? 0);
  const observed = filtered.reduce((sum, s) => sum + s.made, 0);
  const predicted = filtered.filter((s) => s.probability !== null);
  const xpoints = predicted.reduce(
    (sum, s) => sum + s.probability! * s.value,
    0,
  );
  if (!shots.length)
    return (
      <p className="rounded-panel border border-border bg-card p-6 text-muted">
        Todavía no hay tiros disponibles para esta selección. El mapa se
        mostrará cuando la fuente publique los lanzamientos y se importen sus
        datos; no se actualiza en directo.
      </p>
    );
  return (
    <section
      aria-label="Mapa y calidad de tiro NBA"
      className="mt-8"
      style={clubVars(color)}
    >
      <h2 className="display mb-4 scroll-mt-28 text-2xl font-bold">
        Mapa de tiro: resultado y dificultad estimada
      </h2>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        {recentGameIds && (
          <label className="flex min-w-0 flex-col gap-2">
            <span className="eyebrow">Periodo de tiros</span>
            <select
              className="min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setLimit(50);
              }}
            >
              <option value="all">Toda la muestra disponible</option>
              <option value="5">Últimos 5 partidos registrados</option>
              <option value="10">Últimos 10 partidos registrados</option>
            </select>
          </label>
        )}
        <label className="flex min-w-0 flex-col gap-2">
          <span className="eyebrow">Zona de cancha</span>
          <select
            className="min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm"
            value={zone}
            onChange={(e) => {
              setZone(e.target.value);
              setLimit(50);
            }}
          >
            <option value="">Todas las zonas</option>
            {Object.entries(shotZoneLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="eyebrow">Representación</span>
          <select
            className="min-h-11 rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm"
            value={mode}
            onChange={(e) =>
              setMode(e.target.value as "outcome" | "quality" | "density")
            }
          >
            <option value="outcome">Aciertos y fallos</option>
            <option value="quality">Dificultad del tiro según el modelo</option>
            <option value="density">Panal: cuánto y cómo acierta</option>
          </select>
        </label>
        <button
          type="button"
          aria-pressed={fullCourt}
          onClick={() => setFullCourt((v) => !v)}
          className="min-h-11 rounded-control border border-border-strong bg-card px-3 text-sm font-semibold hover:bg-surface-2"
        >
          {fullCourt ? "Ver media cancha" : "Ver cancha completa"}
        </button>
        <label className="flex flex-col gap-2">
          <span className="eyebrow">Valor del tiro</span>
          <select
            className="min-h-11 rounded-control border border-border-strong bg-card px-3 text-base sm:text-sm"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setLimit(50);
            }}
          >
            <option value="">Todos</option>
            <option value="2">Dos puntos</option>
            <option value="3">Tres puntos</option>
          </select>
        </label>
      </div>
      {mode === "quality" && (
        <div
          className="mb-5 rounded-panel border border-accent bg-accent-soft p-4"
          role="note"
          aria-label="Cómo leer la dificultad del tiro"
        >
          <h3 className="display text-xl font-bold text-accent">
            ¿Qué tan difícil era anotar ese tiro?
          </h3>
          <p className="mt-2 max-w-4xl text-sm leading-relaxed">
            Cada punto representa un lanzamiento ya realizado.{" "}
            <strong>
              Más grande y oscuro = más difícil, con menor probabilidad de
              acierto.
            </strong>{" "}
            La dificultad visual es 1 − P(acierto), estimada por ubicación y
            contexto del lanzamiento.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            {[
              [0.2, "Más difícil"],
              [0.5, "Intermedio"],
              [0.8, "Menos difícil"],
            ].map(([value, label]) => {
              const p = Number(value),
                difficulty = 1 - p;
              return (
                <span
                  key={p}
                  className="inline-flex min-h-8 items-center gap-2"
                >
                  <svg aria-hidden="true" width="24" height="24">
                    <circle
                      cx="12"
                      cy="12"
                      r={3 + difficulty * 9}
                      fill="var(--accent)"
                      fillOpacity={0.25 + difficulty * 0.7}
                    />
                  </svg>
                  <span>
                    {label}: {Math.round(p * 100)}% de acierto
                  </span>
                </span>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Un tiro difícil puede entrar y uno sencillo puede fallar. El modelo
            no utiliza el resultado del tiro como entrada y no incluye habilidad
            del jugador, distancia al defensor ni reloj de posesión.
          </p>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,1fr)]">
        <div className="nba-shots analysis-panel p-4 sm:p-5" data-mode={mode}>
          <svg
            viewBox={fullCourt ? "-27 -7 54 103" : "-27 -7 54 53"}
            role="group"
            aria-label={`${drawn.length} tiros de ${filtered.length} seleccionados. ${mode === "density" ? "Panal: tamaño según los tiros de cada celda y color según el acierto frente al modelo." : mode === "quality" ? "Tamaño y oscuridad indican dificultad: menor probabilidad de acierto implica mayor dificultad." : "Puntos blancos para aciertos y aspas grises para fallos."} Tabla disponible debajo.`}
            className={`mx-auto w-full rounded-control ${fullCourt ? "h-[470px] max-w-sm" : "h-auto max-h-[560px]"}`}
          >
            <g aria-hidden="true">
              {Array.from({ length: 20 }, (_, i) => (
                <rect
                  key={i}
                  x={-25 + i * 2.5}
                  y="-5.25"
                  width="2.5"
                  height={fullCourt ? 94 : 47}
                  fill={i % 2 ? PARQUET_B : PARQUET_A}
                />
              ))}
              <rect
                x="-8"
                y="-5.25"
                width="16"
                height="19"
                fill="var(--club, var(--accent))"
                fillOpacity="0.35"
              />
            </g>
            <clipPath id={clip}>
              <rect x="-25" y="-5.25" width="50" height={fullCourt ? 94 : 47} />
            </clipPath>
            <g
              aria-hidden="true"
              clipPath={`url(#${clip})`}
              fill="none"
              stroke="#ffffff"
              strokeWidth="0.25"
            >
              <rect x="-25" y="-5.25" width="50" height={fullCourt ? 94 : 47} />
              <path d="M-8 -5.25v19h16v-19M-25 41.75h50M-22 -5.25v14a23.75 23.75 0 0 0 44 0v-14M-3 -1.25h6" />
              <circle cx="0" cy="0" r="0.75" />
              <circle cx="0" cy="13.75" r="6" />
              <circle cx="0" cy="41.75" r="6" />
            </g>
            {mode === "density"
              ? <g onPointerLeave={() => setNear(null)}>{bins.map((b) => (
                  <path
                    key={b.key} className="nba-hex" data-near={near?.key === b.key || undefined}
                    d={hexagon(b.x, b.y, HEX * (0.3 + 0.66 * Math.sqrt(Math.min(1, b.count / crowd))))}
                    fill={heatColour(hexHeat(b))} onPointerEnter={() => setNear(b)} onClick={() => setNear(b)}
                  >
                    <title>{hexText(b)}</title>
                  </path>
                ))}</g>
              : drawn.map((s) => {
                  const difficulty = shotDifficulty(s.probability);
                  const title = `${s.value} puntos a ${s.distance} pies, ${s.made ? "acierto" : "fallo"}, P(acierto): ${s.probability == null ? "no disponible" : nbaFormat(s.probability * 100) + "%"}`;
                  const marker =
                    mode === "quality" ? (
                      <circle
                        key={s.id}
                        cx={s.x}
                        cy={s.y}
                        r={difficulty === null ? 0.3 : 0.25 + difficulty * 0.65}
                        fill={
                          s.probability == null
                            ? "var(--subtle)"
                            : "var(--accent)"
                        }
                        stroke={HALO}
                        strokeWidth="0.15"
                        strokeDasharray={
                          difficulty === null ? ".3 .3" : undefined
                        }
                        fillOpacity={
                          difficulty === null ? 0 : 0.25 + difficulty * 0.7
                        }
                      >
                        <title>{title}</title>
                      </circle>
                    ) : s.made ? (
                      <circle
                        key={s.id}
                        data-mark="made"
                        cx={s.x}
                        cy={s.y}
                        r="0.45"
                        fill="#ffffff"
                        stroke={HALO}
                        strokeWidth="0.12"
                      >
                        <title>{title}</title>
                      </circle>
                    ) : (
                      <g key={s.id} data-mark="missed" fill="none">
                        <title>{title}</title>
                        <path
                          d={`M${s.x - 0.4} ${s.y - 0.4}l.8 .8m0 -.8l-.8 .8`}
                          stroke={HALO}
                          strokeWidth="0.5"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M${s.x - 0.4} ${s.y - 0.4}l.8 .8m0 -.8l-.8 .8`}
                          stroke={MISS}
                          strokeWidth="0.26"
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  return (
                    <g
                      key={s.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Seleccionar tiro ${s.id}: ${title}`}
                      aria-pressed={selected?.id === s.id}
                      onClick={() => setSelectedShot(String(s.id))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedShot(String(s.id));
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <circle cx={s.x} cy={s.y} r="2.2" fill="transparent" />
                      {selected?.id === s.id && (
                        <circle
                          cx={s.x}
                          cy={s.y}
                          r="1.4"
                          fill="none"
                          stroke={HALO}
                          strokeWidth=".25"
                        />
                      )}
                      {marker}
                    </g>
                  );
                })}
          </svg>
          {mode === "density" && (
            <div className="nba-hex-legend">
              <p><span>Acierta menos de lo esperado</span><i aria-hidden="true" /><span>Más de lo esperado</span></p>
              <p aria-live="polite">{near ? hexText(near) : "Hexágono más grande, más tiros desde ahí. Pasa por encima para ver las cifras."}</p>
            </div>
          )}
          <label className="mt-4 flex flex-col gap-2 text-sm">
            Explorar un lanzamiento
            <select
              className="min-h-11 min-w-0 max-w-full rounded-control border border-border-strong bg-card px-3 text-fg"
              value={selected?.id ?? ""}
              onChange={(e) => setSelectedShot(e.target.value)}
            >
              <option value="">Selecciona un tiro</option>
              {filtered.map((s) => (
                <option
                  key={s.id}
                  value={s.id}
                >{`#${s.id}: ${s.value} puntos a ${s.distance} pies, ${s.made ? "acierto" : "fallo"}`}</option>
              ))}
            </select>
          </label>
          {selected && (
            <div
              role="status"
              aria-label="Detalle del lanzamiento"
              className="mt-3 rounded-control border border-border p-3 text-sm"
            >
              <strong>
                {selected.made ? "Acierto" : "Fallo"} de {selected.value} puntos
                en el periodo {selected.period}
              </strong>
              <p className="mt-1 text-subtle">
                {selected.distance} pies, P(acierto):{" "}
                {selected.probability === null
                  ? "No disponible"
                  : `${nbaFormat(selected.probability * 100)}%`}
              </p>
              {season && players.some(p=>p.id===selected.playerId) && <Link className="entity-link inline-flex min-h-11 items-center text-sm" href={`/nba/${season}/jugador/${selected.playerId}`}>Ver ficha de {players.find(p=>p.id===selected.playerId)!.name}</Link>}
              {season && (
                <Link
                  className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent"
                  href={`/nba/${season}/partido/${selected.gameId}`}
                >
                  Ver partido
                </Link>
              )}
            </div>
          )}
          {drawn.length < filtered.length && (
            <p className="mt-3 text-xs text-subtle">
              {filtered.length - drawn.length} tiros más allá de media cancha
              están en la tabla. Activa cancha completa para dibujarlos.
            </p>
          )}
        </div>
        <div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Tiros mostrados", nbaFormat(filtered.length, 0)],
              [
                "Acierto real",
                filtered.length
                  ? `${nbaFormat((observed / filtered.length) * 100)}%`
                  : "—",
              ],
              [
                "Prob. media de acierto según el modelo",
                predicted.length
                  ? `${nbaFormat((predicted.reduce((sum, s) => sum + s.probability!, 0) / predicted.length) * 100)}%`
                  : "—",
              ],
              ["Puntos esperados", predicted.length ? nbaFormat(xpoints) : "—"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-panel border border-border bg-card p-4"
              >
                <p className="eyebrow">{label}</p>
                <p className="score mt-3 text-3xl">{value}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-muted">
            {mode === "density"
              ? "El tamaño de cada hexágono son los tiros desde ese sitio. El color compara su acierto con el que da el modelo; con pocos tiros se queda en gris."
              : mode === "outcome"
                ? "Punto blanco: acierto. Aspa gris: fallo."
                : "Un círculo más grande y oscuro representa mayor dificultad estimada y menor probabilidad de acierto. Los círculos vacíos y discontinuos no tienen estimación."}{" "}
            Las coordenadas están en pies respecto a la canasta; también se
            representan los lanzamientos lejanos.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-subtle">
            El modelo utiliza ubicación, distancia, ángulo, periodo, tiempo
            restante del cuarto y valor del tiro. No incluye distancia al
            defensor ni reloj de posesión. Los puntos esperados suman P(acierto)
            × 2 o 3.{" "}
            {total > shots.length
              ? `Se muestran los últimos ${shots.length} de ${total} tiros disponibles.`
              : `${total} tiros disponibles en este corte.`}
          </p>
          <p className="mt-3 text-xs text-subtle">
            Estas cifras describen la muestra mostrada y pueden diferir de las
            medias de temporada publicadas por el proveedor.
          </p>
        </div>
      </div>
      <div tabIndex={0} role="region" aria-label="Tabla desplazable de rendimiento por zonas" className="mt-5 tabla overflow-x-auto rounded-panel border border-border bg-card">
        <table className="w-full text-left text-sm">
          <caption className="p-4 text-left font-semibold">
            Rendimiento por zonas en el periodo y el valor seleccionados
          </caption>
          <thead className="bg-surface-2">
            <tr>
              {[
                "Zona",
                "Tiros",
                "Aciertos",
                "FG% real",
                "FG% esperado",
                "Diferencia (pp)",
              ].map((h, i) => (
                <th key={h} scope="col" className={i ? "tabla-num" : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr
                key={z.zone}
                data-on={zone === z.zone || undefined}
              >
                <th scope="row" className="min-w-44 p-3 font-medium">
                  {shotZoneLabels[z.zone]}
                </th>
                <td className="num tabla-figure">{z.n}</td>
                <td className="num tabla-figure">{z.made}</td>
                <td className="num tabla-figure">
                  {z.n ? nbaFormat((100 * z.made) / z.n) : "—"}
                </td>
                <td className="num tabla-figure">
                  {z.expected !== null ? nbaFormat(100 * z.expected) : "—"}
                </td>
                <td className="num tabla-figure">
                  {z.n && z.expected !== null && z.predicted === z.n
                    ? nbaFormat(100 * (z.made / z.n - z.expected))
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="p-4 text-xs text-subtle">
          Zonas geométricas propias, no etiquetas oficiales. La diferencia entre
          acierto real y esperado no demuestra habilidad estable, especialmente
          con pocos intentos. Los últimos partidos se toman del registro
          disponible; puede faltar cobertura de tiros.
        </p>
      </div>
      <details className="mt-5 rounded-panel border border-border bg-card">
        <summary className="cursor-pointer p-4 font-semibold">
          Tabla accesible de tiros ({filtered.length})
        </summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Coordenadas, contexto y probabilidad de cada tiro
            </caption>
            <thead className="bg-surface-2">
              <tr>
                {[
                  "Periodo",
                  "Reloj cuarto",
                  "X (pies)",
                  "Y (pies)",
                  "Distancia",
                  "Valor",
                  "Resultado",
                  "P(acierto)",
                ].map((h) => (
                  <th
                    scope="col"
                    key={h}
                    className="whitespace-nowrap px-3 py-3"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, limit).map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="p-3">{s.period}</td>
                  <td className="mono p-3">
                    {Math.floor(s.seconds / 60)}:
                    {String(Math.floor(s.seconds % 60)).padStart(2, "0")}
                  </td>
                  <td className="num p-3">{s.x}</td>
                  <td className="num p-3">{s.y}</td>
                  <td className="num p-3">{s.distance}</td>
                  <td className="num p-3">{s.value}</td>
                  <td className="p-3">{s.made ? "Acierto" : "Fallo"}</td>
                  <td className="num p-3">
                    {s.probability == null
                      ? "—"
                      : nbaFormat(s.probability * 100) + "%"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > limit && (
          <button
            type="button"
            className="m-3 min-h-11 rounded-control border border-border-strong px-3 text-sm font-semibold"
            onClick={() => setLimit((n) => n + 100)}
          >
            Mostrar más tiros
          </button>
        )}
      </details>
    </section>
  );
}
