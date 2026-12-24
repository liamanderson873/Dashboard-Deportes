"use client";

import { animate, motion as m, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { matchDay, share } from "@/lib/es-format";
import { modelPick, type Picks } from "@/lib/forecast-picks";
import type { Outcome } from "@/lib/season-simulator";
import type { UpcomingForecast } from "@/lib/upcoming";
import { FootballTeamLogo } from "../TeamCrest";
import { instant, soft, useMotionOn } from "./kit";
import { usePicks } from "./picks-store";

const SIGNS = ["1", "X", "2"] as const;
const OUTCOMES = [0, 1, 2] as const;
export const outcomeNames = (f: UpcomingForecast) => [`gana el ${f.home.short}`, "empate", `gana el ${f.away.short}`];
const colorOf = (team: UpcomingForecast["home"]) => clubColor("football", { id: team.localId, name: team.name }) ?? "#145c39";

/** The model's odds stay covered until the reader has chosen. */
function ModelBar({ forecast, pick, motion }: { forecast: UpcomingForecast; pick?: Outcome; motion: boolean }) {
  const { home, draw, away } = forecast.probabilities;
  const open = pick !== undefined;
  return (
    <div
      className="mk-odds"
      data-open={open}
      role="img"
      aria-label={open
        ? `Modelo: local ${share(home)}, empate ${share(draw)}, visitante ${share(away)}`
        : "Los porcentajes del modelo aparecen cuando elijas"}
    >
      {[home, draw, away].map((value, i) => (
        <div key={i} data-mine={pick === i} style={{ flexGrow: open ? value : 1 / 3 }}>
          <span>
            <m.b
              key={String(open)}
              initial={motion && open ? { rotateX: -90, opacity: 0 } : false}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ duration: 0.32, delay: open ? 0.25 + i * 0.16 : 0 }}
            >
              {open ? share(value) : "?"}
            </m.b>
          </span>
        </div>
      ))}
    </div>
  );
}

function Verdict({ forecast, pick, motion }: { forecast: UpcomingForecast; pick: Outcome; motion: boolean }) {
  const model = modelPick(forecast.probabilities);
  const agree = model === pick;
  return (
    <>
      <m.b
        className="mk-stamp"
        data-agree={agree}
        initial={motion ? { scale: 2.1, opacity: 0, rotate: 8 } : false}
        animate={{ scale: 1, opacity: 1, rotate: -4 }}
        transition={{ type: "spring", stiffness: 420, damping: 20, delay: motion ? 0.75 : 0 }}
      >
        {agree ? "Coincidís" : "No coincidís"}
      </m.b>
      <span>{agree ? "El modelo dice lo mismo" : "El modelo ve más probable"}: {outcomeNames(forecast)[model]}.</span>
    </>
  );
}

function PickButtons({ forecast, pick, onPick }: { forecast: UpcomingForecast; pick?: Outcome; onPick: (value: Outcome | null) => void }) {
  const names = outcomeNames(forecast);
  return (
    <div role="group" aria-label={`Tu pronóstico, ${forecast.home.short} – ${forecast.away.short}`}>
      {OUTCOMES.map((k) => (
        <button
          key={k} type="button" aria-label={names[k]} aria-pressed={pick === k}
          disabled={pick !== undefined && pick !== k}
          onClick={() => onPick(pick === undefined ? k : null)}
        >
          {SIGNS[k]}
        </button>
      ))}
    </div>
  );
}

export function PickTally({ forecasts, picks }: { forecasts: UpcomingForecast[]; picks: Picks }) {
  const mine = forecasts.filter((f) => picks[f.id] !== undefined);
  const agree = mine.filter((f) => modelPick(f.probabilities) === picks[f.id]).length;
  return (
    <p className="mk-tally" role="status">
      {mine.length > 0 && (
        <>{mine.length === 1 ? "Llevas un pronóstico" : `Llevas ${mine.length} pronósticos`}. Coincides con el modelo en <b>{agree}</b>.</>
      )}
    </p>
  );
}

function Sides({ forecast, size }: { forecast: UpcomingForecast; size: number }) {
  return [forecast.home, forecast.away].map((team, i) => (
    <h3 key={i}><FootballTeamLogo id={team.localId} name={team.name} size={size} />{team.short}</h3>
  ));
}

const GAP = 16;
/** Elastic rail of dark cards: drag it, or use the buttons. */
export function PicksRail({ forecasts }: { forecasts: UpcomingForecast[] }) {
  const motion = useMotionOn();
  const [picks, pick] = usePicks();
  const box = useRef<HTMLDivElement>(null);
  const train = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const x = useMotionValue(0);
  const [min, setMin] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(() => setMin(Math.min(0, box.current!.clientWidth - train.current!.scrollWidth)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  const over = useTransform(x, (v) => (v > 0 ? v : v < min ? min - v : 0));
  const stretch = useTransform(over, (v) => 1 + v / 1600);
  const gap = useTransform(over, (v) => `${GAP + v / 7}px`);
  const width = () => (train.current!.firstElementChild as HTMLElement).offsetWidth + GAP;
  const goTo = (target: number) => { animate(x, Math.max(min, Math.min(0, target)), motion ? soft : instant); };
  const show = (i: number) => {
    box.current!.scrollLeft = 0;
    const left = i * width(), right = left + width() - GAP;
    if (left < -x.get()) goTo(-left);
    else if (right > -x.get() + box.current!.clientWidth) goTo(box.current!.clientWidth - right);
  };
  return (
    <>
      <div className="mk-rail" ref={box}>
        <m.div
          ref={train} className="mk-train" drag="x" dragConstraints={{ left: min, right: 0 }}
          dragElastic={motion ? 0.3 : 0} dragMomentum={motion} dragTransition={{ bounceStiffness: 320, bounceDamping: 20 }}
          style={{ x, gap: motion ? gap : GAP }}
          onDragStart={() => { dragged.current = true; }}
          onDragEnd={() => setTimeout(() => { dragged.current = false; }, 60)}
        >
          {forecasts.map((f, i) => (
            <m.article
              key={f.id} className="mk-pick-card" onFocus={() => show(i)}
              style={{ scaleX: motion ? stretch : 1, ...vars({ "--a": colorOf(f.home), "--b": colorOf(f.away) }) }}
            >
              <small>{matchDay(f.date)}</small>
              <Sides forecast={f} size={44} />
              <ModelBar forecast={f} pick={picks[f.id]} motion={motion} />
              <div className="mk-pick-foot">
                <PickButtons forecast={f} pick={picks[f.id]} onPick={(value) => { if (!dragged.current) pick(f.id, value); }} />
                <p role="status">
                  {picks[f.id] === undefined
                    ? "¿Quién gana? Elige y verás lo que dice el modelo."
                    : <Verdict forecast={f} pick={picks[f.id]} motion={motion} />}
                </p>
              </div>
            </m.article>
          ))}
        </m.div>
      </div>
      <div className="mk-btn-row">
        <button type="button" className="mk-btn" onClick={() => goTo((Math.round(x.get() / width()) + 1) * width())}>Anterior</button>
        <button type="button" className="mk-btn" onClick={() => goTo((Math.round(x.get() / width()) - 1) * width())}>Siguiente</button>
        <PickTally forecasts={forecasts} picks={picks} />
      </div>
    </>
  );
}

/** Paper ticket whose stub tears when the reader chooses. */
export function Tickets({ forecasts }: { forecasts: UpcomingForecast[] }) {
  const motion = useMotionOn();
  const [picks, pick] = usePicks();
  return (
    <>
      <div className="mk-tickets">
        {forecasts.map((f) => {
          const mine = picks[f.id], open = mine !== undefined;
          return (
            <article key={f.id} className="mk-ticket" data-open={open}>
              <div className="mk-ticket-body">
                <small>{matchDay(f.date)}</small>
                <Sides forecast={f} size={40} />
                <ModelBar forecast={f} pick={mine} motion={motion} />
              </div>
              <m.div
                className="mk-stub" initial={false}
                animate={open ? { x: motion ? 12 : 6, y: motion ? 7 : 0, rotate: motion ? 3 : 0 } : { x: 0, y: 0, rotate: 0 }}
                transition={motion ? { type: "spring", stiffness: 260, damping: 15 } : instant}
              >
                <span>Tu pronóstico</span>
                <PickButtons forecast={f} pick={mine} onPick={(value) => pick(f.id, value)} />
                <div className="mk-verdict" role="status">
                  {open ? (
                    <>
                      <Verdict forecast={f} pick={mine} motion={motion} />
                      <button type="button" className="mk-text-btn" onClick={() => pick(f.id, null)}>Cambiar</button>
                    </>
                  ) : <span>1 local, X empate, 2 visitante</span>}
                </div>
              </m.div>
            </article>
          );
        })}
      </div>
      <PickTally forecasts={forecasts} picks={picks} />
    </>
  );
}
