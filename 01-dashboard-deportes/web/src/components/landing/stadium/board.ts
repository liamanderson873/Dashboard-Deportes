import * as THREE from "three";
import { footballCrestSrc } from "../../TeamCrest";
import type { Kit } from "./toolkit";

export type BoardTeam = { name: string; id: number | null };
export type BoardData = {
  league: string;
  table: (BoardTeam & { points: number })[];
  next: { home: BoardTeam; away: BoardTeam; day: string; hour: string } | null;
  scorers: (BoardTeam & { goals: number })[];
  nbaShots: string | null;
};

const WIDTH = 416, HEIGHT = 176;
const GOLD = "#ffc93c", PAPER = "#f4f6f3";

/** LED screen over the stand. One pixel of the canvas is one lamp. */
export function createBoard(kit: Kit, data: BoardData, dark: THREE.Material) {
  const canvas = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });
  const g = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.anisotropy = 8;
  const lamps = new THREE.MeshBasicMaterial({ map: texture, fog: false, toneMapped: false });
  lamps.onBeforeCompile = (shader) => {
    // Lamps show up close; far away they would flicker, so they blend into a flat picture.
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      vec2 lp = vMapUv * vec2(${WIDTH}., ${HEIGHT}.);
      float fw = max(fwidth(lp.x), fwidth(lp.y));
      float led = smoothstep(.52, .3, length(fract(lp) - .5)) * 1.5 + .12;
      diffuseColor.rgb = (diffuseColor.rgb + vec3(.012, .016, .018)) * mix(led, .86, smoothstep(.28, .6, fw));`);
  };
  const group = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(27.2, 12.2, 1), new THREE.MeshStandardMaterial({ color: "#1a1f22", roughness: 0.7 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), lamps);
  screen.position.z = 0.52;
  group.add(frame, screen);
  for (const x of [-9, 9]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 16, 10), dark);
    leg.position.set(x, -13, -0.6);
    group.add(leg);
  }
  group.position.set(0, kit.small ? 15.5 : 20.5, kit.small ? -25 : -32);

  const crests = new Map<string, HTMLImageElement>();
  for (const { id } of [...data.table, ...data.scorers, ...(data.next ? [data.next.home, data.next.away] : [])]) {
    // Only our own files: an image from another host would lock the canvas.
    const src = footballCrestSrc(id);
    if (!src?.startsWith("/") || crests.has(src)) continue;
    const image = new Image();
    image.src = src;
    crests.set(src, image);
  }
  const write = (text: string, x: number, y: number, size: number, color = PAPER, align: CanvasTextAlign = "left", max?: number) => {
    g.font = `700 ${size}px ${kit.font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(text, x, y, max);
  };
  const crest = ({ id }: BoardTeam, x: number, y: number, size: number) => {
    const src = footballCrestSrc(id);
    const image = src ? crests.get(src) : undefined;
    if (!image?.complete || !image.naturalWidth) return;
    const k = size / Math.max(image.naturalWidth, image.naturalHeight), w = image.naturalWidth * k, h = image.naturalHeight * k;
    g.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
  };
  const heading = (text: string) => {
    g.fillStyle = "#0d5a38";
    g.fillRect(0, 0, WIDTH, 34);
    write(text, 14, 26, 24);
  };
  const list = (title: string, rows: (BoardTeam & { value: number })[], numbered: boolean) => () => {
    heading(title);
    rows.slice(0, 4).forEach((row, i) => {
      const y = 66 + i * 32, left = numbered ? 44 : 14;
      if (numbered) write(String(i + 1), 16, y, 26, GOLD);
      crest(row, left, y - 23, 27);
      write(row.name, left + 38, y, 26, PAPER, "left", 280);
      write(String(row.value), WIDTH - 16, y, 28, numbered ? PAPER : GOLD, "right");
    });
  };
  const { next, nbaShots } = data;
  const slides: (() => void)[] = [
    () => {
      g.font = `italic 800 92px ${kit.font}`;
      g.fillStyle = PAPER;
      g.textAlign = "center";
      g.fillText("Marcador", WIDTH / 2, 104);
      write("FÚTBOL Y NBA", WIDTH / 2, 146, 27, GOLD, "center");
    },
    ...(data.table.length ? [list(data.league.toUpperCase(), data.table.map((t) => ({ ...t, value: t.points })), true)] : []),
    ...(next ? [() => {
      heading("PRÓXIMO PARTIDO");
      crest(next.home, 40, 44, 66);
      crest(next.away, WIDTH - 106, 44, 66);
      write("contra", WIDTH / 2, 86, 24, PAPER, "center");
      write(next.day, WIDTH / 2, 142, 25, GOLD, "center");
      write(next.hour, WIDTH / 2, 168, 22, PAPER, "center");
    }] : []),
    ...(data.scorers.length ? [list("GOLEADORES", data.scorers.map((s) => ({ ...s, value: s.goals })), false)] : []),
    ...(nbaShots ? [() => {
      write(nbaShots, WIDTH / 2, 84, 84, GOLD, "center");
      write("TIROS DE LA NBA", WIDTH / 2, 132, 32, PAPER, "center");
    }] : []),
  ];
  let slide = 0, goal: string | null = null;
  const paint = () => {
    g.fillStyle = "#050807";
    g.fillRect(0, 0, WIDTH, HEIGHT);
    if (goal) {
      write("GOL", WIDTH / 2, 108, 118, GOLD, "center");
      write(goal, WIDTH / 2, 154, 30, PAPER, "center", WIDTH - 20);
    } else slides[slide % slides.length]();
    texture.needsUpdate = true;
  };
  for (const image of crests.values()) image.addEventListener("load", paint, { once: true });
  paint();
  return {
    group,
    /** Next slide, unless a goal is on. */
    turn() { if (!goal) { slide++; paint(); } },
    /** Text of the goal, or null to go back to the slides. */
    announce(text: string | null) { if (goal !== text) { goal = text; paint(); } },
  };
}
