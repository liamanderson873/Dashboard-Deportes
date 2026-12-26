import { dice } from "./dots";
import type { Places } from "./places";

const FEET = 0.3048, BASELINE = -1.6;
type Spot = [x: number, up: number, d: number];

/** Half an NBA court to scale, seen from the stands. Drawn with lines, so it is sharp on any screen. */
export function paintCourt(g: CanvasRenderingContext2D, court: Places["court"], width: number, height: number) {
  const random = dice(5);
  const trace = (spots: Spot[]) => {
    g.beginPath();
    for (const spot of spots) { const [x, y] = court(...spot); g.lineTo(x, y); }
  };
  const fill = (spots: Spot[], colour: string) => { trace(spots); g.fillStyle = colour; g.fill(); };
  const floor = (x1: number, d1: number, x2: number, d2: number, colour: string) => fill([[x1, 0, d1], [x2, 0, d1], [x2, 0, d2], [x1, 0, d2]], colour);
  /** Lines get wider towards the reader, so each stretch has its own width. */
  const line = (spots: Spot[], metres: number, colour: string) => {
    g.strokeStyle = colour;
    g.lineCap = "round";
    for (let i = 1; i < spots.length; i++) {
      trace([spots[i - 1], spots[i]]);
      g.lineWidth = metres * court(...spots[i])[2];
      g.stroke();
    }
  };
  const ring = (x: number, up: number, d: number, radius: number, from = 0, to = Math.PI * 2): Spot[] =>
    Array.from({ length: 73 }, (_, i) => { const a = from + ((to - from) * i) / 72; return [x + radius * Math.cos(a), up, d + radius * Math.sin(a)]; });

  const hall = g.createLinearGradient(0, 0, 0, height);
  hall.addColorStop(0, "#0d0806");
  hall.addColorStop(1, "#23110a");
  g.fillStyle = hall;
  g.fillRect(0, 0, width, height);
  const side = 25 * FEET, half = 41.75 * FEET, end = 19;
  floor(-17, -7, 17, end, "#4b2213");

  // Boards of maple, each with its own tone, laid with staggered ends.
  const BOARD = 0.127;
  for (let x = -side; x < side - 0.001; x += BOARD) {
    for (let d = BASELINE - random() * 2; d < end;) {
      const long = 1.2 + random() * 2.4, tone = random() * 24 - 12, warm = random() * 8;
      if (d + long > BASELINE) floor(x, Math.max(BASELINE, d), Math.min(side, x + BOARD * 1.06), Math.min(end, d + long + 0.02), `rgb(${208 + tone},${166 + tone - warm},${108 + tone - warm * 2})`);
      d += long;
    }
  }
  floor(-8 * FEET, BASELINE, 8 * FEET, 13.75 * FEET, "#a04a26e6");

  // The light of the arena on the varnish.
  const [lx, ly, metre] = court(0, 0, 3.5), shine = g.createRadialGradient(lx, ly, 0, lx, ly, metre * 9.5);
  shine.addColorStop(0, "#fff3d62e");
  shine.addColorStop(0.55, "#0000");
  shine.addColorStop(1, "#1a0b0499");
  g.save();
  trace([[-17, 0, -7], [17, 0, -7], [17, 0, end], [-17, 0, end]]);
  g.clip();
  g.fillStyle = shine;
  g.fillRect(0, 0, width, height);
  g.restore();

  const LINE = 0.0508, WHITE = "#f7f1e6", corner = Math.asin(8.95 / 23.75);
  line([[-side, 0, end], [-side, 0, BASELINE], [side, 0, BASELINE], [side, 0, end]], LINE * 1.6, WHITE);
  line([[-8 * FEET, 0, BASELINE], [-8 * FEET, 0, 13.75 * FEET], [8 * FEET, 0, 13.75 * FEET], [8 * FEET, 0, BASELINE]], LINE, WHITE);
  line(ring(0, 0, 13.75 * FEET, 6 * FEET), LINE, WHITE);
  line([[-side, 0, half], [side, 0, half]], LINE * 1.3, WHITE);
  line(ring(0, 0, half, 6 * FEET), LINE, WHITE);
  line(ring(0, 0, 0, 4 * FEET, 0, Math.PI), LINE, WHITE);
  line([[22 * FEET, 0, BASELINE], ...ring(0, 0, 0, 23.75 * FEET, corner, Math.PI - corner), [-22 * FEET, 0, BASELINE]], LINE * 1.3, WHITE);

  // Hoop: shadow, post, board, rim and net.
  const [sx, sy, sm] = court(0, 0, -0.4);
  g.fillStyle = "#0004";
  g.beginPath();
  g.ellipse(sx, sy, sm * 1.05, sm * 0.22, 0, 0, Math.PI * 2);
  g.fill();
  const STEEL = "#15181d";
  floor(-0.55, -3.9, 0.55, -2.5, "#0d0f12");
  line([[0, 0, -3], [0, 2.7, -2.7]], 0.3, STEEL);
  line([[0, 2.7, -2.7], [0, 3.3, -0.5]], 0.17, STEEL);
  const board = (half: number, low: number, high: number): Spot[] => [[-half, low, -0.38], [half, low, -0.38], [half, high, -0.38], [-half, high, -0.38], [-half, low, -0.38]];
  fill(board(0.915, 2.9, 3.97), "#dfe9f059");
  line(board(0.915, 2.9, 3.97), 0.05, "#fff");
  line(board(0.295, 3.07, 3.52), 0.045, "#fff");
  const low = ring(0, 2.62, 0, 0.13), high = ring(0, 3.05, 0, 0.2286);
  for (let i = 0; i < 72; i += 6) for (const turn of [9, 63]) line([high[i], low[(i + turn) % 72]], 0.012, "#ffffffc4");
  line([[0, 3.05, -0.38], [0, 3.05, -0.23]], 0.08, "#e4572e");
  line(high, 0.035, "#f0602f");
}
