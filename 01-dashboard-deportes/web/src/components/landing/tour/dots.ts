import type { ShotCloud } from "@/lib/shot-cloud";
import type { Places } from "./places";

/** How far each flight has gone, from 0 to 1, and how solid the dots are. */
export type Flight = { toPitch: number; toMouth: number; toCourt: number; solid: number };

const VERTEX = `
attribute vec4 a, b, k; attribute vec3 tint; uniform vec2 screen; uniform vec4 size; uniform vec4 f; uniform float density; varying vec4 c;
void main() {
  float goal = max(k.x, 0.), late = k.y * .35;
  float t = smoothstep(late, late + .65, f.x), m = smoothstep(late, late + .65, f.y) * goal, n = smoothstep(late, late + .65, f.z);
  vec2 p = mix(a.xy, a.zw, t);
  p.y -= sin(t * 3.1416) * (20. + 90. * k.y);
  p = mix(p, b.xy, m);
  p.y -= sin(m * 3.1416) * (20. + 110. * k.y);
  // The goals jump from the net to the court; the other shots of the NBA fall from above.
  vec2 above = b.zw + vec2((fract(k.y * 57.) - .5) * 240., -80. - 260. * k.y);
  p = mix(goal > .5 || f.z == 0. ? p : above, b.zw, n);
  p.y -= sin(n * 3.1416) * goal * (30. + 90. * k.y);
  float football = f.w * step(-.5, k.x) * mix(1., mix(.6, 1., goal), t) * (1. - smoothstep(0., .45, f.y) * (1. - goal));
  vec3 kick = mix(tint, mix(vec3(.93, .97, .94), vec3(1., .827, .353), goal), smoothstep(.15, .85, t));
  vec3 hoop = mix(vec3(.2, .08, .03), vec3(1., .96, .85), k.z);
  c = vec4(mix(kick, hoop, n), mix(football, mix(.4, .6, k.z), n));
  gl_PointSize = c.a < .01 ? 0. : max(1.3, density * mix(mix(mix(size.x, mix(size.y, size.z, goal), t), size.w, m), k.w, n));
  gl_Position = c.a < .01 ? vec4(2., 2., 2., 1.) : vec4(p.x / screen.x * 2. - 1., 1. - p.y / screen.y * 2., 0., 1.);
}`;
const FRAGMENT = `
precision mediump float; varying vec4 c;
void main() {
  float d = length(gl_PointCoord - .5);
  if (d > .5) discard;
  gl_FragColor = vec4(c.rgb, c.a * smoothstep(.5, .36, d));
}`;

/** Random numbers that are the same on every visit. */
export const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/**
 * One dot per real shot. The dots first paint the photo, then go to where each shot was taken and the goals to where
 * they went in. The same dots end as the shots of the NBA, which are more: the extra ones wait at the start of the list.
 */
export function createDots(canvas: HTMLCanvasElement, football: ShotCloud, nba: ShotCloud | null) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = { screen: uniform("screen"), size: uniform("size"), f: uniform("f"), density: uniform("density") };
  const put = Object.fromEntries((["a", "b", "k", "tint"] as const).map((name) => {
    const place = gl.getAttribLocation(program, name), buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, name === "tint" ? 3 : 4, gl.FLOAT, false, 0, 0);
    return [name, (values: Float32Array) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
    }];
  })) as Record<"a" | "b" | "k" | "tint", (values: Float32Array) => void>;

  const kicks = football.count, total = Math.max(kicks, nba?.count ?? 0), extra = total - kicks;
  // Misses first, so the goals are painted over them.
  const kickAt = (i: number) => kicks - 1 - (i - extra);
  // On the court they are mixed: as many went in as did not, and neither should cover the other.
  const throws = Uint32Array.from({ length: nba?.count ?? 0 }, (_, i) => i), random = dice(3);
  for (let i = throws.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [throws[i], throws[j]] = [throws[j], throws[i]];
  }
  let width = 1, height = 1, side = 1, columns = 1, rows = 1;
  /** Square of the photo that each football shot paints. */
  const cell = new Int32Array(kicks);

  const layout = (places: Places, w: number, h: number, narrow: boolean) => {
    width = w;
    height = h;
    const density = Math.min(window.devicePixelRatio, 3);
    canvas.width = w * density;
    canvas.height = h * density;
    gl.viewport(0, 0, canvas.width, canvas.height);
    side = Math.sqrt((w * h) / kicks);
    columns = Math.ceil(w / side);
    rows = Math.ceil(kicks / columns);
    side = Math.max(w / columns, h / rows);

    // Each shot takes a square near the place it flies to: rows by height, then by width inside the row.
    const spots = Array.from({ length: kicks }, (_, i) => places.pitch(football.xy[i * 2] / 100, football.xy[i * 2 + 1] / 100));
    const byHeight = spots.map((_, i) => i).sort((p, q) => spots[p][1] - spots[q][1]);
    for (let start = 0; start < kicks; start += columns) {
      const row = byHeight.slice(start, start + columns).sort((p, q) => spots[p][0] - spots[q][0]);
      row.forEach((i, j) => { cell[i] = start + j; });
    }

    const random = dice(7);
    const a = new Float32Array(total * 4), b = new Float32Array(total * 4), k = new Float32Array(total * 4);
    for (let i = 0; i < total; i++) {
      const kick = i >= extra ? kickAt(i) : -1, scored = kick >= 0 && kick < football.hits;
      if (kick >= 0) {
        a.set([((cell[kick] % columns) + 0.5) * side, (Math.floor(cell[kick] / columns) + 0.5) * side, ...spots[kick]], i * 4);
        const crossed = scored && football.mouth[kick * 2 + 1] >= 0;
        b.set(crossed ? places.mouth(football.mouth[kick * 2] / 1000, football.mouth[kick * 2 + 1] / 1000) : spots[kick], i * 4);
      }
      const shot = i < throws.length ? throws[i] : -1;
      const [x, y, metre] = shot >= 0 ? places.court(nba!.xy[shot * 2] / 100, 0, nba!.xy[shot * 2 + 1] / 100) : [-99, -99, 0];
      b.set([x, y], i * 4 + 2);
      k.set([kick < 0 ? -1 : Number(scored), random(), Number(shot >= 0 && shot < nba!.hits), metre * 0.052], i * 4);
    }
    put.a(a);
    put.b(b);
    put.k(k);
    gl.uniform2f(at.screen, w, h);
    gl.uniform1f(at.density, density);
    // The dots grow with the screen, as the pitch does.
    const big = Math.max(0.6, Math.min(w, h) / (narrow ? 384 : 810));
    gl.uniform4f(at.size, side * 1.12, big * (narrow ? 1.7 : 2.6), big * (narrow ? 3 : 4.8), big * (narrow ? 3 : 5.4));
  };

  /** Takes the colour of every dot from the photo, cut as the page shows it. */
  const colour = (photo: HTMLImageElement | null) => {
    const small = document.createElement("canvas"), tint = new Float32Array(total * 3).fill(0.7);
    small.width = columns;
    small.height = rows;
    const g = small.getContext("2d", { willReadFrequently: true });
    if (g && photo?.naturalWidth) {
      const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight), w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
      const [x, y] = getComputedStyle(photo).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
      g.scale(1 / side, 1 / side);
      g.imageSmoothingQuality = "high";
      g.drawImage(photo, (width - w) * x, (height - h) * y, w, h);
      const { data } = g.getImageData(0, 0, columns, rows);
      for (let i = extra; i < total; i++) {
        const from = cell[kickAt(i)] * 4;
        tint.set([data[from] / 255, data[from + 1] / 255, data[from + 2] / 255], i * 3);
      }
    }
    put.tint(tint);
  };

  return {
    layout,
    colour,
    draw({ toPitch, toMouth, toCourt, solid }: Flight) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (solid <= 0) return;
      gl.uniform4f(at.f, toPitch, toMouth, toCourt, solid);
      const first = toCourt > 0 ? 0 : extra;
      gl.drawArrays(gl.POINTS, first, total - first);
    },
  };
}
