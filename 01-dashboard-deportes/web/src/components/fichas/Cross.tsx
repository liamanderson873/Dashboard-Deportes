"use client";

import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import { foldTableName } from "@/lib/fold-name";
import { crossOf, ENOUGH_TRIES, FEWER, playerEntries, scaleTicks, strengthsOf, teamEntries, type PlayerEntry } from "@/lib/league-cross";
import type { PlayerData } from "@/lib/player-analytics";
import { fmt, positionLabel } from "@/lib/players-es";
import type { StandingRow } from "@/lib/standings";
import { isStatisticsPercentage, playerMetrics, teamMetrics, type StatisticsState, type TeamObservation } from "@/lib/statistics";
import { Segmented } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";
import { FootballTeamLogo } from "../TeamCrest";

type View = StatisticsState["view"];
/** Pairs worth a look, as the question they answer. */
const QUESTIONS: Record<View, readonly (readonly [question: string, x: string, y: string])[]> = {
  teams: [
    ["¿Quién ataca y quién defiende?", "xg", "xga"], ["¿Quién aprovecha lo que crea?", "xg", "gf"], ["¿Quién manda con el balón?", "possession", "boxTouches"], ["¿Quién llega con peligro?", "shots", "bigChances"],
    ["¿Quién roba más?", "recoveries", "interceptions"], ["¿Quién juega en largo?", "longBalls", "accuracy"], ["¿Quién pega más?", "fouls", "yellow"],
  ],
  players: [
    ["¿Quién marca más de lo esperado?", "xg", "goals"], ["¿Quién crea más?", "keyPasses", "xa"], ["¿Quién regatea mejor?", "dribblesAttempted", "dribbleAccuracy"],
    ["¿Quién roba más?", "tackles", "interceptions"], ["¿Quién manda por arriba?", "aerialWon", "clearances"], ["¿Qué portero para más?", "saves", "goalsConceded"],
  ],
};
const POSITIONS = [["", "Todos"], ["G", "Porteros"], ["D", "Defensas"], ["M", "Medios"], ["F", "Delanteros"]] as const;
const METRICS = { teams: teamMetrics, players: playerMetrics };
const lower = (label: string) => (/^xG|^xA/.test(label) ? label : label[0].toLowerCase() + label.slice(1));
const range = (list: number[]) => { const low = Math.min(...list), high = Math.max(...list), air = (high - low) * 0.09 || 0.5; return [low < 0 ? low - air : Math.max(low - air, low ? -Infinity : -air), high + air]; };
const DOT = 46;

/** Any two statistics of the season face to face. The first of each one are always up and to the right. */
export function Cross({ data, standings, observations, shorts, league }: {
  data: PlayerData; standings: StandingRow[]; observations: TeamObservation[]; league: string;
  /** Short name of each club, by its id in the standings. */
  shorts: Record<number, string>;
}) {
  const clubs = useMemo(() => teamEntries(standings, data.teams, observations).map((t) => ({ ...t, name: (t.localId !== null && shorts[t.localId]) || t.name })), [standings, data.teams, observations, shorts]);
  const [view, setView] = useState<View>("teams"), teams = view === "teams";
  const [axes, setAxes] = useState({ teams: ["xg", "xga"], players: ["xg", "goals"] }), [keyX, keyY] = axes[view];
  const [position, setPosition] = useState(""), [least, setLeast] = useState(600), [chosen, setChosen] = useState<{ view: View; id: number } | null>(null), [asked, setAsked] = useState("");
  // Players are worked out when somebody asks for them.
  const players = useMemo(() => (teams ? [] : playerEntries(data)), [teams, data]);
  const metrics = METRICS[view], defined = (key: string) => metrics.find((m) => m.key === key)!;
  // What only a goalkeeper does is compared among goalkeepers.
  const keepers = !teams && [keyX, keyY].some((key) => defined(key).category === "Portería"), line = keepers ? "G" : position;
  const longest = Math.max(90, ...players.map((p) => p.minutes)), floor = Math.min(least, Math.floor((longest * 0.8) / 90) * 90);
  const entries = useMemo<PlayerEntry[]>(() => (teams
    ? clubs.map((t) => ({ ...t, position: null, minutes: 0, teamId: t.id, team: t.name }))
    : players.filter((p) => p.minutes >= floor && (!line || p.position === line))), [teams, clubs, players, floor, line]);
  const offered = useMemo(() => new Set(metrics.filter((m) => entries.filter((e) => e.values[m.key] !== undefined).length >= Math.max(3, entries.length / 4)).map((m) => m.key)), [metrics, entries]);
  const cross = useMemo(() => crossOf(entries, keyX, keyY), [entries, keyX, keyY]);
  const me = cross?.rows.find((r) => chosen?.view === view && r.id === chosen.id) ?? cross?.rows[0];
  const strong = useMemo(() => (me ? strengthsOf(entries, me.id, metrics.filter((m) => m.key !== "gd" && (teams || me.position !== "G" || /^(Port|Pase)/.test(m.category))).map((m) => m.key), teams ? 3 : 10).slice(0, 6) : []), [entries, me, metrics, teams]);

  const host = useRef<HTMLDivElement>(null), names = useId();
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  const small = width < 600, room = useRoom(teams ? 352 : 428, 380, 620), height = small ? 430 : room;
  const setAxis = (at: 0 | 1, key: string) => setAxes({ ...axes, [view]: at ? [keyX, key] : [key, keyY] });
  const pick = (id: number) => setChosen({ view, id });
  const unit = (key: string) => (isStatisticsPercentage(view, key) ? " %" : ""), per = teams ? "por partido" : "por 90 minutos";
  const show = (key: string, v: number) => `${fmt(v, unit(key) ? 1 : 2)}${unit(key)}`;
  const labels = [keyX, keyY].map((key) => defined(key).label), flipped = [keyX, keyY].filter((key) => FEWER.has(key)).map((key) => lower(defined(key).label));

  const box = { left: small ? 40 : 58, right: width - 16, top: 14, bottom: height - 50 };
  const [x0, x1] = range(cross?.rows.map((r) => r.x) ?? [0, 1]), [y0, y1] = range(cross?.rows.map((r) => r.y) ?? [0, 1]);
  const along = (v: number, from: number, to: number, flip: boolean) => { const share = (v - from) / (to - from); return flip ? 1 - share : share; };
  const x = (v: number) => box.left + (box.right - box.left) * along(v, x0, x1, FEWER.has(keyX));
  const y = (v: number) => box.bottom - (box.bottom - box.top) * along(v, y0, y1, FEWER.has(keyY));
  const at = (v: number, w: number) => `translate(${(x(v) - w).toFixed(1)}px, `;
  const mx = x(cross?.mean[0] ?? 0), my = y(cross?.mean[1] ?? 0);
  const paint = (r: { localId: number | null; team: string }) => clubColor("football", { id: r.localId, name: r.team }) ?? "#8b929a";
  const colour = me ? paint(me) : "#8b929a";

  // Names only where they fit, first those who stand out.
  const tags = teams || !cross || !me ? [] : [me, ...cross.rows.slice(0, 14)].reduce<{ row: typeof me; left: number; top: number; end: boolean }[]>((kept, row) => {
    const wide = shirtName(row.name).length * 8.4 + 16, end = x(row.x) + wide > box.right, left = end ? x(row.x) - wide : x(row.x), top = y(row.y);
    return kept.some((k) => k.row.id === row.id || (Math.abs(k.top - top) < 20 && left < k.left + 130 && k.left < left + wide)) ? kept : [...kept, { row, left, top, end }];
  }, []);
  const nearest = (e: PointerEvent<HTMLDivElement>) => {
    if (teams || !cross) return;
    const area = e.currentTarget.getBoundingClientRect(), px = e.clientX - area.left, py = e.clientY - area.top;
    const far = (r: { x: number; y: number }) => Math.hypot(x(r.x) - px, y(r.y) - py), near = cross.rows.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(near) < 34) pick(near.id);
  };
  const search = (text: string) => {
    setAsked(text);
    const found = entries.find((e) => foldTableName(e.name) === foldTableName(text));
    if (found) pick(found.id);
  };
  const together = !cross ? "" : Math.abs(cross.r) < 0.3
    ? "Una no lleva a la otra: se puede ser de los primeros en una y de los últimos en la otra."
    : `${Math.abs(cross.r) >= 0.6 ? "Van de la mano" : "Suelen ir juntas"}: a más ${lower(labels[0])}, ${cross.r > 0 ? "más" : "menos"} ${lower(labels[1])}. La raya discontinua marca lo normal.`;
  const select = (which: 0 | 1, name: string) => (
    <label>
      <span>{name}</span>
      <select value={[keyX, keyY][which]} onChange={(e) => setAxis(which, e.target.value)}>
        {[...new Set(metrics.map((m) => m.category))].map((category) => (
          <optgroup key={category} label={category}>
            {metrics.filter((m) => m.category === category).map((m) => <option key={m.key} value={m.key} disabled={!offered.has(m.key) && m.key !== keyX && m.key !== keyY}>{m.label}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );
  return (
    <div className="ficha-compare ficha-balance cross" style={vars({ "--me": colour })}>
      <div className="cross-bar">
        <Segmented label="Qué se compara" value={view} onChange={(next) => { setView(next); setAsked(""); }} options={[["teams", "Equipos"], ["players", "Jugadores"]]} />
        {select(0, "De lado a lado")}
        <button type="button" className="mk-btn" onClick={() => setAxes({ ...axes, [view]: [keyY, keyX] })}>Girar</button>
        {select(1, "De abajo arriba")}
      </div>
      <div className="cross-asks" role="group" aria-label="Preguntas para empezar">
        {QUESTIONS[view].filter(([, a, b]) => !teams || (offered.has(a) && offered.has(b))).map(([question, a, b]) => (
          <button key={question} type="button" aria-pressed={keyX === a && keyY === b} onClick={() => setAxes({ ...axes, [view]: [a, b] })}>{question}</button>
        ))}
      </div>
      {!teams && (
        <div className="cross-bar cross-who">
          <Segmented label="Puesto" value={line} onChange={setPosition} options={keepers ? [["G", "Porteros"]] : POSITIONS} />
          <label className="cross-least"><span>Al menos {floor} minutos</span><input type="range" min={90} max={Math.floor((longest * 0.8) / 90) * 90} step={90} value={floor} onChange={(e) => setLeast(Number(e.target.value))} /></label>
          <label><span>Busca a uno</span><input type="search" list={names} value={asked} placeholder="Escribe su nombre" onChange={(e) => search(e.target.value)} /></label>
          <datalist id={names}>{entries.map((e) => <option key={e.id} value={e.name}>{e.team}</option>)}</datalist>
        </div>
      )}
      <div className="cross-stage">
        <div className="ficha-balance-plot" ref={host} data-view={view} style={{ height, ...vars({ "--mean": `${mx}px` }) }} onPointerMove={(e) => { if (e.pointerType === "mouse") nearest(e); }} onClick={nearest}>
          {cross && me ? (
            <>
              <svg width={width} height={height} role="img" aria-label={`${labels[0]} y ${lower(labels[1])} en ${league}, ${per}. Destacan en las dos: ${cross.rows.slice(0, 5).map((r) => `${r.name}, ${show(keyX, r.x)} y ${show(keyY, r.y)}`).join("; ")}`}>
                <rect className="ficha-balance-good" x={mx} y={box.top} width={Math.max(0, box.right - mx)} height={Math.max(0, my - box.top)} />
                <rect className="ficha-balance-bad" x={box.left} y={my} width={Math.max(0, mx - box.left)} height={Math.max(0, box.bottom - my)} />
                {scaleTicks(x0, x1, small ? 4 : 8).map((v) => <g key={v}><path className="ficha-chase-grid" d={`M${x(v)} ${box.top}V${box.bottom}`} /><text x={x(v)} y={box.bottom + 18} textAnchor="middle">{fmt(v)}</text></g>)}
                {scaleTicks(y0, y1, 6).map((v) => <g key={v}><path className="ficha-chase-grid" d={`M${box.left} ${y(v)}H${box.right}`} /><text x={box.left - 8} y={y(v) + 5} textAnchor="end">{fmt(v)}</text></g>)}
                <path className="ficha-balance-mean" d={`M${mx} ${box.top}V${box.bottom}M${box.left} ${my}H${box.right}`} />
                {Math.abs(cross.r) >= 0.3 && <svg x={box.left} y={box.top} width={Math.max(0, box.right - box.left)} height={box.bottom - box.top}><path className="cross-line" d={`M${x(x0) - box.left} ${y(cross.line(x0)) - box.top}L${x(x1) - box.left} ${y(cross.line(x1)) - box.top}`} /></svg>}
                {!teams && cross.rows.map((r) => <circle key={r.id} className="cross-dot" r={r.id === me.id ? 9 : 6} data-mate={r.id !== me.id && r.teamId === me.teamId ? true : undefined} style={{ transform: `${at(r.x, 0)}${y(r.y).toFixed(1)}px)`, fill: paint(r), stroke: onDark(paint(r)) }} />)}
                <g className="ficha-balance-drop" fill="none"><path d={`M${box.left} ${y(me.y)}H${x(me.x)}V${box.bottom}`} stroke={colour} strokeWidth="9" /><path d={`M${box.left} ${y(me.y)}H${x(me.x)}V${box.bottom}`} stroke="#fff" strokeWidth="2.5" /></g>
                <text x={box.right} y={height - 8} textAnchor="end">{labels[0]}{unit(keyX) ? ", en %" : ` ${per}`}</text>
              </svg>
              <span className="ficha-balance-corner" data-at="tl">Destacan en {lower(labels[1])}</span>
              <span className="ficha-balance-corner" data-at="tr">Destacan en las dos</span>
              <span className="ficha-balance-corner" data-at="br">Destacan en {lower(labels[0])}</span>
              {teams ? entries.map((t) => {
                const row = cross.rows.find((r) => r.id === t.id);
                return row && (
                  <button
                    key={t.id} type="button" aria-pressed={t.id === me.id} aria-label={`${t.name}: ${show(keyX, row.x)} y ${show(keyY, row.y)}`} title={t.name}
                    onClick={() => pick(t.id)} onPointerEnter={(e) => { if (e.pointerType === "mouse") pick(t.id); }}
                    style={{ transform: `${at(row.x, 24)}${(y(row.y) - 24).toFixed(1)}px)` }}
                  ><FootballTeamLogo id={t.localId} name={t.name} size={small ? 26 : 38} /></button>
                );
              }) : <>
                <i className="cross-me" style={{ transform: `${at(me.x, DOT / 2)}${(y(me.y) - DOT / 2).toFixed(1)}px)` }}><FootballTeamLogo id={me.localId} name={me.team} size={32} /></i>
                {tags.map((t) => <span key={t.row.id} className="cross-tag" data-end={t.end || undefined} data-me={t.row.id === me.id || undefined} style={{ transform: `${at(t.row.x, 0)}${y(t.row.y).toFixed(1)}px)` }}>{shirtName(t.row.name)}</span>)}
              </>}
            </>
          ) : <p className="cross-none">Con estos filtros no quedan bastantes jugadores con dato. Baja los minutos o elige otra estadística.</p>}
        </div>
        {cross && me && (
          <div className="cross-side">
            <div className="cross-card">
              <p><FootballTeamLogo id={me.localId} name={me.team} size={44} /><b>{teams ? me.name : shirtName(me.name)}</b>{!teams && <small>{me.name}, {me.team}. {positionLabel(me.position)}, {fmt(me.minutes)} minutos</small>}</p>
              <dl>
                {([[keyX, me.x, me.placeX], [keyY, me.y, me.placeY]] as const).map(([key, value, place], i) => (
                  <div key={i}><dt>{defined(key).label}</dt><dd><b>{show(key, value)}</b><span>{place}.º de {cross.rows.length}</span></dd></div>
                ))}
              </dl>
              {strong.length > 0 && (
                <div className="cross-strong">
                  <h3>En qué destaca {teams ? "" : line ? `entre ${POSITIONS.find(([key]) => key === line)![1].toLowerCase()}` : "en la liga"}</h3>
                  <ul>{strong.map((s) => <li key={s.key}><button type="button" aria-pressed={s.key === keyY} title="Ponerlo de abajo arriba" onClick={() => { if (s.key !== keyX) setAxis(1, s.key); }}><b>{s.place}.º</b>{defined(s.key).label}</button></li>)}</ul>
                </div>
              )}
            </div>
            <div className="cross-top">
              <h3>Los que más destacan en las dos</h3>
              <ol>
                {cross.rows.slice(0, 5).map((r) => (
                  <li key={r.id}><button type="button" aria-pressed={r.id === me.id} onClick={() => pick(r.id)}><FootballTeamLogo id={r.localId} name={r.team} size={26} /><span>{teams ? r.name : shirtName(r.name)}</span><b>{show(keyX, r.x)}</b><b>{show(keyY, r.y)}</b></button></li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
      <p className="ficha-chase-note">{together} Los primeros están siempre arriba y a la derecha{flipped.length ? `, así que en ${flipped.join(" y ")} la escala va al revés: el primero es quien menos` : ""}. Las rayas blancas son la media.{!teams && ` Los porcentajes piden al menos ${ENOUGH_TRIES} intentos.`}</p>
    </div>
  );
}
