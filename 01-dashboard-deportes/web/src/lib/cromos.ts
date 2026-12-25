import type { Aggregate, Metric, PlayerData } from "./player-analytics";

export const CROMO_LISTS = [["goals", "Goles", "gol", "goles"], ["assists", "Asistencias", "asistencia", "asistencias"], ["dribbles", "Regates", "regate", "regates"], ["saves", "Paradas", "parada", "paradas"]] as const satisfies readonly (readonly [Metric, string, string, string])[];
export type CromoMetric = (typeof CROMO_LISTS)[number][0];
export type Cromo = { id: number; name: string; club: string; clubId: number | null; number: number | null; value: number; minutes: number };

/** The first ones in a statistic; with the same figure, whoever needed fewer minutes. */
export const leaders = (rows: Aggregate[], metric: Metric, limit: number) => rows
  .filter((r) => (r.totals[metric] ?? 0) > 0)
  .sort((a, b) => b.totals[metric]! - a.totals[metric]! || a.minutes - b.minutes)
  .slice(0, limit);

/** The best players of the season in one figure. */
export function cromosOf(rows: Aggregate[], teams: PlayerData["teams"], numbers: Map<number, number>, metric: Metric, limit = 16): Cromo[] {
  const clubs = new Map(teams.map((t) => [t.id, t]));
  return leaders(rows, metric, limit).map((r) => {
    const club = clubs.get(r.player.teamIds[0] ?? r.teamIds[0]);
    return { id: r.player.id, name: r.player.name, club: club?.name ?? "Sin equipo", clubId: club?.localId ?? null, number: numbers.get(r.player.id) ?? null, value: r.totals[metric]!, minutes: r.minutes };
  });
}
