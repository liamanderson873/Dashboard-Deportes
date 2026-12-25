"use client";

import { useEffect, useRef, useState } from "react";
import { vars } from "@/lib/css-vars";
import { decimal, thousands } from "@/lib/es-format";
import type { SeasonOutlook } from "@/lib/season-outlook";
import { LEAGUES, createSimulator } from "@/lib/season-simulator";
import { FootballTeamLogo } from "../TeamCrest";
import { useMotionOn } from "./kit";

const DURATION = 16000;
const MARKS = [1, 10, 100, 1000, 10000];
const REFRESH = 190;
/** Most leagues played in one frame: keeps the page answering on a slow phone. */
const PER_FRAME = 900;
/** The ball sprite holds one full turn in a grid of 10 by 6 frames. */
const FRAMES = 60, COLUMNS = 10, ROWS = 6;

export type Relegation = { from: number; to: number } | null;
export const percent = (value: number) =>
  value === 0 ? "0 %" : value < 0.001 ? "<0,1 %" : `${decimal(value * 100, 1)} %`;
const cell = (value: number) => (value <= 0 ? "" : value < 0.01 ? "<1" : String(Math.round(value * 100)));
/** Share from which white reads better than black on its shade (4,5:1 on both sides). */
const WHITE_FROM = 0.64;
const heat = (value: number) => {
  const a = value <= 0 ? 0 : 0.1 + 0.9 * Math.sqrt(value);
  return `rgb(${[12, 104, 62].map((c) => Math.round(255 + (c - 255) * a)).join()})`;
};

/** The league played 10,000 times in front of the reader. Each stretch of grass is ten times longer than the last. */
export function LeagueSimulation({ outlook, relegation }: { outlook: SeasonOutlook; relegation: Relegation }) {
  const motion = useMotionOn();
  const turf = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const speed = useRef(1);
  const held = useRef(false);
  const total = outlook.teams.length;
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState(() => ({ runs: 0, positions: new Uint32Array(total * total) }));

  useEffect(() => { held.current = paused; }, [paused]);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)!.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(turf.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    const sim = createSimulator({ teams: outlook.start, fixtures: outlook.fixtures, seed: 20261218 + round * 7919 });
    let frame = 0, before = 0, refreshed = 0, along = 0;
    speed.current = 1;
    const paint = () => {
      const size = ball.current!.offsetWidth;
      const x = 10 + along * (turf.current!.clientWidth - size - 20);
      ball.current!.style.transform = `translateX(${x}px)`;
      line.current!.style.width = `${x + size / 2}px`;
      const turn = Math.round((x / (Math.PI * size)) * FRAMES) % FRAMES;
      (ball.current!.firstElementChild as HTMLElement).style.backgroundPosition =
        `${((turn % COLUMNS) / (COLUMNS - 1)) * 100}% ${(Math.floor(turn / COLUMNS) / (ROWS - 1)) * 100}%`;
    };
    const tick = (now: number) => {
      const dt = Math.min(60, now - (before || now));
      before = now;
      if (!held.current) {
        if (motion) along = Math.min(1, along + (dt / DURATION) * speed.current);
        else along = 1;
        const goal = along === 1 ? LEAGUES : Math.floor(10 ** (4 * along));
        sim.step(Math.min(PER_FRAME, goal - sim.runs));
        paint();
        if (now - refreshed > REFRESH || sim.runs >= LEAGUES) {
          refreshed = now;
          setResult({ runs: sim.runs, positions: sim.positions.slice() });
        }
      }
      if (sim.runs < LEAGUES) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, round, motion, outlook]);

  const { runs, positions } = result;
  const done = runs >= LEAGUES;
  const at = (team: number, place: number) => (runs ? positions[team * total + place] / runs : 0);
  const between = (team: number, from: number, to: number) => {
    let sum = 0;
    for (let place = from; place < to; place++) sum += at(team, place);
    return sum;
  };
  const places = Array.from({ length: total }, (_, i) => i);
  const teams = new Map(outlook.teams.map((team) => [team.id, team]));
  // The simulator numbers teams as in `start`, which is the current table.
  const rows = outlook.start.map(({ id }, i) => ({ team: teams.get(id)!, i, mean: places.reduce((sum, p) => sum + at(i, p) * (p + 1), 0) }));
  // Rows wait until the end to change places: a table that jumps cannot be read.
  if (done) rows.sort((a, b) => a.mean - b.mean);

  return (
    <div>
      <div className="mk-sim-head">
        <p className="mk-sim-count"><b>{thousands(runs)}</b> {runs === 1 ? "liga jugada" : "ligas jugadas"} de {thousands(LEAGUES)}</p>
        <div className="mk-btn-row">
          {done ? (
            <button type="button" className="mk-btn" onClick={() => { setPaused(false); setRound(round + 1); }}>Volver a simular</button>
          ) : (
            <>
              <button type="button" className="mk-btn" onClick={() => setPaused(!paused)}>{paused ? "Seguir" : "Pausar"}</button>
              <button type="button" className="mk-btn" onClick={() => { speed.current = 12; setPaused(false); }}>Ir al final</button>
            </>
          )}
        </div>
      </div>
      <div className="mk-sim-turf" ref={turf} role="progressbar" aria-label="Ligas simuladas" aria-valuemin={0} aria-valuemax={LEAGUES} aria-valuenow={runs}>
        {MARKS.map((mark, i) => <span key={mark} className="mk-sim-mark" style={vars({ "--p": i / 4 })} aria-hidden="true"><b>{thousands(mark)}</b></span>)}
        <div className="mk-sim-line" ref={line} />
        <div className="mk-sim-ball" ref={ball}><i /></div>
      </div>
      <div className="mk-table-scroll" role="region" aria-label="Puesto final de cada equipo" tabIndex={0}>
        <table className="mk-heat" style={vars({ "--rows": total })}>
          <thead>
            <tr>
              <th scope="col">Equipo</th>
              {places.map((p) => <th key={p} scope="col">{p + 1}</th>)}
              <th scope="col" className="mk-total">Campeón</th>
              {relegation && <th scope="col" className="mk-total">Desciende</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ team, i }) => {
              const champion = at(i, 0);
              const down = relegation ? between(i, relegation.from - 1, relegation.to) : 0;
              return (
                <tr key={team.id}>
                  <th scope="row"><FootballTeamLogo id={team.id} name={team.name} size={24} />{team.short}</th>
                  {places.map((p) => {
                    const value = at(i, p);
                    return (
                      <td key={p} style={{ background: heat(value), color: value >= WHITE_FROM ? "#fff" : value > 0 ? "#000" : undefined }} title={value ? `${team.short}, puesto ${p + 1}: ${percent(value)}` : undefined}>
                        {cell(value)}
                      </td>
                    );
                  })}
                  <td className="mk-total"><s style={{ transform: `scaleX(${champion})` }} />{percent(champion)}</td>
                  {relegation && <td className="mk-total mk-relegation"><s style={{ transform: `scaleX(${down})` }} />{percent(down)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
