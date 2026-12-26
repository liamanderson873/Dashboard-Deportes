"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/components/Link";
import type { ClubPhoto } from "@/lib/club-photos";
import { vars } from "@/lib/css-vars";
import { decimal, thousands } from "@/lib/es-format";
import type { Landing } from "@/lib/queries/landing";
import { decodeCloud } from "@/lib/shot-cloud";
import { WALL_PHOTOS, wallPhoto } from "@/lib/wall-photos";
import { ExploreNav } from "../ExploreNav";
import { chapterAt, chapterNames, goToChapter, restAt, STORY, storyPosition, swipeTo } from "./steps";
import { createScene, isNarrow } from "./tour/scene";
import { TryShot } from "./TryShot";

export type StoryGoal = { player: string; probability: number; distance: number; photo: ClubPhoto | null };
type Props = Pick<Landing, "league" | "base" | "season" | "matches" | "totals"> & {
  goals: StoryGoal[];
  next: { match: string; when: string } | null;
};

const COLUMNS = 6;
const TOWARDS = ["", "un tiro", "todos los tiros", "los goles", "la NBA"];
const leagueCount = (n: number) => ["una", "dos", "tres", "cuatro", "cinco", "seis"][n - 1] ?? String(n);

const cloud = async (url: string, signal: AbortSignal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return decodeCloud(await response.arrayBuffer());
};

/** The season told by scrolling: a wall of photos, one shot, every shot, every goal and the NBA. */
export function Story({ league, base, season, matches, totals, goals, next }: Props) {
  const nba = totals.nba > 0, names = chapterNames(nba), chapters = names.length;
  const story = useRef<HTMLElement>(null), scene = useRef<ReturnType<typeof createScene> | null>(null);
  /** The part the page is on its way to. */
  const target = useRef<number | null>(null);
  const go = (to: number) => { target.current = to; goToChapter(to); };
  const [chapter, setChapter] = useState(0);
  const [picked, setPicked] = useState(0);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const section = story.current!, view = section.querySelector<HTMLElement>("[data-view]")!, abort = new AbortController();
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const built = createScene(view, { nba, motion });
    scene.current = built;
    let frame = 0, shown = -1;
    const read = () => {
      frame = 0;
      const position = storyPosition(section, chapters), current = chapterAt(position, chapters);
      // Without motion there are only whole parts.
      const x = motion ? position : current;
      if (x === shown) return;
      shown = x;
      built.draw(x);
      setChapter(current);
      if (x > 0) setStarted(true);
    };
    const later = () => { frame ||= requestAnimationFrame(read); };
    later();

    // On a phone a swipe always takes the reader to the next part, however short it is or slow the phone.
    // The one after the last is the rest of the page: from there a swipe down is free and one up comes back.
    let from: { x: number; y: number; part: number } | null = null, finger = false, down = false, still = 0;
    const swiping = (bottom: number) => bottom > -1 && isNarrow(window.innerWidth, window.innerHeight);
    // The browser may cut that move short with its own: once the page is still, the move is finished.
    const settle = () => {
      if (finger && !down && swiping(section.getBoundingClientRect().bottom)) goToChapter(target.current ?? restAt(storyPosition(section, chapters + 1)));
    };
    const moved = () => { clearTimeout(still); still = window.setTimeout(settle, 160); };
    const touch = (e: TouchEvent) => {
      finger = down = true;
      target.current = null;
      // The search window opens over the page and has its own scroll.
      const over = (e.target as Element).closest("[role=dialog]");
      const inside = !over && e.touches.length === 1 && swiping(section.getBoundingClientRect().bottom);
      from = inside ? { x: e.touches[0].clientX, y: e.touches[0].clientY, part: Math.round(storyPosition(section, chapters + 1)) } : null;
    };
    const lift = (e: TouchEvent) => {
      down = e.touches.length > 0;
      const { clientX, clientY } = e.changedTouches[0];
      const to = from && swipeTo(from.part, { x: clientX - from.x, y: clientY - from.y }, chapters);
      if (to !== null) go(to);
      from = null;
      moved();
    };
    const options = { passive: true, signal: abort.signal };
    window.addEventListener("scroll", later, options);
    window.addEventListener("scroll", moved, options);
    window.addEventListener("resize", later, options);
    window.addEventListener("wheel", () => { finger = false; }, options);
    window.addEventListener("touchstart", touch, options);
    window.addEventListener("touchend", lift, options);
    window.addEventListener("touchcancel", () => { from = null; down = false; moved(); }, options);

    Promise.all([
      cloud(`/api/shots/football/${season}`, abort.signal),
      nba ? cloud(`/api/shots/nba/${season}`, abort.signal) : null,
    ])
      .then(([football, hoops]) => { if (!abort.signal.aborted) setFailed(!built.load(football, hoops)); })
      .catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => {
      abort.abort();
      cancelAnimationFrame(frame);
      clearTimeout(still);
      built.dispose();
      scene.current = null;
    };
  }, [season, nba, chapters]);

  // The dots are painted with the photo on screen, once the browser has it.
  useEffect(() => {
    const image = story.current!.querySelector<HTMLImageElement>("img[data-shown]");
    let current = true;
    image?.decode().then(() => { if (current) scene.current?.picture(image); }, () => {});
    return () => { current = false; };
  }, [picked]);

  const goal = goals[picked], { photo } = goal, last = chapter === chapters - 1;
  return (
    <section id={STORY} ref={story} className="mk-tour" style={vars({ "--last": chapters - 1 })}>
      {Array.from({ length: chapters }, (_, i) => <i key={i} className="mk-tour-stop" data-stop style={vars({ "--i": i })} />)}
      <i className="mk-tour-stop mk-tour-end" data-stop />
      <div className="mk-tour-view" data-view>
        <div className="mk-tour-wall" data-layer="wall" aria-hidden="true">
          {Array.from({ length: COLUMNS }, (_, c) => {
            const mine = WALL_PHOTOS.filter((_, i) => i % COLUMNS === c);
            return (
              <div key={c} style={{ animationDuration: `${70 + c * 9}s` }}>
                {[...mine, ...mine].map((file, i) => <Image key={i} src={wallPhoto(file)} alt="" width={480} height={318} unoptimized />)}
              </div>
            );
          })}
        </div>
        <div className="mk-tour-photo" data-layer="photo">
          {goals.map((g, i) => g.photo && (i === 0 || started) && (
            <Image
              key={g.player} src={g.photo.src} alt={i === picked ? g.photo.title : ""} fill sizes="(max-aspect-ratio: 3/2) 100vh, 100vw" quality={90}
              preload={i === 0} loading={i === 0 ? undefined : "eager"} data-shown={i === picked ? "" : undefined}
              style={vars({ "--at": g.photo.position, "--at-phone": g.photo.mobilePosition ?? g.photo.position })}
            />
          ))}
        </div>
        <div className="mk-tour-turf" data-layer="turf" />
        <div className="mk-tour-night" data-layer="night" />
        {nba && <canvas data-layer="court" aria-hidden="true" />}
        <svg aria-hidden="true"><g data-layer="pitch" /><g data-layer="goal" /></svg>
        <canvas data-layer="dots" aria-hidden="true" />
        <div className="mk-tour-veil" />
        <header className="mk-topbar">
          <span className="mk-brand">Marcador</span>
          <nav aria-label="Secciones">
            <Link href={base}>Liga</Link>
            <Link href={`${base}/partidos`}>Partidos</Link>
            <Link href={`${base}/jugadores`}>Jugadores</Link>
            <Link href={`${base}/modelos`}>Laboratorio</Link>
            {nba && <Link href={`/nba/${season}`}>NBA</Link>}
            <ExploreNav sport="football" />
          </nav>
        </header>
        <div className="mk-tour-front" data-layer="front">
          <Chapter index={0}>
            <h1>Fútbol y NBA, tiro a tiro</h1>
            <p>
              {thousands(matches.football)} partidos de fútbol de {leagueCount(totals.leagues)} {totals.leagues === 1 ? "liga" : "ligas"}
              {matches.nba > 0 && ` y ${thousands(matches.nba)} de la NBA`}, con la clasificación, los jugadores y los pronósticos.
            </p>
            {next && <p className="mk-tour-note">Próximo partido: <b>{next.match}</b>, <span className="mk-tour-when">{next.when}</span></p>}
            <div className="mk-tour-row">
              <button type="button" className="mk-tour-go" onClick={() => go(1)}>Empezar</button>
              <Link className="mk-tour-link" href={base}>Ir directo a {league}</Link>
            </div>
          </Chapter>
          <Chapter index={1}>
            <h2>Este tiro tenía un <span className="mk-gold">{decimal(goal.probability * 100, 1)} %</span> de ser gol</h2>
            <p><b>{goal.player}</b> marcó desde {decimal(goal.distance, 1)} metros.</p>
            <TryShot key={goal.player} probability={goal.probability} />
            <div className="mk-tour-picks" role="group" aria-label="Elegir gol">
              {goals.map((g, i) => <button key={g.player} type="button" aria-pressed={i === picked} onClick={() => setPicked(i)}>{g.player}</button>)}
            </div>
          </Chapter>
          <Chapter index={2}>
            <h2><span className="mk-gold">{thousands(totals.football)}</span> tiros esta temporada</h2>
            <p>Cada punto de la foto era un tiro. Los dorados son los {thousands(totals.goals)} que acabaron en gol.</p>
            {failed && <Failed />}
            <Link className="mk-tour-link" href={`${base}/estadisticas#lupa`}>Mirar los tiros de cerca</Link>
          </Chapter>
          <Chapter index={3}>
            <h2>Por dónde entraron los goles</h2>
            <p>Los {thousands(totals.goals)}, en el punto por el que cruzaron la línea según los datos del proveedor.</p>
            {failed && <Failed />}
            <Link className="mk-tour-link" href={`${base}/jugadores`}>Ver quién los marcó</Link>
          </Chapter>
          {nba && (
            <Chapter index={4}>
              <h2><span className="mk-gold">{thousands(totals.nba)}</span> tiros en la NBA</h2>
              <p>Los claros entraron, los oscuros no. En la pista ves cuántos puntos da cada zona y puedes tirar tú.</p>
              {failed && <Failed />}
              <Link className="mk-tour-link" href={`/nba/${season}#tira`}>Abrir la pista de la NBA</Link>
            </Chapter>
          )}
          <button type="button" className="mk-tour-cue" onClick={() => go(chapter + 1)}>
            <svg width="16" height="22" viewBox="0 0 16 22" aria-hidden="true"><path d="M2 3l6 6 6-6M2 11l6 6 6-6" /></svg>
            <span><i>Baja</i><i>Desliza</i>: {last ? league : TOWARDS[chapter + 1]}</span>
          </button>
          <p className="mk-tour-credit" data-layer="credit">
            <span>Fotos de clubes y prensa, con su crédito en la página de cada equipo.</span>
            {photo && <span>Foto del club, no de ese gol<span>: {photo.title}, {photo.date}</span>. <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.author}</a></span>}
          </p>
          <nav className="mk-tour-rail" aria-label="Partes de la presentación">
            {names.map((name, i) => (
              <button key={name} type="button" data-mark aria-current={i === chapter ? "step" : undefined} onClick={() => go(i)}><span>{name}</span><i /></button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}

const Chapter = ({ index, children }: { index: number; children: ReactNode }) => (
  <div className="mk-tour-text" data-chapter={index} style={index ? { opacity: 0, visibility: "hidden" } : undefined}>{children}</div>
);
const Failed = () => <p className="mk-tour-note" role="status">No se han podido dibujar los tiros. Recarga la página para probar otra vez.</p>;
