import * as THREE from "three";
import { ballArc } from "@/lib/shot-camera";
import type { ShotCloud } from "@/lib/shot-cloud";
import { createBall } from "./ball";
import { createBoard, type BoardData } from "./board";
import { createBlades, createGoal, createTrail, createTurf } from "./pitch";
import { createCourt, createShots } from "./shots";
import { createStands, createTunnel } from "./stands";
import { createKit, vec } from "./toolkit";

type Spot = { x: number; d: number; z: number };
export type StageGoal = { player: string; minute: string; start: Spot; end: Spot };
export type StageOptions = {
  goals: StageGoal[];
  board: BoardData;
  hoarding: string;
  motion: boolean;
  /** Walk out of the tunnel on arrival. */
  entrance: boolean;
};
export type Stage = {
  /** `x` is the chapter the reader is in, with decimals while moving between two. */
  render: (x: number, now: number, dt: number) => void;
  pick: (goal: number) => void;
  shoot: () => void;
  /** From the run-up until the ball has settled in the net. */
  playing: () => boolean;
  setDay: (day: boolean) => void;
  addShots: (football: ShotCloud, nba: ShotCloud | null) => void;
  point: (x: number, y: number) => void;
  resize: () => void;
  dispose: () => void;
};

type View = { eye: THREE.Vector3; target: THREE.Vector3; fov: number; right: number; down: number };
const NIGHT = new THREE.Color("#07110d"), DAY = new THREE.Color("#8fc3e6"), HALL = new THREE.Color("#1a100a");
const SLIDE = 3, DAWN = 1.1, ENTRANCE = 2.6;
/** Seconds: run-up, flight of the ball, and rest inside the net. */
const RUN = 0.45, FLIGHT = 1.35, REST = 1;

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const { smoothstep } = THREE.MathUtils;
const toScene = (p: Spot) => vec(p.x - 34, p.z, p.d);

/** The stadium of the presentation. Throws when the browser has no WebGL. */
export async function createStage(host: HTMLElement, { goals, board: boardData, hoarding, motion, entrance }: StageOptions): Promise<Stage> {
  const small = window.innerWidth < 760;
  const ratio = Math.min(window.devicePixelRatio, small ? 1.6 : 1.75);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-saira") || "sans-serif";
  const [photo] = await Promise.all([
    new THREE.TextureLoader().loadAsync("/immersive/turf-detail.jpg"),
    document.fonts.load(`italic 800 20px ${font}`),
    document.fonts.load(`700 20px ${font}`),
  ]);

  const kit = createKit(small, font, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const sky = NIGHT.clone();
  const fog = new THREE.Fog("#07110d", 55, 130);
  scene.background = sky;
  scene.fog = fog;
  const ambient = new THREE.HemisphereLight("#cfe6d8", "#16301f", 1.25);
  scene.add(ambient);
  const towers = [[-26, 34, 30], [30, 36, 26], [-34, 34, -16], [34, 34, -16]].map(([x, y, z]) => {
    const light = new THREE.DirectionalLight("#fff6e4", 0.9);
    light.position.set(x, y, z);
    light.castShadow = true;
    Object.assign(light.shadow.camera, { left: -26, right: 26, top: 30, bottom: -26, far: 110 });
    light.shadow.mapSize.setScalar(small ? 1024 : 2048);
    light.shadow.radius = 2;
    light.shadow.bias = -0.0004;
    scene.add(light);
    return light;
  });

  const time = { value: 0 }, sun = { value: 0 }, party = { value: 0 };
  const turf = createTurf(kit, photo), blades = createBlades(kit, time, sun), goal = createGoal(), ball = createBall(kit), trail = createTrail();
  const stands = createStands(kit, time, party, hoarding), tunnel = createTunnel(), board = createBoard(kit, boardData, stands.dark);
  const court = createCourt(kit, stands.dark);
  stands.group.add(tunnel, board.group);
  scene.add(turf, blades, goal.group, ball, trail.mesh, stands.group, court.group);
  let shots: ReturnType<typeof createShots> | null = null;

  // Camera
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 260);
  let width = 1, height = 1, narrow = small;
  let current = goals[0], start = toScene(current.start), end = toScene(current.end);
  let opening: View, views: View[] = [];
  const aim = () => {
    const back = start.clone().setY(0).normalize(), side = vec(back.z, 0, -back.x), n = narrow;
    opening = { eye: vec(n ? 0 : -5, n ? 9 : 8.5, n ? 34 : 33), target: vec(0, n ? 11 : 12.6, -20), fov: n ? 58 : 37, right: 0.215, down: 0.25 };
    views = [
      { eye: start.clone().addScaledVector(back, 1.7).addScaledVector(side, n ? -0.15 : -0.5).setY(0.42), target: start.clone().multiplyScalar(0.55).setY(1.1), fov: n ? 46 : 36, right: 0, down: 0 },
      { eye: vec(end.x * 0.4 + (n ? 0.6 : 2.6), 1.7, n ? 23 : 16.5), target: vec(n ? 0 : 0.1, 1.75, 0), fov: n ? 43 : 31, right: 0.215, down: 0.17 },
      { eye: vec(0, 47, 31), target: vec(0, 0, 17), fov: n ? 58 : 38, right: 0.19, down: 0.15 },
      { eye: vec(0, 1.4, n ? 22 : 14), target: vec(0, 1.4, 0), fov: n ? 43 : 34, right: 0.215, down: 0.15 },
      { eye: vec(n ? 0 : -5.5, n ? 19 : 13, n ? 21 : 19), target: vec(0, 0.4, n ? 6 : 5.4), fov: n ? 46 : 36, right: 0.19, down: 0.14 },
    ];
  };
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };
  const eye = vec(0, 0, 0), target = vec(0, 0, 0), doorway = { eye: vec(0, 1.9, 82), target: vec(0, 6.5, -20) };
  let entered = entrance && motion ? 0 : 1, intro = 0;
  const lens = (x: number, s: number) => {
    const u = intro + Math.min(3, s), from = Math.min(3, Math.floor(u));
    const k = from > 0 ? ease(u - from) : u - from;
    const a = views[from], b = views[from + 1], e = ease(Math.min(1, x)), door = entered * entered * (3 - 2 * entered);
    const mix = (key: "fov" | "right" | "down") => opening[key] + (a[key] + (b[key] - a[key]) * k - opening[key]) * e;
    eye.lerpVectors(a.eye, b.eye, k).lerpVectors(opening.eye, eye, e).lerpVectors(doorway.eye, eye, door);
    target.lerpVectors(a.target, b.target, k).lerpVectors(opening.target, target, e).lerpVectors(doorway.target, target, door);
    pointer.x += (pointer.toX - pointer.x) * 0.06;
    pointer.y += (pointer.toY - pointer.y) * 0.06;
    const sway = eye.distanceTo(target) * 0.035;
    camera.position.set(eye.x + pointer.x * sway, eye.y + Math.max(-0.2, -pointer.y * sway * 0.5), eye.z);
    camera.fov = mix("fov");
    // The subject sits beside the words on a wide screen and under them on a phone.
    camera.setViewOffset(width, height, narrow ? 0 : -width * mix("right") * 0.92, narrow ? -height * mix("down") : 0, width, height);
    camera.lookAt(target);
    if (shots) shots.uniforms.px.value = (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };

  // The shot: everything follows from the seconds since it started.
  let elapsed: number | null = null, flight = 0, drawn = -1;
  const path = (t: number) => toScene(ballArc(current.start, current.end, t)).add(vec(0, 0.16, 0));
  const drawBall = () => {
    if (drawn === flight) return;
    drawn = flight;
    renderer.shadowMap.needsUpdate = true;
    if (flight <= 1) ball.position.copy(path(flight));
    else {
      const k = flight - 1;
      ball.position.set(end.x, Math.max(0.16, end.y + 0.16 - 6.72 * k * k), -Math.min(1.95, k * 7) + Math.max(0, k - 0.35) * 0.8);
    }
    ball.rotation.set(-flight * 26, flight * 6, 0);
    trail.follow(path, Math.min(1, flight));
  };
  const scored = () => `${current.player}, ${current.minute}′`;
  const place = () => {
    elapsed = null;
    flight = intro = party.value = 0;
    goal.swell(end, 0);
    board.announce(null);
  };
  const shoot = () => {
    place();
    if (motion) { elapsed = 0; return; }
    flight = 1.28;
    intro = 1;
    goal.swell(end, 0.15);
    board.announce(scored());
  };
  const advance = (dt: number) => {
    if (elapsed === null) return;
    elapsed += dt;
    const p = clamp((elapsed - RUN) / FLIGHT), rest = clamp((elapsed - RUN - FLIGHT) / REST);
    // Slows down a little in the air, then crosses the line without stopping.
    flight = rest > 0 ? 1 + rest * 0.75 : p * (1.25 - 0.25 * p);
    const q = clamp((elapsed - 0.3) / 2.1);
    intro = q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2;
    const net = elapsed - RUN - FLIGHT - 0.16;
    if (net < 0) return;
    board.announce(scored());
    goal.swell(end, 0.95 * Math.exp(-net * 2.6) * Math.cos(net * 9));
    party.value = Math.max(0, 1 - net / 1.5);
    if (net > 1.5 && q === 1) elapsed = null;
  };
  const pick = (i: number) => {
    current = goals[i];
    start = toScene(current.start);
    end = toScene(current.end);
    drawn = -1;
    blades.position.set(start.x, 0, start.z - 1.5);
    aim();
    place();
  };

  let toDay = 0, day = 0, slide = 0, shot = false, goalShown = true;
  let slow = 0, quality = ratio;
  const resize = () => {
    if (!host.clientWidth) return;
    width = host.clientWidth;
    height = host.clientHeight;
    narrow = width < 760 || width < height * 0.9;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    aim();
  };
  /** Drops sharpness when the device cannot keep up. */
  const pace = (dt: number) => {
    if (dt >= 0.1) return;
    slow = Math.max(0, slow + (dt > 0.024 ? 1 : -0.5));
    if (slow <= 28 || quality <= 0.95) return;
    quality = Math.max(0.95, quality - 0.3);
    slow = 0;
    renderer.setPixelRatio(quality);
    resize();
  };

  const render: Stage["render"] = (x, now, dt) => {
    pace(dt);
    time.value = now / 1000;
    const s = Math.max(0, x - 1);
    if (!shot && x > 0.84) { shot = true; shoot(); }
    if (shot && x < 0.45) { shot = false; place(); }
    advance(dt);
    if (entered < 1) entered = Math.min(1, entered + dt / ENTRANCE);
    tunnel.visible = entered < 1;
    if (motion && x < 0.9 && (slide += dt) > SLIDE) { slide = 0; board.turn(); }
    day += THREE.MathUtils.clamp(toDay - day, -dt / DAWN, dt / DAWN);

    const hall = smoothstep(s, 2.15, 2.75), above = smoothstep(s, 0.25, 0.9) * (1 - smoothstep(s, 1.3, 1.8));
    turf.material.opacity = 1 - hall;
    turf.visible = hall < 0.99;
    goal.group.visible = hall < 0.6;
    stands.group.visible = hall < 0.55;
    blades.visible = s < 0.5;
    board.group.visible = !narrow || x < 0.45;
    trail.mesh.visible = ball.visible = s < 0.85;
    trail.material.opacity = 1 - smoothstep(s, 0.3, 0.8);
    court.group.visible = hall > 0.01;
    court.floor.opacity = hall;
    for (const arms of stands.arms) arms.visible = party.value > 0.04;
    if (shots) {
      shots.uniforms.f.value = s < 0.1 ? 0 : s;
      shots.points.visible = s >= 0.05;
      shots.points.geometry.setDrawRange(0, s < 1.98 ? shots.football : shots.total);
    }
    const light = ease(day) * (1 - above * 0.35);
    sun.value = light;
    sky.lerpColors(NIGHT, DAY, light * (1 - hall)).lerp(HALL, hall);
    fog.color.copy(sky);
    fog.near = 55 + light * 30;
    ambient.intensity = 1.05 + light * 1.6 - above * 0.4 + hall * 0.3;
    towers.forEach((tower, i) => {
      tower.intensity = ((i ? 0.95 : 1.25) * (1 - light) + (i ? 0.12 : 4.1) * light) * (1 - above * 0.45) * (1 - hall * 0.25);
    });
    if (ball.visible) drawBall();
    if (goal.group.visible !== goalShown) { goalShown = goal.group.visible; renderer.shadowMap.needsUpdate = true; }
    lens(x, s);
    renderer.render(scene, camera);
  };

  resize();
  pick(0);
  // Every shader and texture is prepared now, so the first scroll does not stutter.
  court.group.visible = true;
  lens(0, 0);
  await renderer.compileAsync(scene, camera);
  const culled: THREE.Object3D[] = [];
  scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, 2, 2);
  renderer.render(scene, camera);
  renderer.setScissorTest(false);
  for (const o of culled) o.frustumCulled = true;
  host.append(renderer.domElement);

  return {
    render, pick, shoot, resize,
    playing: () => elapsed !== null && elapsed < RUN + FLIGHT + 0.6,
    setDay(value) { toDay = value ? 1 : 0; if (!motion) day = toDay; },
    point(x, y) { pointer.toX = x; pointer.toY = y; },
    addShots(football, nba) {
      shots = createShots(football, nba);
      scene.add(shots.points);
    },
    dispose() {
      scene.traverse((o) => {
        const { geometry, material } = o as THREE.Mesh;
        geometry?.dispose();
        for (const m of material ? [material].flat() : []) {
          for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
          m.dispose();
        }
      });
      photo.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
