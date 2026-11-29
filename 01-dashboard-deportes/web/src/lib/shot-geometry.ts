// Geometría del tiro: convierte las coordenadas del proveedor a metros sobre un campo real.
// x a lo ancho 0–68 (crece a la derecha del tirador), d distancia a la línea de gol, z altura.
export type Point3 = { x: number; d: number; z: number };
export type Trajectory = "raso" | "media-altura" | "arriba" | "sobre-larguero" | "fuera-lado" | "parado";
export type ShotPath = { start: Point3; end: Point3 | null; trajectory: Trajectory | null };

export const GOAL_HALF_WIDTH = 3.66;
export const CROSSBAR = 2.44;

const PITCH_WIDTH = 68;
const CENTER_X = PITCH_WIDTH / 2;

export function shotStart(pos: { x: number; y: number }): Point3 {
  return { x: (pos.y / 100) * PITCH_WIDTH, d: (pos.x * 11) / 11.5, z: 0 };
}

export function goalCrossing(gm: { y: number; z: number }): Point3 {
  return {
    x: CENTER_X - ((gm.y - 50) / 4.8) * GOAL_HALF_WIDTH,
    d: 0,
    z: Math.max(0.1, (gm.z / 38) * CROSSBAR),
  };
}

export function blockPoint(block: { x: number; y: number }): Point3 {
  return { x: (block.y / 100) * PITCH_WIDTH, d: (block.x * 11) / 11.5, z: 0.3 };
}

function classify(end: Point3, blocked: boolean): Trajectory {
  if (blocked) return "parado";
  if (Math.abs(end.x - CENTER_X) > GOAL_HALF_WIDTH) return "fuera-lado";
  if (end.z > CROSSBAR) return "sobre-larguero";
  if (end.z < 0.5) return "raso";
  if (end.z < 1.6) return "media-altura";
  return "arriba";
}

export function shotPath(s: {
  outcome: string;
  x: number;
  y: number;
  gm: { y: number; z: number } | null;
  block: { x: number; y: number } | null;
}): ShotPath {
  const start = shotStart(s);
  const stopsAtBlock = s.outcome === "save" || s.outcome === "block" || s.outcome === "blocked-off-line";
  if (stopsAtBlock && s.block) {
    const end = blockPoint(s.block);
    return { start, end, trajectory: classify(end, true) };
  }
  if (s.gm) {
    const end = goalCrossing(s.gm);
    return { start, end, trajectory: classify(end, false) };
  }
  return { start, end: null, trajectory: null };
}

export function distanceMetres(p: Point3): number {
  return Math.hypot(p.x - CENTER_X, p.d);
}
