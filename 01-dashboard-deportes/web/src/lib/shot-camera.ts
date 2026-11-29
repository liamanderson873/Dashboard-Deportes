// Cámara de la repetición: modelo estenopeico colocada detrás del tirador, mirando a la portería.
// Los vectores van en el orden (x, d, z), igual que Point3.
import type { Point3 } from "./shot-geometry";

export type Camera = { project(p: Point3): [number, number] | null };

type Vec = [number, number, number];

const CENTER_X = 34;
const RETREAT = 10; // metros que la cámara retrocede detrás del tirador
const CAMERA_HEIGHT = 3.6;
const MIN_DEPTH = 0.1;

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: Vec): Vec => {
  const n = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / n, a[1] / n, a[2] / n];
};

export function shooterCamera(start: Point3, width: number, height: number): Camera {
  const sx = start.x;
  const sd = start.d;
  const dl = Math.max(1, Math.hypot(sx - CENTER_X, sd));
  const cam: Vec = [sx + ((sx - CENTER_X) / dl) * RETREAT, sd + (sd / dl) * RETREAT, CAMERA_HEIGHT];
  const target: Vec = [(sx + CENTER_X) / 2, sd * 0.42, 0.7];
  const f = normalize(sub(target, cam));
  const r = normalize(cross([0, 0, 1], f));
  const u = cross(f, r);
  const focal = (Math.min(900, Math.max(420, 9000 / (sd + 16))) * width) / 960;

  return {
    project(p) {
      const v = sub([p.x, p.d, p.z], cam);
      const depth = dot(v, f);
      if (depth <= MIN_DEPTH) return null;
      return [width / 2 + (focal * dot(v, r)) / depth, height * 0.55 - (focal * dot(v, u)) / depth];
    },
  };
}

// Parábola en z entre start y end (t en [0,1]); el pico a mitad de vuelo es max(z) + 0.4 * distancia / 20.
export function ballArc(start: Point3, end: Point3, t: number): Point3 {
  const dist = Math.hypot(end.x - start.x, end.d - start.d);
  const peak = Math.max(start.z, end.z) + (0.4 * dist) / 20;
  const lift = 4 * (peak - (start.z + end.z) / 2) * t * (1 - t);
  return {
    x: start.x + (end.x - start.x) * t,
    d: start.d + (end.d - start.d) * t,
    z: start.z + (end.z - start.z) * t + lift,
  };
}
