import { notFound } from "next/navigation";
import type { ComponentProps } from "react";
import { getSql } from "@/lib/db";
import { Backdrop } from "./fondos/Backdrop";
import { getNbaData } from "@/lib/queries/nba";
import { nbaSeasonParam } from "@/lib/nba";
import { NbaCoverage, NbaHeader, type NbaSection } from "./NbaHeader";
import {
  NbaFollowing,
  NbaGameCards,
  NbaLineup,
  NbaPlayers,
  NbaStandings,
} from "./NbaWorkbench";
import { getNbaShooters } from "@/lib/queries/immersive";
import { NbaCourt } from "./immersive/NbaCourt";
import { NbaModels } from "./NbaModels";
import { EmptyState } from "./EmptyState";

const LIGA = [{ label: "Clasificación", href: "#clasificacion" }, { label: "Tira tú", href: "#tira" }];

const GROUNDS: Record<NbaSection, ComponentProps<typeof Backdrop>> = {
  liga: { place: "parque" },
  partidos: { place: "marcador", one: "#c4501a" },
  jugadores: { place: "cuero" },
  modelos: { place: "tiros" },
  seguimiento: { place: "tunel", one: "#7a3412", two: "#ffcf8a" },
};

export async function NbaPage({
  params,
  section,
  title,
  initial = {},
  lineup = false,
}: {
  params: Promise<{ season: string }>;
  section: NbaSection;
  title: string;
  initial?: Record<string, string>;
  lineup?: boolean;
}) {
  const { season: raw } = await params,
    season = nbaSeasonParam(raw);
  if (season === null) notFound();
  const sql = getSql();
  const data = await getNbaData(sql, season);
  const shooters = section === "liga" && data.teams.length ? await getNbaShooters(sql, season) : [];
  return (
    <>
      <Backdrop {...GROUNDS[section]} />
      <NbaHeader data={data} active={section} title={title} index={section === "liga" && shooters.length ? LIGA : []} />
      {!data.teams.length ? (
        <EmptyState title="Esta temporada NBA todavía no tiene datos">
          <p>
            Cuando se carguen sus estadísticas podrás explorar equipos, partidos
            y jugadores.
          </p>
        </EmptyState>
      ) : (
        <>
          {section === "liga" ? (
            <>
              <div id="clasificacion"><NbaStandings data={data} /></div>
              {shooters.length > 0 && <NbaCourt season={season} shooters={shooters} />}
            </>
          ) : section === "partidos" ? (
            <NbaGameCards data={data} />
          ) : section === "jugadores" ? (
            <NbaPlayers key={new Date().toISOString()} data={data} initial={initial} />
          ) : section === "modelos" ? (
            <NbaModels data={data} />
          ) : lineup ? (
            <NbaLineup data={data} />
          ) : (
            <NbaFollowing data={data} />
          )}
          <NbaCoverage data={data} />
        </>
      )}
    </>
  );
}
