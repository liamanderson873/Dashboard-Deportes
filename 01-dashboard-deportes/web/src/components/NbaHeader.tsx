import Link from "next/link";
import type { ReactNode } from "react";
import type { NbaData } from "@/lib/nba";
import { nbaSeason, nbaFormat } from "@/lib/nba";
import { SportScene } from "./SportScene";
import { NbaTeamLogo } from "./TeamCrest";
import type { NbaTeam } from "@/lib/nba";
import { SiteBand } from "./SiteBand";
import { PageTrail } from "./PageTrail";
import { ToolNav } from "./ToolNav";
import { PrimaryNav } from "./PrimaryNav";

export type NbaSection =
  "liga" | "partidos" | "jugadores" | "modelos" | "personal";
const sections = [
  ["liga", "Liga", "", "liga"],
  ["partidos", "Partidos", "/partidos", "partidos"],
  ["jugadores", "Jugadores", "/jugadores", "jugadores"],
  ["modelos", "Simulador", "/modelos", "modelos"],
  ["personal", "Mi NBA", "/seguimiento", "seguimiento"],
] as const;
export function NbaHeader({
  data,
  active,
  title,
  subtitle,
  team,
  actions,
}: {
  data: NbaData;
  active: NbaSection;
  title: string;
  subtitle?: string;
  team?: NbaTeam;
  actions?: ReactNode;
}) {
  const base = `/nba/${data.season}`;
  return (
    <>
      <SiteBand sport="nba">
        <span className="mono inline-flex min-h-11 items-center text-xs text-on-ink-muted">
          NBA · {nbaSeason(data.season)} · Datos de NBA Stats
        </span>
      </SiteBand>
      <header
        id="contenido"
        className="sport-hero nba-hero on-ink flex scroll-mt-28 flex-col gap-5 md:flex-row md:items-end md:justify-between"
      >
        <SportScene sport="nba" />
        <div className="relative flex min-w-0 items-center gap-4">
          {team && (
            <NbaTeamLogo
              id={team.id}
              abbreviation={team.abbreviation}
              size={48}
            />
          )}
          <div className="min-w-0">
            <p className="sport-kicker">
              <span className="sport-kicker-line" />
              NBA{" "}
              {team
                ? `· ${team.abbreviation} · ${team.conference}`
                : "· El juego, en perspectiva"}
            </p>
            <h1 className="display break-words font-extrabold text-on-ink">
              {title}
            </h1>
            <p className="mt-2 text-xs text-on-ink-muted">
              {subtitle ?? `NBA · Temporada ${nbaSeason(data.season)}`}
            </p>
          </div>
        </div>
        <div className="relative flex shrink-0 flex-wrap items-center gap-3">
          <div className="text-fg">{actions}</div>
          <nav
            aria-label="Temporadas NBA"
            className="relative flex max-w-full shrink-0 flex-wrap gap-2"
          >
            {(data.seasons.length ? data.seasons : [data.season]).map(
              (year) => (
                <Link
                  key={year}
                  href={`/nba/${year}${sections.find((s) => s[0] === active)?.[2] ?? ""}`}
                  aria-current={year === data.season ? "page" : undefined}
                  className="mono inline-flex min-h-11 items-center rounded-control border border-border bg-card px-3 text-sm font-semibold text-accent"
                >
                  {nbaSeason(year)}
                </Link>
              ),
            )}
          </nav>
        </div>
      </header>
      <PageTrail
        base={base}
        sport="NBA"
        league={`NBA · ${nbaSeason(data.season)}`}
        title={title}
        section={sections.find((s) => s[0] === active)![1]}
        sectionPath={sections.find((s) => s[0] === active)![2]}
      />
      <PrimaryNav
        label="Secciones NBA"
        sport="nba"
        items={sections.map(([id, label, path, icon]) => ({
          href: `${base}${path}`,
          label,
          icon,
          active: active === id,
        }))}
      />
      <ToolNav base={base} nba />
      {active === "personal" && (
        <nav
          aria-label="Mi espacio NBA"
          className="mb-6 flex gap-4 border-b border-border"
        >
          <Link
            className="inline-flex min-h-11 items-center text-sm font-semibold text-accent"
            href={`${base}/seguimiento`}
          >
            Seguimiento
          </Link>
          <Link
            className="inline-flex min-h-11 items-center text-sm font-semibold text-accent"
            href={`${base}/quinteto`}
          >
            Mi quinteto
          </Link>
        </nav>
      )}
    </>
  );
}
export function NbaCoverage({ data }: { data: NbaData }) {
  const finished = data.games.filter((g) => g.status === "finished").length;
  const source = data.sources.find((s) => s.dataset === "schedules");
  return (
    <details className="mb-6 rounded-panel border border-border bg-card px-4 py-3 text-sm text-muted">
      <summary className="cursor-pointer">
        <strong className="text-accent">NBA Stats · SportsDataverse</strong> ·{" "}
        {nbaFormat(finished, 0)} partidos terminados ·{" "}
        {nbaFormat(data.shotCount, 0)} tiros
        {source && (
          <span className="mt-1 block text-xs sm:ml-2 sm:mt-0 sm:inline">
            Calendario descargado el{" "}
            {new Date(source.fetched).toLocaleDateString("es-ES", {
              timeZone: "Europe/Madrid",
            })}{" "}
            · Sin directo
          </span>
        )}
      </summary>
      <p className="mt-3 leading-relaxed">
        Datos descargados y normalizados de un archivo público de NBA Stats.
        Última descarga:{" "}
        {source
          ? new Date(source.fetched).toLocaleString("es-ES", {
              timeZone: "Europe/Madrid",
            })
          : "—"}
        . Los calendarios muestran fechas NBA; no disponemos de hora de inicio.
        Los datos ausentes se muestran como —. Hay registros individuales en{" "}
        {data.playerGameCount} de los {finished} encuentros terminados.
      </p>
      <p className="mt-2 text-xs">
        Archivo de hoopR.nba.stats / SportsDataverse, CC BY 4.0. Transformación
        y modelos de Marcador. La actualización requiere una nueva importación;
        no es un servicio en directo.
      </p>
    </details>
  );
}
