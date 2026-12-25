/**
 * Every shot of a season in one small binary answer:
 * Uint32 count, Uint32 hits, then Int16 pairs (metres × 100) with the hits first,
 * then one Int16 pair per hit (metres × 1000) where it crossed the goal line.
 */
export type CloudShot = {
  /** Metres from the centre, positive to the right when facing the goal. */
  x: number;
  /** Metres to the goal line (football) or to the hoop (NBA). */
  d: number;
  hit: boolean;
  mouth?: { x: number; z: number } | null;
};
export type ShotCloud = { count: number; hits: number; xy: Int16Array; mouth: Int16Array };

const HEADER = 8;

export function encodeCloud(shots: CloudShot[]): ArrayBuffer {
  const hits = shots.filter((s) => s.hit);
  const ordered = [...hits, ...shots.filter((s) => !s.hit)];
  const buffer = new ArrayBuffer(HEADER + ordered.length * 4 + hits.length * 4);
  const head = new Uint32Array(buffer, 0, 2);
  head[0] = ordered.length;
  head[1] = hits.length;
  const xy = new Int16Array(buffer, HEADER, ordered.length * 2);
  ordered.forEach((s, i) => {
    xy[i * 2] = Math.round(s.x * 100);
    xy[i * 2 + 1] = Math.round(s.d * 100);
  });
  const mouth = new Int16Array(buffer, HEADER + ordered.length * 4, hits.length * 2);
  hits.forEach((s, i) => {
    mouth[i * 2] = s.mouth ? Math.round(s.mouth.x * 1000) : 0;
    mouth[i * 2 + 1] = s.mouth ? Math.round(s.mouth.z * 1000) : -1;
  });
  return buffer;
}

export function decodeCloud(buffer: ArrayBuffer): ShotCloud {
  const empty = { count: 0, hits: 0, xy: new Int16Array(), mouth: new Int16Array() };
  if (buffer.byteLength < HEADER) return empty;
  const [count, hits] = new Uint32Array(buffer, 0, 2);
  if (hits > count || buffer.byteLength !== HEADER + count * 4 + hits * 4) return empty;
  return {
    count,
    hits,
    xy: new Int16Array(buffer, HEADER, count * 2),
    mouth: new Int16Array(buffer, HEADER + count * 4, hits * 2),
  };
}

/** Provider percentages to metres. Penalties come at x = 11.5, so that is 11 metres. */
export const footballPoint = (x: number, y: number) => ({
  x: (y / 100) * 68 - 34,
  d: (x * 11) / 11.5,
});

const round = (v: number) => Math.round(v * 1e6) / 1e6;
/** Provider goal-mouth units: 45.2 to 54.8 between posts, 38 at the crossbar. */
export const goalMouth = (y: number, z: number) => ({
  x: round(((50 - y) / 4.8) * 3.66),
  z: round(Math.max(0.1, (z / 38) * 2.44)),
});
