/* Where every shirt of a squad goes in each of the ways of laying it out. All of them are centres, in pixels. */
export const ROOM_STATS = {
  minutes: "Minutos", goals: "Goles", assists: "Asistencias", shots: "Tiros", keyPasses: "Pases clave", recoveries: "Recuperaciones", tackles: "Entradas", duelsWon: "Duelos ganados", saves: "Paradas",
} as const;
export type RoomStat = keyof typeof ROOM_STATS;
export type RoomPlayer = {
  id: number; name: string; number: number | null; position: string | null;
  /** In years, with decimals. */
  age: number | null;
  country: string | null; minutes: number; matches: number;
  stats: Partial<Record<Exclude<RoomStat, "minutes">, number | null>>;
};
export type Spot = { x: number; y: number; scale: number };
export type Rail = { label: string; x: number; y: number; to: number };

const LINES = [["G", "Porteros"], ["D", "Defensas"], ["M", "Centrocampistas"], ["F", "Delanteros"]] as const;
const BENCH = 0.7, LABEL = 32;
export const valueOf = (p: RoomPlayer, stat: RoomStat) => (stat === "minutes" ? p.minutes : (p.stats[stat] ?? 0));
/** What a shirt with its name takes. */
export const box = (width: number) => (width < 560 ? { w: 66, h: 82 } : { w: 84, h: 98 });
const byMinutes = (a: RoomPlayer, b: RoomPlayer) => b.minutes - a.minutes || a.name.localeCompare(b.name, "es");

/** Hung by position, whoever plays most first. Two short lines share a rail when both fit. */
export function hang(players: readonly RoomPlayer[], width: number): { height: number; spots: Map<number, Spot>; rails: Rail[] } {
  const { w: loose, h } = box(width), spots = new Map<number, Spot>(), rails: Rail[] = [];
  const known = new Set<string | null>(LINES.map(([key]) => key));
  const lines = [...LINES.map(([key, label]) => ({ label, list: players.filter((p) => p.position === key) })), { label: "Sin posición", list: players.filter((p) => !known.has(p.position)) }].filter((l) => l.list.length);
  // A line that nearly fits is squeezed a little rather than leaving one shirt alone below.
  const tight = Math.min(loose, width / Math.max(...lines.map((l) => l.list.length))), w = tight >= loose * 0.88 ? tight : loose, most = Math.max(1, Math.floor(width / w + 1e-6));
  let y = 0, used = most + 1, rows = 0;
  for (const { label, list } of lines) {
    const cols = Math.min(most, list.length), shares = used + 1 + cols <= most && rows === 1 && list.length <= cols;
    if (!shares) { y += rows * h + (rails.length ? 10 : 0); used = 0; rows = Math.ceil(list.length / most); y += LABEL; }
    const from = shares ? used + 1 : 0;
    rails.push({ label, x: from * w, y: y - LABEL, to: shares || rows === 1 ? (from + cols) * w : most * w });
    list.toSorted(byMinutes).forEach((p, i) => spots.set(p.id, { x: (from + (i % most) + 0.5) * w, y: y + (Math.floor(i / most) + 0.5) * h, scale: 1 }));
    used = from + cols;
  }
  return { height: y + rows * h, spots, rails };
}

/** The first ones by a statistic, each on top of its bar, and everybody else on the bench. */
export function rank(players: readonly RoomPlayer[], stat: RoomStat, width: number) {
  const { w, h } = box(width), tall = width < 560 ? 150 : 200, all = players.toSorted((a, b) => valueOf(b, stat) - valueOf(a, stat) || byMinutes(a, b));
  const first = all.filter((p) => valueOf(p, stat) > 0).slice(0, Math.floor(width / w)), rest = all.slice(first.length), top = first.length ? valueOf(first[0], stat) : 1, floor = h + tall;
  const spots = new Map<number, Spot>(), step = Math.min(w * 1.35, width / Math.max(1, first.length));
  const bars = first.map((p, i) => {
    const value = valueOf(p, stat), x = (i + 0.5) * step, high = 34 + (tall - 34) * (value / top);
    spots.set(p.id, { x, y: floor - high - h / 2, scale: 1 });
    return { id: p.id, x, y: floor - high, height: high, width: Math.min(step - 8, w * 0.72), value };
  });
  const small = w * BENCH, most = Math.floor(width / small), bench = rest.length && first.length ? floor + 18 + LABEL : floor - tall - h;
  rest.forEach((p, i) => spots.set(p.id, { x: ((i % most) + 0.5) * small, y: bench + (Math.floor(i / most) + 0.5) * h * BENCH, scale: BENCH }));
  return { height: rest.length ? bench + Math.ceil(rest.length / most) * h * BENCH : floor, spots, bars, bench: rest.length && first.length ? bench - LABEL : null, floor };
}

/** By age and minutes, and apart those without either. Shirts that would cover each other move apart and `dots` keeps the true place. */
export function plot(players: readonly RoomPlayer[], width: number) {
  const { w, h } = box(width), small = width < 560, scale = small ? 0.62 : 0.8, bw = w * scale, bh = h * scale;
  const known = players.filter((p) => p.age !== null && p.minutes > 0), lost = players.filter((p) => !known.includes(p)).toSorted(byMinutes);
  const ages = known.map((p) => p.age!), from = Math.floor(Math.min(...ages, 20)) - 0.5, to = Math.ceil(Math.max(...ages, 30)) + 0.5, most = Math.max(90, ...players.map((p) => p.minutes));
  const left = small ? 0 : 46, floor = small ? 560 : 500, x = (age: number) => left + bw / 2 + ((age - from) / (to - from)) * (width - left - bw), y = (minutes: number) => floor - bh / 2 - (minutes / most) * (floor - bh);
  const dots = new Map(known.map((p) => [p.id, { x: x(p.age!), y: y(p.minutes) }]));
  const list = known.map((p) => ({ id: p.id, ...dots.get(p.id)! }));
  const inside = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
  for (let turn = 0; turn < 600; turn++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, wide = bw - Math.abs(dx), high = bh - Math.abs(dy);
      if (wide <= 0.01 || high <= 0.01) continue;
      moved = true;
      // Whichever way is shorter.
      if (wide / bw <= high / bh) { const push = (wide / 2 + 0.3) * (dx < 0 || (dx === 0 && a.id > b.id) ? -1 : 1); a.x -= push; b.x += push; }
      else { const push = (high / 2 + 0.3) * (dy < 0 ? -1 : 1); a.y -= push; b.y += push; }
      for (const one of [a, b]) { one.x = inside(one.x, left + bw / 2, width - bw / 2); one.y = inside(one.y, bh / 2, floor - bh / 2); }
    }
    if (!moved) break;
  }
  const spots = new Map<number, Spot>(list.map((s) => [s.id, { x: s.x, y: s.y, scale }]));
  const waiting = floor + LABEL + 26, line = Math.floor(width / bw);
  lost.forEach((p, i) => spots.set(p.id, { x: ((i % line) + 0.5) * bw, y: waiting + (Math.floor(i / line) + 0.5) * bh, scale }));
  // Years as close together as their labels allow.
  const years = [1, 2, 4, 5].find((n) => x(from + n) - x(from) > (small ? 34 : 64)) ?? 10;
  const every = most > 1200 ? 500 : most > 500 ? 250 : 90;
  return {
    height: lost.length ? waiting + Math.ceil(lost.length / line) * bh : floor + 30, floor, left, spots, dots, waiting: lost.length ? waiting - 24 : null,
    ages: Array.from({ length: Math.ceil(to) - Math.ceil(from) }, (_, i) => Math.ceil(from) + i).filter((v) => v % years === 0).map((value) => ({ value, x: x(value) })),
    minutes: Array.from({ length: Math.floor(most / every) + 1 }, (_, i) => i * every).map((value) => ({ value, y: y(value) })),
  };
}
