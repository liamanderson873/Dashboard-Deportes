"use client";

import { useEffect, useRef } from "react";
import type { Cloth } from "@/lib/cloth";
import { fullSurname } from "@/lib/es-format";
import { linear, paint, picture } from "../fondos/paint";

/* Hanging cloth: folds that bend the stripes, a crease under the pointer and the knit up close.
   The last lines cap the light so white text always reads on it. */
const FRAGMENT = `
precision highp float;
uniform vec2 size, hand; uniform float time, press, split, stripes, grain;
uniform vec3 base, second, thread, base2, second2, thread2;
#ifdef PRINT
uniform sampler2D print; uniform vec4 spot; uniform vec3 ink;
#endif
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
#ifdef PRINT
  vec2 t = (q + slope * .010 - spot.xy) / spot.zw + .5;
  float mark = t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1. ? texture2D(print, vec2(t.x, 1. - t.y)).a : 0.;
  col = mix(col, ink * (.16 + 1.02 * light * light) * (1. + knit * .04) + shine * .05, mark * .96);
#endif
  gl_FragColor = vec4(pow(col, vec3(1. / 2.2)), 1.);
}`;

/** The club's shirt behind its page; with a rival, both shirts sewn together. Without WebGL the CSS colours stay. */
export function ClubCloth({ cloth, rival }: { cloth: Cloth; rival?: Cloth }) {
  const host = useRef<HTMLCanvasElement>(null);
  const dyes = JSON.stringify([cloth, rival ?? null]);
  useEffect(() => {
    const [one, other] = JSON.parse(dyes) as [Cloth, Cloth | null], two = other ?? one;
    return paint(host.current!, FRAGMENT, (gl, at) => {
      for (const [name, hex] of Object.entries({ base: one.base, second: one.second, thread: one.thread, base2: two.base, second2: two.second, thread2: two.thread }))
        gl.uniform3fv(at(name), linear(hex));
      gl.uniform1f(at("split"), other ? 1 : 0);
      gl.uniform1f(at("stripes"), one.stripes && !other ? 1 : 0);
    });
  }, [dyes]);
  return <div className="ficha-cloth" aria-hidden="true"><canvas ref={host} /></div>;
}

const PRINT = 1024;

/** The name on an arc and the number under it, as on the back of a shirt. */
function letter(art: HTMLCanvasElement, family: string, name: string, number: number | null) {
  const c = art.getContext("2d");
  if (!c) return;
  c.clearRect(0, 0, PRINT, PRINT);
  c.textAlign = "center";
  c.fontStretch = "condensed";
  c.letterSpacing = "8px";
  c.font = `800 145px ${family}`;
  const full = c.measureText(name).width, squeeze = Math.min(1, 920 / full), radius = 1450;
  let x = -full / 2;
  for (const char of name) {
    const wide = c.measureText(char).width, turn = ((x + wide / 2) * squeeze) / radius;
    c.setTransform(1, 0, 0, 1, PRINT / 2 + Math.sin(turn) * radius, 196 + (1 - Math.cos(turn)) * radius);
    c.rotate(turn);
    c.scale(squeeze, 1);
    c.fillText(char, 0, 0);
    x += wide;
  }
  if (number !== null) {
    c.letterSpacing = "0px";
    c.font = `800 920px ${family}`;
    c.setTransform(Math.min(1, 734 / c.measureText(String(number)).width), 0, 0, 1, PRINT / 2, 980);
    c.fillText(String(number), 0, 0);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
}

/** The back of a player's shirt: the name and the number printed on the club's cloth. */
export function ShirtBack({ cloth, ink, name, number }: { cloth: Cloth; ink: string; name: string; number: number | null }) {
  const host = useRef<HTMLCanvasElement>(null);
  const { base, second, thread, stripes } = cloth;
  useEffect(() => {
    const canvas = host.current!, word = fullSurname(name).toLocaleUpperCase("es"), family = getComputedStyle(canvas).fontFamily;
    let gone = false;
    const stop = paint(canvas, `#define PRINT\n${FRAGMENT}`, (gl, at, again) => {
      for (const [slot, hex] of Object.entries({ base, second, thread, base2: base, second2: second, thread2: thread, ink })) gl.uniform3fv(at(slot), linear(hex));
      gl.uniform1f(at("split"), 0);
      gl.uniform1f(at("stripes"), stripes ? 1 : 0);
      gl.uniform1i(at("print"), 0);
      const art = Object.assign(document.createElement("canvas"), { width: PRINT, height: PRINT });
      picture(gl, 0);
      picture(gl, 0, art);
      document.fonts.load(`800 145px ${family}`, word).catch(() => []).then(() => {
        if (gone) return;
        letter(art, family, word, number);
        picture(gl, 0, art);
        again();
      });
      // Beside the name on a wide screen, above it on a phone.
      return () => {
        const shape = canvas.width / canvas.height;
        if (shape > 1.1) gl.uniform4f(at("spot"), shape * 0.45, 0.1, 1.9, 1.9);
        else gl.uniform4f(at("spot"), 0, 0.32, Math.min(1.25, shape * 1.9), Math.min(1.25, shape * 1.9));
      };
    });
    return () => { gone = true; stop(); };
  }, [base, second, thread, stripes, ink, name, number]);
  return <div className="club-hero-shirt" aria-hidden="true"><canvas ref={host} /></div>;
}
