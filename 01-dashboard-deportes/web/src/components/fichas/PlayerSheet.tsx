"use client";

import Link from "@/components/Link";
import { useMemo, useState } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import { FEWER } from "@/lib/league-cross";
import { isPlayerPercentage, metricValue, RANK_MINUTES, type Aggregate, type Metric, type MetricMode } from "@/lib/player-analytics";
import { fieldEntries, PLAYER_ASPECTS, type SheetPlayer } from "@/lib/player-sheet";
import { fmt, pe } from "@/lib/players-es";
import { sheetLine } from "@/lib/sheet-line";
import { extremesOf } from "@/lib/team-sheet";
import { Segmented } from "../immersive/kit";
import { FootballTeamLogo } from "../TeamCrest";
import { SheetRows } from "./SheetRows";

const PLURAL: Record<string, string> = { G: "porteros", D: "defensas", M: "centrocampistas", F: "delanteros" };
const COUNTED = { total: "en total", game: "por partido", "90": "por 90 minutos" } as const;
const name = (key: string) => pe.metrics[key as Metric];
const show = (key: string, v: number | null | undefined) => (v == null ? "—" : isPlayerPercentage(key as Metric) ? `${fmt(v, 1)} %` : fmt(v));

/** Every statistic of a player against all those of the position, and who leads the chosen one. */
export function PlayerSheet({ row, club, field, mode, recent, metric, onMetric, base }: {
  /** What the player did in the chosen matches. */
  row: Aggregate;
  club: { name: string; localId: number | null } | null;
  field: SheetPlayer[];
  mode: MetricMode;
  /** Only the last matches count for the player; the others keep the whole season. */
  recent: boolean;
  metric: Metric;
  onMetric: (metric: Metric) => void;
  base: string;
}) {
  const [rival, setRival] = useState<number | null>(null), [seen, setSeen] = useState<number | null>(null);
  const entries = useMemo(() => fieldEntries(field, mode), [field, mode]);
  const { id } = row.player, me = { id, name: row.player.name, localId: club?.localId ?? null }, other = seen ?? rival, listed = !recent && entries.some((e) => e.id === id);
  // Saves say nothing of an outfield player.
  const aspects = PLAYER_ASPECTS.filter((a) => row.player.position === "G" || a.id !== "porteria"), aspect = aspects.find((a) => a.keys.includes(metric)) ?? aspects[0];
  const value = (key: string) => metricValue(row, key as Metric, mode);
  const lines = aspect.keys.flatMap((key) => sheetLine(entries, key, id, value(key)) ?? []), alone = aspect.keys.filter((key) => !lines.some((l) => l.key === key));
  const shown = lines.find((l) => l.key === metric), who = PLURAL[row.player.position ?? ""] ?? "jugadores", extremes = listed ? extremesOf(entries, id, 3, aspects.flatMap((a) => a.keys)) : null;
  const person = (e: { id: number; name: string }) => shirtName(e.name), playerOf = (who: number | null) => field.find((p) => p.id === who);
  const colour = (team: { localId: number | null; name: string } | null | undefined) => onDark((team && clubColor("football", { id: team.localId, name: team.name })) ?? "#8b929a");
  const against = playerOf(other), versus = against && { localId: against.localId, name: against.team };
  const leaders = shown ? shown.best.slice(0, 5).filter((e) => e.id !== id || !recent) : [], top = Math.max(0.01, ...leaders.map((e) => e.values[metric]), shown?.value ?? 0);
  const chip = (e: { key: string; place: number }) => <button key={e.key} type="button" aria-pressed={e.key === metric} onClick={() => onMetric(e.key as Metric)}><b>{e.place}.º</b>{name(e.key)}</button>;
  const leader = (e: { id: number; name: string; localId: number | null }, v: number, place: number | null) => (
    <li key={e.id} data-me={e.id === id || undefined}>
      <button type="button" disabled={e.id === id} aria-pressed={e.id === rival} aria-label={`${place}.º ${e.name}, ${show(metric, v)}${e.id === id ? "" : ". Comparar"}`}
        onPointerEnter={() => { if (e.id !== id) setSeen(e.id); }} onPointerLeave={() => setSeen(null)} onClick={() => setRival(e.id === rival ? null : e.id)}>
        <b>{place}.º</b><FootballTeamLogo id={e.localId} name={e.name} size={26} /><span>{person(e)}</span><strong>{show(metric, v)}</strong>
        <i style={vars({ "--w": v / top })} />
      </button>
    </li>
  );
  return (
    <div className="ficha-compare sheet" style={vars({ "--me": colour(club), "--other": against ? colour(versus) : undefined })}>
      <div className="cross-bar">
        <Segmented label="Aspecto del juego" value={aspect.id} onChange={(next) => onMetric(aspects.find((a) => a.id === next)!.keys[0])} options={aspects.map((a) => [a.id, a.label] as const)} />
        <label><span>Comparar con</span>
          <select value={rival ?? ""} onChange={(e) => setRival(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Nadie</option>
            {field.filter((p) => p.id !== id).toSorted((a, b) => a.name.localeCompare(b.name, "es")).map((p) => <option key={p.id} value={p.id}>{p.name}, {p.team}</option>)}
          </select>
        </label>
      </div>
      {extremes && extremes.best.length + extremes.worst.length > 0 && (
        <div className="sheet-extremes">
          {extremes.best.length > 0 && <p role="group" aria-label="De los primeros en"><span>De los primeros en</span>{extremes.best.map(chip)}</p>}
          {extremes.worst.length > 0 && <p role="group" aria-label="De los últimos en"><span>De los últimos en</span>{extremes.worst.map(chip)}</p>}
        </div>
      )}
      <div className="sheet-stage">
        <div>
          <SheetRows lines={lines} me={me} other={other} metric={metric} dense name={name} show={show} names={person}
            onSeen={setSeen} onChoose={(key) => onMetric(key as Metric)} onRival={(to) => setRival(to === rival ? null : to)} />
          {alone.length > 0 && <dl className="sheet-alone">{alone.map((key) => <div key={key}><dt>{name(key)}</dt><dd>{show(key, value(key))}</dd></div>)}</dl>}
        </div>
        <div className="sheet-detail">
          <p className="sheet-title"><b>{show(metric, value(metric))}</b><span>{name(metric)} {isPlayerPercentage(metric) ? "" : COUNTED[mode]}{recent ? " en sus últimos partidos" : ""}
            {shown?.place != null && <strong>{listed ? "" : "Sería el "}{shown.place}.º de {shown.known.length + (listed ? 0 : 1)} {who}</strong>}</span></p>
          {shown ? (
            <>
              <p className="sheet-say">
                La media de los {who} es {show(metric, shown.mean)}.{FEWER.has(metric) && " Aquí va primero quien menos tiene."}
                {row.coveredMatches[metric] < row.matches && ` Hay dato en ${row.coveredMatches[metric]} de sus ${row.matches} partidos.`}
              </p>
              <ol className="sheet-leaders" aria-label={`Los primeros en ${name(metric).toLowerCase()}`}>
                {leaders.map((e) => leader(e, e.values[metric], shown.known.filter((k) => (FEWER.has(metric) ? k.values[metric] < e.values[metric] : k.values[metric] > e.values[metric])).length + 1))}
                {shown.value !== null && !leaders.some((e) => e.id === id) && leader(me, shown.value, shown.place)}
              </ol>
            </>
          ) : <p className="sheet-say">Hay pocos datos de esta estadística entre los {who} para compararla.</p>}
          <p className="sheet-links">
            <a href="#ficha-forma">Verlo partido a partido</a>
            {rival !== null && <Link href={`${base}/jugador/${rival}`}>Ficha de {person(playerOf(rival)!)}</Link>}
            {rival !== null && <Link href={`${base}/jugadores?tab=comparar&a=${id}&b=${rival}`}>Comparar todo</Link>}
          </p>
        </div>
      </div>
      <p className="ficha-chase-note">Cada punto es uno de los {field.length} {who} con más de {RANK_MINUTES} minutos en la liga, con los primeros a la derecha. La marca es la media y el escudo pequeño, el primero. Pasa por los puntos para ver quién es cada uno y pulsa para compararlo.</p>
    </div>
  );
}
