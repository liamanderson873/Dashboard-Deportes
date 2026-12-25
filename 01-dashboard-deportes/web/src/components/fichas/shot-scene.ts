import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ballAt } from "@/lib/recreation";
import { ballArc } from "@/lib/shot-camera";
import type { Point3 } from "@/lib/shot-geometry";
import { apart, pillarHeight } from "@/lib/shot-light";
import { createBall } from "../landing/stadium/ball";
import { createGoal, createTrail, createTurf } from "../landing/stadium/pitch";
import { createKit, UP, vec } from "../landing/stadium/toolkit";
import { createActors, paceAt, type Cast } from "../recreation/actors";
import { beam, floor, glow, pillar, shadow, type Lit } from "./shot-paint";

export type SceneShot = {
  key: string;
  start: Point3;
  /** Where the ball ended; a save or a block stops it before the line. */
  end: Point3 | null;
  /** Where it crossed, or was going to cross, the goal line. */
  mouth: Point3 | null;
  kind: "goal" | "target" | "off";
  colour: string | null;
  xg: number | null;
};
export type SceneView = "field" | "goal";
export type ShotScene = {
  setShots: (shots: SceneShot[]) => void;
  /** Brings one shot forward without moving the camera. */
  point: (key: string | null) => void;
  /** Sends the camera behind the shooter and plays the shot with its shooter and goalkeeper. Null goes back to the whole view. */
  play: (key: string | null, cast?: Cast | null) => void;
  setView: (view: SceneView) => void;
  dispose: () => void;
};

export const TONES = { goal: "#ffd35a", target: "#ffffff", off: "#8fa39a" } as const;
const STEPS = 40;
const toScene = (p: Point3) => vec(p.x - 34, p.z, p.d);
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Frees what a group holds in the graphics card. */
function release(group: THREE.Object3D) {
  group.traverse((object) => {
    const { geometry, material } = object as THREE.Mesh;
    geometry?.dispose();
    for (const one of [material].flat()) {
      if (!one) continue;
      const { map, bumpMap, uniforms } = one as THREE.MeshPhysicalMaterial & Partial<THREE.ShaderMaterial>;
      map?.dispose();
      bumpMap?.dispose();
      for (const { value } of Object.values(uniforms ?? {})) if (value instanceof THREE.Texture) value.dispose();
      one.dispose();
    }
  });
}

type Mark = SceneShot & { group: THREE.Group; body: Lit[]; flight: Lit | null; dot: THREE.Group | null; dots: Lit[]; hit: THREE.Mesh; shine: number };

/** Every shot of the selection as light over a dark pitch. Throws when the browser has no WebGL. */
export async function createShotScene(host: HTMLElement, { motion, tint, onPick, onHover }: {
  motion: boolean;
  /** Colour of the grass and of the heat. */
  tint: string;
  onPick: (key: string | null) => void;
  onHover: (key: string | null, x: number, y: number) => void;
}): Promise<ShotScene> {
  const small = window.innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
  const canvas = renderer.domElement;
  const kit = createKit(small, "sans-serif", renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#3b4a43", 2.4));
  const key = new THREE.DirectionalLight("#ffffff", 2);
  key.position.set(-12, 20, 24);
  scene.add(key);
  const time = { value: 0 };
  const goal = createGoal(), ball = createBall(kit), trail = createTrail(), ground = floor(kit, tint, time);
  ball.castShadow = false;
  ball.visible = trail.mesh.visible = false;
  // Wave that leaves the net when a goal is played.
  const wave = glow("#ffd35a", "ring");
  wave.mesh.visible = false;
  scene.add(ground.mesh, goal.group, ball, trail.mesh, wave.mesh);
  // Whoever shoots and saves the shot being played, each on a soft shadow.
  const actors = createActors(scene), blob = shadow(), shadows: THREE.Mesh[] = [];
  let cast: Cast | null = null, turf: ReturnType<typeof createTurf> | null = null, grass = 0;
  /** Real grass for the replay, loaded with the first one. */
  const sow = async () => {
    const photo = await new THREE.TextureLoader().loadAsync("/immersive/turf-detail.jpg").catch(() => null);
    if (!photo || turf) return;
    turf = createTurf(kit, photo);
    turf.material.color.set("#6da06c");
    turf.renderOrder = 0;
    scene.add(turf);
    wake();
  };

  // Camera: free orbit around the box, and flights to each fixed view.
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 260);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enableZoom: false, enablePan: false, rotateSpeed: 0.45, minPolarAngle: 0.15, maxPolarAngle: 1.5 });
  // A vertical swipe keeps scrolling the page; a horizontal one turns the pitch.
  canvas.style.touchAction = "pan-y";
  let view: SceneView = "field", chosen: Mark | null = null, aspect = 1, touched = false;
  /** `side` moves the picture to the right, clear of the facts about the shot. */
  type Lens = { eye: THREE.Vector3; target: THREE.Vector3; fov: number; side: number };
  let side = 0;
  const lens = (): Lens => {
    const narrow = aspect < 1.3;
    if (chosen && cast) {
      const eye = vec(0, 0, 0), target = vec(0, 0, 0), fov = actors.behind(clock ?? cast.play.flight, narrow ? 1.25 : 1, eye, target);
      return { eye, target, fov: fov + (narrow ? 8 : 0), side: narrow ? 0 : 0.13 };
    }
    if (chosen?.end) {
      const start = toScene(chosen.start), end = toScene(chosen.end), back = start.clone().sub(end).setY(0).normalize();
      return { eye: start.clone().addScaledVector(back, 6.5).addScaledVector(vec(back.z, 0, -back.x), 1.3).setY(2.5), target: start.clone().lerp(end, 0.8).lerp(vec(0, 0, 0), 0.3).setY(1.5), fov: narrow ? 58 : 40, side: narrow ? 0 : 0.11 };
    }
    if (view === "goal") return { eye: vec(narrow ? 0 : -1.6, 1.9, 12.5), target: vec(0, 1.5, 0), fov: narrow ? 46 : 34, side: 0 };
    return { eye: vec(narrow ? -8 : -16, narrow ? 26 : 16, narrow ? 40 : 37), target: vec(0, 0, narrow ? 12 : 11.5), fov: narrow ? 52 : 31, side: 0 };
  };
  let flight: { from: Lens; to: Lens; at: number; span: number } | null = null;
  const travel = (seconds: number) => {
    const to = lens();
    flight = { from: { eye: camera.position.clone(), target: controls.target.clone(), fov: camera.fov, side }, to, at: 0, span: motion ? seconds : 0 };
    controls.enabled = false;
    touched = false;
    wake();
  };

  // The shots
  const marks = new THREE.Group();
  scene.add(marks);
  let list: Mark[] = [], born = 0;
  const seed = new THREE.SphereGeometry(1, 20, 14), tube = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0);
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const build = (shot: SceneShot, spot: { x: number; d: number }, i: number): Mark => {
    const group = new THREE.Group(), tone = TONES[shot.kind], own = shot.colour ?? tone, high = pillarHeight(shot.xg);
    const foot = toScene({ ...spot, z: 0 }), faint = shot.kind === "off";
    const column = pillar(own, shot.kind === "goal" ? TONES.goal : own, high, faint ? 0.5 : 1);
    const lamp = glow(shot.kind === "goal" ? TONES.goal : own, "soft", faint ? 0.25 : shot.kind === "goal" ? 0.9 : 0.5);
    column.mesh.position.copy(foot);
    lamp.mesh.position.copy(foot).setY(high);
    lamp.mesh.scale.setScalar(shot.kind === "goal" ? 3.4 : 2);
    group.add(column.mesh, lamp.mesh);
    const hit = new THREE.Mesh(tube, unseen);
    hit.position.copy(foot);
    hit.scale.set(0.85, high + 0.7, 0.85);
    hit.userData.key = shot.key;
    group.add(hit);
    let arc: Lit | null = null, dot: THREE.Group | null = null;
    const dots: Lit[] = [];
    if (shot.end) {
      const end = shot.end, from = { ...shot.start, ...spot };
      const points = Array.from({ length: STEPS + 1 }, (_, k) => toScene(ballArc(from, end, k / STEPS)).add(vec(0, 0.12, 0)));
      arc = beam(points, tone, shot.kind === "goal" ? 0.1 : faint ? 0.035 : 0.055, faint ? 0.4 : 1, i * 0.37, time);
      group.add(arc.mesh);
    }
    if (shot.mouth) {
      dot = new THREE.Group();
      const ink = new THREE.MeshBasicMaterial({ color: own, transparent: true, toneMapped: false });
      const sphere = new THREE.Mesh(seed, ink);
      sphere.userData.key = shot.key;
      sphere.scale.setScalar(shot.kind === "goal" ? 0.15 : 0.11);
      const halo = glow(tone, shot.kind === "goal" ? "ring" : "soft", faint ? 0.35 : 0.9);
      halo.mesh.scale.setScalar(shot.kind === "goal" ? 0.95 : 0.55);
      dots.push(halo, { mesh: sphere, shine: (v) => { ink.opacity = (faint ? 0.65 : 1) * v; } });
      dot.add(sphere, halo.mesh);
      dot.position.copy(toScene(shot.mouth));
      group.add(dot);
    }
    marks.add(group);
    return { ...shot, group, body: [column, lamp], flight: arc, dot, dots, hit, shine: 1 };
  };
  let hovered: string | null = null;
  /** Dims what is not being looked at, little by little. */
  const shade = (dt: number) => {
    let busy = false;
    if (turf) {
      const wanted = cast ? 1 : 0;
      grass = !motion || Math.abs(wanted - grass) < 0.02 ? wanted : grass + (wanted - grass) * Math.min(1, dt * 5);
      turf.material.opacity = grass;
      turf.visible = grass > 0;
      ground.mesh.visible = grass < 1;
      if (grass !== wanted) busy = true;
    }
    for (const mark of list) {
      const goalView = view === "goal" && !chosen;
      const wanted = chosen ? (mark === chosen ? 1 : 0) : hovered ? (hovered === mark.key ? 1.25 : 0.16) : 1;
      const left = wanted - mark.shine;
      mark.shine = !motion || Math.abs(left) < 0.01 ? wanted : mark.shine + left * Math.min(1, dt * 10);
      if (mark.shine !== wanted) busy = true;
      // Up close the columns would hide the shot itself.
      for (const lit of mark.body) lit.shine(mark.shine * (goalView || mark === chosen ? 0 : 1));
      mark.flight?.shine(mark.shine * (mark === chosen ? 0.5 : goalView ? 0.1 : 1));
      for (const lit of mark.dots) lit.shine(mark.shine);
      if (mark.dot) mark.dot.visible = goalView;
    }
    return busy;
  };

  // One shot being played
  let clock: number | null = null, span = 1;
  const drawBall = (seconds: number) => {
    if (!chosen?.end) return;
    if (cast) {
      const { play } = cast, after = seconds - play.flight, hit = vec(play.end[0], play.end[1], 0);
      actors.place(seconds, ball);
      actors.feet().forEach((foot, i) => shadows[i].position.set(foot.x, 0.02, foot.z));
      trail.mesh.visible = seconds > 0.01;
      trail.follow((k) => vec(...ballAt(play, k * play.flight)), clamp(seconds / play.flight) * 0.999);
      goal.swell(hit, play.ending === "goal" && after > 0.06 ? 0.62 * Math.exp(-(after - 0.06) * 2.4) * (0.72 + 0.28 * Math.cos((after - 0.06) * 17)) : 0);
      wave.mesh.visible = play.ending === "goal" && after > 0 && after < 1.2;
      wave.mesh.position.set(hit.x, hit.y, -0.4);
      wave.mesh.scale.setScalar(0.6 + Math.max(0, after) * 9);
      wave.shine(clamp(1 - after / 1.2));
      return;
    }
    const { start, end } = chosen, t = clamp(seconds / span), after = Math.max(0, seconds - span), hit = toScene(end);
    const path = (k: number) => toScene(ballArc(start, end, k)).add(vec(0, 0.16, 0));
    ball.position.copy(path(t));
    if (after > 0 && chosen.kind === "goal") ball.position.set(hit.x, Math.max(0.16, hit.y + 0.16 - 6.7 * after * after), -Math.min(1.8, after * 7));
    ball.rotation.set(-t * 26, t * 6, 0);
    trail.follow(path, t);
    goal.swell(hit, chosen.kind === "goal" && after > 0.12 ? 0.55 * Math.exp(-(after - 0.12) * 2.6) * Math.abs(Math.cos((after - 0.12) * 7)) : 0);
    wave.mesh.visible = chosen.kind === "goal" && after > 0 && after < 1.2;
    wave.mesh.position.set(hit.x, hit.y, -0.4);
    wave.mesh.scale.setScalar(0.6 + after * 9);
    wave.shine(clamp(1 - after / 1.2));
  };

  // Drawn only while something moves.
  let frame = 0, last = 0, still = 0, sway = 0, onScreen = true;
  const step = (now: number) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    time.value += dt;
    let busy = shade(dt);
    // The light keeps running and the view sways until somebody takes hold of it.
    if (motion && onScreen) busy = true;
    if (motion && !flight && !chosen && !touched && view === "field") {
      const { eye, target } = lens();
      sway += dt;
      camera.position.copy(eye).sub(target).applyAxisAngle(UP, Math.sin(sway * 0.22) * 0.16).add(target);
    }
    if (flight) {
      flight.at += dt;
      // The shot has already begun: what the camera goes after moves.
      if (clock !== null && cast) flight.to = lens();
      const k = flight.span ? ease(clamp(flight.at / flight.span)) : 1;
      camera.position.lerpVectors(flight.from.eye, flight.to.eye, k);
      controls.target.lerpVectors(flight.from.target, flight.to.target, k);
      camera.fov = flight.from.fov + (flight.to.fov - flight.from.fov) * k;
      side = flight.from.side + (flight.to.side - flight.from.side) * k;
      const { clientWidth: width, clientHeight: height } = host;
      camera.setViewOffset(width, height, -side * width, 0, width, height);
      camera.lookAt(controls.target);
      busy = true;
      if (k === 1) { flight = null; sway = 0; controls.enabled = clock === null || !cast; }
    } else if (clock !== null && cast) {
      const { eye, target, fov } = lens();
      camera.position.copy(eye);
      controls.target.copy(target);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(target);
      busy = true;
    } else busy = controls.update();
    if (clock !== null) {
      clock += dt * (cast ? paceAt(cast.play, clock) : 1);
      drawBall(clock);
      if (clock < (cast ? span + cast.play.after : span + 3.6)) busy = true; else { clock = null; controls.enabled = true; }
    }
    if (born < 1) {
      born = motion ? Math.min(1, born + dt / 1.7) : 1;
      list.forEach((mark, i) => {
        const k = ease(clamp((born * 1.7 - (i / list.length) * 0.9) / 0.8));
        mark.group.visible = k > 0;
        mark.body[0].mesh.scale.y = Math.max(0.001, k);
        mark.body[1].mesh.position.y = pillarHeight(mark.xg) * k;
        mark.flight?.grow?.(clamp(k * 1.4 - 0.4));
      });
      ground.warm(ease(born));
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
  controls.addEventListener("start", () => { touched = true; wake(); });
  // Nothing is drawn while the pitch is out of the window.
  const watch = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) wake(); });
  watch.observe(host);

  const ray = new THREE.Raycaster();
  const under = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
    const targets = list.flatMap((mark) => (view === "goal" ? mark.dot?.children[0] ?? [] : mark.hit));
    return (ray.intersectObjects(targets, false)[0]?.object.userData.key as string | undefined) ?? null;
  };
  let down: [number, number] | null = null;
  const press = (e: PointerEvent) => { down = [e.clientX, e.clientY]; };
  const lift = (e: PointerEvent) => {
    const tap = down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6;
    down = null;
    if (tap && !chosen) { const key = under(e); if (key) onPick(key); }
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || down || chosen || flight) return;
    const key = under(e), box = canvas.getBoundingClientRect();
    canvas.style.cursor = key ? "pointer" : "grab";
    onHover(key, e.clientX - box.left, e.clientY - box.top);
    if (key !== hovered) { hovered = key; wake(); }
  };
  const leave = () => { onHover(null, 0, 0); if (hovered) { hovered = null; wake(); } };
  canvas.addEventListener("pointerdown", press);
  canvas.addEventListener("pointerup", lift);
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
        release(mark.group);
      }
      const old = chosen?.key, spots = apart(shots.map((shot) => shot.start));
      list = shots.map((shot, i) => build(shot, spots[i], i));
      chosen = list.find((mark) => mark.key === old) ?? null;
      hovered = null;
      born = 0;
      ground.setHeat(shots.map((shot) => ({ x: shot.start.x, d: shot.start.d, weight: 0.25 + (shot.xg ?? 0.05) })));
      wake();
    },
    point(to) {
      if (chosen || hovered === to) return;
      hovered = to;
      wake();
    },
    play(key, players = null) {
      const next = list.find((mark) => mark.key === key && mark.end) ?? null;
      if (!next && !chosen) return;
      chosen = next;
      hovered = null;
      onHover(null, 0, 0);
      wave.mesh.visible = false;
      goal.swell(vec(0, 1, 0), 0);
      ball.visible = trail.mesh.visible = next !== null;
      clock = null;
      actors.clear();
      cast = next && players;
      if (cast) { actors.show(cast); if (!turf) void sow(); }
      while (shadows.length < actors.feet().length) { const one = blob.clone(); shadows.push(one); scene.add(one); }
      shadows.forEach((one, i) => { one.visible = i < actors.feet().length; });
      ball.scale.setScalar(cast ? 0.78 : 1);
      if (next?.end) {
        span = cast?.play.flight ?? Math.min(1.5, Math.max(0.55, toScene(next.start).distanceTo(toScene(next.end)) / 20));
        // The ball waits for the camera to arrive.
        clock = motion ? (cast ? -cast.play.before - 0.45 : -1.15) : span;
        drawBall(clock);
      }
      travel(1);
    },
    setView(to) {
      if (to === view) return;
      view = to;
      travel(1.1);
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      watch.disconnect();
      controls.dispose();
      release(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
