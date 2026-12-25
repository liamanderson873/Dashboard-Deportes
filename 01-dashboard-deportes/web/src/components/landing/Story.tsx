"use client";

import Link from "@/components/Link";
import { motion as m } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { vars } from "@/lib/css-vars";
import { decimal, thousands } from "@/lib/es-format";
import type { Landing } from "@/lib/queries/landing";
import { decodeCloud } from "@/lib/shot-cloud";
import { ExploreNav } from "../ExploreNav";
import { useHold } from "../immersive/HoldButton";
import { FlapBoard } from "./FlapBoard";
import type { BoardData } from "./stadium/board";
import type { Stage } from "./stadium/stage";
import { holdAtShot } from "./hold-at-shot";
import { chapterAt, chapterCount, goToChapter, STORY, storyPosition, storyScreens } from "./steps";

const PHOTOS = ["stadium", "grass", "shots", "goals", "nba"];

const leagueCount = (n: number) => ["una", "dos", "tres", "cuatro", "cinco", "seis"][n - 1] ?? String(n);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** How visible each chapter is at a point of the story. */
function presence(chapter: number, x: number, last: number) {
  if (chapter === 0) return 1 - clamp((x - 0.16) / 0.26);
  const s = Math.max(0, x - 1);
  if (chapter === 1) return clamp((x - 0.74) / 0.2) * (1 - clamp((s - 0.12) / 0.28));
  const centre = chapter - 1 + 0.05;
  return chapter === last && s > centre ? 1 : 1 - clamp((Math.abs(s - centre) - 0.3) / 0.2);
}

const cloud = async (url: string, signal: AbortSignal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return decodeCloud(await response.arrayBuffer());
};

type Props = Pick<Landing, "league" | "base" | "season" | "matches" | "totals" | "goals"> & { board: BoardData; hoarding: string };

/** A stadium in 3D that the reader crosses by scrolling: one shot, every shot, every goal and the NBA. */
export function Story({ league, base, season, matches, totals, goals, board, hoarding }: Props) {
  const nba = totals.nba > 0, chapters = chapterCount(nba);
  const story = useRef<HTMLElement>(null), host = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null);
  const [chapter, setChapter] = useState(0);
  const [picked, setPicked] = useState(0);
  const [day, setDay] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const abort = new AbortController(), section = story.current!, scene = host.current!;
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const panels = [...section.querySelectorAll<HTMLElement>("[data-chapter]")];
    let frame = 0, before = 0, near = true, x = storyPosition(section, chapters);
    const hold = holdAtShot(section, () => stage.current?.playing() ?? false);
    if (!motion) hold.release();
    const tick = (now: number) => {
      frame = near ? requestAnimationFrame(tick) : 0;
      const dt = Math.min(0.1, (now - (before || now)) / 1000);
      before = now;
      if (stage.current) hold.check(now);
      const position = storyPosition(section, chapters);
      // Without motion there are only whole chapters.
      const goal = motion ? position : chapterAt(position, chapters);
      x += (goal - x) * (motion ? 1 - Math.exp(-dt * 7) : 1);
      if (Math.abs(goal - x) < 0.0015) x = goal;
      panels.forEach((panel, i) => {
        const shown = presence(i, x, chapters - 1);
        panel.style.opacity = String(shown);
        panel.style.visibility = shown < 0.02 ? "hidden" : "visible";
        panel.style.transform = motion ? `translateY(${(1 - shown) * (x > Math.max(i, 0.02) ? -36 : 36)}px)` : "";
      });
      setChapter(chapterAt(x, chapters));
      stage.current?.render(x, now, dt);
    };
    const visible = new IntersectionObserver((entries) => {
      near = entries.at(-1)!.isIntersecting;
      before = 0;
      if (near) frame ||= requestAnimationFrame(tick);
    });
    visible.observe(section);
    const sized = new ResizeObserver(() => stage.current?.resize());
    sized.observe(scene);

    import("./stadium/stage")
      .then(({ createStage }) => createStage(scene, { goals, board, hoarding, motion, entrance: window.scrollY < 10 }))
      .then(async (built) => {
        if (abort.signal.aborted) return built.dispose();
        stage.current = built;
        setStatus("ready");
        // A phone may take the graphics back: the photo stays in its place.
        scene.querySelector("canvas")!.addEventListener("webglcontextlost", () => { if (!abort.signal.aborted) setStatus("failed"); });
        const [football, hoops] = await Promise.all([
          cloud(`/api/shots/football/${season}`, abort.signal),
          nba ? cloud(`/api/shots/nba/${season}`, abort.signal) : null,
        ]);
        if (!abort.signal.aborted) built.addShots(football, hoops);
      })
      .catch(() => {
        if (abort.signal.aborted || stage.current) return;
        hold.release();
        setStatus("failed");
      });
    return () => {
      abort.abort();
      hold.release();
      cancelAnimationFrame(frame);
      visible.disconnect();
      sized.disconnect();
      stage.current?.dispose();
      stage.current = null;
    };
  }, [goals, board, hoarding, season, nba, chapters]);

  const goal = goals[picked];
  const choose = (i: number) => {
    setPicked(i);
    stage.current?.pick(i);
    stage.current?.shoot();
  };
  const point = (e: PointerEvent) => {
    if (e.pointerType === "mouse") stage.current?.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  };
  const flaps = [
    `${matches.football + matches.nba} PARTIDOS`,
    `${goal.homeCode} ${goal.homeGoals} ${goal.awayGoals} ${goal.awayCode} ${goal.minute}′`,
    `${totals.football} TIROS`,
    `${totals.goals} GOLES`,
    `${totals.nba} TIROS`,
  ];
  return (
    <section id={STORY} ref={story} className="mk-story" style={{ height: `${Math.round((storyScreens(chapters) + 1) * 100)}vh` }} onPointerMove={point}>
      <div className="mk-scene" data-status={status} style={vars({ "--photo": `url(/immersive/${status === "failed" ? PHOTOS[chapter] : PHOTOS[0]}.webp)` })}>
        <div ref={host} className="mk-canvas" role="img" aria-label="Estadio en 3D con la recreación de un gol y los tiros de la temporada" />
        <div className="mk-veil" />
        <header className="mk-topbar">
          <span className="mk-brand">Marcador</span>
          <nav aria-label="Secciones">
            <Link href={base}>Liga</Link>
            <Link href={`${base}/partidos`}>Partidos</Link>
            <Link href={`${base}/jugadores`}>Jugadores</Link>
            <Link href={`${base}/modelos`}>Laboratorio</Link>
            {nba && <Link href={`/nba/${season}`}>NBA</Link>}
            {status === "ready" && (
              <button type="button" onClick={() => { stage.current?.setDay(!day); setDay(!day); }}>{day ? "De noche" : "De día"}</button>
            )}
            <ExploreNav sport="football" />
          </nav>
        </header>
        <Chapter index={0}>
          <h1>Fútbol y NBA, tiro a tiro</h1>
          <p>
            Marcador reúne {thousands(matches.football)} partidos de fútbol de {leagueCount(totals.leagues)} {totals.leagues === 1 ? "liga" : "ligas"}
            {matches.nba > 0 && ` y ${thousands(matches.nba)} de la NBA`}. Mira la clasificación, los jugadores y los pronósticos de lo que falta por jugar.
          </p>
          <div className="mk-actions">
            <button type="button" className="mk-shoot-ready" onClick={() => goToChapter(1)}><span>Empezar el recorrido</span></button>
          </div>
          <Link className="mk-btn" href={base}>Ir directo a {league}</Link>
        </Chapter>
        <Chapter index={1}>
          <h2>Este tiro tenía un <span className="mk-gold mk-nowrap">{decimal(goal.probability * 100, 1)} %</span> de ser gol</h2>
          <p><b>{goal.player}</b> marcó desde {decimal(goal.distance, 1)} metros. Marcador calcula esa probabilidad para cada tiro.</p>
          {status === "ready" && <Shoot onDone={() => stage.current?.shoot()} />}
          <div className="mk-goal-picks" role="group" aria-label="Elegir gol">
            {goals.map((g, i) => <button key={g.player} type="button" aria-pressed={i === picked} onClick={() => choose(i)}>{g.player}</button>)}
          </div>
        </Chapter>
        <Chapter index={2}>
          <h2><span className="mk-gold">{thousands(totals.football)}</span> tiros esta temporada</h2>
          <p>Cada punto es un tiro real de {totals.leagues === 1 ? "la liga" : `una de las ${leagueCount(totals.leagues)} ligas`}. Los dorados son los {thousands(totals.goals)} que acabaron en gol.</p>
          <Link className="mk-btn" href={`${base}/estadisticas#lupa`}>Mirar los tiros de cerca</Link>
        </Chapter>
        <Chapter index={3}>
          <h2>Por dónde entraron los goles</h2>
          <p>Los {thousands(totals.goals)}, en el punto por el que cruzaron la línea según los datos del proveedor.</p>
          <Link className="mk-btn" href={`${base}/jugadores`}>Ver quién los marcó</Link>
        </Chapter>
        {nba && (
          <Chapter index={4}>
            <h2><span className="mk-gold">{thousands(totals.nba)}</span> tiros en la NBA</h2>
            <p>Los claros entraron, los oscuros no. En la pista ves cuántos puntos da cada zona y puedes tirar tú.</p>
            <Link className="mk-btn" href={`/nba/${season}#tira`}>Abrir la pista de la NBA</Link>
          </Chapter>
        )}
        <FlapBoard text={flaps[chapter]} />
      </div>
    </section>
  );
}

const Chapter = ({ index, children }: { index: number; children: ReactNode }) => (
  <div className="mk-chapter" data-chapter={index} style={index ? { opacity: 0, visibility: "hidden" } : undefined}>{children}</div>
);

function Shoot({ onDone }: { onDone: () => void }) {
  const { progress, handlers } = useHold(onDone, 0.75);
  return (
    <div className="mk-actions">
      <button type="button" className="mk-shoot" {...handlers}>
        <m.i aria-hidden="true" style={{ scaleX: progress }} />
        <span>Mantén para chutar</span>
      </button>
    </div>
  );
}
