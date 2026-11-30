import Link from "next/link";
import type { NbaTeam } from "@/lib/nba";
import { nbaFormat, nbaProbability } from "@/lib/nba";
import type { SimRow } from "@/lib/nba-simulator";
export function ScenarioComparison({
  rows,
  baseline,
  teams,
  mode,
  selectedTeam,
  season,
}: {
  rows: SimRow[];
  baseline: SimRow[];
  teams: NbaTeam[];
  mode: "cup" | "playoffs";
  selectedTeam: string;
  season: number;
}) {
  const key = mode === "cup" ? "cupChampion" : "champion";
  const selected = rows
    .filter((r) => !selectedTeam || r.teamId === Number(selectedTeam))
    .slice(0, 6);
  return (
    <section
      aria-label="Comparación visual de probabilidades"
      className="analysis-panel mb-6 p-4 sm:p-6"
    >
      <div className="analysis-heading">
        <div>
          <p className="eyebrow">Del escenario a la probabilidad</p>
          <h3 className="display mt-2 text-2xl font-bold">
            {selectedTeam
              ? "Tu equipo, en perspectiva"
              : "La carrera por el título"}
          </h3>
        </div>
        <p className="max-w-xs text-xs text-subtle">
          {mode === "cup" ? "Campeón NBA Cup" : "Campeón NBA"}, con{" "}
          {selected.length} equipos mostrados. La barra es el resultado
          calculado y la marca, el escenario inicial.
        </p>
      </div>
      <ol className="space-y-5">
        {selected.map((r) => {
          const base = baseline.find((b) => b.teamId === r.teamId),
            delta = base ? (r[key] - base[key]) * 100 : null,
            t = teams.find((t) => t.id === r.teamId);
          return (
            <li key={r.teamId}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 text-sm">
                <Link
                  className="inline-flex min-h-11 items-center font-semibold hover:underline"
                  href={`/nba/${season}/equipo/${r.teamId}`}
                >
                  {t?.name ?? `Equipo ${r.teamId}`}
                </Link>
                <div className="flex gap-3">
                  <strong className="num">{nbaProbability(r[key])}</strong>
                  {delta !== null && (
                    <span className="num text-xs text-subtle">
                      {delta < 0 ? "−" : delta > 0 ? "+" : ""}
                      {nbaFormat(Math.abs(delta), 1)} pp
                    </span>
                  )}
                </div>
              </div>
              <div className="relative">
                <div className="probability-track">
                  <span
                    style={{
                      width: `${100 * Math.max(0, Math.min(1, r[key]))}%`,
                    }}
                  />
                </div>
                {base && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 h-4 w-0.5 bg-on-ink"
                    style={{
                      left: `${100 * Math.max(0, Math.min(1, base[key]))}%`,
                    }}
                  />
                )}
              </div>
              <p className="mt-1 text-xs text-subtle">
                Inicial: {base ? nbaProbability(base[key]) : "No disponible"}
              </p>
            </li>
          );
        })}
      </ol>
      {!selected.length && (
        <p className="py-5 text-sm text-muted">
          No hay estimaciones para el equipo y conferencia seleccionados.
        </p>
      )}
      <p className="mt-5 text-xs text-subtle">
        Escala de 0 a 100%. Las diferencias se expresan en puntos porcentuales
        (pp). Las condiciones pendientes de recalcular aún no están aplicadas.
      </p>
    </section>
  );
}
