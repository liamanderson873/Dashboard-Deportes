"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { vars } from "@/lib/css-vars";
import { decimal, thousands } from "@/lib/es-format";
import type { ShotCloud } from "@/lib/shot-cloud";
import { Flap } from "./kit";
import { useShotCloud } from "./use-shots";

/** Metres shown: the full width of the pitch and a little grass behind the goal. */
const WIDTH = 68, BEHIND = 2.6;
const FEW = 30;
const LINES = "M-34 70V0H34V70M-20.16 0V16.5H20.16V0M-9.16 0V5.5H9.16V0M-7.3 16.5a9.15 9.15 0 0 0 14.6 0";
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function draw(canvas: HTMLCanvasElement, cloud: ShotCloud | null) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width) return;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const g = canvas.getContext("2d")!;
  const scale = canvas.width / WIDTH;
  g.setTransform(scale, 0, 0, scale, canvas.width / 2, BEHIND * scale);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? "#2f7a49" : "#2a7043";
    g.fillRect(-WIDTH / 2, -BEHIND + i * 5, WIDTH, 5.1);
  }
  g.strokeStyle = "#f3f7f0";
  g.lineWidth = 0.16;
  g.stroke(new Path2D(LINES));
  g.lineWidth = 0.4;
  g.stroke(new Path2D("M-3.66 0V-2H3.66V0"));
  if (!cloud) return;
  const bottom = canvas.height / scale;
  for (const goals of [false, true]) {
    g.fillStyle = goals ? "#ffd35a" : "#ffffff70";
    g.beginPath();
    const radius = (goals ? 0.19 : 0.12) * (width < 600 ? 1.6 : 1);
    for (let i = goals ? 0 : cloud.hits; i < (goals ? cloud.hits : cloud.count); i++) {
      const x = cloud.xy[i * 2] / 100, y = cloud.xy[i * 2 + 1] / 100;
      if (y > bottom) continue;
      g.moveTo(x + radius, y);
      g.arc(x, y, radius, 0, 6.29);
    }
    g.fill();
  }
}

/** Counts the real shots inside a circle that follows the pointer. */
export function ShotLens({ season }: { season: number }) {
  const loaded = useShotCloud(`/api/shots/football/${season}`);
  const cloud = loaded.state === "ready" ? loaded.data : null;
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ x: 0, y: 13 });
  const [radius, setRadius] = useState(3);
  useEffect(() => {
    const element = canvas.current!;
    const observer = new ResizeObserver(() => draw(element, cloud));
    observer.observe(element);
    return () => observer.disconnect();
  }, [cloud]);
  const { shots, goals } = useMemo(() => {
    let shots = 0, goals = 0;
    if (cloud)
      for (let i = 0; i < cloud.count; i++) {
        const dx = cloud.xy[i * 2] / 100 - at.x, dy = cloud.xy[i * 2 + 1] / 100 - at.y;
        if (dx * dx + dy * dy > radius * radius) continue;
        shots++;
        if (i < cloud.hits) goals++;
      }
    return { shots, goals };
  }, [cloud, at, radius]);
  const move = (x: number, y: number) => {
    const box = field.current!;
    const depth = (box.clientHeight / box.clientWidth) * WIDTH - BEHIND - 1;
    setAt({ x: Math.max(-33, Math.min(33, x)), y: Math.max(0.5, Math.min(depth, y)) });
  };
  const point = (e: PointerEvent) => {
    const box = field.current!.getBoundingClientRect(), scale = WIDTH / box.width;
    move((e.clientX - box.left) * scale - WIDTH / 2, (e.clientY - box.top) * scale - BEHIND);
  };
  const key = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    move(at.x + step[0], at.y + step[1]);
  };
  const percent = shots ? Math.round((goals / shots) * 100) : 0;
  return (
    <section id="lupa" className="mk-lens">
      <div
        className="mk-lens-field" ref={field} tabIndex={0} role="application"
        aria-label="Campo con todos los tiros. Mueve la lupa con las flechas."
        onPointerMove={point} onPointerDown={point} onKeyDown={key}
      >
        <canvas ref={canvas} />
        <i
          className="mk-lens-ring"
          style={{
            transform: `translate(${((at.x + WIDTH / 2) / WIDTH) * 100}cqw, ${((at.y + BEHIND) / WIDTH) * 100}cqw)`,
            ...vars({ "--r": `${(radius / WIDTH) * 100}cqw` }),
          }}
        />
      </div>
      <div className="mk-reading">
        <h2>¿Cuántos entran desde aquí?</h2>
        <p className="mk-figure" role="status">
          <span>
            {String(percent).padStart(2, "0").split("").map((c, i) => <Flap key={i} value={c} motion={false} />)}
            <i>%</i>
          </span>
          {loaded.state === "loading" ? "Cargando los tiros de la temporada…"
            : loaded.state === "failed" ? "No se han podido cargar los tiros. Recarga la página para intentarlo otra vez."
            : shots ? (
              <>
                De <b>{thousands(shots)}</b> {shots === 1 ? "tiro" : "tiros"} en ese círculo, <b>{thousands(goals)}</b>{" "}
                {goals === 1 ? "acabó" : "acabaron"} en gol.{shots < FEW && " Son pocos para fiarse."}
              </>
            ) : "Desde ahí no ha tirado nadie."}
        </p>
        <label className="mk-range">
          <span>Tamaño de la lupa: {decimal(radius, 1)} m</span>
          <input type="range" min={1} max={8} step={0.5} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
        </label>
        {cloud && (
          <p className="mk-note">
            Son los {thousands(cloud.count)} tiros de las ligas importadas esta temporada. En dorado, los goles. Incluye penaltis.
          </p>
        )}
      </div>
    </section>
  );
}
