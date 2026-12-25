import * as THREE from "three";
import type { Kit } from "../landing/stadium/toolkit";

type Uniform<T = number> = { value: T };
/** Something that gives light: `shine` goes from 0, off, to 1. */
export type Lit = { mesh: THREE.Mesh | THREE.Sprite; shine: (amount: number) => void; grow?: (part: number) => void };

const LIGHT = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

/** Six-sided glass column, brighter at the top, with a lit lid. */
export function pillar(body: string, lid: string, height: number, strength: number): Lit {
  const material = new THREE.ShaderMaterial({
    // Not added to what is behind: the colour has to stay the one of the club.
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { body: { value: new THREE.Color(body) }, lid: { value: new THREE.Color(lid) }, power: { value: strength } },
    vertexShader: `
      varying float h; varying float top; varying float face;
      void main() {
        h = position.y / ${height.toFixed(3)};
        top = step(.5, normal.y);
        vec3 n = normalize(normalMatrix * normal);
        face = pow(1. - abs(n.z), 1.4);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 body, lid; uniform float power; varying float h; varying float top; varying float face;
      void main() {
        float glass = (.22 + .6 * h * h) * (.6 + .6 * face);
        float rim = smoothstep(1. - .09 / ${height.toFixed(3)}, 1., h);
        vec3 c = mix(mix(body * (.8 + .5 * face), lid, rim), mix(lid, vec3(1.), .12), top);
        gl_FragColor = vec4(c, mix(glass + rim * .8, .95, top) * power);
        #include <colorspace_fragment>
      }`,
  });
  // Open at the bottom: that lid would only be seen through the glass.
  const geometry = new THREE.CylinderGeometry(0.36, 0.36, height, 6).translate(0, height / 2, 0).toNonIndexed();
  geometry.computeVertexNormals();
  return { mesh: new THREE.Mesh(geometry, material), shine: (v) => { material.uniforms.power.value = strength * v; } };
}

/** Path of the ball: a thread that lights up towards its end, with a pulse running along it. */
export function beam(points: THREE.Vector3[], colour: string, radius: number, strength: number, delay: number, time: Uniform): Lit {
  const material = new THREE.ShaderMaterial({
    ...LIGHT,
    uniforms: { ink: { value: new THREE.Color(colour) }, power: { value: strength }, part: { value: 1 }, t: time },
    vertexShader: "varying float u; varying float edge; void main() { u = uv.x; vec3 n = normalize(normalMatrix * normal); edge = abs(n.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      uniform vec3 ink; uniform float power, part, t; varying float u; varying float edge;
      void main() {
        if (u > part) discard;
        float run = fract(t * .34 - ${delay.toFixed(2)});
        float back = run * 1.35 - u;
        float pulse = back > 0. ? exp(-back * 9.) : 0.;
        gl_FragColor = vec4(mix(ink, vec3(1.), pulse * .7), (.2 + .7 * u * u + pulse) * (.35 + .65 * edge) * power);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length - 1, radius, 7), material);
  return { mesh, shine: (v) => { material.uniforms.power.value = strength * v; }, grow: (v) => { material.uniforms.part.value = v; } };
}

/** Lamp that always faces the camera. */
export function glow(colour: string, shape: "soft" | "ring", strength = 1): Lit {
  const canvas = Object.assign(document.createElement("canvas"), { width: 96, height: 96 }), g = canvas.getContext("2d")!;
  const light = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  const stops: [number, string][] = shape === "soft"
    ? [[0, "#fff"], [0.12, "#ffffffb0"], [0.4, "#ffffff2e"], [1, "#fff0"]]
    : [[0, "#ffffff40"], [0.45, "#ffffff1a"], [0.62, "#ffffffe6"], [0.7, "#ffffff40"], [1, "#fff0"]];
  for (const [at, ink] of stops) light.addColorStop(at, ink);
  g.fillStyle = light;
  g.fillRect(0, 0, 96, 96);
  const material = new THREE.SpriteMaterial({ ...LIGHT, map: new THREE.CanvasTexture(canvas), color: colour, opacity: strength, toneMapped: false });
  return { mesh: new THREE.Sprite(material), shine: (v) => { material.opacity = strength * v; } };
}

/** Soft dark spot on the grass under somebody. */
export function shadow() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), g = canvas.getContext("2d")!, dark = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  dark.addColorStop(0, "#000000b8");
  dark.addColorStop(1, "#0000");
  g.fillStyle = dark;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  mesh.renderOrder = 1;
  return mesh;
}

const WIDE = 76, LONG = 58, HEAT = 3;
/** Dark pitch with the lines lit, and heat where the shots come from. */
export function floor(kit: Kit, tint: string, time: Uniform) {
  const lines = kit.texture(WIDE, LONG, kit.small ? 18 : 27, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, WIDE, LONG);
    g.translate(4, 2);
    g.strokeStyle = g.fillStyle = "#fff";
    g.lineWidth = 0.14;
    g.strokeRect(0, 0, 68, 69);
    g.strokeRect(13.84, 0, 40.32, 16.5);
    g.strokeRect(24.84, 0, 18.32, 5.5);
    const a = Math.asin(5.5 / 9.15);
    g.beginPath(); g.arc(34, 11, 9.15, a, Math.PI - a); g.stroke();
    g.beginPath(); g.arc(34, 11, 0.18, 0, 7); g.fill();
    g.beginPath(); g.moveTo(0, 52.5); g.lineTo(68, 52.5); g.stroke();
    g.beginPath(); g.arc(34, 52.5, 9.15, 0, 7); g.stroke();
  });
  lines.colorSpace = THREE.NoColorSpace;
  const cells = new Uint16Array(WIDE * HEAT * LONG * HEAT), amount = { value: 0 };
  const heat = new THREE.DataTexture(cells, WIDE * HEAT, LONG * HEAT, THREE.RedFormat, THREE.HalfFloatType);
  heat.minFilter = heat.magFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { lines: { value: lines }, heat: { value: heat }, amount, tint: { value: new THREE.Color(tint) }, t: time },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      uniform sampler2D lines, heat; uniform float amount, t; uniform vec3 tint; varying vec2 at;
      void main() {
        vec2 m = vec2(at.x * ${WIDE}. - ${WIDE / 2}., (1. - at.y) * ${LONG}. - 2.);
        float band = step(.5, fract(m.y / 11.));
        vec3 dye = mix(tint, vec3(dot(tint, vec3(.3, .6, .1))), .15);
        vec3 c = dye * (.085 + .05 * band) + vec3(.004, .008, .006);
        float h = texture2D(heat, at).r * amount;
        // Heat in steps, like the contour lines of a map.
        float level = floor(h * 7.) / 7., wire = fwidth(h * 7.);
        float ring = h > .1 ? 1. - smoothstep(0., wire * 1.5, abs(fract(h * 7.) - .02)) : 0.;
        vec3 hot = mix(dye * .8, vec3(1., .42, .08), smoothstep(.2, .85, h));
        c = mix(c, hot, level * .8) + hot * ring * .3;
        float line = texture2D(lines, at).r;
        c += vec3(.62, .72, .67) * line;
        float edge = smoothstep(38., 27., abs(m.x)) * smoothstep(55., 34., m.y) * smoothstep(-2., -.4, m.y);
        gl_FragColor = vec4(c, edge);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, LONG), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = LONG / 2 - 2;
  mesh.renderOrder = -1;
  return {
    mesh,
    warm: (v: number) => { amount.value = v; },
    setHeat(shots: { x: number; d: number; weight: number }[]) {
      // The more shots, the less each one adds: a full season does not burn the box.
      const share = Math.min(1.1, 5 / Math.sqrt(shots.length + 8));
      for (let j = 0; j < LONG * HEAT; j++) for (let i = 0; i < WIDE * HEAT; i++) {
        const x = i / HEAT - 4, d = LONG - 2 - j / HEAT;
        let sum = 0;
        for (const shot of shots) {
          const near = (shot.x - x) ** 2 + (shot.d - d) ** 2;
          if (near < 60) sum += shot.weight * Math.exp(-near / 7);
        }
        cells[j * WIDE * HEAT + i] = THREE.DataUtils.toHalfFloat(1 - Math.exp(-sum * share));
      }
      heat.needsUpdate = true;
    },
  };
}
