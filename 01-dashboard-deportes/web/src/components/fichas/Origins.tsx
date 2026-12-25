"use client";

import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState } from "react";
import { countryAt, landDots, originsOf, type Origin } from "@/lib/origins";
import type { PlayerData } from "@/lib/player-analytics";
import { Segmented, useMotionOn } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";
import { FootballTeamLogo } from "../TeamCrest";

/** What the camera looks at: a point of the map and how many degrees fit across. */
type View = { x: number; y: number; wide: number };
const VIEWS = { world: { x: 4, y: 14, wide: 318 }, europe: { x: 12, y: 56, wide: 104 } } satisfies Record<string, View>;
const TILT = (54 * Math.PI) / 180, FAR = 1.35, GOLD = "#ffd35a";
const [SIN, COS] = [Math.sin(TILT), Math.cos(TILT)];
const ease = (t: number) => 1 - (1 - t) ** 3;
const plural = (n: number) => `${n} ${n === 1 ? "jugador" : "jugadores"}`;

/** The map lies on a table seen from the south; `up` lifts a point off it. */
function lens({ x, y, wide }: View, w: number, h: number) {
  const scale = w / wide, far = wide * FAR;
  return {
    scale,
    to(lon: number, lat: number, up = 0) {
      const along = (lat - y) * SIN + up * COS, depth = far + (lat - y) * COS - up * SIN, k = (scale * far) / depth;
      return { x: w / 2 + (lon - x) * k, y: h * 0.56 - along * k, k: k / scale };
    },
    from(px: number, py: number) {
      const q = (h * 0.56 - py) / scale, north = (q * far) / (SIN * far - q * COS), k = (scale * far) / (far + north * COS);
      return [x + (px - w / 2) / k, y + north] as const;
    },
  };
}

/** Where the league's players come from: a column per country, as tall as the players it sends. Players come sorted by minutes. */
export function Origins({ data, base, home, league }: { data: Pick<PlayerData, "players" | "teams">; base: string; home: string; league: string }) {
  const motion = useMotionOn();
  const { list, unknown } = useMemo(() => originsOf(data.players), [data.players]);
  const teams = useMemo(() => new Map(data.teams.map((t) => [t.id, t])), [data.teams]);
  const native = list.find((o) => o.name === home), abroad = useMemo(() => list.filter((o) => o.name !== home), [list, home]);
  const known = data.players.length - unknown;
  const [chosen, setChosen] = useState(abroad[0]?.id ?? native?.id), [near, setNear] = useState<number | null>(null), [area, setArea] = useState<keyof typeof VIEWS>("world");
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0), room = useRoom(330, 330, 600), height = width && width < 620 ? 270 : room;
  const view = useRef<View>(VIEWS.world), grown = useRef(0), drawn = useRef<{ x: number; top: number; base: number; id: number }[]>([]);
  const shown = list.find((o) => o.id === (near ?? chosen)) ?? list[0];
  const dots = useMemo(() => landDots(), []);
  const most = abroad[0]?.players.length ?? 1;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);

  const paint = useRef(() => {});
  useEffect(() => {
    paint.current = () => {
      const node = canvas.current, g = node?.getContext("2d");
      if (!node || !g || !width) return;
      const ratio = Math.min(devicePixelRatio, 2);
      if (node.width !== Math.round(width * ratio) || node.height !== Math.round(height * ratio)) { node.width = Math.round(width * ratio); node.height = Math.round(height * ratio); }
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, height);
      const now = lens(view.current, width, height), small = width < 620, font = getComputedStyle(node).fontFamily;
      const present = new Set(list.map((o) => o.id)), layers = new Map<string, Path2D>();
      for (const { x, y, country } of dots) {
        const p = now.to(x, y);
        if (p.x < -6 || p.x > width + 6 || p.y < -6 || p.y > height + 6) continue;
        const color = country === shown?.id ? GOLD : country === native?.id ? "#ffffff" : present.has(country) ? "#ffffff80" : "#ffffff2e";
        const layer = layers.get(color) ?? new Path2D(), r = now.scale * 0.42 * p.k;
        layer.moveTo(p.x + r, p.y);
        layer.ellipse(p.x, p.y, r, r * 0.84, 0, 0, 7);
        layers.set(color, layer);
      }
      for (const [color, layer] of layers) { g.fillStyle = color; g.fill(layer); }

      // From the chosen country to the league.
      if (native && shown && shown !== native) {
        const span = Math.hypot(native.x - shown.x, native.y - shown.y);
        g.beginPath();
        for (let i = 0; i <= 40; i++) {
          const t = i / 40, p = now.to(shown.x + (native.x - shown.x) * t, shown.y + (native.y - shown.y) * t, Math.sin(Math.PI * t) * span * 0.26);
          if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
        }
        g.strokeStyle = GOLD;
        g.lineWidth = 2;
        g.setLineDash([7, 5]);
        g.stroke();
        g.setLineDash([]);
      }

      const unit = (height * 0.36) / now.scale / most, body = small ? 6 : Math.min(15, 6 + now.scale * 0.9);
      const beams = [...abroad].sort((a, b) => b.y - a.y).map((o) => {
        const foot = now.to(o.x, o.y), head = now.to(o.x, o.y, (o.players.length * unit * ease(grown.current)) / foot.k);
        return { o, foot, head, lit: o === shown };
      }).filter(({ foot }) => foot.x > -20 && foot.x < width + 20 && foot.y > 0 && foot.y < height + 60);
      for (const { foot, head, lit } of beams) {
        const wide = body * foot.k, light = g.createLinearGradient(0, foot.y, 0, head.y);
        light.addColorStop(0, lit ? "#ffd35a66" : "#ffffff33");
        light.addColorStop(1, lit ? "#ffd35a" : "#ffffffe0");
        g.fillStyle = lit ? "#ffd35a80" : "#ffffff40";
        g.beginPath();
        g.ellipse(foot.x, foot.y, wide * 0.95, wide * 0.6, 0, 0, 7);
        g.fill();
        g.fillStyle = light;
        g.fillRect(foot.x - wide / 2, head.y, wide, foot.y - head.y);
        g.fillStyle = "#fff";
        g.fillRect(foot.x - wide / 2, head.y - 2, wide, 3);
      }
      drawn.current = beams.map(({ o, foot, head }) => ({ x: foot.x, top: head.y, base: foot.y, id: o.id }));

      // Names, from the most players to the fewest, while they do not run into each other.
      const taken: [number, number, number, number][] = [];
      const label = (text: string, value: number, x: number, y: number, lit: boolean, must: boolean) => {
        const size = lit ? 21 : small ? 14 : 17;
        g.font = `italic 800 ${size}px ${font}`;
        const w = g.measureText(`${text} ${value}`).width + 14, box: [number, number, number, number] = [Math.max(2, Math.min(width - w - 2, x - w / 2)), y - size - 10, w, size + 7];
        if (!must && taken.some(([a, b, c, d]) => box[0] < a + c + 3 && a < box[0] + box[2] + 3 && box[1] < b + d + 2 && b < box[1] + box[3] + 2)) return;
        taken.push(box);
        g.fillStyle = lit ? GOLD : "#0d1411d9";
        g.fillRect(...box);
        g.fillStyle = lit ? "#121418" : "#fff";
        g.fillText(`${text} ${value}`, box[0] + 7, box[1] + size);
      };
      if (grown.current > 0.7) {
        const lit = beams.find((b) => b.lit);
        if (lit) label(lit.o.name, lit.o.players.length, lit.head.x, lit.head.y, true, true);
        if (native) { const p = now.to(native.x, native.y); label(native.name, native.players.length, p.x - (small ? 62 : 84), p.y + 18, native === shown, !small); }
        for (const { o, head } of [...beams].sort((a, b) => b.o.players.length - a.o.players.length).slice(0, small ? 5 : 16)) if (o !== shown) label(o.name, o.players.length, head.x, head.y, false, false);
      }
    };
    paint.current();
  }, [dots, list, abroad, native, shown, most, width, height]);

  // The columns rise the first time the map is seen.
  useEffect(() => {
    let frame = 0;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        grown.current = motion ? Math.min(1, (now - start) / 900) : 1;
        paint.current();
        if (grown.current < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { threshold: 0.3 });
    near.observe(host.current!);
    return () => { near.disconnect(); cancelAnimationFrame(frame); };
  }, [motion]);

  const flight = useRef(0);
  useEffect(() => () => cancelAnimationFrame(flight.current), []);
  const fly = (to: keyof typeof VIEWS) => {
    setArea(to);
    cancelAnimationFrame(flight.current);
    const a = view.current, b = VIEWS[to], start = performance.now();
    const step = (now: number) => {
      const t = motion ? Math.min(1, (now - start) / 900) : 1, k = t * t * (3 - 2 * t);
      view.current = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, wide: a.wide * (b.wide / a.wide) ** k };
      paint.current();
      if (t < 1) flight.current = requestAnimationFrame(step);
    };
    flight.current = requestAnimationFrame(step);
  };
  /** The column under the pointer, or else the country it is over. */
  const point = (e: { currentTarget: HTMLCanvasElement; clientX: number; clientY: number }) => {
    const box = e.currentTarget.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    const beam = drawn.current.filter((b) => Math.abs(b.x - x) < 11 && y > b.top - 26 && y < b.base + 8).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    const id = beam?.id ?? countryAt(...lens(view.current, width, height).from(x, y));
    return list.some((o) => o.id === id) ? id : null;
  };
  if (!shown) return null;
  const share = native ? Math.round((100 * (known - native.players.length)) / known) : null;
  const option = (o: Origin) => <button key={o.id} type="button" aria-pressed={o.id === chosen} onClick={() => setChosen(o.id)}>{o.name} <b>{o.players.length}</b></button>;
  return (
    <div className="ficha-compare origins">
      <div className="ficha-chase-read">
        <p><b>{list.length}</b><span>países en {league}</span></p>
        {share !== null && <p><b>{share} %</b><span>no es de {home}</span></p>}
        <p className="ficha-chase-gap" aria-live="polite"><strong>{shown.players.length}</strong><span>{shown.name}</span></p>
      </div>
      <div className="origins-map mk" ref={host} style={{ height }}>
        <canvas ref={canvas} role="img" aria-label={`Mapa con los países de los jugadores de ${league}. ${list.slice(0, 8).map((o) => `${o.name}, ${o.players.length}`).join("; ")}.`} style={{ width: "100%", height }}
          onPointerMove={(e) => { if (e.pointerType === "mouse") setNear(point(e)); }} onPointerLeave={() => setNear(null)}
          onClick={(e) => { const id = point(e); if (id !== null) setChosen(id); }} />
        <Segmented label="Zona del mapa" value={area} onChange={fly} options={[["world", "Mundo"], ["europe", "Europa"]]} />
      </div>
      <div className="origins-list" role="group" aria-label="Países, de más a menos jugadores">{list.map(option)}</div>
      <ul className="origins-players" aria-label={`Jugadores de ${shown.name}`}>
        {shown.players.slice(0, 24).map((p) => {
          const team = teams.get(p.teamIds[0]);
          return <li key={p.id}><Link href={`${base}/jugador/${p.id}`} title={p.name}><FootballTeamLogo id={team?.localId ?? null} name={team?.name ?? ""} size={26} />{p.name}</Link></li>;
        })}
        {shown.players.length > 24 && <li><span>y {shown.players.length - 24} más</span></li>}
      </ul>
      <p className="ficha-chase-note">Cada columna es tan alta como los jugadores que aporta ese país. {native && `${home} no lleva columna: son ${plural(native.players.length)} de ${known}.`} Se cuenta la selección que indica el proveedor.{unknown > 0 && ` De ${plural(unknown)} no se sabe.`} Mapa: Natural Earth.</p>
    </div>
  );
}
