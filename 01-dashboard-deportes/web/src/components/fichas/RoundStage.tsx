"use client";

import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { decimal, shirtName } from "@/lib/es-format";
import { outcomeLabel, replayAt } from "@/lib/replay";
import { NEWS, roundAt, roundLength, type Round } from "@/lib/round";
import { Flaps, Segmented, useMotionOn, useMounted } from "../immersive/kit";
import { FootballTeamLogo } from "../TeamCrest";
import { has3d } from "./ShotStage";
import type { Placed, RoundScene } from "./round-scene";

const SPEEDS = [[1, "Lento"], [2.4, "Normal"], [6, "Rápido"]] as const;

/** A whole matchday played at once: every match on its own pitch, all of them with the same clock. */
export function RoundStage({ days, first, source, base }: {
  /** The latest first. */
  days: number[];
  first: Round;
  /** Address that gives the other matchdays. */
  source: string;
  base: string;
}) {
  const motion = useMotionOn(), mounted = useMounted();
  const [round, setRound] = useState(first), [wanted, setWanted] = useState(first.day), [failed, setFailed] = useState(false);
  const { matches } = round, end = roundLength(matches);
  const [time, setTime] = useState(end), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState<number>(SPEEDS[1][0]);
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<RoundScene | null>(null), [placed, setPlaced] = useState<Placed | null>(null), [broken, setBroken] = useState(false);
  const flat = broken || (mounted && !has3d());
  // Inside a match, and the shot somebody points at.
  const [inside, setInside] = useState<number | null>(null), [pointed, setPointed] = useState<number | null>(null);

  useEffect(() => {
    if (flat || !mounted) return;
    let made: RoundScene | null = null, gone = false;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      import("./round-scene")
        .then(({ createRoundScene }) => createRoundScene(host.current!, { motion, onPlace: setPlaced }))
        .then((ready) => { if (gone) ready.dispose(); else { made = ready; setScene(ready); } })
        .catch(() => { if (!gone) setBroken(true); });
    }, { rootMargin: "300px" });
    near.observe(host.current!);
    return () => { gone = true; near.disconnect(); made?.dispose(); setScene(null); };
  }, [motion, flat, mounted]);
  useEffect(() => { scene?.setMatches(matches); }, [scene, matches]);

  useEffect(() => { scene?.focus(inside); }, [scene, inside]);

  const now = useMemo(() => roundAt(matches, time), [matches, time]);
  useEffect(() => { scene?.at(time, now.boards.map((b) => (b.latest ? 1 - (time - b.latest.time) / NEWS : 0))); }, [scene, time, now]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0, last = 0;
    const tick = (at: number) => {
      // After a while in another tab it goes on from where it was.
      const dt = last ? Math.min(0.1, (at - last) / 1000) : 0;
      last = at;
      setTime((t) => Math.min(end, t + dt * speed));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, end]);
  const running = playing && time < end, minute = Math.min(90, Math.floor(time));

  const open = async (day: number) => {
    setWanted(day);
    setFailed(false);
    try {
      const answer = await fetch(`${source}/${day}`);
      if (!answer.ok) throw new Error();
      const next = (await answer.json()) as Round;
      setInside(null);
      setRound(next);
      setTime(motion ? 0 : roundLength(next.matches));
      setPlaying(motion);
    } catch {
      setFailed(true);
      setWanted(round.day);
    }
  };
  const enter = (i: number | null) => {
    setInside(i);
    setPointed(null);
    if (i === null || !motion) return;
    // From the end there is nothing left to see, so the match starts again.
    if (time >= end) setTime(0);
    setPlaying(true);
  };
  const game = inside === null ? null : matches[inside], score = game && replayAt(game.shots, time);
  const last = game ? game.shots.findLastIndex((s) => s.time <= time) : -1, shown = pointed !== null && pointed <= last ? pointed : last;
  const shot = game?.shots[shown], top = placed?.tops?.[shown];
  // The boards of a row share its width: when they do not fit whole they keep crest and score.
  const gaps = placed?.boards.flatMap((a, i) => placed.boards.flatMap((b, k) => (k > i && Math.abs(a.y - b.y) < 12 ? [Math.abs(a.x - b.x)] : []))) ?? [], seat = Math.min(...gaps, 400);
  const teams = game && score && ([["home", game.home, score.home], ["away", game.away, score.away]] as const).map(([side, team, own]) => ({
    side, team, ...own, shots: score.shown.filter((s) => s.home === (side === "home")).length, colour: onDark(clubColor("football", { id: team.localId, name: team.name }) ?? "#8fa39a"),
  }));
  return (
    <div className="round" onKeyDown={(e) => { if (e.key === "Escape" && inside !== null) enter(null); }} aria-busy={wanted !== round.day || undefined}>
      <div className="round-bar">
        <label>Jornada <select value={wanted} onChange={(e) => open(Number(e.target.value))}>{days.map((d) => <option key={d}>{d}</option>)}</select></label>
        <Segmented label="Velocidad" value={speed} onChange={setSpeed} options={SPEEDS} />
        <p>{failed ? <span role="alert">No se ha podido cargar esa jornada. Vuelve a elegirla.</span> : <><b>{now.goals}</b> {now.goals === 1 ? "gol" : "goles"} y <b>{now.shots}</b> tiros en la jornada</>}</p>
      </div>
      <div className="round-field" data-flat={flat || undefined} data-ready={placed !== null || undefined} data-inside={game !== null || undefined}>
        <div className="round-canvas" ref={host} aria-hidden="true" />
        <ul data-tight={seat < 204 || undefined} data-tiny={seat < 132 || undefined} inert={game !== null} style={vars({ "--seat": `${Math.floor(seat) - 6}px` })}>
          {matches.map((m, i) => {
            const { home, away, latest } = now.boards[i], spot = placed?.boards[i], name = `${m.home.short} ${home}-${away} ${m.away.short}`;
            const board = <>
              <FootballTeamLogo id={m.home.localId} name={m.home.name} size={24} /><span>{m.home.code}</span>
              <b>{home}-{away}</b>
              <span>{m.away.code}</span><FootballTeamLogo id={m.away.localId} name={m.away.name} size={24} />
            </>;
            return (
              <li key={m.id} data-goal={latest ? true : undefined} style={spot && !flat ? { transform: `translate(-50%, -100%) translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)` } : undefined}>
                {flat ? <Link href={`${base}/partido/${m.id}`} aria-label={`${name}. Abrir el partido`}>{board}</Link>
                  : <button type="button" aria-label={`${name}. Entrar en el partido`} onClick={() => enter(i)}>{board}</button>}
                {latest && <small>{latest.label} {shirtName(latest.player)}{latest.own ? " (p. p.)" : ""}</small>}
              </li>
            );
          })}
        </ul>
        {game && placed?.tops && (
          <div className="round-shots">
            {placed.tops.map((spot, i) => i <= last && (
              <button key={i} type="button" data-on={i === shown || undefined} aria-label={`${game.shots[i].label} ${game.shots[i].player}, ${outcomeLabel(game.shots[i])}`} style={{ left: spot.x, top: spot.y }}
                onPointerEnter={() => setPointed(i)} onPointerLeave={() => setPointed(null)} onFocus={() => setPointed(i)} onBlur={() => setPointed(null)} onClick={() => setPointed(i)} />
            ))}
            {shot && top && <p style={{ left: top.x, top: top.y }} data-goal={shot.goal || undefined}><b>{shot.label} {shirtName(shot.player)}</b> {outcomeLabel(shot)}{shot.xg !== null && !shot.own && `, xG ${decimal(shot.xg)}`}</p>}
          </div>
        )}
        {game && <div className="round-out"><button type="button" className="mk-btn" onClick={() => enter(null)}>Volver a la jornada</button></div>}
      </div>
      {game && teams && (
        <div className="round-panel">
          <div className="round-score">
            {teams.map((t) => <p key={t.side} data-side={t.side}><FootballTeamLogo id={t.team.localId} name={t.team.name} size={44} /><span>{t.team.short}</span><b>{t.goals}</b></p>)}
          </div>
          <dl>
            {([["Tiros", teams.map((t) => t.shots), 0], ["xG", teams.map((t) => t.xg), 2]] as const).map(([name, [a, b], digits]) => (
              <div key={name}><dd>{decimal(a, digits)}</dd><dt>{name}</dt><dd>{decimal(b, digits)}</dd><i style={vars({ "--share": a + b ? a / (a + b) : 0.5, "--a": teams[0].colour, "--b": teams[1].colour })} /></div>
            ))}
          </dl>
          <ol aria-label="Goles">
            {game.shots.filter((s) => s.goal).map((s) => (
              <li key={`${s.time}-${s.player}`} data-to-come={s.time > time || undefined}><button type="button" onClick={() => { setPlaying(false); setPointed(null); setTime(s.time + 0.1); }}><b>{s.label}</b><span>{shirtName(s.player)}{s.own && " (p. p.)"}</span><FootballTeamLogo id={(s.home ? game.home : game.away).localId} name={(s.home ? game.home : game.away).name} size={22} /></button></li>
            ))}
            {!game.shots.some((s) => s.goal) && <li>Acabó sin goles.</li>}
          </ol>
          <div className="round-go">
            <Link className="mk-btn mk-btn-solid" href={`${base}/partido/${game.id}`}>Abrir el partido entero</Link>
            <button type="button" className="mk-btn" onClick={() => enter((inside! + matches.length - 1) % matches.length)}>Anterior</button>
            <button type="button" className="mk-btn" onClick={() => enter((inside! + 1) % matches.length)}>Siguiente</button>
          </div>
        </div>
      )}
      <div className="round-bar">
        <button type="button" className="mk-btn mk-btn-solid" onClick={() => {
          if (running) return setPlaying(false);
          if (time >= end) setTime(0);
          setPlaying(true);
        }}>{running ? "Pausar" : time < end ? "Seguir" : game ? "Ver el partido" : "Ver la jornada"}</button>
        <span className="round-clock" aria-hidden="true"><Flaps text={String(minute).padStart(2, "0")} motion={motion} />′</span>
        <div className="round-line">
          {(game ? [game] : matches).flatMap((m) => m.shots.flatMap((s, i) => (s.goal ? [<i key={`${m.id}-${i}`} style={{ left: `${(s.time / end) * 100}%` }} />] : [])))}
          <input type="range" min={0} max={end} step={0.1} value={time} aria-label="Minuto" aria-valuetext={score ? `Minuto ${minute}, ${score.home.goals}-${score.away.goals}` : `Minuto ${minute}, ${now.goals} goles`}
            onChange={(e) => { setPlaying(false); setTime(Number(e.target.value)); }} />
        </div>
      </div>
    </div>
  );
}
