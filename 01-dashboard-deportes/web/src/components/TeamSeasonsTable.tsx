import Link from "@/components/Link";
import { es } from "@/lib/es";
import { FigureCell } from "./table-cells";
import { columnMax } from "@/lib/column-max";

export type TeamSeasonRow = {
  season: number;
  label: string;
  href: string;
  current: boolean;
  position: number | null;
  played: number | null;
  points: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
};

const c = es.team.evolution.columns;

export function TeamSeasonsTable({ rows }: { rows: TeamSeasonRow[] }) {
  const columns = [["position", c.position], ["played", c.played], ["points", c.points], ["goalsFor", c.goalsFor], ["goalsAgainst", c.goalsAgainst]] as const;
  const max = Object.fromEntries(columns.map(([k]) => [k, columnMax(rows.map((r) => r[k]))]));
  // The place reads the other way round: first is best.
  const share = (r: TeamSeasonRow, k: (typeof columns)[number][0]) => (k === "position" && r.position !== null ? max.position + 1 - r.position : r[k]);
  return (
    <div className="tabla mt-4 rounded-panel border border-border bg-card">
      <div className="overflow-x-auto">
        <table>
          <caption className="sr-only">{es.team.evolution.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{c.season}</th>
              {columns.map(([k, label]) => <th key={k} scope="col" className="tabla-num">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.season} aria-current={r.current ? "true" : undefined}>
                <th scope="row">
                  <Link href={r.href} className="num inline-flex min-h-11 items-center">{r.label}</Link>
                  {r.current && <span className="sr-only"> {es.team.evolution.currentRow}</span>}
                </th>
                {columns.map(([k]) => (
                  <FigureCell key={k} value={share(r, k)} max={max[k]} warn={k === "goalsAgainst"}>{r[k] ?? es.team.unavailable}</FigureCell>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
