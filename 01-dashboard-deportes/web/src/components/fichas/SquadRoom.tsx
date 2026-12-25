"use client";

import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState } from "react";
import { vars } from "@/lib/css-vars";
import { decimal, shirtName } from "@/lib/es-format";
import { fmt, positionLabel } from "@/lib/players-es";
import { box, hang, plot, rank, ROOM_STATS, valueOf, type RoomPlayer, type RoomStat } from "@/lib/squad-room";
import { Segmented } from "../immersive/kit";
import { Shirt } from "./Shirt";

const WAYS = [["room", "Por puesto"], ["plot", "Edad y minutos"], ["rank", "Quién más"]] as const;
const FIELD: RoomStat[] = ["minutes", "goals", "assists", "shots", "keyPasses", "recoveries"], KEEPER: RoomStat[] = ["minutes", "saves"];
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** The squad as its shirts: hung by position, laid out by age and minutes, or lifted by whatever they have most of. */
export function SquadRoom({ players, color, trim, base }: { players: RoomPlayer[]; color: string | null; trim: string | null; base: string }) {
  const host = useRef<HTMLDivElement>(null), [width, setWidth] = useState(840);
  const [way, setWay] = useState<(typeof WAYS)[number][0]>("room"), [stat, setStat] = useState<RoomStat>("goals"), [country, setCountry] = useState<string | null>(null);
  const [picked, setPicked] = useState(() => players.reduce((a, b) => (b.minutes > a.minutes ? b : a)).id);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  const layout = useMemo(() => {
    const none = { rails: [], bars: [], bench: null, dots: null, ages: [], minutes: [], waiting: null, floor: 0, left: 0 };
    return way === "room" ? { ...none, ...hang(players, width) } : way === "plot" ? { ...none, ...plot(players, width) } : { ...none, ...rank(players, stat, width) };
  }, [players, way, stat, width]);
  const { w, h } = box(width), one = players.find((p) => p.id === picked) ?? players[0], shownStats = (one.position === "G" ? KEEPER : FIELD);
  const place = (p: RoomPlayer, key: RoomStat) => players.filter((o) => valueOf(o, key) > valueOf(p, key)).length + 1;
  const countries = useMemo(() => [...Map.groupBy(players.filter((p) => p.country), (p) => p.country!)].map(([name, list]) => ({ name, count: list.length })).toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es")), [players]);
  const ages = players.filter((p) => p.age !== null), played = ages.reduce((sum, p) => sum + p.minutes, 0);
  const average = mean(ages.map((p) => p.age!)), onPitch = played ? ages.reduce((sum, p) => sum + p.age! * p.minutes, 0) / played : null;
  const numbered = one.number === null ? "" : `, dorsal ${one.number}`;
  return (
    <div className="mk room">
      <div className="room-bar">
        <Segmented label="Cómo colocar la plantilla" value={way} onChange={setWay} options={WAYS} />
        {way === "rank" && <label><span>Quién tiene más</span>
          <select value={stat} onChange={(e) => setStat(e.target.value as RoomStat)}>
            {(Object.keys(ROOM_STATS) as RoomStat[]).map((key) => <option key={key} value={key}>{ROOM_STATS[key].toLowerCase()}</option>)}
          </select>
        </label>}
        <label><span>Destacar</span>
          <select value={country ?? ""} onChange={(e) => setCountry(e.target.value || null)}>
            <option value="">todos los países</option>
            {countries.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
          </select>
        </label>
        <dl>
          <div><dt>Jugadores</dt><dd>{players.length}</dd></div>
          {average !== null && <div><dt>Edad media</dt><dd>{decimal(average, 1)}</dd></div>}
          {onPitch !== null && <div><dt>Según minutos</dt><dd>{decimal(onPitch, 1)}</dd></div>}
          <div><dt>Países</dt><dd>{countries.length}</dd></div>
        </dl>
      </div>
      <div className="room-body">
        <div className="room-floor" ref={host} data-way={way} style={{ height: layout.height }}>
          {layout.rails.map((r) => <p key={r.label} className="room-rail" style={{ left: r.x, top: r.y, width: r.to - r.x }}>{r.label}</p>)}
          {layout.bench !== null && <p className="room-rail" style={{ left: 0, top: layout.bench, width: "100%" }}>El resto</p>}
          {layout.waiting !== null && <p className="room-rail" style={{ left: 0, top: layout.waiting, width: "100%" }}>{players.some((p) => p.minutes > 0 && p.age === null) ? "Sin minutos o sin edad conocida" : "Sin minutos"}</p>}
          {layout.bars.map((b) => <i key={b.id} className="room-column" data-on={b.id === picked || undefined} style={{ left: b.x - b.width / 2, top: b.y, width: b.width, height: b.height }}><b>{fmt(b.value, 0)}</b></i>)}
          {layout.dots && (
            <svg className="room-axes" width={width} height={layout.height} aria-hidden="true">
              {layout.minutes.map((m) => <g key={m.value}><path d={`M${layout.left} ${m.y}H${width}`} /><text x="0" y={m.y - (layout.left ? -5 : 5)}>{fmt(m.value, 0)}{m.value && !layout.left ? " min" : ""}</text></g>)}
              {layout.ages.map((a, i) => <text key={a.value} x={a.x} y={layout.floor + 22} textAnchor="middle">{a.value}{(layout.left > 0 || i === 0) && " años"}</text>)}
              {[...layout.dots].map(([id, dot]) => { const spot = layout.spots.get(id)!; return Math.hypot(dot.x - spot.x, dot.y - spot.y) > 10 && <g key={id}><path className="room-lead" d={`M${dot.x} ${dot.y}L${spot.x} ${spot.y}`} /><circle cx={dot.x} cy={dot.y} r="3" /></g>; })}
            </svg>
          )}
          {players.map((p) => {
            const { x, y, scale } = layout.spots.get(p.id)!;
            return (
              <button key={p.id} type="button" aria-pressed={p.id === picked} data-away={(country !== null && p.country !== country) || undefined} data-idle={!p.minutes || undefined}
                aria-label={`${p.name}${p.number === null ? "" : `, dorsal ${p.number}`}${way === "rank" ? `, ${fmt(valueOf(p, stat), 0)} ${ROOM_STATS[stat].toLowerCase()}` : ""}`}
                onClick={() => setPicked(p.id)} style={{ width: w, height: h, transform: `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px) scale(${scale})` }}>
                <Shirt color={color} trim={trim} number={p.number} /><span>{shirtName(p.name)}</span>
              </button>
            );
          })}
        </div>
        <aside className="room-card" aria-live="polite">
          <div><Shirt color={color} trim={trim} number={one.number} />
            <p><strong>{one.name}</strong><span>{positionLabel(one.position)}<i>{numbered}</i></span><span>{[one.age === null ? null : `${Math.floor(one.age)} años`, one.country].filter(Boolean).join(", ")}</span></p></div>
          {one.minutes > 0 ? <ul>
            {shownStats.map((key) => {
              const value = valueOf(one, key), most = Math.max(1, ...players.map((p) => valueOf(p, key)));
              return <li key={key}><button type="button" aria-pressed={way === "rank" && stat === key} onClick={() => { setStat(key); setWay("rank"); }}>
                <span>{ROOM_STATS[key]}</span><b>{fmt(value, 0)}</b><small>{value > 0 ? `${place(one, key)}.º` : ""}</small><i style={vars({ "--w": value / most })} />
              </button></li>;
            })}
          </ul> : <p className="room-idle">Todavía no ha jugado en la liga.</p>}
          <Link className="mk-btn mk-btn-solid" href={`${base}/jugador/${one.id}`}>Abrir su ficha</Link>
        </aside>
      </div>
      <p className="mk-note">{way === "room" ? "En cada puesto, primero quien más minutos lleva." : way === "plot" ? "Cuanto más a la derecha, más edad; cuanto más arriba, más minutos. El punto unido a una camiseta es su sitio exacto." : `Los primeros en ${ROOM_STATS[stat].toLowerCase()}, sumando toda la liga.`} Las camisetas apagadas no han jugado. Pulsa una para ver a quién pertenece.</p>
    </div>
  );
}
