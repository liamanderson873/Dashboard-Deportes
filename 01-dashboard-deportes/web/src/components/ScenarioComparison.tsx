import Link from "@/components/Link";
import type { NbaTeam } from "@/lib/nba";
import { nbaFormat, nbaProbability } from "@/lib/nba";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { NbaTeamLogo } from "./TeamCrest";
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
  const longest = Math.max(0.01, ...selected.flatMap((r) => [r[key], baseline.find((b) => b.teamId === r.teamId)?.[key] ?? 0]));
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
      <ol className="title-race">
        {selected.map((r) => {
          const base = baseline.find((b) => b.teamId === r.teamId),
            delta = base ? (r[key] - base[key]) * 100 : null,
            t = teams.find((t) => t.id === r.teamId);
          return (
            <li key={r.teamId} style={vars({ "--v": r[key] / longest, "--from": (base?.[key] ?? 0) / longest, "--line": clubColor("nba", { id: r.teamId }) ?? "#c8551b" })}>
              <NbaTeamLogo id={r.teamId} abbreviation={t?.abbreviation} size={44} />
              <Link href={`/nba/${season}/equipo/${r.teamId}`}>{t?.name ?? `Equipo ${r.teamId}`}</Link>
              <span className="title-race-bar" aria-hidden="true"><i />{base && <u />}</span>
              <strong className="num">{nbaProbability(r[key])}</strong>
              <small>
                {delta !== null && <b className="num">{`${delta < 0 ? "−" : delta > 0 ? "+" : ""}${nbaFormat(Math.abs(delta), 1)} pp`}</b>} Inicial: {base ? nbaProbability(base[key]) : "No disponible"}
              </small>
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
        La barra más larga es la probabilidad más alta. Las diferencias se expresan en puntos porcentuales
        (pp). Las condiciones pendientes de recalcular aún no están aplicadas.
      </p>
    </section>
  );
}
