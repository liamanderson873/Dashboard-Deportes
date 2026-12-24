"use client";

import { useEffect, useRef } from "react";
import type { Cloth } from "@/lib/cloth";

const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";
/* Hanging cloth: folds that bend the stripes, a crease under the pointer and the knit up close.
   The last lines cap the light so white text always reads on it. */
const FRAGMENT = `
precision highp float;
uniform vec2 size, hand; uniform float time, press, split, stripes, grain;
uniform vec3 base, second, thread, base2, second2, thread2;
float folds(vec2 q) {
  float drape = q.x + .30 * sin(q.y * 1.15 + time * .20) + .10 * sin(q.y * 2.9 - time * .27);
  float h = sin(drape * 2.7 + .7 * sin(q.y * .8 + time * .13));
  h += .42 * sin(drape * 5.9 - q.y * 1.2 + time * .24 + 1.2 * sin(q.y * 1.5));
  h += .15 * sin(drape * 12. + q.y * 2.1 - time * .18);
  vec2 d = q - hand;
  float r = dot(d, d);
  return h + press * (1.5 * exp(-r * 9.) - .5 * exp(-r * 2.6));
}
void main() {
  vec2 q = (gl_FragCoord.xy - .5 * size) / size.y * 2.;
  float e = .006, h = folds(q);
  vec2 slope = vec2(folds(q + vec2(e, 0.)) - h, folds(q + vec2(0., e)) - h) / e;
  vec3 n = normalize(vec3(-slope * .17, 1.));
  vec2 w = q + slope * .022;
  float side = split * smoothstep(-.012, .012, w.x + w.y * .28);
  vec3 a = mix(base, base2, side), b = mix(second, second2, side), c = mix(thread, thread2, side);
  float period = stripes > .5 ? .46 : 1.9;
  float u = abs(fract(w.x / period + .25) - .5) * 2., edge = abs(u - .5) * period * .5;
  vec3 col = mix(a, b, smoothstep(.488, .512, u) * (stripes > .5 ? 1. : .8));
  col = mix(col, c, (1. - smoothstep(.0022, .0045, abs(edge - .014))) * .62);
  vec2 k = gl_FragCoord.xy / grain;
  float knit = sin(k.x * 1.57 + sin(k.y * 1.57) * .9) * sin(k.y * .785);
  vec3 lamp = normalize(vec3(-.45, .62, .72));
  float light = max(0., dot(n, lamp)), shine = pow(max(0., dot(n, normalize(lamp + vec3(0., 0., 1.)))), 26.);
  col = col * (.16 + 1.15 * light * light) * (1. + knit * .055) + (col * .5 + .035) * shine * .75;
  col *= 1. - .34 * dot(q, q) / (1. + size.x * size.x / (size.y * size.y));
  float lum = dot(col, vec3(.2126, .7152, .0722));
  col *= lum > 0. ? .165 * (1. - exp(-lum / .165)) / lum : 1.;
  gl_FragColor = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`;

const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

function program(gl: WebGLRenderingContext) {
  const made = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

/** The club's shirt behind its page; with a rival, both shirts sewn together. Without WebGL the CSS colours stay. */
export function ClubCloth({ cloth, rival }: { cloth: Cloth; rival?: Cloth }) {
  const host = useRef<HTMLCanvasElement>(null);
  const dyes = JSON.stringify([cloth, rival ?? null]);
  useEffect(() => {
    const canvas = host.current!;
    const gl = typeof WebGLRenderingContext === "undefined" ? null : canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    const made = gl && program(gl);
    if (!gl || !made) return;
    const [one, other] = JSON.parse(dyes) as [Cloth, Cloth | null], two = other ?? one;
    const at = (name: string) => gl.getUniformLocation(made, name);
    gl.useProgram(made);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(made, "p");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    for (const [name, hex] of Object.entries({ base: one.base, second: one.second, thread: one.thread, base2: two.base, second2: two.second, thread2: two.thread }))
      gl.uniform3fv(at(name), linear(hex));
    gl.uniform1f(at("split"), other ? 1 : 0);
    gl.uniform1f(at("stripes"), one.stripes && !other ? 1 : 0);
    const size = at("size"), time = at("time"), hand = at("hand"), press = at("press"), grain = at("grain");

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: 0, y: 0, toX: 0, toY: 0, on: 0, toOn: 0 };
    let frame = 0, last = 0, seen = true;
    const draw = (now: number) => {
      for (const [k, to] of [["x", "toX"], ["y", "toY"]] as const) mouse[k] += (mouse[to] - mouse[k]) * 0.14;
      mouse.on += (mouse.toOn - mouse.on) * 0.08;
      gl.uniform1f(time, still ? 4 : now / 1000);
      gl.uniform2f(hand, mouse.x, mouse.y);
      gl.uniform1f(press, mouse.on);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // Thirty frames are plenty for cloth and leave room for the charts.
      if (now - last < 30) return;
      last = now;
      draw(now);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (!still && seen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const fit = () => {
      const scale = Math.min(1, 1500 / canvas.clientWidth) * Math.min(1.25, devicePixelRatio);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
      gl.uniform1f(grain, Math.max(1, scale * 1.4));
      draw(last);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      mouse.toX = ((e.clientX - box.left - box.width / 2) / box.height) * 2;
      mouse.toY = (-(e.clientY - box.top - box.height / 2) / box.height) * 2;
      if (!mouse.toOn) { mouse.x = mouse.toX; mouse.y = mouse.toY; }
      mouse.toOn = 1;
    };
    const leave = () => { mouse.toOn = 0; };
    const resize = new ResizeObserver(fit);
    const view = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); });
    resize.observe(canvas);
    view.observe(canvas);
    document.addEventListener("visibilitychange", run);
    if (!still) {
      window.addEventListener("pointermove", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", leave);
    }
    run();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [dyes]);
  return <div className="ficha-cloth" aria-hidden="true"><canvas ref={host} /></div>;
}
