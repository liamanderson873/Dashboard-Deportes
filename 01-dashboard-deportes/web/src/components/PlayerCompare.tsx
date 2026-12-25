"use client";

import { useMemo } from "react";
import { COMPETITIONS, competitionBySlug } from "@/lib/competitions";
import { playerRows, type MetricMode, type PlayerData } from "@/lib/player-analytics";
import { pe } from "@/lib/players-es";
import { clubOf } from "./immersive/PlayerAlbum";
import { useLoaded } from "./immersive/use-shots";
import { LeagueLogo } from "./LeagueLogo";
import { PlayerPicker } from "./PlayerPicker";
import { Comparison } from "./PlayerProfile";
import { control } from "./PlayerShared";

/** One of the two players: the league to look in and who it is. */
export type Side = { league: string; id: string };
const LABELS = [pe.compareA, pe.compareB];
const read = (response: Response) => response.json() as Promise<PlayerData>;

/** The league of the page is already here; any other is only asked for when it is chosen. */
function useSide(side: Side, base: string, own: PlayerData, period: "season" | "five") {
  const [, home, season] = base.split("/");
  const other = useLoaded(side.league === home ? null : `/api/jugadores/${side.league}/${season}`, read);
  const state = side.league === home ? "ready" : other.state;
  const data = side.league === home ? own : other.state === "ready" ? other.data : null;
  const rows = useMemo(() => (data ? playerRows(data, period) : []), [data, period]);
  return { state, rows, players: data?.players ?? [], teams: data?.teams ?? [], base: `/${side.league}/${season}`, league: competitionBySlug(side.league)!.name, row: rows.find((r) => r.player.id === Number(side.id)) };
}

export function PlayerCompare({ data, base, sides, onSide, period, mode, minimum }: {
  data: PlayerData;
  base: string;
  sides: [Side, Side];
  onSide: (index: number, side: Side) => void;
  period: "season" | "five";
  mode: MetricMode;
  minimum: number;
}) {
  const one = useSide(sides[0], base, data, period), two = useSide(sides[1], base, data, period);
  const sameLeague = sides[0].league === sides[1].league;
  return (
    <>
      <div className="compare-sides">
        {[one, two].map((side, i) => (
          <div key={i} className="bg-card">
            <label>
              <span className="sr-only">Liga del {LABELS[i].toLowerCase()}</span>
              <LeagueLogo slug={sides[i].league} size={34} />
              <select className={control} value={sides[i].league} onChange={(e) => onSide(i, { league: e.target.value, id: "" })}>
                {COMPETITIONS.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <PlayerPicker
              label={LABELS[i]} players={side.players} teams={side.teams} disabled={side.state !== "ready"}
              value={sides[i].id} onChange={(id) => onSide(i, { ...sides[i], id })}
            />
            {side.state === "loading" ? <p role="status">Cargando los jugadores de {side.league}…</p>
              : side.state === "failed" ? <p role="alert">Los jugadores de {side.league} no han llegado. Elige otra liga y vuelve a esta para pedirlos de nuevo.</p>
              : !side.players.length && <p role="status">No hay jugadores de {side.league} en esta temporada.</p>}
          </div>
        ))}
      </div>
      {!one.row || !two.row ? (
        <p className="p-5 text-muted">{pe.compareHint}</p>
      ) : sameLeague && sides[0].id === sides[1].id ? (
        <p role="status" className="p-5 text-muted">{pe.samePlayer}</p>
      ) : (
        <Comparison
          one={one.row} two={two.row} per90={mode} minimum={minimum}
          sides={[one, two].map(({ base, league, row, teams }) => ({ base, league, club: clubOf(row!, teams) }))}
          cohort={sameLeague ? one.rows : [...one.rows, ...two.rows]}
        />
      )}
    </>
  );
}
