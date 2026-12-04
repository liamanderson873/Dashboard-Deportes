import model from "./football-xg-model.json";
import type { FootballShot } from "./football-events";

export type FootballXgSource = "provider" | "model";
export const xgSourceLabel = (source: FootballXgSource) =>
  source === "model" ? "Probabilidad de gol · nuestro modelo" : "xG · proveedor";

/** Mirrors football.features.normalize_shots and the fitted sklearn pipeline.
 * Nearest-goal geometry is intentionally identical to training, not shotPath's
 * attack-direction reconstruction. The observed outcome never enters scoring.
 */
export function modelShotXg(shot: FootballShot): number | null {
  if (shot.ownGoal || shot.situation === "shootout" ||
      !["goal", "save", "miss", "block", "post"].includes(shot.outcome) ||
      typeof shot.home !== "boolean" ||
      !Number.isFinite(shot.x) || !Number.isFinite(shot.y) ||
      shot.x < 0 || shot.x > 100 || shot.y < 0 || shot.y > 100) return null;
  const longitudinal = Math.min(shot.x, 100 - shot.x) * 1.05;
  const lateral = Math.abs(shot.y - 50) * 0.68;
  const minute = /^\d+(?:\+\d+)?$/.test(shot.minute) ? Number(shot.minute.split("+")[0]) : null;
  const features = [
    Math.hypot(longitudinal, lateral),
    Math.atan2(7.32 * longitudinal, longitudinal ** 2 + lateral ** 2 - (7.32 / 2) ** 2),
    lateral, minute, Number(shot.home),
  ];
  let score = model.intercept;
  features.forEach((value, i) => {
    score += (((value ?? model.medians[i]) - model.means[i]) / model.scales[i]) * model.coefficients[i];
  });
  let offset = features.length;
  [shot.body || "unknown", shot.situation || "unknown"].forEach((value, i) => {
    const category = model.categories[i].indexOf(value);
    if (category >= 0) score += model.coefficients[offset + category];
    offset += model.categories[i].length;
  });
  return score >= 0 ? 1 / (1 + Math.exp(-score)) : Math.exp(score) / (1 + Math.exp(score));
}

export const shotXg = (shot: FootballShot, source: FootballXgSource) =>
  source === "model" ? modelShotXg(shot) : shot.xg;

export const xgPercent = (value: number | null) => value === null ? "No disponible" :
  `${(value * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
