import type { Metadata } from "next";
import Link from "@/components/Link";
import { SiteBand } from "@/components/SiteBand";

export const metadata: Metadata = {
  title: "Marcador · Caso de estudio",
  description:
    "Proyecto de desarrollo web, ingeniería de datos y aprendizaje automático: arquitectura, modelos evaluados y demo de fútbol y NBA.",
};
const repo = "https://github.com/liamanderson873/Dashboard-Deportes";

export default function AboutPage() {
  return (
    <>
      <SiteBand />
      <header
        id="contenido"
        className="mb-8 mt-8 rounded-panel border border-border bg-card p-5 sm:p-8"
      >
        <p className="eyebrow mb-3">Caso de estudio · Proyecto personal</p>
        <h1 className="display text-4xl md:text-5xl">
          Del dato deportivo a una predicción comprobable
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">
          Marcador es un proyecto personal que reúne fútbol y NBA para explorar
          estadísticas, comparar jugadores y entender qué pueden aportar los
          modelos predictivos. Desarrollado con Python, PostgreSQL y Next.js.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-control bg-accent px-4 font-semibold text-on-accent"
            href="/"
          >
            Explorar fútbol
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-control border border-border bg-card px-4 font-semibold text-accent"
            href="/nba"
          >
            Explorar NBA
          </Link>
          <a
            className="inline-flex min-h-11 items-center rounded-control border border-border bg-card px-4 font-semibold text-accent"
            href={repo}
          >
            Repositorio GitHub
          </a>
        </div>
      </header>
      <nav
        aria-label="Secciones del caso de estudio"
        className="mb-8 flex flex-wrap gap-3 text-sm font-semibold text-accent"
      >
        {[
          ["#problema", "Problema y solución"],
          ["#arquitectura", "Arquitectura"],
          ["#resultados", "Resultados medidos"],
          ["#video", "Ver recorrido"],
          ["#models", "Límites de los modelos"],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="inline-flex min-h-11 items-center rounded-control border border-border bg-card px-3"
          >
            {label}
          </a>
        ))}
      </nav>
      <section
        id="problema"
        className="mb-8 rounded-panel border border-border bg-card p-5 sm:p-7"
      >
        <h2 className="display text-2xl">
          Un problema: datos fragmentados y cifras sin contexto
        </h2>
        <p className="mt-3 max-w-4xl text-sm leading-relaxed text-muted">
          Resultados, estadísticas individuales y tiros proceden de fuentes con
          identificadores y coberturas diferentes. Marcador los reúne en una
          aplicación que conserva la temporada, distingue ausencias de ceros y
          permite pasar de una clasificación a un jugador, un partido o un
          modelo.
        </p>
        <p className="mt-3 max-w-4xl text-sm leading-relaxed text-muted">
          El trabajo abarca la importación y validación de datos, su
          persistencia en PostgreSQL, el diseño de consultas y gráficos, la
          evaluación temporal de modelos y el despliegue. Los casos de uso y
          diagramas PlantUML explican las relaciones y decisiones del sistema.
        </p>
        <a
          href={`${repo}/tree/main/docs/analisis`}
          className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent"
        >
          Ver dominio, contexto y casos de uso ↗
        </a>
      </section>
      <section
        id="arquitectura"
        className="mb-8 rounded-panel border border-border bg-card p-5 sm:p-7"
      >
        <h2 className="display text-2xl">
          Tecnologías y decisiones del proyecto
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {[
            [
              "Preparar los datos",
              "Python, pandas y SQLAlchemy importan y normalizan los registros. La navegación consulta la base ya cargada y no consume cuota del proveedor.",
            ],
            [
              "Servir la aplicación",
              "Next.js, React, TypeScript y Tailwind reúnen consultas de servidor e interacción en el navegador. La demo se aloja en Vercel y lee una copia de la temporada en PGlite.",
            ],
            [
              "Medir los modelos",
              "scikit-learn ajusta los modelos fuera de la web. Las particiones temporales separan ajuste, selección y prueba; el historial guarda emisiones reales antes de los partidos.",
            ],
          ].map(([title, body]) => (
            <article
              key={title}
              className="border-l-4 border-accent bg-surface-2 p-4"
            >
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted">
          La publicación de código y la actualización de datos tienen ciclos
          separados. Las pruebas utilizan una base independiente; favoritos y
          alineaciones se guardan en el navegador sin cuentas de usuario.
        </p>
      </section>
      <section
        id="resultados"
        className="mb-8 rounded-panel border border-border bg-card p-5 sm:p-7"
      >
        <h2 className="display text-2xl">Resultados medidos, con su muestra</h2>
        <p className="mt-2 text-sm text-muted">
          Pruebas históricas reservadas antes del reajuste de producción. Las
          métricas son conjuntas y no equivalen a precisión garantizada para un
          equipo o partido.
        </p>
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de resultados desplazable"
          className="mt-4 overflow-x-auto"
        >
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Resultados de evaluación de modelos deportivos
            </caption>
            <thead>
              <tr>
                {["Modelo", "Prueba", "Resultado", "Referencia"].map((h) => (
                  <th key={h} className="p-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                [
                  "Fútbol · goles Poisson",
                  "2.210 partidos · 2025–26",
                  "MAE 0,917",
                  "Constante: 0,969",
                ],
                [
                  "Fútbol · xG logístico",
                  "8.924 tiros · 2025–26",
                  "Brier 0,08167 · AUC 0,7684",
                  "Brier constante: 0,09522",
                ],
                [
                  "NBA · victoria logística",
                  "1.236 ejemplos · 2025–26",
                  "Brier 0,207 · AUC 0,736",
                  "Elo: Brier 0,215",
                ],
                [
                  "NBA · tiro gradient boosting",
                  "219.159 tiros · 2025–26",
                  "Brier 0,229 · AUC 0,651",
                  "Logística: Brier 0,234",
                ],
              ].map((row) => (
                <tr key={row[0]} className="border-t border-border">
                  {row.map((v, i) =>
                    i === 0 ? (
                      <th key={i} scope="row" className="p-3 font-semibold">
                        {v}
                      </th>
                    ) : (
                      <td key={i} className="p-3">
                        {v}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">
          MAE es error medio en la unidad objetivo. Brier mide error de
          probabilidades: menor es mejor. AUC mide ordenación, no porcentaje de
          aciertos.
        </p>
        <div className="mt-3 flex flex-wrap gap-4">
          <Link
            className="inline-flex min-h-11 items-center font-semibold text-accent"
            href="/pd/2026/modelos"
          >
            Evaluación de fútbol
          </Link>
          <Link
            className="inline-flex min-h-11 items-center font-semibold text-accent"
            href="/nba/2026/modelos"
          >
            Evaluación de NBA
          </Link>
        </div>
      </section>
      <section
        id="video"
        className="mb-8 rounded-panel border border-border bg-card p-5 sm:p-7"
      >
        <h2 className="display text-2xl">Un recorrido por la aplicación</h2>
        <p className="mt-2 text-sm text-muted">
          Demostración grabada de la interfaz real, sin resultados simulados
          presentados como hechos. Vídeo sin audio; el recorrido muestra fútbol,
          xG, evaluación y NBA.
        </p>
        <video
          controls
          preload="none"
          className="mt-4 aspect-video w-full rounded-control bg-black"
          aria-label="Recorrido visual de Marcador"
          poster="/demo/marcador-poster.png"
          src="/demo/marcador-recorrido.webm"
        >
          <track
            default
            kind="captions"
            src="/demo/marcador-recorrido.vtt"
            srcLang="es"
            label="Español"
          />
          Tu navegador no puede reproducir este vídeo.
        </video>
        <a
          href="/demo/marcador-recorrido.webm"
          download
          className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent"
        >
          Descargar recorrido
        </a>
      </section>
      <div className="grid gap-x-12 gap-y-10 rounded-panel border border-border bg-card p-5 sm:p-8 lg:grid-cols-2">
        <section
          className="border-t border-border-strong pt-5"
          aria-labelledby="start"
        >
          <h2 id="start" className="display text-2xl">
            Un recorrido de dos minutos
          </h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted">
            <li>
              Abre una liga, revisa su clasificación y consulta los próximos
              partidos.
            </li>
            <li>
              Busca jugadores por nombre y compara sus cifras. Guarda favoritos
              o construye tu alineación.
            </li>
            <li>
              En NBA, abre Jugadores, entra en Mapa de jugadores y cruza puntos
              por partido con TS%. Filtra por minutos y partidos para comparar
              muestras suficientes.
            </li>
            <li>
              En Simulador, distingue el escenario base de tus condiciones.
              Consulta la evaluación histórica y las limitaciones.
            </li>
          </ol>
        </section>
        <section
          className="border-t border-border-strong pt-5"
          aria-labelledby="data"
        >
          <h2 id="data" className="display text-2xl">
            Datos reales, importaciones periódicas
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Fútbol utiliza football-data.org, football-data.co.uk y Bzzoiro. NBA
            utiliza archivos públicos de SportsDataverse derivados de NBA Stats.
            Las fichas muestran la cobertura disponible y las fechas de descarga
            o importación cuando se conocen.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            La web lee una instantánea almacenada: no sigue los partidos en
            directo ni descarga datos al navegar. Un partido en curso puede
            conservar su estado anterior hasta la siguiente importación. La
            ausencia de datos se muestra con —; no se inventan ceros ni tiros.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            El estadio, la ciudad y el año de fundación de cada club se
            revisaron en diciembre de 2026 con las páginas de la temporada de
            Wikipedia y, cuando no coincidían, con la web del club. El aforo no
            aparece porque las fuentes dan cifras distintas.
          </p>
          <a
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent"
            href={`${repo}/blob/main/docs/futbol/datos-de-jugadores.md`}
          >
            Fuentes y cobertura de fútbol
          </a>
        </section>
        <section
          className="border-t border-border-strong pt-5"
          aria-labelledby="models"
        >
          <h2 id="models" className="display text-2xl">
            Qué estima cada modelo
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            En fútbol, Poisson estima goles, Ridge estima remates y la regresión
            logística estima el gol de un tiro. En NBA, la logística de partidos
            utiliza diez temporadas completas y características anteriores a
            cada encuentro. Las simulaciones convierten predicciones en
            recorridos posibles; los cruces simulados no son cuadros oficiales.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            El gradient boosting de tiros NBA utiliza muestras de tres
            temporadas. Estima el acierto por ubicación y contexto disponible.
            Los mapas identifican su modo de representación: en fútbol se
            alterna xG proveedor y modelo propio. No incluyen tracking defensivo
            ni reloj de posesión individual disponible para estos modelos.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            La evaluación reserva periodos posteriores al entrenamiento. Sus
            métricas describen esa prueba histórica, sin garantizar resultados
            futuros. AUC no equivale a porcentaje de aciertos. El simulador
            detalla sus aproximaciones de calendario y desempates.
          </p>
          <a
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent"
            href={`${repo}/blob/main/docs/nba/metodologia.md`}
          >
            Metodología y resultados medidos
          </a>
        </section>
        <section
          className="border-t border-border-strong pt-5"
          aria-labelledby="personal"
        >
          <h2 id="personal" className="display text-2xl">
            Tu espacio y el código
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Favoritos y alineaciones se guardan en este navegador, sin cuenta.
            No se sincronizan entre dispositivos y pueden desaparecer al borrar
            sus datos. Los escenarios no modifican resultados reales ni vuelven
            a entrenar los modelos.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            El repositorio incluye ingestas, consultas, modelos, pruebas
            automatizadas, arquitectura e instrucciones de reproducción. Las
            fuentes y marcas pertenecen a sus respectivos titulares. Marcador no
            es un producto oficial de NBA ni de sus proveedores.
          </p>
          <a
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-accent"
            href={repo}
          >
            Ver código y documentación
          </a>
        </section>
      </div>
    </>
  );
}
