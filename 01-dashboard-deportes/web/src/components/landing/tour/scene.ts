import type { ShotCloud } from "@/lib/shot-cloud";
import { paintCourt } from "./court";
import { createDots } from "./dots";
import { placesFor } from "./places";

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (from: number, to: number, v: number) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
/** Up between the first two points, down between the last two. */
const during = (x: number, a: number, b: number, c = Infinity, d = Infinity) => ease(a, b, x) * (c === Infinity ? 1 : 1 - ease(c, d, x));

export const isNarrow = (width: number, height: number) => width < height * 0.9;

/** Moves the layers of the story. `x` is the part the reader is in: 0 the wall, 1 a shot, 2 every shot, 3 the goals, 4 the NBA. */
export function createScene(view: HTMLElement, { nba, motion }: { nba: boolean; motion: boolean }) {
  const layer = <T extends Element = HTMLElement>(name: string) => view.querySelector<T>(`[data-layer="${name}"]`)!;
  const wall = layer("wall"), photo = layer("photo"), turf = layer("turf"), night = layer("night"), credit = layer("credit"), front = layer("front");
  const pitch = layer<SVGGElement>("pitch"), goal = layer<SVGGElement>("goal");
  const court = view.querySelector<HTMLCanvasElement>('canvas[data-layer="court"]'), canvas = layer<HTMLCanvasElement>("dots");
  const panels = [...view.querySelectorAll<HTMLElement>("[data-chapter]")], marks = [...view.querySelectorAll<HTMLElement>("[data-mark]")];
  let clouds: [ShotCloud, ShotCloud | null] | null = null, dots: ReturnType<typeof createDots> = null, picture: HTMLImageElement | null = null;
  let width = 0, height = 0, narrow = false, x = 0;

  const draw = (to = x) => {
    x = to;
    if (!width) return;
    // The photo leaves its place in the wall and grows until it is the whole screen.
    const grown = ease(0.08, 0.86, x), small = width * (narrow ? 0.66 : 0.34);
    const w = mix(small, width, grown), h = mix(small * 0.66, height, grown);
    const tilt = (much: number) => `rotateX(${16 * much}deg) rotateY(${(narrow ? -10 : -15) * much}deg) rotateZ(${4 * much}deg)`;
    wall.style.opacity = String((1 - ease(0.25, 0.8, x)) * 0.9);
    wall.style.visibility = x > 0.85 ? "hidden" : "visible";
    wall.style.transform = `translate(-50%, -50%) perspective(1100px) ${tilt(1)} scale(${1.12 + grown * 0.5})`;
    Object.assign(photo.style, {
      width: `${w}px`, height: `${h}px`,
      left: `${mix(width * (narrow ? 0.5 : 0.7), width / 2, grown) - w / 2}px`, top: `${mix(height * (narrow ? 0.27 : 0.42), height / 2, grown) - h / 2}px`,
      transform: grown < 1 ? `perspective(1100px) ${tilt(1 - grown)}` : "none",
      boxShadow: `0 24px 60px rgba(0, 0, 0, ${0.7 * (1 - grown)})`,
      opacity: String(1 - ease(1.1, 1.26, x)), visibility: x > 1.27 ? "hidden" : "visible",
    });
    turf.style.opacity = String(during(x, 1.35, 1.8, 2.15, 2.6));
    night.style.opacity = String(ease(2.15, 2.6, x));
    pitch.style.opacity = String(0.85 * during(x, 1.5, 1.9, 2.05, 2.35));
    goal.style.opacity = String(during(x, 2.3, 2.7, 3.1, 3.4));
    if (court) court.style.opacity = String(ease(3.15, 3.6, x));
    credit.style.opacity = String(x < 0.5 ? 1 - ease(0.05, 0.25, x) : during(x, 0.8, 0.95, 1.1, 1.25));
    credit.dataset.of = x < 0.5 ? "wall" : "photo";
    panels.forEach((panel, i) => {
      const shown = 1 - clamp((Math.abs(x - i) - 0.16) / 0.2);
      panel.style.opacity = String(shown);
      panel.style.visibility = shown < 0.02 ? "hidden" : "visible";
      panel.style.transform = motion ? `translateY(${(i - x) * 60}px)` : "";
    });
    marks.forEach((mark, i) => mark.style.setProperty("--done", String(clamp(x - i + 1))));
    dots?.draw({ toPitch: clamp((x - 1.22) / 0.7), toMouth: clamp((x - 2.1) / 0.8), toCourt: nba ? clamp((x - 3.2) / 0.75) : 0, solid: ease(1, 1.12, x) });
  };

  const layout = () => {
    width = view.clientWidth;
    height = view.clientHeight;
    // On a phone the page is taller while the browser hides its address bar: things are placed for the short one.
    const safe = front.clientHeight;
    narrow = isNarrow(width, safe);
    const places = placesFor(width, safe, narrow);
    drawLines(pitch, goal, places, narrow);
    night.style.setProperty("--ground", `${places.mouth(0, 0)[1]}px`);
    turf.style.setProperty("--mow", narrow ? "180deg" : "90deg");
    if (court) {
      const density = Math.min(window.devicePixelRatio, 3), g = court.getContext("2d")!;
      court.width = width * density;
      court.height = height * density;
      g.scale(density, density);
      paintCourt(g, places.court, width, height);
    }
    if (dots) {
      dots.layout(places, width, height, narrow);
      dots.colour(picture);
    }
    draw();
  };
  const start = () => {
    dots = clouds && createDots(canvas, ...clouds);
    if (width) layout();
    return !!dots;
  };
  // A phone may take the graphics back while the page is in the background, and return them later.
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dots = null; });
  canvas.addEventListener("webglcontextrestored", start);
  const sized = new ResizeObserver(() => { if (view.clientWidth !== width || view.clientHeight !== height) layout(); });
  sized.observe(view);

  return {
    draw,
    /** False when the browser cannot draw the dots. */
    load(football: ShotCloud, hoops: ShotCloud | null) {
      clouds = [football, hoops];
      return start();
    },
    picture(image: HTMLImageElement | null) {
      picture = image;
      dots?.colour(image);
      draw();
    },
    dispose() {
      sized.disconnect();
      canvas.removeEventListener("webglcontextrestored", start);
    },
  };
}

/** Lines of the pitch and frame of the goal, to scale. */
function drawLines(pitch: SVGGElement, goal: SVGGElement, { pitch: at, mouth }: ReturnType<typeof placesFor>, narrow: boolean) {
  const path = (points: (readonly [number, number])[]) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
  const box = (half: number, d: number) => path([at(-half, 0), at(-half, d), at(half, d), at(half, 0)]);
  const arc = Array.from({ length: 33 }, (_, i) => { const a = -0.927 + (i / 32) * 1.854; return at(9.15 * Math.sin(a), 11 + 9.15 * Math.cos(a)); });
  const [thin, thick] = narrow ? [1.5, 3] : [2, 4];
  pitch.innerHTML = `<path stroke-width="${thin}" d="${path([at(-60, 0), at(60, 0)])}${box(20.16, 16.5)}${box(9.16, 5.5)}${path(arc)}"/><path stroke-width="${thick}" d="${box(3.66, -2.2)}"/>`;
  const lines: string[] = [], metre = mouth(1, 0)[0] - mouth(0, 0)[0];
  for (let x = -3.5; x < 3.6; x += 0.25) lines.push(path([mouth(x, 0), mouth(x, 2.44)]));
  for (let z = 0.2; z < 2.4; z += 0.25) lines.push(path([mouth(-3.66, z), mouth(3.66, z)]));
  goal.innerHTML = `<path stroke-opacity=".17" d="${lines.join("")}"/><path stroke-width="${Math.max(6, 0.12 * metre)}" stroke-linejoin="round" d="${path([mouth(-3.72, 0), mouth(-3.72, 2.5), mouth(3.72, 2.5), mouth(3.72, 0)])}"/>`;
}
