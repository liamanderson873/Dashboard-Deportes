"use client";

import { animate, type AnimationPlaybackControls } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import type { ChaseTeam } from "@/lib/season-table";
import { trackIn } from "@/lib/spiral";
import { Segmented, useMotionOn } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";
import { footballCrestSrc, FootballTeamLogo } from "../TeamCrest";
import { drawRace, pointsAt, type Runner } from "./spiral-draw";

const RaceClip = dynamic(() => import("./RaceClip"), { ssr: false });
const LANES = 10, TURNS = 1.3;
const games = (n: number) => `${n} ${n === 1 ? "partido" : "partidos"}`;

/** The season as a race: every team runs round the spiral as far as its points take it. */
export function SeasonSpiral({ teams, league, word, season, colour }: {
  teams: ChaseTeam[]; league: string; season: string; colour: string;
  /** The name painted on the grass. */
  word: string;
}) {
  const motion = useMotionOn();
  const last = teams[0].points.length;
  const [group, setGroup] = useState<"top" | "bottom">("top"), [time, setTime] = useState(last), [playing, setPlaying] = useState(false), [crests, setCrests] = useState<Map<number, HTMLImageElement>>(new Map());
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), run = useRef<AnimationPlaybackControls | null>(null);
  const [width, setWidth] = useState(0), room = useRoom(250, 420, 700), size = Math.min(width, width < 600 ? width : room);
  const place = useMemo(() => trackIn(Math.max(size, 200) - 44, size * 0.115, LANES, TURNS, size < 460 ? 15 : 21), [size]);
  /** They start from zero points, before the first match. */
  const runners = useMemo<Runner[]>(() => (group === "top" ? teams.slice(0, LANES) : teams.slice(-LANES)).map((t) => ({ id: t.id, short: t.short, colour: onDark(clubColor("football", t) ?? "#8b929a"), points: [0, ...t.points] })), [teams, group]);
  const goal = Math.max(10, ...runners.map((r) => r.points.at(-1)!)), from = teams.findIndex((t) => t.id === runners[0].id) + 1;
  const [filming, setFilming] = useState(false);
  const race = useMemo(() => ({ league, word, season, colour, runners, crests, goal, from, lanes: LANES, turns: TURNS }), [league, word, season, colour, runners, crests, goal, from]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current!);
    return () => { observer.disconnect(); run.current?.stop(); };
  }, []);
  useEffect(() => {
    let live = true;
    void Promise.all(teams.map(async (t) => {
      const src = footballCrestSrc(t.id);
      // A crest from another site would stop the browser from saving the picture.
      if (!src?.startsWith("/")) return [];
      const image = new Image();
      image.src = src;
      try { await image.decode(); return [[t.id, image] as const]; } catch { return []; }
    })).then((found) => { if (live) setCrests(new Map(found.flat())); });
    return () => { live = false; };
  }, [teams]);
  useEffect(() => {
    const node = canvas.current, g = node?.getContext("2d");
    if (!node || !g || !size) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (node.width !== Math.round(size * ratio)) node.width = node.height = Math.round(size * ratio);
    g.setTransform(ratio, 0, 0, ratio, (size * ratio) / 2, (size * ratio) / 2);
    g.clearRect(-size, -size, size * 2, size * 2);
    g.translate(place.x, place.y);
    drawRace(g, { track: place.track, runners, time, goal, crests, font: getComputedStyle(node).fontFamily });
  }, [size, place, runners, time, goal, crests]);

  const play = () => {
    run.current?.stop();
    if (playing) { setPlaying(false); return; }
    const from = time >= last ? 0 : time;
    setPlaying(true);
    run.current = animate(from, last, { duration: motion ? (last - from) * 0.45 : 0, ease: "linear", onUpdate: setTime, onComplete: () => setPlaying(false) });
  };
  const round = Math.round(time);
  /** Each runner's place at this moment; the final order breaks the ties. */
  const now = runners.map((r, i) => ({ id: r.id, i, points: pointsAt(r, time) })).sort((a, b) => b.points - a.points || a.i - b.i);
  const places = new Map(now.map((r, place) => [r.id, place]));

  const save = async () => {
    const W = 1080, H = 1350, sheet = document.createElement("canvas"), g = sheet.getContext("2d")!, font = getComputedStyle(canvas.current!).fontFamily;
    sheet.width = W;
    sheet.height = H;
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "#1f5a30" : "#1a4e29"; g.fillRect(0, (i * H) / 9, W, H / 9 + 1); }
    g.fillStyle = "#080c0a99";
    g.fillRect(36, 176, W - 72, H - 248);
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 118); g.lineTo(0, 148);
    g.fill();
    g.fillStyle = "#fff";
    g.font = `italic 800 74px ${font}`;
    g.fillText(league, 44, 92);
    g.textAlign = "right";
    g.font = `italic 700 34px ${font}`;
    g.fillText(`${season}, tras ${games(round)}`, W - 44, 78);
    g.save();
    const { track, x, y } = trackIn(760, 92, LANES, TURNS, 24);
    g.translate(W / 2 + x, 176 + 402 + y);
    g.fillStyle = "#ffd35a";
    g.textAlign = "center";
    g.font = `italic 800 92px ${font}`;
    g.fillText(String(round), 0, 18);
    g.fillStyle = "#dbe2dd";
    g.font = `500 26px ${font}`;
    g.fillText(round === 1 ? "partido" : "partidos", 0, 54);
    drawRace(g, { track, runners, time: round, goal, crests, font });
    g.restore();
    g.textBaseline = "middle";
    for (const r of runners) {
      const place = places.get(r.id)!, x = place < 5 ? 76 : W / 2 + 30, y = 1012 + (place % 5) * 50, crest = crests.get(r.id);
      g.textAlign = "left";
      g.fillStyle = "#c3cec7";
      g.font = `italic 700 28px ${font}`;
      g.fillText(String(from + place), x, y);
      if (crest) g.drawImage(crest, x + 44, y - 19, 38, 38);
      g.fillStyle = "#fff";
      g.font = `600 30px ${font}`;
      g.fillText(r.short, x + 98, y);
      g.textAlign = "right";
      g.fillStyle = "#ffd35a";
      g.font = `italic 800 38px ${font}`;
      g.fillText(String(pointsAt(r, round)), x + 434, y);
    }
    g.textAlign = "left";
    g.fillStyle = "#fff";
    g.font = `italic 800 36px ${font}`;
    g.fillText("Marcador", 44, H - 36);
    g.textAlign = "right";
    g.font = `500 24px ${font}`;
    g.fillText("Cada raya son diez puntos", W - 44, H - 36);
    const blob = await new Promise<Blob | null>((done) => sheet.toBlob(done, "image/png"));
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${league} ${season} tras ${games(round)}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  return (
    <div className="ficha-compare spiral">
      {filming && <RaceClip race={race} onClose={() => setFilming(false)} />}
      <div className="ficha-chase-bar mk">
        <button type="button" className="mk-btn mk-btn-solid" onClick={play}>{playing ? "Pausar" : "Ver la carrera"}</button>
        <input type="range" min={0} max={last} step={1} value={round} aria-label="Partidos jugados" aria-valuetext={games(round)} onChange={(e) => { run.current?.stop(); setPlaying(false); setTime(Number(e.target.value)); }} />
        {teams.length > LANES && <Segmented label="Qué parte de la tabla corre" value={group} onChange={setGroup} options={[["top", "Los de arriba"], ["bottom", "Los de abajo"]]} />}
        <button type="button" className="mk-btn" onClick={save}>Guardar imagen</button>
        <button type="button" className="mk-btn" aria-haspopup="dialog" onClick={() => { run.current?.stop(); setPlaying(false); setFilming(true); }}>Hacer vídeo</button>
      </div>
      <div className="spiral-stage">
        <div className="spiral-track" ref={host}>
          <canvas ref={canvas} style={{ width: size, height: size }} role="img" aria-label={`Carrera por puntos de ${runners.length} equipos de ${league} tras ${games(round)}: ${runners.map((r) => `${r.short}, ${Math.round(pointsAt(r, time))}`).join("; ")}.`} />
          <p style={{ translate: `${place.x}px ${place.y}px` }}><b>{round}</b><span>{round === 1 ? "partido" : "partidos"}</span></p>
        </div>
        <ol className="spiral-board" style={vars({ "--n": runners.length })}>
          {runners.map((r) => {
            const place = places.get(r.id)!;
            return (
              <li key={r.id} style={{ transform: `translateY(calc(${place} * var(--row)))`, ...vars({ "--c": r.colour, "--part": pointsAt(r, time) / goal }) }}>
                <FootballTeamLogo id={r.id} name={r.short} size={34} /><span>{r.short}</span><b>{Math.round(pointsAt(r, time))}</b>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="ficha-chase-note">Cada equipo avanza por su calle tanto como los puntos que lleva; cada raya blanca son diez puntos. Si dos escudos coinciden, uno se adelanta y una línea fina marca dónde está de verdad. Se compara a todos con los mismos partidos jugados.</p>
    </div>
  );
}
