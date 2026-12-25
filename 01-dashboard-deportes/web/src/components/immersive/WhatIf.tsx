"use client";

import { motion as m } from "motion/react";
import { useState } from "react";
import { clubColor } from "@/lib/club-colors";
import { thousands } from "@/lib/es-format";
import { modelPick } from "@/lib/forecast-picks";
import type { SeasonOutlook } from "@/lib/season-outlook";
import type { Outcome } from "@/lib/season-simulator";
import { FootballTeamLogo } from "../TeamCrest";
import { Segmented, soft, useMotionOn } from "./kit";
import type { Relegation } from "./LeagueSimulation";
import { ODDS_RUNS, useSeasonOdds } from "./SeasonOdds";

const MATCHES = 10;
const SHOWN = 10;
const SIGNS = ["1", "X", "2"] as const;
type Goal = "champion" | "top4" | "relegated";
type Fixed = Record<number, Outcome>;

const round = (v: number) => (v > 0 && v < 0.01 ? "<1 %" : v > 0.99 && v < 1 ? ">99 %" : `${Math.round(v * 100)} %`);

/** Decide the next results and see who gains and who loses. */
export function WhatIf({ outlook, relegation }: { outlook: SeasonOutlook; relegation: Relegation }) {
  const motion = useMotionOn();
  const [fixed, setFixed] = useState<Fixed>({});
  const [goal, setGoal] = useState<Goal>("top4");
  const before = useSeasonOdds(outlook);
  const after = useSeasonOdds(outlook, fixed);
  const chosen = Object.keys(fixed).length;
  const goals: [Goal, string, number, number][] = [
    ["champion", "Gana la liga", 1, 1], ["top4", "Entre los cuatro primeros", 1, 4],
    ...(relegation ? [["relegated", "Desciende", relegation.from, relegation.to] as [Goal, string, number, number]] : []),
  ];
  const [, , from, to] = goals.find(([key]) => key === goal)!;
  const chance = (sim: typeof before, id: number) => {
    let sum = 0;
    for (let place = from; sim && place <= to; place++) sum += sim.probability(id, place);
    return sum;
  };
  const rows = before && after
    ? outlook.teams
        .map((team) => ({ team, was: chance(before, team.id), now: chance(after, team.id) }))
        .filter((r) => Math.max(r.was, r.now) >= 0.005)
        .sort((a, b) => b.now - a.now || b.was - a.was)
        .slice(0, SHOWN)
    : [];
  const teams = new Map(outlook.teams.map((t) => [t.id, t]));
  const fixtures = outlook.fixtures.slice(0, MATCHES);
  const all = (choose: (f: (typeof fixtures)[number]) => Outcome) => setFixed(Object.fromEntries(fixtures.map((f, i) => [i, choose(f)])));
  const toggle = (i: number, value: Outcome) => {
    const next = { ...fixed };
    if (next[i] === value) delete next[i];
    else next[i] = value;
    setFixed(next);
  };
  return (
    <section className="mk-panel mk-what-if" id="y-si">
      <h2>¿Y si pasa esto?</h2>
      <p className="mk-note">
        Decide los {fixtures.length} partidos que vienen ahora. La liga se vuelve a jugar {thousands(ODDS_RUNS)} veces con tus resultados.
      </p>
      <div className="mk-btn-row">
        <button type="button" className="mk-btn" onClick={() => all((f) => modelPick(f.probabilities))}>Ganan los favoritos</button>
        <button type="button" className="mk-btn" onClick={() => all((f) => (f.probabilities.home < f.probabilities.away ? 0 : 2))}>Todo sorpresas</button>
        <button type="button" className="mk-btn" disabled={!chosen} onClick={() => setFixed({})}>Borrar</button>
      </div>
      <div className="mk-two-up">
        <ol className="mk-fixtures-pick">
          {fixtures.map((f, i) => {
            const home = teams.get(f.home)!, away = teams.get(f.away)!;
            return (
              <li key={`${f.home}-${f.away}`}>
                <span>{home.short}</span>
                <FootballTeamLogo id={home.id} name={home.name} size={28} />
                <div role="group" aria-label={`${home.short} – ${away.short}`}>
                  {SIGNS.map((sign, k) => (
                    <button
                      key={sign} type="button" aria-pressed={fixed[i] === k}
                      aria-label={k === 1 ? "Empate" : `Gana el ${k ? away.short : home.short}`}
                      onClick={() => toggle(i, k as Outcome)}
                    >
                      {sign}
                      {fixed[i] === k && <m.i layoutId={motion ? `what-if-${i}` : undefined} transition={soft} />}
                    </button>
                  ))}
                </div>
                <FootballTeamLogo id={away.id} name={away.name} size={28} />
                <span>{away.short}</span>
              </li>
            );
          })}
        </ol>
        <div className="mk-effects">
          <Segmented label="Qué mirar" value={goal} onChange={setGoal} options={goals.map(([key, label]) => [key, label] as const)} />
          <ol className="mk-bars" aria-busy={!after}>
            {rows.map(({ team, was, now }) => {
              const change = Math.round((now - was) * 100);
              return (
                <m.li key={team.id} layout={motion ? "position" : false} transition={soft}>
                  <FootballTeamLogo id={team.id} name={team.name} size={26} />
                  <b>{team.short}</b>
                  <div>
                    <i style={{ width: `${now * 100}%`, background: clubColor("football", { id: team.id, name: team.name }) ?? "#145c39" }} />
                    {chosen > 0 && <u style={{ left: `${was * 100}%` }} />}
                  </div>
                  <em>{round(now)}</em>
                  <small data-sign={Math.sign(change)}>{chosen > 0 && change !== 0 ? `${change > 0 ? "+" : "−"}${Math.abs(change)}` : ""}</small>
                </m.li>
              );
            })}
          </ol>
          <p className="mk-note" role="status">
            {!after ? "Jugando la liga…" : chosen
              ? "La marca amarilla es lo que daba el modelo antes de tus cambios. A la derecha, los puntos porcentuales de diferencia."
              : "Elige un resultado y verás quién sube y quién baja."}
          </p>
        </div>
      </div>
    </section>
  );
}
