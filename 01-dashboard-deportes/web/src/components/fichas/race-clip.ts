import { trackIn } from "@/lib/spiral";
import { drawRace, pointsAt, type Runner } from "./spiral-draw";

export const SHAPES = { vertical: [1080, 1920], cuadrado: [1080, 1080], horizontal: [1920, 1080] } as const;
export type Shape = keyof typeof SHAPES;
export type ClipRace = {
  league: string; word: string; season: string; colour: string;
  runners: Runner[]; crests: Map<number, HTMLImageElement>;
  /** Points that fill the track. */
  goal: number;
  lanes: number; turns: number;
  /** Place in the table of the first of these runners. */
  from: number;
};
/** Seconds before the start and, at the end, with the result still. */
const ENTRY = 0.7, END = 2.2;
const ease = (v: number) => { const x = Math.min(1, Math.max(0, v)); return 1 - (1 - x) ** 3; };

/** Draws one frame. All of it depends only on `at`, in seconds, so the clip comes out the same every time. */
export function paintClip(g: CanvasRenderingContext2D, race: ClipRace, turf: HTMLImageElement, { shape, seconds, at, font }: { shape: Shape; seconds: number; at: number; font: string }) {
  const [W, H] = SHAPES[shape], tall = shape === "vertical", wide = shape === "horizontal", { runners, crests, goal } = race;
  const last = Math.max(...runners.map((r) => r.points.length)) - 1;
  const raceAt = (s: number) => Math.min(last, Math.max(0, (s - ENTRY) / (seconds - ENTRY - END)) * last), time = raceAt(at), end = ease((at - (seconds - END) - 0.15) / 0.6);
  const orderAt = (when: number) => new Map(runners.map((r, i) => ({ id: r.id, i, p: pointsAt(r, when) })).sort((a, b) => b.p - a.p || a.i - b.i).map((r, place) => [r.id, place]));

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  const cover = Math.max(W / turf.width, H / turf.height), bands = tall ? 11 : 7;
  g.drawImage(turf, 0, 0, turf.width * cover, turf.height * cover);
  for (let i = 0; i < bands; i++) {
    g.fillStyle = i % 2 ? "#08210fa8" : "#08210fc4";
    g.fillRect(0, (i * H) / bands, W, H / bands + 1);
  }
  g.fillStyle = race.colour;
  g.fillRect(0, 0, 14, H);
  g.fillRect(W - 14, 0, 14, H);

  // The name of the league, painted on the grass.
  g.save();
  g.textAlign = tall ? "center" : "left";
  g.textBaseline = "alphabetic";
  g.lineJoin = "round";
  let size = tall ? 190 : wide ? 118 : 104;
  g.font = `italic 900 ${size}px ${font}`;
  size *= Math.min(1, (tall ? W - 130 : wide ? 760 : 620) / g.measureText(race.word).width);
  g.font = `italic 900 ${size}px ${font}`;
  const x = tall ? W / 2 : 56, y = tall ? 224 : wide ? 128 : 118;
  g.globalAlpha = ease(at / ENTRY);
  g.lineWidth = size * 0.14;
  g.strokeStyle = race.colour;
  g.strokeText(race.word, x, y);
  g.fillStyle = "#eef0e6";
  g.fillText(race.word, x, y);
  g.font = `500 ${tall ? 38 : 28}px ${font}`;
  g.fillStyle = "#e3eae5";
  if (tall) g.fillText(`La carrera de la temporada ${race.season}`, W / 2, 292);
  else { g.textAlign = "right"; g.fillText(`Temporada ${race.season}`, W - 50, wide ? 108 : 98); }
  g.restore();

  // The race
  const S = tall ? 900 : wide ? 860 : 590, cx = tall ? W / 2 : wide ? 500 : 336, cy = tall ? 800 : wide ? 610 : 590;
  const place = trackIn(S - 44, S * 0.118, race.lanes, race.turns, S < 700 ? 16 : 26);
  g.fillStyle = "#07100ba6";
  g.beginPath();
  g.arc(cx, cy, S / 2 + 14, 0, 7);
  g.fill();
  g.save();
  g.translate(cx + place.x, cy + place.y);
  g.textAlign = "center";
  g.fillStyle = "#ffd35a";
  g.font = `italic 800 ${S * 0.118}px ${font}`;
  g.fillText(String(Math.round(time)), 0, S * 0.022);
  g.fillStyle = "#dbe2dd";
  g.font = `500 ${S * 0.03}px ${font}`;
  g.fillText(Math.round(time) === 1 ? "partido" : "partidos", 0, S * 0.064);
  drawRace(g, { track: place.track, runners, time, goal, crests, font });
  g.restore();

  // The table. Overtakes are smooth because each row sits at the mean of its last places.
  const orders = Array.from({ length: 9 }, (_, k) => orderAt(raceAt(at - k * 0.045)));
  const row = tall ? 55 : wide ? 82 : 78, left = tall ? 70 : wide ? 1010 : 668, width = tall ? W - 140 : W - left - 50, top = tall ? 1290 : wide ? 190 : 200;
  g.textBaseline = "middle";
  for (const r of [...runners].reverse()) {
    const spot = orders.reduce((sum, o) => sum + o.get(r.id)!, 0) / orders.length, py = top + spot * row, h = row - 8, points = pointsAt(r, time), mark = crests.get(r.id);
    g.fillStyle = "#0c1811";
    g.fillRect(left, py, width, h);
    g.fillStyle = `${r.colour}8c`;
    g.fillRect(left, py, Math.max(6, width * (points / goal)), h);
    if (mark) {
      const m = h * 0.74, mx = left + h * 0.72, my = py + h / 2;
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(mx, my, h * 0.47, 0, 7);
      g.fill();
      g.drawImage(mark, mx - m / 2, my - m / 2, m, m);
    }
    g.textAlign = "left";
    g.fillStyle = "#fff";
    g.font = `650 ${h * 0.56}px ${font}`;
    g.fillText(r.short, left + h * 1.5, py + h / 2 + 2, width - h * 3.6);
    g.textAlign = "right";
    g.font = `italic 800 ${h * 0.74}px ${font}`;
    g.fillStyle = "#ffd35a";
    g.fillText(String(Math.round(points)), left + width - 18, py + h / 2 + 2);
  }
  g.textBaseline = "alphabetic";

  // The end: who comes first of these.
  if (end > 0) {
    const first = orderAt(last), lead = runners.find((r) => first.get(r.id) === 0)!, h = tall ? 150 : 118, py = tall ? 1110 : H - 40 - h, w = tall ? W : wide ? 960 : 650;
    g.save();
    g.translate((end - 1) * w, 0);
    g.fillStyle = "#fff";
    g.beginPath();
    g.moveTo(0, py);
    g.lineTo(w - 60, py);
    g.lineTo(w - 60 - h * 0.24, py + h);
    g.lineTo(0, py + h);
    g.fill();
    g.fillStyle = lead.colour;
    g.fillRect(0, py, 22, h);
    const m = h * 0.76, mark = crests.get(lead.id);
    if (mark) g.drawImage(mark, 52, py + (h - m) / 2, m, m);
    g.fillStyle = "#121813";
    g.textAlign = "left";
    g.font = `italic 800 ${h * 0.46}px ${font}`;
    g.fillText(`${lead.short}, ${race.from === 1 ? "líder" : `${race.from}.º`} con ${lead.points.at(-1)}`, 82 + m, py + h * 0.66, w - 190 - m);
    g.restore();
  }
  g.textAlign = tall ? "center" : "right";
  g.fillStyle = "#fff";
  g.font = `italic 800 ${tall ? 40 : 30}px ${font}`;
  g.fillText("Marcador", tall ? W / 2 : W - 50, H - (tall ? 24 : 18));
}

/** The best format this browser can record: MP4 opens everywhere, WebM is the way out. */
export const clipFormat = () =>
  typeof MediaRecorder === "undefined" ? undefined : ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((kind) => MediaRecorder.isTypeSupported(kind));
