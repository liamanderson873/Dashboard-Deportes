"use client";

import { useEffect, useMemo, useState } from "react";
import type { SeasonData } from "@/lib/queries/immersive";
import type { SeasonOutlook } from "@/lib/season-outlook";
import { seasonChase, tableAfter } from "@/lib/season-table";
import type { StandingRow } from "@/lib/standings";
import { StandingsTable } from "../StandingsTable";
import { SeasonChase } from "../fichas/SeasonChase";
import { Flaps, useMotionOn } from "./kit";
import { FinishHistogram, useSeasonOdds } from "./SeasonOdds";

/** The league table with a time control: go back to any match of the season and watch it move. */
export function SeasonTable({ slug, season, rows, caption, data, outlook, winPoints }: {
  slug: string;
  season: number;
  rows: StandingRow[];
  caption: string;
  data: SeasonData;
  outlook: SeasonOutlook | null;
  winPoints: number;
}) {
  const motion = useMotionOn();
  const last = Math.max(...rows.map((r) => r.played));
  const [k, setK] = useState(last);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState(rows[0].teamId);
  const odds = useSeasonOdds(outlook);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setK(k + 1);
      if (k + 1 >= last) setPlaying(false);
    }, motion ? 700 : 400);
    return () => clearTimeout(timer);
  }, [playing, k, last, motion]);

  const info = useMemo(() => new Map(rows.map((r) => [r.teamId, r])), [rows]);
  const shown = useMemo<StandingRow[]>(() => {
    if (k >= last) return rows;
    return tableAfter(data.teams, data.results, k, winPoints).flatMap((r, i) => {
      const team = info.get(r.id);
      return team ? [{
        ...team, position: i + 1, played: r.played, won: r.won, drawn: r.drawn, lost: r.lost,
        goalsFor: r.gf, goalsAgainst: r.ga, goalDifference: r.gf - r.ga, points: r.points,
        form: r.games.slice(-5).map((g) => g.result),
        recent: r.games.slice(-5).map(({ opponent, gf, ga }) => ({ opponent, gf, ga })),
      }] : [];
    });
  }, [k, last, rows, data, info, winPoints]);
  const moves = useMemo(() => {
    if (k <= 1 || k >= last) return undefined;
    const before = new Map(tableAfter(data.teams, data.results, k - 1, winPoints).map((r, i) => [r.id, i + 1]));
    return new Map(shown.map((r) => [r.teamId, (before.get(r.teamId) ?? r.position) - r.position]));
  }, [k, last, data, shown, winPoints]);
  const chase = useMemo(() => seasonChase(data.teams, data.results, winPoints), [data, winPoints]);

  return (
    <>
      <div id="clasificacion" className="mk">
        <div className="mk-panel mk-season-bar">
          <button type="button" className="mk-btn mk-btn-solid" onClick={() => { if (!playing && k >= last) setK(1); setPlaying(!playing); }}>
            {playing ? "Pausar" : "Ver la temporada"}
          </button>
          <input
            type="range" min={1} max={last} value={k} aria-label="Partidos jugados por equipo"
            onChange={(e) => { setPlaying(false); setK(Number(e.target.value)); }}
          />
          <span>Tras <Flaps text={String(k)} motion={motion} /> {k === 1 ? "partido" : "partidos"}</span>
        </div>
      </div>
      <StandingsTable
        slug={slug} season={season} rows={shown} caption={caption}
        live={{
          moves, motion, selected, onSelect: setSelected,
          extra: (row) => (
            <div className="mk mk-club-aside">
              <div className="mk-record" role="img" aria-label={`${row.won} victorias, ${row.drawn} empates, ${row.lost} derrotas`}>
                {([["V", "W", row.won], ["E", "D", row.drawn], ["D", "L", row.lost]] as const).map(([letter, result, value]) =>
                  value > 0 && <span key={result} data-result={result} style={{ flex: value }}>{value}{letter}</span>)}
              </div>
              {odds && k >= last && (
                <>
                  <h3>Dónde puede acabar</h3>
                  <FinishHistogram odds={odds} team={row.teamId} total={rows.length} />
                </>
              )}
              <a className="mk-btn" href="#puntos">Ver su temporada en el gráfico</a>
            </div>
          ),
        }}
      />
      {last > 1 && (
        <section id="puntos" className="mk mk-dark">
          <h2>Puntos, partido a partido</h2>
          <SeasonChase teams={chase} me={selected} onMe={setSelected} league={caption} start="points" />
        </section>
      )}
    </>
  );
}
