"use client";

import Link from "@/components/Link";
import { useState } from "react";
import { alikeColours, closest, orbit, thread } from "@/lib/alike";
import { clubColor, shirtColors } from "@/lib/club-colors";
import { competitionBySlug } from "@/lib/competitions";
import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import type { PlayerTeam, similarPlayers } from "@/lib/player-analytics";
import type { AlikeEverywhere } from "@/lib/player-payload";
import { fmt, pe } from "@/lib/players-es";
import { Segmented } from "../immersive/kit";
import { useLoaded } from "../immersive/use-shots";
import { LeagueLogo } from "../LeagueLogo";
import { FootballTeamLogo } from "../TeamCrest";
import { Shirt } from "./Shirt";

const ROW = 52, WIDE = 400;
const list = (words: string[]) => words.join(", ").replace(/, ([^,]*)$/, " y $1");
const metricName = (key: keyof typeof pe.metrics) => pe.metrics[key].toLocaleLowerCase("es");

const SCOPES = [["league", "Su liga"], ["all", "Todas las ligas"]] as const;
const readAll = (response: Response) => response.json() as Promise<AlikeEverywhere>;

type Props = {
  id: number;
  name: string;
  team: PlayerTeam | null;
  similar: ReturnType<typeof similarPlayers>;
  teams: PlayerTeam[];
  base: string;
};

/** The alike players of the league or of the six; the others are only asked for when they are wanted. */
export function AlikeSection({ period, ...own }: Props & { period: "season" | "five" }) {
  const [scope, setScope] = useState<(typeof SCOPES)[number][0]>("league");
  const all = useLoaded(scope === "all" ? `/api/similares/${own.base.split("/")[2]}/${own.id}` : null, readAll);
  const waiting = scope === "all" && all.state === "loading";
  const shown = scope === "all" && all.state === "ready" ? { ...own, similar: all.data.peers[period], teams: all.data.teams } : own;
  return (
    <>
      <div className="ficha-alike-scope">
        <Segmented label="Dónde buscar" value={scope} onChange={setScope} options={SCOPES} />
        {scope === "all" && <p role="status">{waiting ? "Buscando en las seis ligas…" : pe.similarAll}</p>}
      </div>
      {scope === "all" && all.state === "failed" ? <p role="alert" className="p-4 text-muted">Los jugadores de las otras ligas no han llegado. Elige «Su liga» y de nuevo «Todas las ligas» para volver a pedirlos.</p>
        : shown.similar.length ? <div aria-busy={waiting}><Alike key={shown === own ? "league" : "all"} {...shown} /></div>
        : !waiting && <p className="p-4 text-muted">{pe.noSimilar}</p>}
    </>
  );
}

/** Who plays like him and why: how far each one is, and both profiles one over the other. */
function Alike({ id, name, team, similar, teams, base }: Props) {
  const [chosen, setChosen] = useState(similar[0].row.player.id);
  const peer = similar.find((s) => s.row.player.id === chosen) ?? similar[0];
  const clubOf = (s: (typeof similar)[number]) => teams.find((t) => t.id === s.row.teamIds[0]) ?? null;
  const key = (club: PlayerTeam | null) => ({ id: club?.localId, name: club?.name });
  const club = clubOf(peer), mine = clubColor("football", key(team)) ?? "#1f9d5c";
  const own = clubColor("football", key(club)) ?? "#8b929a", theirs = alikeColours(mine, own) ? "#ffd35a" : own;
  const places = orbit(similar.map((s) => s.score));
  const { traits } = peer, height = traits.length * ROW;
  const line = (side: "ownPlace" | "peerPlace") => traits.map((t, i) => ({ x: 12 + ((WIDE - 24) * t[side]) / 100, y: (i + 0.5) * ROW }));
  const [a, b] = [line("ownPlace"), line("peerPlace")];
  const { alike, apart } = closest(traits);
  const home = club?.league ? `/${club.league}/${base.split("/")[2]}` : base;
  const him = shirtName(name), other = shirtName(peer.row.player.name);
  return (
    <div className="ficha-compare ficha-alike" style={vars({ "--me": mine, "--them": theirs })}>
      <div className="ficha-alike-orbit">
        <svg viewBox="-50 -50 100 100" aria-hidden="true">
          {[14, 26, 38].map((r) => <circle key={r} r={r} />)}
          {places.map((p, i) => <path key={similar[i].row.player.id} data-on={similar[i] === peer || undefined} d={`M0 0L${p.x * 38} ${p.y * 38}`} style={{ strokeWidth: 0.4 + (similar[i].score / 100) ** 3 * 4 }} />)}
        </svg>
        <span className="ficha-alike-him"><Shirt {...shirtColors(key(team))} /><b>{him}</b></span>
        {similar.map((s, i) => (
          <button
            key={s.row.player.id} type="button" aria-pressed={s === peer} aria-label={`${s.row.player.name}, ${fmt(s.score, 0)} de 100 de parecido`}
            style={{ left: `${50 + places[i].x * 38}%`, top: `${50 + places[i].y * 38}%` }}
            onClick={() => setChosen(s.row.player.id)}
          >
            <Shirt {...shirtColors(key(clubOf(s)))} /><b>{shirtName(s.row.player.name)}</b>{clubOf(s)?.league && <LeagueLogo slug={clubOf(s)!.league!} size={26} />}<small>{fmt(s.score, 0)}</small>
          </button>
        ))}
      </div>
      <div className="ficha-alike-why">
        <div className="ficha-chase-read">
          <p><FootballTeamLogo id={club?.localId ?? null} name={club?.name ?? ""} size={54} /><b className="ficha-alike-name">{other}</b><span>{club?.name ?? "Sin equipo"}{club?.league && `, ${competitionBySlug(club.league)?.name}`}</span></p>
          <p className="ficha-chase-gap"><strong>{fmt(peer.score, 0)}</strong><span>de 100 de parecido</span></p>
        </div>
        <p className="ficha-alike-said" aria-live="polite">
          {alike.length ? <>Casi iguales en <b>{list(alike.map((t) => metricName(t.metric)))}</b>.</> : "Se parecen en el conjunto, sin una estadística calcada."}
          {apart && <> Lo que más los separa: <b>{metricName(apart.metric)}</b>, con {fmt(apart.own)} {him} y {fmt(apart.peer)} {other}.</>}
        </p>
        <div className="ficha-alike-heads"><span>Por 90 minutos</span><span>Menos que los de su puesto</span><span>Más</span><b data-side="me">{him}</b><b data-side="them">{other}</b></div>
        <div className="ficha-alike-plot" style={{ height }}>
          <svg viewBox={`0 0 ${WIDE} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="ficha-alike-mid" d={`M${WIDE / 2} 0V${height}`} />
            <path className="ficha-alike-gap" d={`${thread(a)}${thread(b, true)}Z`} />
            {[[b, theirs], [a, mine]].map(([points, color], i) => (
              <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d={thread(points as typeof a)} stroke={color as string} strokeWidth="11" /><path d={thread(points as typeof a)} stroke="#fff" strokeWidth="3" />
              </g>
            ))}
          </svg>
          {traits.map((t, i) => (
            <span key={t.metric} aria-hidden="true">
              <i data-side="them" style={{ left: `${(b[i].x / WIDE) * 100}%`, top: b[i].y }} />
              <i data-side="me" style={{ left: `${(a[i].x / WIDE) * 100}%`, top: a[i].y }} />
            </span>
          ))}
          <ul>
            {traits.map((t) => (
              <li key={t.metric}><span>{pe.metrics[t.metric]}</span><b data-side="me">{fmt(t.own)}</b><b data-side="them">{fmt(t.peer)}</b></li>
            ))}
          </ul>
        </div>
        <p className="ficha-alike-links">
          <Link className="mk-btn" href={`${home}/jugador/${peer.row.player.id}`}>Abrir la ficha de {other}</Link>
          <Link className="mk-btn" href={`${base}/jugadores?tab=comparar&a=${id}&b=${peer.row.player.id}${home === base ? "" : `&lb=${club!.league}`}`}>Comparar todo</Link>
        </p>
      </div>
    </div>
  );
}
