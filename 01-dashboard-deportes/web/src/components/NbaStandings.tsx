"use client";

import Link from "@/components/Link";
import { useState } from "react";
import { type NbaData, nbaFormat, nbaValue } from "@/lib/nba";
import { vars } from "@/lib/css-vars";
import { clubColor, clubVars } from "@/lib/club-colors";
import { NbaTeamLogo } from "./TeamCrest";
import { Badge, button } from "./NbaShared";

const LG = "hidden lg:block";
const MD = "hidden md:block";
// 3px mark on the left edge of the position cell: direct access or play-in.
const ZONE_MARK = {
  direct: "zone-mark zone-solid",
  playin: "zone-mark zone-dashed",
} as const;
const ZONE_LABEL = { direct: "acceso directo", playin: "play-in" } as const;
// [text, title, visibility, alignment]
const HEAD = [
  ["#", "Posición", "", "text-right"],
  ["Equipo", "", "", "text-left"],
  ["PJ", "Partidos jugados", MD, "text-right"],
  ["V", "Victorias", "", "text-right"],
  ["D", "Derrotas", "", "text-right"],
  ["V%", "Porcentaje de victorias", "", "text-right"],
  ["OffRtg", "Puntos anotados cada 100 posesiones", LG, "text-right"],
  ["DefRtg", "Puntos recibidos cada 100 posesiones", LG, "text-right"],
  ["NetRtg", "Diferencia OffRtg menos DefRtg", MD, "text-right"],
  ["Pace", "Posesiones por 48 minutos", LG, "text-right"],
] as const;

export function NbaStandings({ data }: { data: NbaData }) {
  const [conference, setConference] = useState("Este");
  const rows = data.teams
    .filter((t) => t.conference === conference)
    .toSorted(
      (a, b) =>
        (b.metrics.w_pct ?? 0) - (a.metrics.w_pct ?? 0) ||
        (b.metrics.net_rating ?? 0) - (a.metrics.net_rating ?? 0),
    );
  const leader = rows[0];
  return (
    <>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          [
            "Líder de conferencia",
            leader?.name ?? "—",
            `${leader?.metrics.w ?? "—"} victorias y ${leader?.metrics.l ?? "—"} derrotas`,
          ],
          [
            "Mejor ataque",
            data.teams.toSorted(
              (a, b) =>
                (b.metrics.off_rating ?? 0) - (a.metrics.off_rating ?? 0),
            )[0]?.name ?? "—",
            "Por puntos anotados cada 100 posesiones",
          ],
          [
            "Muestra de temporada",
            `${data.games.filter((g) => g.status === "finished").length} partidos`,
            "Datos hasta la última descarga",
          ],
        ].map(([label, value, note]) => (
          <div
            key={label}
            className="stat-card rounded-panel border border-border bg-card p-5"
          >
            <p className="eyebrow">{label}</p>
            <div className="mt-3 flex items-center gap-3">
              {data.teams.find((t) => t.name === value) && (
                <NbaTeamLogo
                  id={data.teams.find((t) => t.name === value)?.id}
                  size={44}
                />
              )}
              <p className="display text-2xl font-bold">{value}</p>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-subtle">{note}</p>
          </div>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Conferencia NBA" className="flex gap-2">
          {["Este", "Oeste"].map((c) => (
            <button
              type="button"
              key={c}
              aria-pressed={conference === c}
              onClick={() => setConference(c)}
              className={`${button} ${conference === c ? "!border-accent !bg-accent-soft !text-accent" : ""}`}
            >
              Conferencia {c}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-x-4 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="zone-chip"><span className="zone-key zone-solid" /></span>
            1 a 6 acceso directo
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="zone-chip"><span className="zone-key zone-dashed" /></span>
            7 a 10 play-in
          </span>
        </span>
      </div>
      <div className="data-table-shell standings-table rounded-panel" style={vars({ "--rows": rows.length })}>
        <div role="table" aria-label={`Clasificación NBA, conferencia ${conference}`}>
          <div role="rowgroup">
            <div role="row" className="nba-standings-grid standings-head">
              {HEAD.map(([text, title, show, align]) => (
                <div
                  key={text}
                  role="columnheader"
                  className={`text-xs font-semibold text-muted ${align} ${show}`}
                >
                  {title ? (
                    <abbr title={title} className="no-underline">
                      {text}
                    </abbr>
                  ) : (
                    text
                  )}
                </div>
              ))}
            </div>
          </div>
          <div role="rowgroup" className="flex flex-col gap-1.5">
            {rows.map((team, i) => {
              const zone = i < 6 ? "direct" : i < 10 ? "playin" : null;
              return (
                <div
                  key={team.id}
                  style={clubVars(clubColor("nba", { id: team.id, name: team.name }))}
                >
                  <div
                    role="row"
                    data-zone={zone ?? undefined}
                    className="rotulo nba-standings-grid standings-row"
                  >
                    <div
                      role="cell"
                      className={`num text-right font-medium text-muted ${zone ? ZONE_MARK[zone] : ""}`}
                    >
                      {i + 1}
                      {zone && (
                        <span className="sr-only"> ({ZONE_LABEL[zone]})</span>
                      )}
                    </div>
                    <div role="cell" className="row-link-cell min-w-0">
                      <Link
                        href={`/nba/${data.season}/equipo/${team.id}`}
                        title={team.name}
                      >
                        <span className="flex min-w-0 items-center gap-2.5 font-semibold text-fg">
                          <Badge team={team} />
                          <span className="truncate max-sm:sr-only">{team.name}</span>
                          <span aria-hidden="true" className="mono sm:hidden">
                            {team.abbreviation}
                          </span>
                        </span>
                      </Link>
                    </div>
                    <div role="cell" className={`${MD} num text-right text-muted`}>
                      {nbaValue(team.metrics, "gp")}
                    </div>
                    <div role="cell" className="num text-right text-muted">
                      {nbaValue(team.metrics, "w")}
                    </div>
                    <div role="cell" className="num text-right text-muted">
                      {nbaValue(team.metrics, "l")}
                    </div>
                    <div role="cell" className="num text-right font-semibold text-fg">
                      {nbaFormat((team.metrics.w_pct ?? 0) * 100)}%
                    </div>
                    <div role="cell" className={`${LG} num text-right text-muted`}>
                      {nbaValue(team.metrics, "off_rating")}
                    </div>
                    <div role="cell" className={`${LG} num text-right text-muted`}>
                      {nbaValue(team.metrics, "def_rating")}
                    </div>
                    <div role="cell" className={`${MD} num text-right font-medium text-fg`}>
                      {nbaValue(team.metrics, "net_rating")}
                    </div>
                    <div role="cell" className={`${LG} num text-right text-muted`}>
                      {nbaValue(team.metrics, "pace")}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-subtle">
        Orden por porcentaje de victorias y NetRtg; los desempates oficiales
        pueden dar otro orden. OffRtg y DefRtg: puntos anotados y recibidos cada
        100 posesiones. Pace: posesiones por 48 minutos.
      </p>
    </>
  );
}
