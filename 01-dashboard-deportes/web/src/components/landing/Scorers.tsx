"use client";

import Link from "@/components/Link";
import { AnimatePresence, motion as m } from "motion/react";
import { useState } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { decimal, thousands } from "@/lib/es-format";
import type { ScorerCard } from "@/lib/queries/immersive";
import { FinishingChart } from "../immersive/charts";
import { instant, RisingTitle, useMotionOn } from "../immersive/kit";
import { FootballTeamLogo } from "../TeamCrest";

const CARDS = 12, FLICK = 90;

function finishing({ goals, xg }: ScorerCard) {
  if (xg === null) return "El proveedor no da los goles esperados de sus remates.";
  const gap = goals - xg;
  if (Math.abs(gap) < 0.5) return "Marca lo que se espera de sus remates.";
  return gap > 0
    ? `Son ${decimal(gap, 1)} más de lo esperado. Sobre la línea, quien aprovecha más de lo normal.`
    : `Son ${decimal(-gap, 1)} menos de lo esperado. Bajo la línea, quien falla más de lo normal.`;
}

/** Deck of the top scorers. The one on top lights up in the chart. */
export function Scorers({ id, league, players, base }: { id: string; league: string; players: ScorerCard[]; base: string }) {
  const motion = useMotionOn();
  const deck = players.slice(0, CARDS);
  const [{ top, direction }, setDeck] = useState({ top: 0, direction: 1 });
  const turn = (step: number, towards: number) => setDeck({ top: (top + step + deck.length) % deck.length, direction: towards });
  const player = deck[top];
  const [highlighted, setHighlighted] = useState([player.id]);
  if (highlighted[0] !== player.id) setHighlighted([player.id]);
  return (
    <section id={id} className="mk-scorers mk-card-court">
      <div className="mk-card-copy">
        <RisingTitle text={`Los goleadores de ${league}`} motion={motion} />
        <p>Arrastra la carta para pasar al siguiente. Su punto se enciende en el gráfico.</p>
      </div>
      <div className="mk-deck">
        <AnimatePresence initial={false} custom={direction}>
          {[2, 1, 0].filter((k) => k < deck.length).map((k) => {
            const card = deck[(top + k) % deck.length];
            return (
              <m.article
                key={card.id} className="mk-player-card" aria-hidden={k > 0} custom={direction}
                style={{ zIndex: 3 - k, ...vars({ "--c": clubColor("football", { id: card.localId, name: card.team }) ?? "#145c39" }) }}
                variants={{ away: (side: number) => (motion ? { x: side * 520, rotate: side * 22, opacity: 0, transition: { duration: 0.34 } } : { opacity: 0, transition: instant }) }}
                initial={motion ? { opacity: 0, scale: 0.9 } : false}
                animate={{ x: k * 14, y: k * 10, rotate: k * 3.2, scale: 1, opacity: 1 }}
                exit="away"
                transition={motion ? { type: "spring", stiffness: 300, damping: 26 } : instant}
                drag={k === 0 ? "x" : false} dragSnapToOrigin dragElastic={0.8} dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > FLICK) turn(1, Math.sign(info.offset.x)); }}
              >
                <div className="mk-crest"><FootballTeamLogo id={card.localId} name={card.team} size={118} /></div>
                <h3>{card.name}</h3>
                <dl>
                  <div><dt>Goles</dt><dd>{card.goals}</dd></div>
                  <div><dt>Remates</dt><dd>{card.shots}</dd></div>
                  <div><dt>Minutos</dt><dd>{thousands(card.minutes)}</dd></div>
                </dl>
              </m.article>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="mk-btn-row">
        <button type="button" className="mk-btn" onClick={() => turn(-1, 1)}>Anterior</button>
        <button type="button" className="mk-btn" onClick={() => turn(1, -1)}>Siguiente</button>
        <Link className="mk-btn" href={`${base}/jugador/${player.id}`}>Ver su ficha</Link>
      </div>
      <div className="mk-panel mk-card-chart">
        <h3 aria-live="polite">{player.name}: {player.goals} goles{player.xg !== null && ` con ocasiones para ${decimal(player.xg, 1)}`}</h3>
        <p>{finishing(player)}</p>
        <FinishingChart players={players} highlighted={highlighted} league={league} height="clamp(240px, 46svh, 470px)" />
        <Link className="mk-btn" href={`${base}/jugadores`}>Buscar jugadores</Link>
      </div>
    </section>
  );
}
