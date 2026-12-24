import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { UP, vec, type Kit } from "./toolkit";

type Uniform = { value: number };
/** x, y, z and the way the person looks. */
type Seat = [number, number, number, number];

const PLAIN = ["#c9ced2", "#20262c", "#39424b", "#6d7780", "#4a3b34", "#a99f8e", "#171b20"];
const SHIRTS = ["#1f4f9c", "#a3202f", "#e6e8ea", "#1d6b43", "#1f4f9c", "#e6e8ea", "#a3202f"];
const SKIN = ["#c99a78", "#a87652", "#e0b796", "#6d4a35"];
const HAIR = ["#17120e", "#2c1d13", "#4a3220", "#8a6a3f", "#7d7d7b"];
const RISE = 0.52, DEPTH = 0.82, SECTOR = 14.9;

function takeSeats({ small, random }: Kit, rows: number) {
  const seats: Seat[] = [];
  const aisle = (u: number, stairs: number) => { const q = (u * stairs) % 1; return q < 0.045 || q > 0.955; };
  const tier = (count: number, place: (row: number, u: number) => [number, number, number]) => {
    const stairs = count > 110 || (small && count > 60) ? 7 : 5;
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < count; i++) {
        if (random() < 0.06 || aisle((i + 0.5) / count, stairs)) continue;
        const [x, z, turn] = place(row, (i + 0.5 + (random() - 0.5) * 0.3) / count);
        seats.push([x, 1.5 + row * RISE + (random() - 0.5) * 0.08, z, turn]);
      }
    }
  };
  tier(small ? 120 : 190, (row, u) => [(u - 0.5) * 104, -13 - row * DEPTH, 0]);
  for (const s of [-1, 1]) tier(small ? 60 : 110, (row, u) => [s * (43 + row * DEPTH), -8 + u * 70, (-s * Math.PI) / 2]);
  return seats;
}

function person() {
  const profile: [number, number][] = [[0, -0.34], [0.17, -0.34], [0.165, -0.12], [0.215, 0.1], [0.2, 0.2], [0.08, 0.27], [0.065, 0.34]];
  const body = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 7).scale(1.12, 1, 0.66);
  const head = new THREE.SphereGeometry(0.105, 7, 5).scale(0.9, 1.12, 0.95).translate(0, 0.43, 0);
  const hair = new THREE.SphereGeometry(0.112, 7, 4, 0, 2 * Math.PI, 0, 1.75).scale(0.95, 1.1, 1).rotateX(-0.35).translate(0, 0.445, -0.012);
  const arm = (s: number) => new THREE.CapsuleGeometry(0.045, 0.42, 1, 5).rotateZ(-s * 0.32).translate(s * 0.27, 0.38, 0.02);
  return { body, head, hair, arms: mergeGeometries([arm(-1), arm(1)])! };
}

/** Jumps with the goal. Arms only exist while the crowd celebrates. */
function crowdMaterial(arms: boolean, time: Uniform, party: Uniform) {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uT = time;
    shader.uniforms.uF = party;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float jump; uniform float uT, uF;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float up = jump > .2 ? uF : 0.;
        ${arms ? "transformed *= step(.04, up);" : ""}
        transformed.y += up * abs(sin(uT * 6.4 + jump * 9.)) * .42;`);
  };
  material.customProgramCacheKey = () => `crowd-${arms}`;
  return material;
}

export function createStands(kit: Kit, time: Uniform, party: Uniform, boardText: string) {
  const { small, random } = kit;
  const group = new THREE.Group();
  const rows = small ? 13 : 22;
  const dark = new THREE.MeshStandardMaterial({ color: "#14231c", roughness: 1 });
  const seats = takeSeats(kit, rows);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), place = vec(0, 0, 0), scale = vec(1, 1, 1), color = new THREE.Color();
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];

  // One draw per block of seats, so blocks behind the camera cost nothing.
  const blocks = new Map<string, Seat[]>();
  const sector = ([x, , z, side]: Seat) => Math.floor(((side ? z + 8 : x + 52)) / SECTOR);
  for (const seat of seats) {
    const key = `${seat[3] ? Math.sign(seat[0]) : 0}:${sector(seat)}`;
    const block = blocks.get(key);
    if (block) block.push(seat); else blocks.set(key, [seat]);
  }
  const shapes = person();
  const calm = crowdMaterial(false, time, party), raised = crowdMaterial(true, time, party);
  const arms: THREE.InstancedMesh[] = [];
  for (const block of blocks.values()) {
    const jump = new THREE.InstancedBufferAttribute(new Float32Array(block.length), 1);
    const add = (shape: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(shape.clone().setAttribute("jump", jump), material, block.length);
      group.add(mesh);
      return mesh;
    };
    const body = add(shapes.body, calm), head = add(shapes.head, calm), hair = add(shapes.hair, calm), hands = add(shapes.arms, raised);
    block.forEach((seat, i) => {
      const [x, y, z, side] = seat;
      jump.array[i] = random();
      turn.setFromAxisAngle(UP, side + (random() - 0.5) * 0.7);
      matrix.compose(place.set(x, y, z), turn, scale.setScalar(0.92 + random() * 0.16));
      for (const mesh of [body, head, hair, hands]) mesh.setMatrixAt(i, matrix);
      const light = 0.5 + random() * 0.28 - Math.max(0, y - 6) * 0.022;
      color.set(random() < 0.46 ? SHIRTS[sector(seat) % 7] : pick(PLAIN)).multiplyScalar(light);
      body.setColorAt(i, color);
      hands.setColorAt(i, color);
      head.setColorAt(i, color.set(pick(SKIN)).multiplyScalar(light + 0.16));
      hair.setColorAt(i, color.set(pick(HAIR)).multiplyScalar(light + 0.1));
    });
    for (const mesh of [body, head, hair, hands]) {
      mesh.computeBoundingSphere();
      mesh.boundingSphere!.radius += 1;
    }
    arms.push(hands);
  }

  // Concrete steps and the stairs between blocks: x, y, z, length, side.
  const step = new THREE.BoxGeometry(1, 0.5, 0.8);
  const steps: number[][] = [], stairs: number[][] = [];
  for (let row = 0; row < rows; row++) {
    const y = 1.5 + row * RISE - 0.6;
    steps.push([0, y, -13 - row * DEPTH, 106, 0]);
    for (const s of [-1, 1]) steps.push([s * (43 + row * DEPTH), y, 27, 72, 1]);
    for (let q = 0; q <= 7; q++) stairs.push([(q / 7 - 0.5) * 104, y + 0.03, -13 - row * DEPTH, 1.15, 0]);
  }
  for (const [list, tint] of [[steps, "#3a4246"], [stairs, "#8b9296"]] as const) {
    const mesh = new THREE.InstancedMesh(step, new THREE.MeshStandardMaterial({ color: tint, roughness: 1 }), list.length);
    list.forEach(([x, y, z, length, side], i) => {
      turn.setFromAxisAngle(UP, (side * Math.PI) / 2);
      mesh.setMatrixAt(i, matrix.compose(place.set(x, y, z), turn, scale.set(length, 1, 1)));
    });
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const slope = (width: number, x: number, z: number, side: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.3, Math.hypot(rows * DEPTH, rows * RISE)), dark);
    mesh.rotation.set(Math.atan2(RISE, DEPTH), side, 0, "YXZ");
    mesh.position.set(x, 0.9 + (rows * RISE) / 2, z);
    group.add(mesh);
  };
  slope(120, 0, -13 - (rows * DEPTH) / 2, 0);
  slope(84, 43 + (rows * DEPTH) / 2, 27, -Math.PI / 2);
  slope(84, -43 - (rows * DEPTH) / 2, 27, Math.PI / 2);

  // Phones lighting up at random.
  const phones = 260, position = new Float32Array(phones * 3), phase = new Float32Array(phones);
  for (let i = 0; i < phones; i++) {
    const [x, y, z] = pick(seats);
    position.set([x, y + 0.5, z + 0.3], i * 3);
    phase[i] = random() * 100;
  }
  const flashes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(position, 3)).setAttribute("f", new THREE.BufferAttribute(phase, 1)),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time },
      vertexShader: `
        attribute float f; uniform float t; varying float a;
        void main() {
          a = pow(max(0., sin(t * .9 + f)), 90.);
          vec4 q = modelViewMatrix * vec4(position, 1.);
          gl_PointSize = a * 260. / -q.z;
          gl_Position = projectionMatrix * q;
        }`,
      fragmentShader: `
        varying float a;
        void main() { gl_FragColor = vec4(1., .97, .9, a * smoothstep(.5, 0., length(gl_PointCoord - .5))); }`,
    }),
  );
  flashes.frustumCulled = false;
  group.add(flashes);

  const words = kit.texture(80, 1, 24, (g) => {
    g.fillStyle = "#0f3d28";
    g.fillRect(0, 0, 80, 1);
    g.fillStyle = "#fff";
    g.font = `italic 800 .8px ${kit.font}`;
    for (let i = 4; i < 9; i++) g.fillText(i % 2 ? boardText : "Marcador", 1.5 + i * 9, 0.79);
  });
  const hoarding = new THREE.Mesh(
    new THREE.BoxGeometry(80, 1, 0.12),
    new THREE.MeshStandardMaterial({ map: words, emissive: "#fff", emissiveMap: words, emissiveIntensity: 0.35 }),
  );
  hoarding.position.set(0, 0.5, -6.5);
  group.add(hoarding);

  const lamp = new THREE.MeshBasicMaterial({ color: "#fffbe8" });
  const halo = kit.texture(128, 128, 1, (g) => {
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, "rgba(255,250,230,.95)");
    light.addColorStop(0.18, "rgba(255,246,215,.4)");
    light.addColorStop(1, "rgba(255,240,200,0)");
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
  });
  for (const x of [-38, 38]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 27, 8), dark);
    mast.position.set(x, 13, -31);
    group.add(mast);
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 3; j++) {
        const light = new THREE.Mesh(new THREE.CircleGeometry(0.52, 16), lamp);
        light.position.set(x + (i - 2) * 1.35, 26 + j * 1.35, -30.6);
        group.add(light);
      }
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.8 }));
    glow.scale.set(26, 20, 1);
    glow.position.set(x, 27.4, -30);
    group.add(glow);
  }
  return { group, dark, arms };
}

/** Dressing-room tunnel: the camera walks out of it on the first visit. */
export function createTunnel() {
  const group = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: "#2a3330", roughness: 0.9 });
  const light = new THREE.MeshBasicMaterial({ color: "#eef6e4" });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  box(0.4, 4.4, 26, -3.2, 2.2, 73, wall);
  box(0.4, 4.4, 26, 3.2, 2.2, 73, wall);
  box(6.8, 0.4, 26, 0, 4.4, 73, wall);
  for (let i = 0; i < 6; i++) box(3.4, 0.06, 0.3, 0, 4.16, 62 + i * 4, light);
  return group;
}
