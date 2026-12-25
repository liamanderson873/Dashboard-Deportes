import * as THREE from "three";
import { UP, vec, type Kit } from "./toolkit";

type Uniform = { value: number };

function grassTexture({ texture, small, random }: Kit) {
  return texture(108, 80, small ? 18 : 28, (g) => {
    for (let i = 0; i < 15; i++) {
      g.fillStyle = i % 2 ? "#3a7434" : "#2f642c";
      g.fillRect(0, i * 5.5 - 1, 108, 5.5);
    }
    for (let i = 0; i < 42000; i++) {
      g.fillStyle = random() > 0.5 ? "rgba(255,255,190,.05)" : "rgba(0,30,8,.10)";
      g.fillRect(random() * 108, random() * 80, 0.1, 0.3);
    }
    // Lines to scale, in metres.
    g.translate(20, 10);
    g.strokeStyle = g.fillStyle = "rgba(246,250,242,.94)";
    g.lineWidth = 0.12;
    g.strokeRect(0, 0, 68, 69);
    g.strokeRect(13.84, 0, 40.32, 16.5);
    g.strokeRect(24.84, 0, 18.32, 5.5);
    const a = Math.asin(5.5 / 9.15);
    g.beginPath(); g.arc(34, 11, 9.15, a, Math.PI - a); g.stroke();
    g.beginPath(); g.arc(34, 11, 0.13, 0, 7); g.fill();
    g.beginPath(); g.moveTo(0, 52.5); g.lineTo(68, 52.5); g.stroke();
    g.beginPath(); g.arc(34, 52.5, 9.15, 0, 7); g.stroke();
  });
}

/** Grass whose blades come from a real photo, tiled at two scales so it never repeats in sight. */
export function createTurf(kit: Kit, photo: THREE.Texture) {
  photo.wrapS = photo.wrapT = THREE.MirroredRepeatWrapping;
  photo.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map: grassTexture(kit), roughness: 0.95, transparent: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.det = { value: photo };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D det;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec2 du = vMapUv * vec2(108., 80.);
        float d1 = texture2D(det, du * .42).r, d2 = texture2D(det, du.yx * .115 + .37).r;
        diffuseColor.rgb *= clamp(1. + (d1 - .5) * 2.9 + (d2 - .5) * 1.3, .3, 2.);`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(108, 80), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 30;
  floor.receiveShadow = true;
  return floor;
}

/** Loose blades moving in the wind around the shooter. */
export function createBlades({ small, random }: Kit, time: Uniform, day: Uniform) {
  const count = small ? 9000 : 26000;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0, 1, 0], 3));
  const off = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) off.set([(random() - 0.5) * 9, (random() - 0.5) * 11, 0.035 + random() * 0.055, random() * 6.28], i * 4);
  geometry.setAttribute("off", new THREE.InstancedBufferAttribute(off, 4));
  geometry.instanceCount = count;
  const blades = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { t: time, sol: day },
    vertexShader: `
      attribute vec4 off; uniform float t; varying float h; varying float z;
      void main() {
        h = position.y;
        float c = cos(off.w), s = sin(off.w);
        vec3 p = vec3(position.x * c, position.y * off.z, position.x * s);
        p.x += sin(t * 1.7 + off.x * 1.3 + off.y) * .022 * h * h + c * .02 * h;
        p.xz += off.xy;
        vec4 q = modelMatrix * vec4(p, 1.);
        z = q.z;
        gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: `
      uniform float sol; varying float h; varying float z;
      void main() {
        vec3 a = mix(vec3(.05, .13, .045), vec3(.068, .165, .058), step(.5, fract((z + 11.) / 11.)));
        gl_FragColor = vec4(mix(a, a * 3.1 + vec3(.05, .07, .0), h) * (1. + sol * .7), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  blades.frustumCulled = false;
  return blades;
}

const COLUMNS = 46, ROWS = 17;
/** Goal to scale. The net swells around the point the ball hits. */
export function createGoal() {
  const group = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.35 });
  const bar = (a: THREE.Vector3, b: THREE.Vector3) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, a.distanceTo(b), 14), white);
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
    mesh.castShadow = true;
    group.add(mesh);
  };
  bar(vec(-3.72, 0, 0), vec(-3.72, 2.5, 0));
  bar(vec(3.72, 0, 0), vec(3.72, 2.5, 0));
  bar(vec(-3.78, 2.5, 0), vec(3.78, 2.5, 0));

  const knots: [number, number][] = [], links: number[] = [];
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i <= COLUMNS; i++) {
      const k = j * (COLUMNS + 1) + i;
      knots.push([-3.7 + (7.4 * i) / COLUMNS, (2.3 * j) / ROWS]);
      if (i < COLUMNS) links.push(k, k + 1);
      if (j < ROWS) links.push(k, k + COLUMNS + 1);
    }
  }
  const position = new THREE.BufferAttribute(new Float32Array(knots.length * 3), 3);
  const back = new THREE.BufferGeometry().setAttribute("position", position);
  back.setIndex(links);
  const thread = new THREE.LineBasicMaterial({ color: "#fff", transparent: true, opacity: 0.42 });
  const net = new THREE.LineSegments(back, thread);
  net.frustumCulled = false;
  group.add(net);

  const sides: THREE.Vector3[] = [];
  for (const x of [-3.7, 3.7]) {
    for (let j = 0; j <= 14; j++) sides.push(vec(x, (2.44 * j) / 14, 0), vec(x, Math.min((2.44 * j) / 14, 2.3), -1.9));
    for (let k = 0; k <= 11; k++) sides.push(vec(x, 0, (-1.9 * k) / 11), vec(x, 2.44 - (0.14 * k) / 11, (-1.9 * k) / 11));
  }
  for (let i = 0; i <= COLUMNS; i++) sides.push(vec(-3.7 + (7.4 * i) / COLUMNS, 2.44, 0), vec(-3.7 + (7.4 * i) / COLUMNS, 2.3, -1.9));
  for (let k = 1; k <= 11; k++) sides.push(vec(-3.7, 2.44 - (0.14 * k) / 11, (-1.9 * k) / 11), vec(3.7, 2.44 - (0.14 * k) / 11, (-1.9 * k) / 11));
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(sides), thread));

  const swell = (hit: THREE.Vector3, amount: number) => {
    knots.forEach(([x, y], k) => {
      const near = (x - hit.x) ** 2 + (y - hit.y) ** 2;
      const held = Math.max(0, Math.min(1, Math.min(x + 3.7, 3.7 - x, y + 0.3, 2.5 - y) * 2.2));
      position.setXYZ(k, x, y, -1.9 - 0.12 * Math.sin((Math.PI * y) / 2.3) - amount * Math.exp(-near / 0.55) * held);
    });
    position.needsUpdate = true;
  };
  swell(vec(0, 1, 0), 0);
  return { group, swell };
}

const STEPS = 44, SIDES = 6;
/** Golden wake: a tube rebuilt along the last stretch of the flight. */
export function createTrail() {
  const geometry = new THREE.TubeGeometry(new THREE.LineCurve3(vec(0, 0, 0), vec(0, 0, 1)), STEPS, 0.035, SIDES);
  const material = new THREE.MeshBasicMaterial({ color: "#ffd35a", transparent: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const along = vec(0, 0, 0), side = vec(0, 0, 0), over = vec(0, 0, 0);
  const follow = (path: (t: number) => THREE.Vector3, t: number) => {
    const to = Math.max(0.002, t), from = Math.max(0, t - 0.42);
    const points = Array.from({ length: STEPS + 1 }, (_, i) => path(from + ((to - from) * i) / STEPS));
    let k = 0;
    points.forEach((p, i) => {
      along.subVectors(points[Math.min(STEPS, i + 1)], points[Math.max(0, i - 1)]).normalize();
      side.crossVectors(along, UP).normalize();
      over.crossVectors(side, along);
      const radius = 0.012 + 0.036 * (i / STEPS);
      for (let j = 0; j <= SIDES; j++) {
        const c = Math.cos((j / SIDES) * 2 * Math.PI) * radius, s = Math.sin((j / SIDES) * 2 * Math.PI) * radius;
        position.setXYZ(k++, p.x + c * side.x + s * over.x, p.y + c * side.y + s * over.y, p.z + c * side.z + s * over.z);
      }
    });
    position.needsUpdate = true;
  };
  return { mesh, material, follow };
}
