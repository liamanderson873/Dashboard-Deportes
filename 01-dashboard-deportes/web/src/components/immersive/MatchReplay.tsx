"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { vars } from "@/lib/css-vars";
import { decimal } from "@/lib/es-format";
import { outcomeLabel, replayAt, replayLength, type Replay } from "@/lib/replay";
import { XgRaceChart } from "./charts";
import { useMotionOn } from "./kit";
import { MatchChips, Scoreline, ShotPitch, shotColor } from "./ShotPitch";
import { useWidth } from "./use-width";

const MINUTES_PER_SECOND = 7;

/** Plays a finished match again, shot by shot. */
export function MatchReplays({ matches, base }: { matches: Replay[]; base: string }) {
  const [i, setI] = useState(0);
  const match = matches[i];
  return (
    <>
      <MatchChips matches={matches} selected={i} onSelect={setI} className="mk-match-chips" />
      <ReplayStage key={match.id} match={match} />
      <section className="mk-panel">
        <div className="mk-panel-head">
          <h2>Ocasiones a lo largo del partido</h2>
          <Link className="mk-btn" href={`${base}/partido/${match.id}`}>Abrir el partido</Link>
        </div>
        <XgRaceChart match={match} />
      </section>
    </>
  );
}

export function ReplayStage({ match }: { match: Replay }) {
  const motion = useMotionOn();
  const width = useWidth();
  const camera = useRef<HTMLDivElement>(null);
  const end = replayLength(match);
  const [time, setTime] = useState(end);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let frame = 0, last = 0;
    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      setTime((t) => Math.min(end, t + dt * MINUTES_PER_SECOND));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, end]);
  const running = playing && time < end;
  const minute = Math.floor(time);
  const { shown, home, away } = replayAt(match.shots, minute);
  const last = shown.at(-1);
  const news = last && (shown.findLast((s) => s.goal && s.time === last.time) ?? last);
  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (!motion || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    camera.current?.style.setProperty("--rz", `${(0.5 - (e.clientX - box.left) / box.width) * 16}deg`);
  };
  const jump = (to: number) => { setPlaying(false); setTime(to); };
  return (
    <section className="mk-replay" aria-label="Repetición del partido" onPointerMove={tilt}>
      <Scoreline match={match} home={home.goals} away={away.goals} minute={minute} motion={motion} />
      <div className="mk-stage" ref={camera}><ShotPitch shots={shown} width={width} /></div>
      <div className="mk-replay-controls">
        <button
          type="button" className="mk-btn"
          onClick={() => {
            if (running) return setPlaying(false);
            if (time >= end) setTime(0);
            setPlaying(true);
          }}
        >
          {running ? "Pausar" : time >= end ? "Ver la repetición" : "Seguir"}
        </button>
        <div className="mk-timeline">
          <input type="range" min={0} max={end} step={1} value={minute} aria-label="Minuto" onChange={(e) => jump(Number(e.target.value))} />
          {match.shots.filter((s) => s.goal).map((s, k) => (
            <button
              key={k} type="button" title={`${s.player} ${s.label}`}
              aria-label={`Ir al gol de ${s.player || "autor desconocido"}, minuto ${s.label}`}
              style={{ left: `${(s.time / end) * 100}%`, ...vars({ "--c": shotColor(s.home) }) }}
              onClick={() => jump(s.time)}
            />
          ))}
        </div>
      </div>
      <p className="mk-replay-text" role="status" aria-live={running ? "off" : "polite"}>
        {news
          ? <><b>{news.label} {news.player || "Sin nombre"}</b>, {outcomeLabel(news)}, {news.xg === null ? "sin xG" : `${decimal(news.xg)} xG`}. </>
          : "Todavía no ha rematado nadie. "}
        Goles esperados: {decimal(home.xg)} – {decimal(away.xg)}.
      </p>
    </section>
  );
}
