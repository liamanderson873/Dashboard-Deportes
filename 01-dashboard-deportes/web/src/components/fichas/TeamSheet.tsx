"use client";

import Link from "@/components/Link";
import { useState } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { FEWER } from "@/lib/league-cross";
import { fmt } from "@/lib/players-es";
import { sheetLine } from "@/lib/sheet-line";
import { isStatisticsPercentage, teamMetrics } from "@/lib/statistics";
import { ASPECTS, extremesOf, type TeamSheet as Sheet, type Where } from "@/lib/team-sheet";
import { Segmented } from "../immersive/kit";
import { FootballTeamLogo } from "../TeamCrest";
import { SheetRows } from "./SheetRows";

export type SheetMatch = { id: number; label: string; score: string; tone: "win" | "draw" | "loss"; href: string };
const LABEL = new Map(teamMetrics.map((m) => [m.key, m.label]));
const name = (key: string) => LABEL.get(key)!;
const show = (key: string, v: number | null | undefined) => (v == null ? "sin dato" : isStatisticsPercentage("teams", key) ? `${fmt(v, 1)} %` : fmt(v));
const WHERE = { all: "en toda la liga", home: "en casa", away: "fuera" };

/** Every statistic of a club against the whole league, and the chosen one told match by match. */
export function TeamSheet({ sheet, me, names, matches }: {
  sheet: Sheet; me: number;
  /** Short name of each club, by its provider id. */
  names: Record<number, string>;
  /** Round, score and page of each match, in the order they were played. */
  matches: SheetMatch[];
}) {
  const [where, setWhere] = useState<Where>("all"), [aspect, setAspect] = useState<string>("ataque"), [metric, setMetric] = useState("xg");
  const [rival, setRival] = useState<number | null>(null), [seen, setSeen] = useState<number | null>(null), [game, setGame] = useState<number | null>(null);
  const league = sheet.values[where], colourOf = (id: number) => { const t = league.find((e) => e.id === id); return onDark(clubColor("football", { id: t?.localId, name: t?.name }) ?? "#8b929a"); };
  const own = league.find((t) => t.id === me), other = seen ?? rival;
  const rows = ASPECTS.find((a) => a.id === aspect)!.keys.flatMap((key) => { const line = sheetLine(league, key, me); return line?.value == null ? [] : [line]; });
  const extremes = extremesOf(league, me, 3), order = new Map(matches.map((m, i) => [m.id, i]));
  const go = (key: string) => { setAspect(ASPECTS.find((a) => (a.keys as readonly string[]).includes(key))!.id); setMetric(key); setGame(null); };

  const shown = rows.find((r) => r.key === metric) ?? rows[0];
  if (!own || !shown) return <p className="ficha-compare">Todavía no hay partidos con estadísticas {WHERE[where]}.</p>;
  const { key, place, best: [first] } = shown, colour = colourOf(me);
  const games = sheet.games.filter((g) => g.own[key] !== undefined && g.theirs[key] !== undefined).sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999)), inside = (g: Sheet["games"][number]) => where === "all" || g.home === (where === "home");
  const top = Math.max(0.01, ...games.flatMap((g) => [g.own[key], g.theirs[key]])), picked = games.find((g) => g.id === game) ?? games.filter(inside).at(-1) ?? games.at(-1);
  const told = picked && matches[order.get(picked.id) ?? -1], more = games.filter((g) => inside(g) && g.own[key] > g.theirs[key]).length, counted = games.filter(inside).length;
  const chip = (e: { key: string; place: number }) => <button key={e.key} type="button" aria-pressed={e.key === key} onClick={() => go(e.key)}><b>{e.place}.º</b>{name(e.key)}</button>;
  return (
    <div className="ficha-compare sheet" style={vars({ "--me": colour, "--other": other === null ? undefined : colourOf(other) })}>
      <div className="cross-bar">
        <Segmented label="Aspecto del juego" value={aspect} onChange={(next) => { setAspect(next); setMetric(ASPECTS.find((a) => a.id === next)!.keys[0]); }} options={ASPECTS.map((a) => [a.id, a.label] as const)} />
        <Segmented label="Qué partidos cuentan" value={where} onChange={setWhere} options={[["all", "Todos"], ["home", "En casa"], ["away", "Fuera"]]} />
        <label><span>Comparar con</span>
          <select value={rival ?? ""} onChange={(e) => setRival(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Nadie</option>
            {league.filter((t) => t.id !== me).map((t) => [t.id, names[t.id] ?? t.name] as const).sort((a, b) => a[1].localeCompare(b[1], "es")).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select>
        </label>
      </div>
      {extremes.best.length + extremes.worst.length > 0 && (
        <div className="sheet-extremes">
          {extremes.best.length > 0 && <p role="group" aria-label="De los primeros en"><span>De los primeros en</span>{extremes.best.map(chip)}</p>}
          {extremes.worst.length > 0 && <p role="group" aria-label="De los últimos en"><span>De los últimos en</span>{extremes.worst.map(chip)}</p>}
        </div>
      )}
      <div className="sheet-stage">
        <SheetRows
          lines={rows} me={own} other={other} metric={key} name={name} show={show} names={(t) => names[t.id] ?? t.name}
          onSeen={setSeen} onChoose={go} onRival={(id) => setRival(id === rival ? null : id)}
        />
        <div className="sheet-detail">
          <p className="sheet-title"><b>{show(key, own.values[key])}</b><span>{name(key)} por partido {where === "all" ? "" : WHERE[where]}<strong>{place}.º de {shown.known.length}</strong></span></p>
          <p className="sheet-say">
            {place === 1 ? "Es el primero de la liga." : <>El primero es {names[first.id] ?? first.name}, con {show(key, first.values[key])}.</>} La media es {show(key, shown.mean)}.
            {counted > 0 && <> En {more} de {counted} partidos tuvo más que su rival.</>}
          </p>
          {picked && (
            <>
              <ol className="sheet-games" aria-label={`${name(key)}, partido a partido`}>
                {games.map((g) => {
                  const m = matches[order.get(g.id) ?? -1], text = `${m?.label ?? names[g.rival]}: ${show(key, g.own[key])} por ${show(key, g.theirs[key])} de ${names[g.rival]}`, body = <><i style={{ height: `${(g.own[key] / top) * 100}%` }} /><FootballTeamLogo id={league.find((t) => t.id === g.rival)?.localId ?? null} name={names[g.rival]} size={20} /><i style={{ height: `${(g.theirs[key] / top) * 100}%` }} /></>;
                  const common = { "aria-label": text, "data-on": g.id === picked.id || undefined, "data-out": !inside(g) || undefined, onPointerEnter: () => setGame(g.id), onFocus: () => setGame(g.id), style: vars({ "--rival": colourOf(g.rival) }) };
                  return <li key={g.id}>{m ? <Link prefetch={false} href={m.href} {...common}>{body}</Link> : <span {...common}>{body}</span>}</li>;
                })}
              </ol>
              <p className="sheet-game">
                <span>{told?.label}</span>
                <b style={{ color: "#ffd35a" }}>{show(key, picked.own[key])}</b><span>por</span><b>{show(key, picked.theirs[key])}</b><span>de {names[picked.rival]}</span>
                {told && <em data-tone={told.tone}>{told.score}</em>}
              </p>
            </>
          )}
        </div>
      </div>
      <p className="ficha-chase-note">Cada punto es un equipo de la liga, con los primeros a la derecha{rows.some((r) => FEWER.has(r.key)) ? ` (en ${rows.map((r) => r.key).filter((k) => FEWER.has(k)).map((k) => (k === "xga" ? name(k) : name(k).toLowerCase())).join(", ")}, quien menos)` : ""}. La marca es la media y el escudo pequeño, el primero. Pulsa un punto para comparar. En las columnas, hacia arriba lo suyo y hacia abajo lo del rival.</p>
    </div>
  );
}
