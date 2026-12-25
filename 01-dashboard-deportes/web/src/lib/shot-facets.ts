import type { FootballShot } from "./football-events";
import { distanceMetres, shotPath } from "./shot-geometry";
import { PLAY_GROUPS } from "./shot-lens";

/** What the shots of somebody can be split by. */
export type Facet = "body" | "play" | "zone";
export type Chosen = Partial<Record<Facet, string>>;
const LABELS: Record<Facet, readonly (readonly [value: string, label: string])[]> = {
  body: [["right-foot", "Con la derecha"], ["left-foot", "Con la izquierda"], ["head", "De cabeza"], ["other", "Con otra parte"]],
  play: [["open", "En jugada"], ["counter", "Al contraataque"], ["corner", "De córner"], ["set", "A balón parado"], ["free", "De falta directa"], ["penalty", "De penalti"]],
  zone: [["close", "Área pequeña"], ["box", "Dentro del área"], ["far", "Fuera del área"]],
};

const kindOf = (shot: FootballShot, facet: Facet): string => {
  if (facet === "body") return LABELS.body.some(([value]) => value === shot.body) ? shot.body! : "other";
  if (facet === "play") return Object.entries(PLAY_GROUPS).find(([, plays]) => (plays as readonly string[]).includes(shot.situation ?? ""))?.[0] ?? "open";
  const { x, d } = shotPath(shot).start, wide = Math.abs(x - 34);
  return d <= 5.5 && wide <= 9.16 ? "close" : d <= 16.5 && wide <= 20.16 ? "box" : "far";
};
/** Whether the shot is one of the chosen ones; `except` leaves out the list that is being counted. */
export const keepsShot = (shot: FootballShot, chosen: Chosen, except?: Facet) =>
  (Object.keys(LABELS) as Facet[]).every((facet) => facet === except || !chosen[facet] || kindOf(shot, facet) === chosen[facet]);

export type FacetRow = { value: string; label: string; shots: number; goals: number };
/** Every kind there is among the shots, with what is left of it after choosing in the other lists. */
export function facetRows(shots: readonly FootballShot[], chosen: Chosen, facet: Facet): FacetRow[] {
  return LABELS[facet].flatMap(([value, label]) => {
    const all = shots.filter((s) => kindOf(s, facet) === value), left = all.filter((s) => keepsShot(s, chosen, facet));
    return all.length ? [{ value, label, shots: left.length, goals: left.filter((s) => s.outcome === "goal").length }] : [];
  });
}

/** Goals against what the chances were worth, and how many shots each one takes. */
export function finishing(shots: readonly FootballShot[]) {
  const known = shots.flatMap((s) => s.xg ?? []), goals = shots.filter((s) => s.outcome === "goal").length;
  return {
    shots: shots.length, goals, xg: known.length ? known.reduce((sum, v) => sum + v, 0) : null, perGoal: goals ? shots.length / goals : null,
    metres: shots.length ? shots.reduce((sum, s) => sum + distanceMetres(shotPath(s).start), 0) / shots.length : null,
  };
}
