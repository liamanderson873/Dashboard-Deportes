import { spread, trackPoint, type Track } from "@/lib/spiral";

export type Runner = { id: number; short: string; colour: string; points: number[] };
const line = (g: CanvasRenderingContext2D, track: Track, from: number, to: number, across: number) => {
  g.beginPath();
  const steps = Math.max(2, Math.ceil((to - from) * 160));
  for (let i = 0; i <= steps; i++) g.lineTo(...trackPoint(track, from + ((to - from) * i) / steps, across));
};
/** Points after `time` matches, with the part of the match being played. */
export const pointsAt = (runner: Runner, time: number) => {
  const i = Math.min(Math.floor(time), runner.points.length - 1), next = runner.points[Math.min(i + 1, runner.points.length - 1)];
  return runner.points[i] + (next - runner.points[i]) * (time - Math.floor(time));
};

/** The whole race, centred on 0,0. `goal` is how many points fill the track. */
export function drawRace(g: CanvasRenderingContext2D, { track, runners, time, goal, crests, font }: {
  track: Track; runners: Runner[]; time: number; goal: number; crests: Map<number, CanvasImageSource>; font: string;
}) {
  const turnOf = (points: number) => (points / goal) * track.turns, small = track.radius < 230;
  g.lineCap = "butt";
  // The surface and its lanes.
  line(g, track, 0, track.turns, track.lanes / 2);
  g.strokeStyle = "#ffffff12";
  g.lineWidth = track.lanes * track.lane;
  g.stroke();
  for (let i = 0; i <= track.lanes; i++) {
    line(g, track, 0, track.turns, i);
    g.strokeStyle = i % track.lanes ? "#ffffff1f" : "#ffffff80";
    g.lineWidth = i % track.lanes ? 0.8 : 1.4;
    g.stroke();
  }
  // Marks every ten points.
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let points = 0; points <= goal; points += 10) {
    const turn = turnOf(points);
    g.beginPath();
    g.moveTo(...trackPoint(track, turn, 0));
    g.lineTo(...trackPoint(track, turn, track.lanes));
    g.strokeStyle = points ? "#ffffff66" : "#ffffff";
    g.lineWidth = points ? 1.2 : 4;
    g.stroke();
    if (!points) continue;
    g.font = `italic 700 ${small ? 12 : 15}px ${font}`;
    g.fillStyle = "#dbe2dd";
    g.fillText(String(points), ...trackPoint(track, turn, -(small ? 8 : 10) / track.lane));
  }
  // Runners, the last one first so the front of the race is never covered.
  const ends = runners.map((r) => turnOf(pointsAt(r, time))), size = small ? 22 : track.radius * 0.092, marks = spread(track, ends, size * 0.98);
  g.lineCap = "round";
  runners.forEach((runner, i) => {
    if (marks[i] > ends[i]) {
      line(g, track, ends[i], marks[i], i + 0.5);
      g.strokeStyle = "#ffffff99";
      g.lineWidth = 1.4;
      g.stroke();
    }
    if (ends[i] <= 0) return;
    line(g, track, 0, ends[i], i + 0.5);
    g.strokeStyle = runner.colour;
    g.lineWidth = track.lane * 0.78;
    g.stroke();
    g.strokeStyle = "#fff";
    g.lineWidth = Math.max(1.2, track.lane * 0.16);
    g.stroke();
  });
  runners.map((_, i) => i).reverse().forEach((i) => {
    const [x, y] = trackPoint(track, marks[i], i + 0.5), crest = crests.get(runners[i].id);
    g.beginPath();
    g.arc(x, y, size / 2, 0, 7);
    g.fillStyle = "#fff";
    g.fill();
    g.strokeStyle = runners[i].colour;
    g.lineWidth = small ? 1.5 : 2.5;
    g.stroke();
    const inside = size * 0.7;
    if (crest) g.drawImage(crest, x - inside / 2, y - inside / 2, inside, inside);
  });
}
