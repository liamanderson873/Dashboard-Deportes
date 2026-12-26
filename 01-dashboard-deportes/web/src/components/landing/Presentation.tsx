import Link from "@/components/Link";
import { clubPhotoOptions } from "@/lib/club-photos";
import { dayMonth, thousands } from "@/lib/es-format";
import type { Landing } from "@/lib/queries/landing";
import { LEAGUES } from "@/lib/season-simulator";
import { Tickets } from "../immersive/Forecasts";
import { LeagueSimulation } from "../immersive/LeagueSimulation";
import { Doors, type Door } from "./Doors";
import type { SceneData } from "./DoorScenes";
import { Guide, type Stop } from "./Guide";
import { Headline } from "./Headline";
import { LiveMatch } from "./LiveMatch";
import { Scorers } from "./Scorers";
import { SeasonRace } from "./SeasonRace";
import { chapterNames } from "./steps";
import { Story, type StoryGoal } from "./Story";

const madrid = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("es-ES", { ...options, timeZone: "Europe/Madrid" });

/** Goals whose club has a photo of this season wide enough for the whole screen; all of them if none has. */
function goalsWithPhoto({ goals, season }: Landing): StoryGoal[] {
  const found = goals.map(({ player, probability, distance, home, away, scorerHome }) => {
    const { localId } = scorerHome ? home : away;
    const photo = localId === null ? undefined : clubPhotoOptions(localId, season, "season").find((p) => p.width >= 1400 && p.width / p.height >= 1.3);
    return { player, probability, distance, photo: photo ?? null };
  });
  return found.some((g) => g.photo) ? found.filter((g) => g.photo) : found;
}

const kickOff = ({ home, away, date }: Landing["forecasts"][number]) => ({
  match: `${home.short} contra ${away.short}`,
  when: `${madrid(date, { weekday: "long", day: "numeric", month: "long" })}, ${madrid(date, { hour: "2-digit", minute: "2-digit" })}`,
});

/** The front page: a story told with the season's real figures, then the way into each section. */
export function Presentation({ landing }: { landing: Landing }) {
  const { league, base, season, race, replays, forecasts, forecastDate, scorers, outlook, relegation, totals } = landing;
  const nba = totals.nba > 0;
  const doors: Door[] = [
    { href: base, title: "Clasificación", text: `${race[0].short} lidera ${league} con ${race[0].points.at(-1)} puntos`, scene: "table" },
    { href: `${base}/jugadores`, title: "Jugadores", text: scorers.length ? `${scorers[0].name} lleva ${scorers[0].goals} goles` : "Busca y compara jugadores", scene: "players" },
    { href: `${base}/modelos`, title: "Laboratorio", text: "Juega el resto de la liga y prueba resultados", scene: "lab" },
    { href: `${base}/estadisticas`, title: "Estadísticas", text: "Desde dónde entran los tiros", scene: "shots" },
    { href: `${base}/partidos`, title: "Partidos", text: "Pronósticos y ocasiones de cada partido", scene: "match" },
    ...(nba ? [{ href: `/nba/${season}`, title: "NBA", text: "Qué tiros dan más puntos", scene: "nba" as const }] : []),
    { href: `${base}/seguimiento`, title: "Mi espacio", text: "Tus jugadores, tus pronósticos y tu once", scene: "eleven" },
  ];
  const sceneData: SceneData = {
    table: race.slice(0, 8).map((t) => ({ id: t.id, name: t.name, short: t.short, points: t.points.at(-1)! })),
    scorers: scorers.slice(0, 3), next: forecasts[0] ?? null, outlook,
  };
  const stops: Stop[] = [
    { label: league, id: "carrera" },
    ...(replays.length ? [{ label: "Un partido", id: "partido" }] : []),
    ...(forecasts.length ? [{ label: "Pronósticos", id: "pronosticos" }] : []),
    ...(scorers.length ? [{ label: "Goleadores", id: "goleadores" }] : []),
    ...(outlook ? [{ label: "Quién gana la liga", id: "campeon" }] : []),
    { label: "Secciones", id: "secciones" },
  ];
  return (
    <div id="contenido" className="mk mk-landing full-bleed">
      <Guide chapters={chapterNames(nba)} stops={stops} />
      <Story
        league={league} base={base} season={season} matches={landing.matches} totals={totals}
        goals={goalsWithPhoto(landing)} next={forecasts.length ? kickOff(forecasts[0]) : null}
      />
      <SeasonRace id="carrera" league={league} teams={race} base={base} />
      {replays.length > 0 && <LiveMatch id="partido" matches={replays} base={base} />}
      {forecasts.length > 0 && forecastDate && (
        <section id="pronosticos" className="mk-upcoming">
          <Headline text="Los próximos partidos" />
          <p>Elige quién gana. Después aparecen los porcentajes del modelo, calculados el {dayMonth(forecastDate)}, y si dice lo mismo que tú.</p>
          <Tickets forecasts={forecasts} />
          <Link className="mk-btn" href={`${base}/partidos`}>Ver todos los partidos</Link>
        </section>
      )}
      {scorers.length > 0 && <Scorers id="goleadores" league={league} players={scorers} base={base} />}
      {outlook && (
        <section id="campeon" className="mk-title-race">
          <Headline text="Quién gana la liga" />
          <p>
            Tu navegador juega {thousands(LEAGUES)} veces los {outlook.fixtures.length} partidos que faltan. Cada casilla dice en qué porcentaje acaba ahí cada equipo.
            Con pocas ligas los números saltan; con miles casi no se mueven.
          </p>
          <div className="mk-panel"><LeagueSimulation outlook={outlook} relegation={relegation} /></div>
          <Link className="mk-btn" href={`${base}/modelos`}>Ver cómo acierta el modelo</Link>
        </section>
      )}
      <Doors id="secciones" doors={doors} data={sceneData} />
    </div>
  );
}
