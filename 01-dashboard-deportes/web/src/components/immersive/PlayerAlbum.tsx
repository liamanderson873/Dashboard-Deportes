"use client";

import Link from "@/components/Link";
import { AnimatePresence, motion as m } from "motion/react";
import { useState, type PointerEvent } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { decimal, shirtName, thousands } from "@/lib/es-format";
import { RANK_MINUTES, type Aggregate, type PlayerData } from "@/lib/player-analytics";
import { positionLabel } from "@/lib/players-es";
import type { PlayerShot } from "@/lib/queries/immersive";
import { FootballTeamLogo } from "../TeamCrest";
import { instant, Sheet, soft, useMotionOn } from "./kit";
import { Radar, ShotMap } from "./PlayerPlots";
import { useLoaded } from "./use-shots";

const PAGE = 12;
const COLORS = ["#f2b705", "#d9e8dc"];
const count = (value: number | null) => (value === null ? "–" : thousands(value));

type Teams = PlayerData["teams"];
export function clubOf(row: Aggregate, teams: Teams) {
  const ids = [...row.teamIds, ...row.player.teamIds];
  const team = teams.find((t) => ids.includes(t.id));
  return {
    localId: team?.localId ?? null,
    name: team?.name ?? "Sin equipo",
    color: (team && clubColor("football", { id: team.localId, name: team.name })) ?? "#145c39",
  };
}

const readShots = async (response: Response): Promise<PlayerShot[]> => (await response.json()).shots;
/** `base` is "/liga/temporada". */
function PlayerShots({ id, base, detail }: { id: number; base: string; detail?: boolean }) {
  const [, league, season] = base.split("/");
  const loaded = useLoaded(`/api/shots/football/${season}/player/${id}?liga=${league}`, readShots);
  if (loaded.state === "loading") return <p className="mk-note" role="status">Cargando sus tiros…</p>;
  if (loaded.state === "failed") return <p className="mk-note">No se han podido cargar sus tiros.</p>;
  if (!loaded.data.length) return <p className="mk-note">No hay remates suyos con posición en los datos.</p>;
  return <ShotMap shots={loaded.data} detail={detail} />;
}

/** Star with a burst in the club's colour when it switches on. */
export function FollowButton({ row, color, on, onToggle, withText }: { row: Aggregate; color: string; on: boolean; onToggle: () => void; withText?: boolean }) {
  const motion = useMotionOn();
  const [bursts, setBursts] = useState(0);
  const palette = [color, ...COLORS];
  return (
    <button
      type="button" className={withText ? "mk-btn" : "mk-star"} aria-pressed={on}
      aria-label={`${on ? "Dejar de seguir" : "Seguir"} a ${row.player.name}`}
      onClick={() => { if (!on) setBursts(bursts + 1); onToggle(); }}
    >
      <m.span
        key={String(on)} initial={motion && on && bursts ? { scale: 0.3, rotate: -60 } : false}
        animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 14 }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="m12 2.6 2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.100 1.100-6.500L2.600 9.500l6.500-.9z" fill={on ? "#f2b705" : "none"} stroke={on ? "#8a6500" : "currentColor"} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </m.span>
      {withText && (on ? "Siguiendo" : "Seguir")}
      {on && bursts > 0 && motion && (
        <span className="mk-sparks" aria-hidden="true" key={bursts}>
          {Array.from({ length: 22 }, (_, i) => {
            const angle = (i / 22) * 2 * Math.PI + (i % 2) * 0.15, reach = 42 + ((i * 37) % 36);
            return (
              <m.i
                key={i} style={{ background: palette[i % 3], borderRadius: i % 3 ? 2 : 9, width: i % 3 ? 5 : 8, height: i % 3 ? 12 : 8 }}
                initial={{ x: 0, y: 0, scale: 0 }}
                animate={{ x: Math.cos(angle) * reach, y: [0, Math.sin(angle) * reach - 14, Math.sin(angle) * reach + 30], scale: [0, 1.1, 0], rotate: i * 60 }}
                transition={{ duration: 0.9, ease: "easeOut", times: [0, 0.45, 1] }}
              />
            );
          })}
        </span>
      )}
    </button>
  );
}

function tilt(e: PointerEvent<HTMLElement>, inside: boolean) {
  const card = e.currentTarget, box = card.getBoundingClientRect();
  card.style.setProperty("--rx", inside ? `${(0.5 - (e.clientY - box.top) / box.height) * 12}deg` : "0deg");
  card.style.setProperty("--ry", inside ? `${((e.clientX - box.left) / box.width - 0.5) * 14}deg` : "0deg");
}

/** Two-sided sticker: the player on the front, their shots on the back. */
export function Sticker({ row, teams, base, order = 0, onOpen }: { row: Aggregate; teams: Teams; base: string; order?: number; onOpen: () => void }) {
  const motion = useMotionOn();
  const [turned, setTurned] = useState(false);
  const [asked, setAsked] = useState(false);
  const club = clubOf(row, teams);
  const { goals, assists, shots } = row.totals;
  return (
    <m.article
      className="mk-sticker" data-open={turned} style={vars({ "--c": club.color })}
      initial={motion ? { opacity: 0, y: 26, rotate: order % 2 ? 3 : -3 } : false} animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ ...soft, delay: motion ? Math.min(order, 11) * 0.035 : 0 }}
      onPointerMove={(e) => { if (motion && e.pointerType === "mouse") tilt(e, true); }} onPointerLeave={(e) => tilt(e, false)}
    >
      <div className="mk-sticker-turn">
        <button
          type="button" className="mk-sticker-face" inert={turned} aria-label={`Dar la vuelta al cromo de ${row.player.name}`}
          onClick={() => { setTurned(true); setAsked(true); }}
        >
          <span className="mk-crest"><FootballTeamLogo id={club.localId} name={club.name} size={92} /></span>
          <b>{row.player.name}</b>
          <span className="mk-sticker-data">
            <span><em>{count(goals)}</em> goles</span>
            <span><em>{count(assists)}</em> asist.</span>
          </span>
        </button>
        <div className="mk-sticker-face mk-sticker-back" inert={!turned}>
          <b>{shirtName(row.player.name)}</b>
          {asked && <PlayerShots id={row.player.id} base={base} />}
          <p>{shots === null ? "Remates sin dato" : `${count(shots)} ${shots === 1 ? "remate" : "remates"}`} en {thousands(row.minutes)} minutos</p>
          <div>
            <button type="button" className="mk-btn" onClick={onOpen}>Ficha</button>
            <button type="button" className="mk-btn" onClick={() => setTurned(false)}>Girar</button>
          </div>
        </div>
      </div>
    </m.article>
  );
}

type Following = { starred: number[]; onStar: (id: number) => void };
/** Quick sheet over the list; the full profile stays one click away. */
export function PlayerSheet({ row, cohort, teams, base, starred, onStar, onClose }: Following & { row: Aggregate; cohort: Aggregate[]; teams: Teams; base: string; onClose: () => void }) {
  const { player, totals } = row;
  const club = clubOf(row, teams);
  const figures: [string, string][] = [
    ["Goles", count(totals.goals)], ["Asistencias", count(totals.assists)], ["Remates", count(totals.shots)], ["Minutos", thousands(row.minutes)],
    ...(totals.xg === null ? [] : [["Goles esperados", decimal(totals.xg, 1)] as [string, string]]),
  ];
  return (
    <Sheet label={`Ficha de ${player.name}`} onClose={onClose}>
      {(close) => (
        <div className="mk-sheet-body" style={vars({ "--c": club.color })}>
          <header>
            <FootballTeamLogo id={club.localId} name={club.name} size={64} />
            <div>
              <h2>{player.name}</h2>
              <p>{club.name}, {positionLabel(player.position).toLowerCase()}</p>
            </div>
            <FollowButton row={row} color={club.color} on={starred.includes(player.id)} onToggle={() => onStar(player.id)} withText />
            <button type="button" className="mk-btn" onClick={close}>Cerrar</button>
          </header>
          <dl>{figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <div className="mk-sheet-columns">
            <section className="mk-sheet-map">
              <h3>Desde dónde remata</h3>
              <PlayerShots id={player.id} base={base} detail />
            </section>
            <section>
              <h3>Cómo juega</h3>
              {player.position === "G" ? (
                <p className="mk-saves"><b>{count(totals.saves)}</b> paradas en {row.matches} {row.matches === 1 ? "partido" : "partidos"}</p>
              ) : row.minutes >= RANK_MINUTES ? (
                <>
                  <Radar rows={[row]} cohort={cohort} />
                  <p className="mk-note">De 0 a 100, a cuántos de cada cien jugadores de su posición supera por 90 minutos. La línea gruesa es la mitad.</p>
                </>
              ) : <p className="mk-note">Hace falta haber jugado {RANK_MINUTES} minutos para comparar su perfil.</p>}
            </section>
          </div>
          <Link className="mk-btn mk-btn-solid" href={`${base}/jugador/${player.id}`}>Ver el perfil completo</Link>
        </div>
      )}
    </Sheet>
  );
}

export function PlayerAlbum({ rows, cohort, teams, base, starred, onStar }: Following & { rows: Aggregate[]; cohort: Aggregate[]; teams: Teams; base: string }) {
  const motion = useMotionOn();
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Aggregate | null>(null);
  return (
    <div className="mk">
      {!rows.length && <p className="mk-panel">Ningún jugador cumple esos filtros.</p>}
      <div className="mk-album">
        <AnimatePresence mode="popLayout" initial={false}>
          {rows.slice(0, shown).map((row, i) => (
            <m.div key={row.player.id} exit={{ opacity: 0, transition: motion ? { duration: 0.15 } : instant }}>
              <Sticker row={row} teams={teams} base={base} order={i % PAGE} onOpen={() => setOpen(row)} />
            </m.div>
          ))}
        </AnimatePresence>
      </div>
      {rows.length > shown && (
        <div className="mk-btn-row">
          <button type="button" className="mk-btn" onClick={() => setShown(shown + PAGE)}>Ver {Math.min(PAGE, rows.length - shown)} más de {rows.length}</button>
        </div>
      )}
      {open && <PlayerSheet row={open} cohort={cohort} teams={teams} base={base} starred={starred} onStar={onStar} onClose={() => setOpen(null)} />}
    </div>
  );
}
