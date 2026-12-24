import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ballArc } from "@/lib/shot-camera";
import type { Point3 } from "@/lib/shot-geometry";
import { createBall } from "../landing/stadium/ball";
import { createGoal, createTrail, createTurf } from "../landing/stadium/pitch";
import { createStands } from "../landing/stadium/stands";
import { createKit, vec } from "../landing/stadium/toolkit";

export type SceneShot = {
  key: string;
  start: Point3;
  /** Where the ball ended; a save or a block stops it before the line. */
  end: Point3 | null;
  /** Where it crossed, or was going to cross, the goal line. */
  mouth: Point3 | null;
  kind: "goal" | "target" | "off";
  colour: string | null;
  radius: number;
};
export type SceneView = "field" | "goal";
export type ShotScene = {
  setShots: (shots: SceneShot[]) => void;
  /** Sends the camera behind the shooter and plays the shot. Null goes back to the whole view. */
  play: (key: string | null) => void;
  setView: (view: SceneView) => void;
  dispose: () => void;
};

export const TONES = { goal: "#ffd35a", target: "#ffffff", off: "#b9c7bf" } as const;
const NIGHT = "#07110d", STEPS = 26, SIDES = 6;
const toScene = (p: Point3) => vec(p.x - 34, p.z, p.d);
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

type Mark = SceneShot & { group: THREE.Group; arc: THREE.Mesh | null; paint: THREE.MeshBasicMaterial[]; hit: THREE.Mesh; dot: THREE.Group | null };

/** Every shot of the selection inside the stadium. Throws when the browser has no WebGL. */
export async function createShotScene(host: HTMLElement, { motion, onPick, onHover }: {
  motion: boolean;
  onPick: (key: string | null) => void;
  onHover: (key: string | null, x: number, y: number) => void;
}): Promise<ShotScene> {
  const small = window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-saira") || "sans-serif";
  const photo = await new THREE.TextureLoader().loadAsync("/immersive/turf-detail.jpg");

  const kit = createKit(small, font, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(NIGHT, 60, 130);
  scene.add(new THREE.HemisphereLight("#cfe6d8", "#16301f", 1.5));
  for (const [x, y, z] of [[-26, 34, 30], [34, 34, -16]]) {
    const light = new THREE.DirectionalLight("#fff6e4", 1.7);
    light.position.set(x, y, z);
    scene.add(light);
    if (x > 0) continue;
    light.castShadow = true;
    Object.assign(light.shadow.camera, { left: -26, right: 26, top: 30, bottom: -26, far: 110 });
    light.shadow.mapSize.setScalar(small ? 1024 : 2048);
    light.shadow.bias = -0.0004;
  }
  const time = { value: 0 }, party = { value: 0 };
  const goal = createGoal(), ball = createBall(kit), trail = createTrail();
  // The small crowd is enough here: the shots are the subject.
  const stands = createStands({ ...kit, small: true }, time, party, "Marcador");
  ball.visible = trail.mesh.visible = false;
  const turf = createTurf(kit, photo);
  // It is see-through at its edges: painted first, or it would cover the shots.
  turf.renderOrder = -1;
  scene.add(turf, goal.group, ball, trail.mesh, stands.group);

  // Camera: free orbit around the box, and flights to each fixed view.
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 260);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enableZoom: false, enablePan: false, rotateSpeed: 0.45, minPolarAngle: 0.15, maxPolarAngle: 1.5 });
  // A vertical swipe keeps scrolling the page; a horizontal one turns the pitch.
  canvas.style.touchAction = "pan-y";
  let view: SceneView = "field", chosen: Mark | null = null, aspect = 1;
  /** `side` moves the picture to the right, clear of the facts about the shot. */
  type Lens = { eye: THREE.Vector3; target: THREE.Vector3; fov: number; side: number };
  let side = 0;
  const lens = (): Lens => {
    const narrow = aspect < 1.3;
    if (chosen?.end) {
      const start = toScene(chosen.start), end = toScene(chosen.end), back = start.clone().sub(end).setY(0).normalize();
      return { eye: start.clone().addScaledVector(back, 6.5).addScaledVector(vec(back.z, 0, -back.x), 1.3).setY(2.5), target: start.clone().lerp(end, 0.8).lerp(vec(0, 0, 0), 0.3).setY(1.5), fov: narrow ? 58 : 40, side: narrow ? 0 : 0.11 };
    }
    if (view === "goal") return { eye: vec(narrow ? 0 : -1.6, 1.9, 12.5), target: vec(0, 1.5, 0), fov: narrow ? 46 : 34, side: 0 };
    return { eye: vec(narrow ? -8 : -14, narrow ? 24 : 15, narrow ? 38 : 34), target: vec(0, 0.5, narrow ? 12 : 8.5), fov: narrow ? 52 : 34, side: 0 };
  };
  let flight: { from: Lens; to: Lens; at: number; span: number } | null = null;
  const travel = (seconds: number) => {
    const to = lens();
    flight = { from: { eye: camera.position.clone(), target: controls.target.clone(), fov: camera.fov, side }, to, at: 0, span: motion ? seconds : 0 };
    controls.enabled = false;
    wake();
  };

  // The shots
  const marks = new THREE.Group();
  scene.add(marks);
  let list: Mark[] = [], born = 0;
  const flat = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), rim = new THREE.RingGeometry(1, 1.22, 40).rotateX(-Math.PI / 2);
  const seed = new THREE.SphereGeometry(1, 20, 14), halo = new THREE.RingGeometry(1.35, 1.75, 32);
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const build = (shot: SceneShot): Mark => {
    const group = new THREE.Group(), start = toScene(shot.start), tone = TONES[shot.kind], paint: THREE.MeshBasicMaterial[] = [];
    const ink = (color: string, opacity: number, extra?: THREE.MeshBasicMaterialParameters) => {
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, ...extra });
      material.userData.full = opacity;
      paint.push(material);
      return material;
    };
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material, at: THREE.Vector3, size: number) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(at);
      mesh.scale.setScalar(size);
      group.add(mesh);
      return mesh;
    };
    place(flat, ink(shot.colour ?? tone, shot.kind === "off" ? 0.45 : 0.95), start.clone().setY(0.04), shot.radius * 0.62);
    place(rim, ink(shot.kind === "goal" ? TONES.goal : "#ffffff", shot.kind === "off" ? 0.4 : 0.95), start.clone().setY(0.05), shot.radius * 0.62);
    const hit = place(seed, unseen, start.clone().setY(0.4), Math.max(1, shot.radius * 0.8));
    hit.userData.key = shot.key;
    let arc: THREE.Mesh | null = null, dot: THREE.Group | null = null;
    if (shot.end) {
      const end = shot.end, points = Array.from({ length: STEPS + 1 }, (_, i) => toScene(ballArc(shot.start, end, i / STEPS)).add(vec(0, 0.1, 0)));
      const thick = shot.kind === "goal" ? 0.085 : shot.kind === "target" ? 0.05 : 0.03;
      arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), STEPS, thick, SIDES), ink(tone, shot.kind === "off" ? 0.4 : 0.92));
      group.add(arc);
    }
    if (shot.mouth) {
      dot = new THREE.Group();
      const at = toScene(shot.mouth), size = shot.kind === "goal" ? 0.17 : 0.125;
      const sphere = new THREE.Mesh(seed, ink(shot.colour ?? tone, shot.kind === "off" ? 0.6 : 1));
      sphere.userData.key = shot.key;
      dot.add(sphere);
      if (shot.kind === "goal") dot.add(new THREE.Mesh(halo, ink(TONES.goal, 1, { side: THREE.DoubleSide })));
      dot.position.copy(at);
      dot.scale.setScalar(size);
      group.add(dot);
    }
    marks.add(group);
    return { ...shot, group, arc, paint, hit, dot };
  };
  /** Dims what is not being looked at. */
  let hovered: string | null = null;
  const shade = () => {
    for (const mark of list) {
      const quiet = chosen ? (mark === chosen ? 1 : 0.07) : hovered && hovered !== mark.key ? 0.3 : 1;
      for (const material of mark.paint) material.opacity = material.userData.full * quiet;
      // Up close the marks on the grass would hide the shot itself.
      for (const material of mark.paint.slice(0, 2)) material.opacity *= mark === chosen ? 0.3 : view === "goal" ? 0 : 1;
      if (mark.arc) {
        const material = mark.arc.material as THREE.MeshBasicMaterial;
        material.opacity *= mark === chosen ? 0.35 : view === "goal" && !chosen ? 0.16 : 1;
      }
      if (mark.dot) mark.dot.visible = view === "goal" && !chosen;
    }
  };

  // One shot being played
  let clock: number | null = null, span = 1;
  const drawBall = (seconds: number) => {
    if (!chosen?.end) return;
    const { start, end } = chosen, t = clamp(seconds / span), after = Math.max(0, seconds - span), hit = toScene(end);
    const path = (k: number) => toScene(ballArc(start, end, k)).add(vec(0, 0.16, 0));
    ball.position.copy(path(t));
    if (after > 0 && chosen.kind === "goal") ball.position.set(hit.x, Math.max(0.16, hit.y + 0.16 - 6.7 * after * after), -Math.min(1.8, after * 7));
    ball.rotation.set(-t * 26, t * 6, 0);
    trail.follow(path, t);
    goal.swell(hit, chosen.kind === "goal" && after > 0.12 ? 0.55 * Math.exp(-(after - 0.12) * 2.6) * Math.abs(Math.cos((after - 0.12) * 7)) : 0);
    party.value = chosen.kind === "goal" && after > 0 ? clamp(after * 3) * clamp(3.4 - after) : 0;
  };

  // Drawn only while something moves.
  let frame = 0, last = 0, still = 0;
  const step = (now: number) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    time.value += dt;
    let busy = false;
    if (flight) {
      flight.at += dt;
      const k = flight.span ? ease(clamp(flight.at / flight.span)) : 1;
      camera.position.lerpVectors(flight.from.eye, flight.to.eye, k);
      controls.target.lerpVectors(flight.from.target, flight.to.target, k);
      camera.fov = flight.from.fov + (flight.to.fov - flight.from.fov) * k;
      side = flight.from.side + (flight.to.side - flight.from.side) * k;
      const { clientWidth: width, clientHeight: height } = host;
      camera.setViewOffset(width, height, -side * width, 0, width, height);
      camera.lookAt(controls.target);
      busy = true;
      if (k === 1) { flight = null; controls.enabled = true; }
    } else busy = controls.update();
    if (clock !== null) {
      clock += dt;
      drawBall(clock);
      if (clock < span + 3.6) busy = true; else clock = null;
    }
    if (born < 1) {
      born = motion ? Math.min(1, born + dt / 1.5) : 1;
      list.forEach((mark, i) => {
        const k = clamp((born * 1.5 - (i / list.length) * 0.8) / 0.7);
        mark.arc?.geometry.setDrawRange(0, Math.round(k * STEPS) * SIDES * 6);
        mark.group.visible = k > 0;
      });
      busy = true;
    }
    renderer.render(scene, camera);
    // A few frames more, so the last change is always on screen.
    still = busy ? 0 : still + 1;
    frame = still < 4 ? requestAnimationFrame(step) : 0;
    if (!frame) last = 0;
  };
  function wake() { still = 0; if (!frame) frame = requestAnimationFrame(step); }
  controls.addEventListener("change", wake);
  controls.addEventListener("start", wake);

  const ray = new THREE.Raycaster();
  const under = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
    const targets = list.flatMap((mark) => (view === "goal" ? mark.dot?.children[0] ?? [] : mark.hit));
    return (ray.intersectObjects(targets, false)[0]?.object.userData.key as string | undefined) ?? null;
  };
  let down: [number, number] | null = null;
  const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
  const release = (e: PointerEvent) => {
    const tap = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6;
    down = null;
    if (tap && !chosen) { const key = under(e); if (key) onPick(key); }
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || down || chosen || flight) return;
    const key = under(e), box = canvas.getBoundingClientRect();
    canvas.style.cursor = key ? "pointer" : "grab";
    onHover(key, e.clientX - box.left, e.clientY - box.top);
    if (key !== hovered) { hovered = key; shade(); wake(); }
  };
  const leave = () => { onHover(null, 0, 0); if (hovered) { hovered = null; shade(); wake(); } };
  canvas.addEventListener("pointerdown", press);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    aspect = width / height;
    renderer.setSize(width, height);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    travel(0);
  };
  host.append(canvas);
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  fit();

  return {
    setShots(shots) {
      for (const mark of list) {
        marks.remove(mark.group);
        mark.arc?.geometry.dispose();
        mark.paint.forEach((material) => material.dispose());
      }
      const key = chosen?.key;
      list = shots.map(build);
      chosen = list.find((mark) => mark.key === key) ?? null;
      hovered = null;
      born = 0;
      shade();
      wake();
    },
    play(key) {
      const next = list.find((mark) => mark.key === key && mark.end) ?? null;
      if (!next && !chosen) return;
      chosen = next;
      hovered = null;
      onHover(null, 0, 0);
      party.value = 0;
      goal.swell(vec(0, 1, 0), 0);
      ball.visible = trail.mesh.visible = next !== null;
      clock = null;
      if (next?.end) {
        span = Math.min(1.5, Math.max(0.55, toScene(next.start).distanceTo(toScene(next.end)) / 20));
        // The ball waits for the camera to arrive.
        clock = motion ? -1.15 : span;
        drawBall(clock);
      }
      shade();
      travel(1);
    },
    setView(to) {
      if (to === view) return;
      view = to;
      shade();
      travel(1.1);
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        const { geometry, material } = object as THREE.Mesh;
        geometry?.dispose();
        for (const one of [material].flat()) {
          if (!one) continue;
          const { map, bumpMap } = one as THREE.MeshPhysicalMaterial;
          map?.dispose();
          bumpMap?.dispose();
          one.dispose();
        }
      });
      photo.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
