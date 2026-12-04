"use client";

import Link from "next/link";
import { useState } from "react";
import {
  aggregatePlayers,
  metricKeys,
  metricValue,
  type Metric,
  type MetricMode,
  type PlayerData,
} from "@/lib/player-analytics";
import { pe } from "@/lib/players-es";
import { togglePersonal } from "@/lib/personal-state";
import { Field, button, control, usePersonal } from "./PlayerShared";
import { PlayerTable } from "./PlayerTable";

export function TeamPlayerStats({
  data,
  teamId,
  base,
}: {
  data: PlayerData;
  teamId: number;
  base: string;
}) {
  const [mode,setMode]=useState<MetricMode>("total");
  const [sort, setSort] = useState<Metric | "minutes">("minutes");
  const { state, update, failed } = usePersonal();
  const rows = aggregatePlayers(
    data.players,
    data.appearances,
    "season",
    teamId,
  )
    .filter(
      (r) => r.player.teamIds.includes(teamId) || r.teamIds.includes(teamId),
    )
    .sort((a, b) => {
      const av = sort === "minutes" ? a.minutes : metricValue(a, sort, mode),
        bv = sort === "minutes" ? b.minutes : metricValue(b, sort, mode);
      return av === null
        ? bv === null
          ? a.player.id - b.player.id
          : 1
        : bv === null
          ? -1
          : bv - av || a.player.id - b.player.id;
    });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label={pe.mode}><select className={control} value={mode} onChange={e=>setMode(e.target.value as MetricMode)}><option value="total">{pe.totals}</option><option value="game">{pe.perGame}</option><option value="90">{pe.per90}</option></select></Field>
        <Field label={pe.order}>
          <select
            className={control}
            value={sort}
            onChange={(e) => setSort(e.target.value as Metric | "minutes")}
          >
            <option value="minutes">{pe.minutes}</option>
            {metricKeys.map((k) => (
              <option key={k} value={k}>
                {pe.metrics[k]}
              </option>
            ))}
          </select>
        </Field>
        <Link
          className={button}
          href={`${base}/jugadores?team=${teamId}&min=0`}
        >
          Explorar esta plantilla
        </Link>
      </div>
      {failed && <p role="status">{pe.storageError}</p>}
      <PlayerTable
        rows={rows}
        base={base}
        teams={data.teams}
        per90={mode}
        extraMetric={sort === "minutes" ? undefined : sort}
        sort={sort}
        starred={state.players}
        onStar={(id) => update((s) => togglePersonal(s, "players", id))}
      />
      <p className="mt-3 text-xs text-subtle">{pe.coverage}</p>
    </>
  );
}
export function Coverage({ data }: { data: PlayerData }) {
  const finished = data.matches.filter((m) => m.status === "finished").length;
  const covered = new Set(data.appearances.map((a) => a.matchId)).size;
  return (
    <details className="mb-6 rounded-panel border border-border bg-card px-4 py-3 text-sm">
      <summary className="min-h-11 cursor-pointer text-muted">
        Datos de{" "}
        <span className="font-semibold text-accent">Bzzoiro Sports Data</span>:{" "}
        {covered} de {finished} partidos con registros individuales.{" "}
        <span className="ml-2 text-xs underline underline-offset-4">
          Ver cobertura
        </span>
        {data.imported && (
          <span className="mt-1 block text-xs">
            Importados el{" "}
            {new Date(data.imported).toLocaleDateString("es-ES", {
              timeZone: "Europe/Madrid",
            })}
            , sin directo.
          </span>
        )}
      </summary>
      <p className="mt-3 max-w-3xl leading-relaxed text-muted">{pe.coverage}</p>
      {data.imported && (
        <p className="mt-2 text-xs text-subtle">
          {pe.updated}:{" "}
          {new Date(data.imported).toLocaleString("es-ES", {
            timeZone: "Europe/Madrid",
          })}
        </p>
      )}
    </details>
  );
}
