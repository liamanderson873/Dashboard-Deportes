"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { vars } from "@/lib/css-vars";
import { decimal } from "@/lib/es-format";
import { outcomeLabel, replayAt, replayLength, type Replay } from "@/lib/replay";
import { shotDetails } from "../ShotReplay";
import { Recreation, RecreationDialog } from "../Recreation";
import { XgClimb } from "../fichas/XgClimb";
import { useMotionOn, useMounted } from "./kit";
import { MatchChips, Scoreline, ShotPitch, shotColor } from "./ShotPitch";
import { useWidth } from "./use-width";

const MINUTES_PER_SECOND = 7;
const FACTS = ["Situación", "Parte del cuerpo", "Distancia", "Trayectoria"];

/** Plays a finished match again, shot by shot. */
export function MatchReplays({ matches, base }: { matches: Replay[]; base: string }) {
  const [i, setI] = useState(0);
  const match = matches[i];
  return (
    <>
      <MatchChips matches={matches} selected={i} onSelect={setI} className="mk-match-chips" />
      <ReplayStage key={match.id} match={match} />
      <section className="mk-dark">
        <div className="mk-panel-head">
          <h2>Ocasiones a lo largo del partido</h2>
          <Link className="mk-btn" href={`${base}/partido/${match.id}`}>Abrir el partido</Link>
        </div>
        <XgClimb key={match.id} match={match} />
      </section>
    </>
  );
}

/** The shot under the pointer: the closest beam on screen, so small and crowded ones can be picked too. */
function shotAt(stage: HTMLElement, x: number, y: number) {
  let best: number | null = null, least = 34;
  stage.querySelectorAll(".mk-beam > i").forEach((beam, i) => {
    const r = beam.getBoundingClientRect();
    const away = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (away < least) { best = i; least = away; }
  });
  return best;
}

export function ReplayStage({ match }: { match: Replay }) {
  const motion = useMotionOn();
  const width = useWidth();
  const camera = useRef<HTMLDivElement>(null);
  const end = replayLength(match), { shots } = match;
  const [time, setTime] = useState(end);
  const [playing, setPlaying] = useState(false);
  // It opens on the clearest chance. With no shot picked, the panel follows the clock.
  const [picked, setPicked] = useState<number | null>(() => (shots.length ? shots.reduce((best, s, i) => ((s.xg ?? 0) > (shots[best].xg ?? 0) ? i : best), 0) : null));
  const [near, setNear] = useState<number | null>(null);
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
  const { shown, home, away } = replayAt(shots, minute);
  const current = picked !== null && picked < shown.length ? picked : shown.length - 1;
  const move = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    if (motion) camera.current?.style.setProperty("--rz", `${(0.5 - (e.clientX - box.left) / box.width) * 12}deg`);
    setNear(shotAt(e.currentTarget, e.clientX, e.clientY));
  };
  const pick = (i: number) => {
    setPlaying(false);
    setPicked(i);
    setTime((t) => Math.max(t, shots[i].time));
  };
  return (
    <section className="mk-replay" aria-label="Repetición del partido">
      <Scoreline match={match} home={home.goals} away={away.goals} minute={minute} motion={motion} />
      <div className="mk-replay-field">
        <div
          className="mk-stage" ref={camera} data-near={near !== null || undefined}
          onPointerMove={move} onPointerLeave={() => setNear(null)}
          onClick={(e) => { const i = shotAt(e.currentTarget, e.clientX, e.clientY); if (i !== null) pick(i); }}
        >
          <ShotPitch shots={shown} width={width} picked={current} near={near} />
        </div>
        <ShotCard match={match} at={current} live={running} onPick={pick} />
      </div>
      <div className="mk-replay-controls">
        <button
          type="button" className="mk-btn"
          onClick={() => {
            if (running) return setPlaying(false);
            if (time >= end) setTime(0);
            setPicked(null);
            setPlaying(true);
          }}
        >
          {running ? "Pausar" : time >= end ? "Ver la repetición" : "Seguir"}
        </button>
        <div className="mk-timeline">
          {shots.map((s, i) => <i key={i} data-on={i === current} style={{ left: `${(s.time / end) * 100}%`, ...vars({ "--x": s.xg ?? 0, "--c": shotColor(s.home) }) }} />)}
          <input type="range" min={0} max={end} step={1} value={minute} aria-label="Minuto" onChange={(e) => { setPlaying(false); setPicked(null); setTime(Number(e.target.value)); }} />
          {shots.map((s, i) => s.goal && (
            <button
              key={i} type="button" title={`${s.player} ${s.label}`}
              aria-label={`Ir al gol de ${s.player || "autor desconocido"}, minuto ${s.label}`}
              style={{ left: `${(s.time / end) * 100}%`, ...vars({ "--c": shotColor(s.home), "--x": s.xg ?? 0 }) }}
              onClick={() => { setTime(s.time); pick(i); }}
            />
          ))}
        </div>
      </div>
      <p className="mk-replay-text">
        Goles esperados: {match.home.short} {decimal(home.xg)}, {match.away.short} {decimal(away.xg)}. Pulsa cualquier tiro del campo para verlo.
      </p>
    </section>
  );
}

/** One shot up close: where it came from, how it flew and what it was worth. */
function ShotCard({ match, at, live, onPick }: { match: Replay; at: number; live: boolean; onPick: (i: number) => void }) {
  const [again, setAgain] = useState(0), [big, setBig] = useState(false), mounted = useMounted();
  const { shots } = match, shot = shots[at];
  const step = (by: number) => <button type="button" className="mk-shot-step" aria-label={by < 0 ? "Tiro anterior" : "Tiro siguiente"} disabled={!shots[at + by]} onClick={() => onPick(at + by)}>{by < 0 ? "‹" : "›"}</button>;
  if (!shot) return <div className="mk-shot-card"><p>Todavía no ha rematado nadie.</p></div>;
  // An own goal counts for one team and is struck by the other.
  const sides = [match.home, match.away].map(({ localId, name }) => ({ id: localId, name })), [team, rival] = shot.home !== shot.own ? sides : [sides[1], sides[0]];
  const facts = shot.raw ? shotDetails(shot.raw, "provider", null, null).rows.filter(([name]) => FACTS.includes(name)) : [];
  return (
    <div className="mk-shot-card" style={vars({ "--c": shotColor(shot.home) })}>
      <div className="mk-shot-head">
        {step(-1)}
        <p role="status" aria-live={live ? "off" : "polite"}><b>{shot.player || "Sin nombre"}</b><span>{shot.label}, {outcomeLabel(shot)}</span></p>
        {step(1)}
      </div>
      {shot.raw && (
        <div className="mk-shot-view">
          {mounted && <Recreation shot={shot.raw} team={team} rival={rival} run={again} label={`Recreación del remate de ${shot.player || "autor desconocido"}`} />}
          <button type="button" onClick={() => setAgain(again + 1)}>Repetir</button>
          <button type="button" onClick={() => setBig(true)}>Ver en grande</button>
          <RecreationDialog
            open={big} onClose={() => setBig(false)} title={shot.player || "Sin nombre"} subtitle={`${shot.label}, ${outcomeLabel(shot)}`}
            shot={shot.raw} team={team} rival={rival} facts={facts} nav={<>{step(-1)}{step(1)}</>}
          />
        </div>
      )}
      <p className="mk-shot-xg"><strong>{shot.xg === null ? "—" : decimal(shot.xg)}</strong><span>xG{shot.xg !== null && !shot.own && `: de cada 100 tiros así, ${shot.xg < 0.01 ? "menos de uno acaba" : Math.round(shot.xg * 100) === 1 ? "uno acaba" : `unos ${Math.round(shot.xg * 100)} acaban`} en gol`}</span></p>
      <dl>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </div>
  );
}
