"use client";

import Link from "@/components/Link";
import { AnimatePresence, motion as m } from "motion/react";
import { useState } from "react";
import { vars } from "@/lib/css-vars";
import { matchDay, share } from "@/lib/es-format";
import { modelPick, scoreboard, type PickedMatch } from "@/lib/forecast-picks";
import type { Aggregate, PlayerData } from "@/lib/player-analytics";
import { FootballTeamLogo } from "../TeamCrest";
import { instant, useMotionOn } from "./kit";
import { clubOf, PlayerSheet } from "./PlayerAlbum";
import { usePicks } from "./picks-store";

const COLUMNS = 4, MIN_SLOTS = 8;

/** Each followed player is a sticker in its slot. */
export function FollowedAlbum({ rows, cohort, teams, base, starred, onStar }: {
  rows: Aggregate[]; cohort: Aggregate[]; teams: PlayerData["teams"]; base: string; starred: number[]; onStar: (id: number) => void;
}) {
  const motion = useMotionOn();
  const [open, setOpen] = useState<Aggregate | null>(null);
  const slots = Math.max(MIN_SLOTS, Math.ceil((rows.length + 1) / COLUMNS) * COLUMNS);
  return (
    <section className="mk mb-8">
      <div className="mk-panel mk-album-book">
        <div className="mk-panel-head">
          <h2>Tu álbum</h2>
          <p className="mk-note">{rows.length ? `${rows.length} ${rows.length === 1 ? "cromo pegado" : "cromos pegados"} de esta liga` : "Sigue a un jugador y su cromo se pega aquí."}</p>
        </div>
        <div className="mk-album-page">
          {Array.from({ length: slots }, (_, i) => {
            const row = rows[i], club = row && clubOf(row, teams);
            return (
              <div className="mk-album-slot" key={i}>
                <span>{i + 1}</span>
                <AnimatePresence>
                  {row && club && (
                    <m.article
                      key={row.player.id} className="mk-album-sticker" style={vars({ "--c": club.color })}
                      initial={motion ? { opacity: 0, scale: 1.5, rotate: 14, y: -60 } : false}
                      animate={{ opacity: 1, scale: 1, rotate: ((i * 37) % 5) - 2, y: 0 }}
                      exit={motion ? { rotate: 24, y: 90, x: 40, opacity: 0, transition: { duration: 0.35 } } : { opacity: 0, transition: instant }}
                      transition={{ type: "spring", stiffness: 330, damping: 22 }}
                    >
                      <button type="button" onClick={() => setOpen(row)} aria-label={`Ficha de ${row.player.name}`}>
                        <span className="mk-crest"><FootballTeamLogo id={club.localId} name={club.name} size={58} /></span>
                        <b>{row.player.name}</b>
                        <small>{row.totals.goals ?? "–"} goles, {row.totals.assists ?? "–"} asist.</small>
                      </button>
                      <button type="button" className="mk-unstick" aria-label={`Despegar a ${row.player.name}`} title="Despegar" onClick={() => onStar(row.player.id)} />
                    </m.article>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
        <div className="mk-btn-row"><Link className="mk-btn" href={`${base}/jugadores?vista=album`}>Buscar jugadores</Link></div>
      </div>
      {open && <PlayerSheet row={open} cohort={cohort} teams={teams} base={base} starred={starred} onStar={onStar} onClose={() => setOpen(null)} />}
    </section>
  );
}

export type ScoredMatch = PickedMatch & { date: string; home: string; away: string };
const SIGNS = ["1", "X", "2"] as const;

/** The reader's saved picks against the first forecast the model published. */
export function PickScore({ matches, base }: { matches: ScoredMatch[]; base: string }) {
  const [picks] = usePicks();
  const mine = matches.filter((match) => picks[match.id] !== undefined);
  const score = scoreboard(picks, matches);
  return (
    <section className="mk mb-8" id="pronosticos">
      <div className="mk-panel mk-pool">
        <h2>Tú contra el modelo</h2>
        {!mine.length ? <p>Todavía no has hecho ningún pronóstico en esta liga.</p> : (
          <>
            <p className="mk-tally" role="status">
              {score.played
                ? <>De {score.played} {score.played === 1 ? "partido jugado" : "partidos jugados"}, tú has acertado <b>{score.you}</b> y el modelo <b>{score.model}</b>.</>
                : <>{score.waiting === 1 ? "Tu pronóstico espera" : `Tus ${score.waiting} pronósticos esperan`} a que se juegue el partido.</>}
              {score.played > 0 && score.waiting > 0 && <> {score.waiting} por jugar.</>}
            </p>
            <div className="mk-table-scroll" role="region" aria-label="Tus pronósticos" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Partido</th><th scope="col">Tú</th><th scope="col">Modelo</th><th scope="col">Resultado</th><th scope="col">Lo que daba a tu elección</th></tr></thead>
                <tbody>
                  {mine.map((match) => {
                    const pick = picks[match.id], model = modelPick(match.probabilities);
                    const { home, draw, away } = match.probabilities;
                    return (
                      <tr key={match.id}>
                        <th scope="row"><Link href={`${base}/partido/${match.id}`}>{match.home} – {match.away}</Link></th>
                        <td><b className="mk-answer">{SIGNS[pick]}</b></td>
                        <td><b className="mk-answer" data-agree={pick === model}>{SIGNS[model]}</b></td>
                        <td>{match.homeGoals === null ? matchDay(match.date) : `${match.homeGoals}-${match.awayGoals}`}</td>
                        <td>{share([home, draw, away][pick])}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="mk-btn-row"><Link className="mk-btn" href={`${base}/partidos#quiniela`}>Hacer pronósticos</Link></div>
      </div>
    </section>
  );
}
