/*
 * The pitch of a league: real grass, cut and lit as in its own stadiums. The page
 * ground and the painted header share it, so both look like one field.
 */
import { end, TOOLS } from "./scenes";

/** `mow` says how light the cut is at g; `sky` colours the light and the weather over `col`. */
const FIELDS: Record<string, { mow: string; dark: string; light: string; sky: string }> = {
  // Straight bands under a hard noon sun, with the shade of the stand.
  pd: {
    mow: "return band(g.x / .3);", dark: "vec3(.036, .118, .018)", light: "vec3(.082, .205, .034)",
    sky: `float eave = q.y * .8 + q.x * .42 - .62 - roll * .2, shade = smoothstep(-.04, .04, eave);
    col *= mix(vec3(1.28, 1.2, .92), vec3(.5, .56, .62), shade);
    col *= mix(1., .8, smoothstep(.45, .7, cloud(q * .7 + vec2(time * .035, 0.))));`,
  },
  // Arrows that climb, through the mist of a morning kick-off.
  sd: {
    mow: "return band((g.y - .62 * abs(fract(g.x * .55) - .5) / .55) / .2);", dark: "vec3(.012, .1, .05)", light: "vec3(.03, .19, .095)",
    sky: `float mist = smoothstep(.35, .9, cloud(vec2(q.x * .8 - time * .05, q.y * 1.9 + roll * .3) + cloud(q + time * .03) * .7));
    col = mix(col, vec3(.12, .19, .19), mist * .45 * (1. - near(q, 5.)));`,
  },
  // Chessboard, floodlights and rain.
  pl: {
    mow: "return abs(band(g.x / .27) - band(g.y / .27));", dark: "vec3(.01, .085, .034)", light: "vec3(.026, .172, .062)",
    sky: `col *= vec3(.94, 1.02, 1.12);
    for (int i = 0; i < 3; i++) {
      float k = float(i), n = 34. + k * 26.;
      vec2 u = vec2((q.x + q.y * .13) * n, q.y * (1.1 + k * .5) + time * (3.2 + k)); u.y += hash(vec2(floor(u.x), k)) * 7.;
      float drop = step(.82, hash(vec2(floor(u.x), floor(u.y) + k * 17.))) * smoothstep(.55, 1., 1. - fract(u.y)) * smoothstep(.5, .1, abs(fract(u.x) - .5) * 1.4);
      col += drop * vec3(.13, .17, .2) * (.7 - k * .18);
    }`,
  },
  // Diamonds in the last sun of the afternoon.
  sa: {
    mow: "vec2 r = turn(.785) * g; return abs(band(r.x / .25) - band(r.y / .25));", dark: "vec3(.032, .1, .018)", light: "vec3(.078, .185, .032)",
    sky: `float low = smoothstep(-1.9, 1.7, q.x + q.y * .5);
    float rays = .8 + .45 * smoothstep(.35, .8, noise(vec2(atan(q.y - 1.3, q.x - 2.3) * 13., time * .06)));
    col *= mix(vec3(.72, .82, .95), vec3(1.75, 1.22, .72) * rays, low);`,
  },
  // Rings around the spot, white with frost where nobody has stepped.
  bl1: {
    mow: "vec2 c = vec2(g.x, mod(g.y + 1.6, 3.2) - 1.6); return band(length(c) / .2);", dark: "vec3(.014, .09, .042)", light: "vec3(.034, .17, .08)",
    sky: `float lying = smoothstep(.34, .72, cloud(q * 1.5 - vec2(0., roll * .75)) + blade * .16) * (1. - near(q, 11.) * .95);
    col = mix(col, vec3(.17, .22, .26) * (.45 + .75 * blade), lying * .5);
    for (int i = 0; i < 4; i++) {
      float k = float(i), n = 5. + k * 4.; vec2 u = q * n + vec2(sin(time * .4 + k * 2. + q.y) * .5, time * (1.5 + k * .3) + roll * n * .3); vec2 s = floor(u);
      float d = length(fract(u) - .5 - (vec2(hash(s + k), hash(s + k + 5.)) - .5) * .6);
      col += vec3(.3, .34, .38) * smoothstep(.12 - k * .012, .02, d) * step(.55, hash(s + k * 3.)) * (1. - k * .17);
    }`,
  },
  // Slanted bands at nightfall, with the beam of the ground sweeping by.
  fl1: {
    mow: "return band((g.x + g.y * .7) / .3);", dark: "vec3(.012, .085, .05)", light: "vec3(.03, .165, .09)",
    sky: `float dusk = smoothstep(-1., 1., q.y + q.x * .25);
    col *= mix(vec3(1.), vec3(.86, .9, 1.55), dusk);
    col *= 1. + .75 * exp(-pow((q.x * .8 + q.y * .5 - sin(time * .16) * 2.) * 1.5, 2.));`,
  },
};

/** The court has no grass: varnished maple, plank by plank, under the arena lights. */
const WOOD = `
float mow(vec2 g) { return step(.5, fract(g.x * 1.2)); }
vec3 turf(vec2 g, float m, float dent, out float blade) {
  float row = floor(g.x / .085), off = hash(vec2(row, 1.)) * 1.7, piece = floor((g.y + off) / .8);
  float r = hash(vec2(row, piece)), r2 = hash(vec2(piece, row + 5.));
  vec2 f = vec2(fract(g.x / .085), fract((g.y + off) / .8));
  float vein = noise(vec2(g.x * 90. + r * 40., g.y * 4.5 + r2 * 9.)) * .6 + noise(vec2(g.x * 210., g.y * 11. + r * 20.)) * .4;
  float gap = smoothstep(0., .04, min(f.x, 1. - f.x)) * smoothstep(0., .006, min(f.y, 1. - f.y));
  blade = .3 + .4 * vein;
  return mix(vec3(.3, .115, .026), vec3(.56, .25, .07), r * .75 + .25 * r2) * (.62 + .5 * vein) * mix(.35, 1., gap) * (1. + dent * .6);
}
vec3 sky(vec2 q, vec3 col, float blade) {
  float shine = 0.;
  for (int i = 0; i < 4; i++) { vec2 d = vec2((q.x - (float(i) - 1.5) * .8 - sin(time * .13 + float(i)) * .12) * 2.6, (q.y - .3) * .5); shine += exp(-dot(d, d) * 2.4); }
  return col * (.72 + shine * .5) + vec3(.12, .09, .06) * shine * shine * .3;
}`;

const grass = (slug: string) => {
  if (slug === "nba") return `uniform sampler2D photo;${WOOD}`;
  const { mow, dark, light, sky } = FIELDS[slug] ?? FIELDS.pd;
  return `
uniform sampler2D photo;
float band(float x) { return smoothstep(.47, .53, abs(fract(x * .5) - .5) * 2.); }
float mow(vec2 g) { ${mow} }
/* Short blades, one per cell, that lean with the cut and thin out towards the tip. */
float blades(vec2 g, float lean) {
  float v = 0.;
  for (int k = 0; k < 2; k++) {
    float j = float(k);
    vec2 c = g * vec2(120., 46.) * (1. + j * .55) + j * 7.3;
    c.y += hash(vec2(floor(c.x), j)) * 5.;
    vec2 id = floor(c), f = fract(c); float r = hash(id);
    float x = abs(f.x - .5 - (r - .5) * .3 - lean * f.y * f.y), w = .42 * (1. - f.y * .85);
    v = max(v, smoothstep(w, w * .35, x) * (.35 + .65 * f.y) * (.55 + .45 * hash(id + 3.)));
  }
  return v;
}
/* Grass at g, and in blade how much of a blade there is there. */
vec3 turf(vec2 g, float m, float dent, out float blade) {
  float wind = .16 * sin(g.y * 5. + g.x * 3. + time * 1.1);
  blade = blades(g, mix(-.22, .22, m) + wind + dent * .5);
  float near1 = texture2D(photo, g * .83).r - .5, wide = texture2D(photo, g.yx * .23 + .37).r - .5;
  vec3 col = mix(${dark}, ${light}, m);
  return col * clamp(1. + near1 * 2.5 + wide * 1.5, .35, 2.) * (.62 + .78 * blade) * (1. + dent * .5);
}
vec3 sky(vec2 q, vec3 col, float blade) { ${sky} return col; }`;
};

const CHALK = `
float chalk(float d) { return 1. - smoothstep(.0055, .0105, abs(d)); }`;

/** What is drawn on the grass of each section, in chalk. `v` is the pitch, seen from above. */
export const DRAWINGS = {
  // The whole pitch, once and again down the page.
  campo: `
float lines(vec2 v) {
  float w = lane.y, len = w * 1.5; v.y = mod(v.y + len, len * 2.) - len;
  vec2 end = vec2(v.x, len - abs(v.y));
  float l = max(chalk(v.y), chalk(length(v) - w * .27));
  l = max(l, chalk(end.y));
  l = max(l, chalk(box(end, vec2(w * .59, w * .485))));
  l = max(l, chalk(box(end, vec2(w * .27, w * .16))));
  l = max(l, step(w * .485, end.y) * chalk(length(end - vec2(0., w * .32)) - w * .27));
  return max(l, 1. - smoothstep(.012, .018, min(length(v), length(end - vec2(0., w * .32)))));
}`,
  // Contour lines of a slow relief that rises under the pointer.
  relieve: `
float height(vec2 v) { return cloud(v * .95 + vec2(time * .018, time * .011)) + .3 * near(v + vec2(0., roll * .5), 5.); }
float lines(vec2 v) {
  float e = .004, h = height(v), px = 2. / size.y, x = h * 15.;
  float steep = max(length(vec2(height(v + vec2(e, 0.)) - h, height(v + vec2(0., e)) - h)) / e * 15., .6);
  float thin = 1. - smoothstep(.7 * px, 1.9 * px, abs(fract(x + .5) - .5) / steep);
  return max(thin * .4, 1. - smoothstep(1.8 * px, 3.6 * px, abs(fract(x / 5. + .5) - .5) * 5. / steep));
}`,
  // A coach's board: marks, men and the runs between them.
  pizarra: `
float lines(vec2 v) {
  vec2 cell = vec2(.78, .92), id = floor(v / cell), f = (fract(v / cell) - .5) * cell; float r = hash(id), l = 0.;
  vec2 at = (vec2(hash(id + 2.), hash(id + 5.)) - .5) * .3; vec2 d = f - at;
  if (r < .5) l = chalk(length(d) - .052);
  else { vec2 k = turn(.785) * d; l = max(chalk(k.x) * step(abs(k.y), .062), chalk(k.y) * step(abs(k.x), .062)); }
  vec2 run = turn((hash(id + 9.) - .5) * 1.6) * d; run.y -= .09;
  float path = run.x - .045 * sin(run.y * 13.) * step(.45, r), on = step(0., run.y) * step(run.y, .27);
  float dash = r < .3 ? step(.4, fract(run.y * 17.)) : 1.;
  float tip = max(chalk((run.x) - (.29 - run.y)), chalk((run.x) + (.29 - run.y))) * step(.235, run.y) * step(run.y, .295);
  return max(l, max(chalk(path) * on * dash, tip)) * step(.22, hash(id + 13.));
}`,
  // Every line is one simulated season leaving the same start.
  temporadas: `
float lines(vec2 v) {
  float w = size.x / size.y, s = clamp((v.x + w) / (2. * w), 0., 1.), l = 0.; v.y += roll * .38;
  for (int i = 0; i < 18; i++) {
    float k = float(i), r = hash(vec2(k, 3.)), end = (k / 17. - .5) * 2.5 + (r - .5) * .16;
    float y = -.1 + end * pow(s, 1.25) + s * (.09 * sin(v.x * 3.1 + k * 1.7) + .05 * sin(v.x * 7.3 + k * 2.9 + time * .12));
    float head = exp(-pow((s - fract(time * .045 + r)) * 22., 2.));
    l = max(l, (1. - smoothstep(.003, .008, abs(v.y - y) / (1. + abs(end) * .55))) * (.42 + .6 * head));
  }
  return l;
}`,
};

export type Drawing = keyof typeof DRAWINGS;

/**
 * Ground of a league page. The column of content lies on the pitch; past the
 * touchlines the grass is darker, and only a strip beside the line has the colour of the league.
 */
export const pitchScene = (slug: string, drawing: Drawing) => `${TOOLS}${grass(slug)}
uniform vec2 lane;${CHALK}${DRAWINGS[drawing]}
vec3 scene(vec2 q) {
  float dent = near(q, 16.), blade;
  vec2 g = q - vec2(lane.x, roll * .5) - (q - hand) * dent * .2;
  float m = mow(g), out1 = abs(g.x) - lane.y;
  vec3 col = turf(g, m, dent, blade);
  float worn = .55 + .45 * blade, ragged = (blade - .5) * .008, off = smoothstep(-.004, .004, out1 + ragged - .02);
  col *= mix(1., .66, off);
  col = mix(col, one * (.62 + .7 * blade), smoothstep(.05, .056, out1 + ragged) * smoothstep(.088, .082, out1 + ragged) * .9);
  col = mix(col, vec3(.62, .66, .6), lines(g) * worn * .62 * (1. - off));
  col = mix(col, vec3(.72, .75, .7), (1. - smoothstep(.007, .012, abs(out1))) * worn);
  return sky(q, col, blade);
}${end(0)}`;

/**
 * The name of the league painted on its grass, seen from the stand. `word` holds
 * the letters in red and their outline in green.
 */
export const nameScene = (slug: string) => `${TOOLS}${grass(slug)}
uniform sampler2D word;
uniform float scale;
vec3 scene(vec2 q) {
  float up = q.y * .5 + .5, wide = size.x / size.y;
  // The far side of the field is narrower.
  float far = 1. / (1. - .3 * up);
  vec2 v = vec2(q.x * far * .84, (far - 1.) * 5.4 - 1.);
  float dent = near(q, 3.), blade;
  vec2 g = v * scale; g -= (v - hand) * dent * .03;
  float m = mow(g);
  vec3 col = turf(g, m, dent * .8, blade);
  float worn = .62 + .7 * blade;
  vec2 at = vec2(v.x / wide * .5 + .5, v.y * .5 + .5) + (blade - .5) * vec2(.0011, .014);
  vec4 ink = texture2D(word, vec2(at.x, 1. - at.y));
  float inside = step(0., at.x) * step(at.x, 1.) * step(0., at.y) * step(at.y, 1.);
  col = mix(col, col * .45, smoothstep(.0, .9, texture2D(word, vec2(at.x + .004, 1. - at.y - .03)).g) * inside * .8);
  col = mix(col, one * worn, smoothstep(.35, .65, ink.g) * inside * .97);
  col = mix(col, vec3(.86, .88, .82) * worn, smoothstep(.35, .65, ink.r) * inside * .97);
  return sky(q * vec2(.55, .8), col, blade);
}${end(0, 0.9)}`;
