"use client";
import { useState } from "react";
import { teamStat, teamXgLabel, type MatchPeriod } from "@/lib/football-events";
import { fmt } from "@/lib/players-es";
import { clubStripeVars } from "@/lib/club-colors";
const metrics = [
  ["ball_possession", "Posesión", "%"],
  ["total_shots", "Tiros", ""],
  ["shots_on_target", "A puerta", ""],
  ["xg", "Goles esperados (xG)", ""],
  ["passes", "Pases intentados", ""],
  ["accurate_passes", "Pases completados", ""],
  ["pass_accuracy_pct", "Precisión de pases", "%"],
  ["corner_kicks", "Córners", ""],
  ["fouls", "Faltas", ""],
] as const;
export function FootballMatchStats({
  stats,
  home,
  away,
  colors,
}: {
  stats: Record<string, unknown>;
  home: string;
  away: string;
  /** Club colours of each side (null when unknown); they fill the bars. */
  colors: { home: string | null; away: string | null };
}) {
  const [period, setPeriod] = useState<MatchPeriod>("all");
  return (
    <section id="ficha-comparativa" className="mb-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-2xl font-bold">Comparativa de equipos</h2>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          Tramo del partido
          <select
            className="min-h-11 rounded-control border border-border-strong bg-card px-3"
            value={period}
            onChange={(e) => setPeriod(e.target.value as MatchPeriod)}
          >
            <option value="all">Partido completo</option>
            <option value="first_half">Primera parte</option>
            <option value="second_half">Segunda parte</option>
          </select>
        </label>
      </div>
      <div className="rounded-panel border border-border bg-card p-4 sm:p-6">
        <div className="mb-5 flex justify-between gap-5 text-sm font-bold">
          <span>{home}</span>
          <span className="text-right">{away}</span>
        </div>
        <div role="list" aria-label="Estadísticas comparadas" className="space-y-5">
          {metrics.map(([key, label, suffix]) => {
            const h = teamStat(stats, period, "home", key),
              a = teamStat(stats, period, "away", key),
              sum = (h ?? 0) + (a ?? 0);
            return (
              <div key={key} role="listitem">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                  <span className="num font-semibold">
                    {fmt(h, key === "xg" ? 2 : suffix ? 1 : 0)}
                    {h !== null ? suffix : ""}
                  </span>
                  <span className="text-center text-muted">{label}</span>
                  <span className="num text-right font-semibold">
                    {fmt(a, key === "xg" ? 2 : suffix ? 1 : 0)}
                    {a !== null ? suffix : ""}
                  </span>
                </div>
                {h !== null && a !== null && sum > 0 && (
                  <div
                    aria-hidden="true"
                    className="mt-2 flex h-1.5 gap-1 overflow-hidden rounded-full"
                  >
                    <span
                      className="club-bar"
                      style={{
                        ...clubStripeVars(colors.home),
                        width: `${(100 * h) / sum}%`,
                      }}
                    />
                    <span
                      className="club-bar"
                      style={{
                        ...clubStripeVars(colors.away),
                        width: `${(100 * a) / sum}%`,
                      }}
                    />
                  </div>
                )}
                {key === "xg" && (
                  <p className="mt-1 text-center text-xs text-subtle">
                    Local: {teamXgLabel(stats, period, "home")}. Visitante:{" "}
                    {teamXgLabel(stats, period, "away")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-5 text-xs text-subtle">
          — indica dato no disponible. Cada mitad se consulta por separado;
          puede tener cobertura distinta del partido completo. xG expresa la
          calidad de las ocasiones, no goles asegurados.
        </p>
      </div>
    </section>
  );
}
