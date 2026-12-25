/* One drawing per place. Each is the body of `vec3 scene(vec2 q)`: q.y runs from -1 (bottom) to 1. */
export const TOOLS = `
precision highp float;
uniform vec2 size, hand;
uniform float time, press, grain, roll, night;
uniform vec3 one, two;
float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
float noise(vec2 v) {
  vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float cloud(vec2 v) { return noise(v) * .55 + noise(v * 2.1 + 5.) * .3 + noise(v * 4.3 + 11.) * .15; }
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
float box(vec2 v, vec2 b) { vec2 d = abs(v) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float near(vec2 q, float tight) { vec2 d = q - hand; return press * exp(-dot(d, d) * tight); }
`;

/* The last lines cap the light, so white text reads on every ground. */
export const end = (calm: number, cap = 0.15) => `
void main() {
  vec2 q = (gl_FragCoord.xy - .5 * size) / size.y * 2.;
  vec3 col = max(scene(q), 0.) * mix(1., .4, night);
  float wide = size.x / size.y;
  col *= 1. - .3 * dot(q, q) / (1. + wide * wide);
  col *= 1. - ${calm.toFixed(2)} * smoothstep(wide, wide * .6, abs(q.x));
  float lum = dot(col, vec3(.2126, .7152, .0722));
  col *= lum > 0. ? ${cap} * (1. - exp(-lum / ${cap})) / lum : 1.;
  col = pow(col, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 200.;
  gl_FragColor = vec4(col, 1.);
}`;

const LEDS = `
vec3 scene(vec2 q) {
  float cell = .021;
  vec2 v = q - vec2(0., roll * .25), id = floor(v / cell), c = (id + .5) * cell, f = fract(v / cell) - .5;
  vec2 onscreen = c + vec2(0., roll * .25);
  float crowd = noise(vec2(id.x * .16, id.y * .16 - time * .5)) * noise(vec2(id.x * .05 + time * .12, id.y * .05));
  float ola = exp(-pow((fract(c.x * .16 - time * .05) - .5) * 5. + c.y * .5, 2.) * 3.);
  float chase = step(.965, noise(vec2(floor(id.y / 3.) * 7.3, id.x * .07 - time * 1.4)));
  float d = length(onscreen - hand), ring = press * (exp(-d * d * 7.) + .5 * exp(-pow(d - .46 - .06 * sin(time * 2.), 2.) * 90.));
  float power = .1 + crowd * .75 + ola * (.35 + .4 * hash(id)) + ring * .8;
  float lamp = smoothstep(.46, .2, length(f));
  vec2 seam = abs(fract(v / (cell * 24.)) - .5);
  float gap = smoothstep(.5, .488, max(seam.x, seam.y));
  vec3 hue = mix(one, two, clamp(ola * .55 + chase + ring * .7, 0., 1.));
  return (hue * power * lamp * .95 + one * .035 + chase * two * lamp * .5) * mix(.25, 1., gap);
}`;

const TUNNEL = `
vec3 scene(vec2 q) {
  vec2 eye = vec2(.12, .06) + press * hand * .07;
  vec2 v = q - eye;
  float r = max(abs(v.x) * .62, abs(v.y)) + .001, deep = 1. / r + roll * .5 + time * .16;
  float side = step(abs(v.y), abs(v.x) * .62);
  float along = side > .5 ? v.y / r : v.x * .62 / r;
  float rib = abs(fract(deep * .9) - .5) * 2., strip = smoothstep(.84, .95, rib);
  float fade = exp(-1.05 / (r * 3.4));
  float rail = side * (1. - smoothstep(.02, .06, abs(abs(along) - .55)));
  float floorShine = (1. - side) * step(v.y, 0.) * .5;
  float brick = noise(vec2(along * 9., deep * 14.)) * .3 + .7;
  vec3 wall = one * (.1 + .22 * smoothstep(1., .2, rib)) * brick;
  vec3 col = wall * (.4 + 1.3 * fade) + two * strip * (.2 + fade) * (side + floorShine + (1. - side) * step(0., v.y) * .7) + two * rail * .16;
  col += two * exp(-r * r * 26.) * 1.1;
  float dust = step(.996, hash(floor(vec2(q.x * 60., q.y * 60. + time * 2.))));
  return col + dust * two * .07;
}`;

const BEAMS = `
float beam(vec2 q, vec2 from, float aim, float wide) {
  vec2 v = turn(aim) * (q - from);
  float reach = max(-v.y, 0.), open = .03 + reach * wide;
  return exp(-pow(v.x / open, 2.)) * smoothstep(0., .12, reach) / (1. + reach * .55);
}
vec3 scene(vec2 q) {
  float w = size.x / size.y, sway = sin(time * .17) * .1;
  float haze = .55 + .75 * cloud(q * 1.6 + vec2(time * .05, -time * .03 + roll * .3));
  float follow = press * hand.x * .12;
  float a = beam(q, vec2(-w * .82, 1.25), -.62 - sway - follow, .27) + .55 * beam(q, vec2(-w * .4, 1.25), -.2 + sway, .15);
  float b = beam(q, vec2(w * .82, 1.25), .62 + sway - follow, .27) + .55 * beam(q, vec2(w * .4, 1.25), .2 - sway, .15);
  float mote = step(.9975, hash(floor((q + vec2(time * .012, time * .02)) * 90.)));
  float stand = noise(vec2(q.x * 70., floor((q.y + 1.) * 22.) * 3.)) * smoothstep(.05, -.7, q.y);
  vec3 lit = one * a + two * b;
  return vec3(.004, .009, .014) + lit * haze * 1.7 + lit * stand * 1.2 + stand * vec3(.012, .016, .02) + lit * mote * 5.;
}`;

const PLACES = {
  marcador: LEDS,

  tunel: TUNNEL,
  focos: BEAMS,

  /* Player: printed dots in the club's colours */
  trama: `
vec3 scene(vec2 q) {
  vec2 v = turn(.42) * (q - vec2(0., roll * .3)); float cell = .047;
  vec2 id = floor(v / cell), f = fract(v / cell) - .5, c = turn(-.42) * ((id + .5) * cell) + vec2(0., roll * .3);
  float wave = cloud(c * 1.05 + vec2(time * .06, -time * .035)) * 1.25 - .28 + .22 * sin(c.x * 1.3 - c.y * 1.9 + time * .3) + .55 * near(c, 7.);
  float dot1 = smoothstep(.05, -.05, length(f) - .62 * clamp(wave, 0., 1.));
  float slab = smoothstep(-.01, .01, sin((q.x * .9 + q.y * .55) * 2.2 + .6));
  vec3 ground = one * mix(.2, .3, slab) + .004;
  return mix(ground, mix(one, two, .55) * (.75 + .5 * wave) + .012, dot1 * .85);
}`,

  /* NBA league: varnished maple with the arena lights sliding over it */
  parque: `
vec3 scene(vec2 q) {
  vec2 v = q - vec2(0., roll * .5); float w = .115, row = floor(v.x / w), off = hash(vec2(row, 1.)) * 1.7;
  float piece = floor((v.y + off) / .85), r = hash(vec2(row, piece)), r2 = hash(vec2(piece, row + 5.));
  vec2 f = vec2(fract(v.x / w), fract((v.y + off) / .85));
  float vein = noise(vec2(v.x * 60. + r * 40., v.y * 3.5 + r2 * 9.)) * .6 + noise(vec2(v.x * 150., v.y * 9. + r * 20.)) * .4;
  float gap = smoothstep(0., .03, min(f.x, 1. - f.x)) * smoothstep(0., .005, min(f.y, 1. - f.y));
  vec3 wood = mix(vec3(.36, .125, .022), vec3(.6, .24, .05), r * .75 + .25 * r2) * (.62 + .5 * vein) * mix(.35, 1., gap);
  float shine = 0.;
  for (int i = 0; i < 5; i++) { float x = (float(i) - 2.) * .78 + sin(time * .11 + float(i)) * .1 - press * hand.x * .1; float y = .5 * sin(float(i) * 2.3) + roll * .12; vec2 d = vec2((q.x - x) * 2.8, (q.y - y) * .75) + (vein - .5) * .22; shine += exp(-dot(d, d) * 2.6); }
  float court = max(1. - smoothstep(.006, .012, abs(length(v - vec2(-1.75, -.3)) - .95)), 1. - smoothstep(.006, .012, abs(length(v - vec2(1.75, -2.4)) - .95)));
  return wood * (.5 + shine * .55) + vec3(.2, .15, .1) * shine * shine * .28 * gap + court * vec3(.32, .29, .24) + near(q, 8.) * wood * .6;
}`,

  /* NBA players: the ball itself */
  cuero: `
vec3 scene(vec2 q) {
  vec2 v = q * 1. - vec2(0., roll * .3), g = v * 34., i = floor(g), f = fract(g);
  float a = 9., b = 9.; vec2 toward = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), s = o + .5 + (vec2(hash(i + o), hash(i + o + 17.)) - .5) * .7 - f; float d = dot(s, s);
    if (d < a) { b = a; a = d; toward = s; } else if (d < b) b = d;
  }
  float bump = smoothstep(0., .32, sqrt(b) - sqrt(a));
  vec2 c = v - vec2(.9, -.1); c.y = mod(c.y + 2.2, 4.4) - 2.2;
  float seam = min(min(abs(c.x + .25 * c.y * c.y * .5), abs(length(c - vec2(2.6, 0.)) - 1.9)), min(abs(length(c + vec2(2.7, 0.)) - 1.7), abs(c.y - .22 * sin(c.x * 1.2))));
  float groove = smoothstep(.012, .03, seam);
  vec2 lamp = mix(vec2(-.7 + .25 * sin(time * .2), .8), hand, press * .75) - q;
  float light = 1.15 / (1. + dot(lamp, lamp) * .75), glint = pow(max(0., dot(normalize(vec3(-toward * 1.3, .8)), normalize(vec3(lamp, .9)))), 14.);
  vec3 hide = mix(vec3(.2, .055, .014), vec3(.4, .13, .03), bump) * (.8 + .4 * noise(v * 3.));
  return mix(vec3(.012, .008, .006), hide * light + glint * bump * light * vec3(.2, .11, .05), groove);
}`,

  /* NBA simulator: shots falling into an unseen hoop */
  tiros: `
vec3 scene(vec2 q) {
  float w = size.x / size.y; vec2 rim = vec2(w * .74, .22 + roll * .12);
  vec3 col = mix(vec3(.045, .016, .008), vec3(.1, .036, .012), smoothstep(-1., 1., q.y)) * (.8 + .4 * cloud(q * 1.4));
  for (int i = 0; i < 18; i++) {
    float k = float(i), r = hash(vec2(k, 8.)), from = mix(-w * 1.05, rim.x - .5, r), high = .55 + .65 * hash(vec2(k, 2.)), low = -.95 + .3 * hash(vec2(k, 5.));
    float miss = step(.62, hash(vec2(k, 11.))), goal = rim.x + miss * (.16 - .32 * r);
    float t = (q.x - from) / (goal - from), y = mix(low, rim.y, t) + high * 4. * t * (1. - t);
    float rise = ((rim.y - low) + high * 4. * (1. - 2. * t)) / (goal - from), d = abs(q.y - y) / sqrt(1. + rise * rise), on = step(0., t) * step(t, 1.);
    float go = fract(time * .07 + r * 5.) * 1.35, trail = smoothstep(go - .4, go, t) * step(t, go), touch = near(vec2(q.x, y), 22.);
    vec3 hue = miss > .5 ? vec3(.2, .15, .13) : vec3(.5, .19, .03);
    col += on * hue * (smoothstep(.0055, .0015, d) * (.2 + trail * 1.3 + touch) + exp(-d * 60.) * trail * .3);
    float bt = min(go, 1.); vec2 ball = vec2(mix(from, goal, bt), mix(low, rim.y, bt) + high * 4. * bt * (1. - bt));
    col += hue * 1.7 * smoothstep(.024, .016, length(q - ball)) * step(go, 1.);
  }
  float hoop = abs(length((q - rim) * vec2(1., 3.2)) - .13);
  return col + vec3(.55, .16, .03) * smoothstep(.012, .004, hoop);
}`,

  /* NBA player: the net, in the team's colour */
  red: `
vec3 scene(vec2 q) {
  vec2 v = q - vec2(0., roll * .3);
  float swing = .05 * sin(v.y * 1.6 - time * .8) + .025 * sin(v.y * 3.7 + v.x * 2. - time * 1.3);
  v.x += swing; v += (q - hand) * near(q, 6.) * .45;
  vec2 g = vec2(v.x * 3.1, v.y * 2.1); g.x += .05 * sin(g.y * 6.283);
  vec2 k = vec2(g.x + g.y, g.x - g.y), f = abs(fract(k) - .5);
  float d1 = (.5 - f.x), d2 = (.5 - f.y), cord = .045;
  float over = step(.5, fract((floor(k.x + .5) + floor(k.y + .5)) * .5));
  float r1 = 1. - smoothstep(cord * .8, cord, d1), r2 = 1. - smoothstep(cord * .8, cord, d2);
  float twist1 = .7 + .3 * sin(k.y * 70. + d1 * 60.), twist2 = .7 + .3 * sin(k.x * 70. - d2 * 60.);
  float round1 = sqrt(max(0., 1. - pow(d1 / cord, 2.))), round2 = sqrt(max(0., 1. - pow(d2 / cord, 2.)));
  float rope = mix(max(r2 * round2 * twist2, 0.) * (1. - r1) + r1 * round1 * twist1, r1 * round1 * twist1 * (1. - r2) + r2 * round2 * twist2, over);
  float knot = smoothstep(.1, .075, length(vec2(d1, d2)));
  vec2 s = v + vec2(.05, -.07); vec2 sg = vec2(s.x * 3.1, s.y * 2.1), sk = abs(fract(vec2(sg.x + sg.y, sg.x - sg.y)) - .5);
  float shade = max(smoothstep(.1, .02, .5 - sk.x), smoothstep(.1, .02, .5 - sk.y));
  float lamp = .5 + .8 * exp(-pow(length(q - vec2(.7 + .3 * sin(time * .2), .7)) * .75, 2.));
  vec3 ground = mix(one, two, .25 * smoothstep(.2, .9, cloud(q * 1.1))) * .3 * lamp * (1. - .5 * shade) + .003;
  return ground + (vec3(.2, .19, .18) + two * .06) * max(rope, knot * .8) * lamp;
}`,
};

export type Place = keyof typeof PLACES;
/** Fine patterns dim behind the column of text, so small print stays easy to read. */
const FINE = new Set<Place>(["marcador", "red", "trama"]);
export const fragment = (place: Place) => TOOLS + PLACES[place] + end(FINE.has(place) ? 0.5 : 0);
