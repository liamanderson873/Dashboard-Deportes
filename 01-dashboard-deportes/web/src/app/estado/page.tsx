import Link from "@/components/Link";
import { SiteBand } from "@/components/SiteBand";
import { COMPETITIONS } from "@/lib/competitions";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Estado de los datos · Marcador" };

function date(value: unknown) {
  if (!value) return "Sin fecha";
  const stamp = new Date(String(value));
  return Number.isFinite(stamp.getTime()) ? stamp.toLocaleDateString("es-ES", {
    timeZone: "Europe/Madrid", day: "2-digit", month: "short", year: "numeric",
  }) : "Sin fecha";
}

export default async function StatusPage() {
  const sql = getSql();
  const season = 2026;
  const [leagues, [nba]] = await Promise.all([
    sql`SELECT m.competition, max(m.imported_at) AS imported,
      count(*) FILTER (WHERE m.status='finished') AS finished,
      count(*) FILTER (WHERE m.status='finished' AND EXISTS (
        SELECT 1 FROM bsd_player_matches pm WHERE pm.match_id=m.id
      )) AS covered,
      (SELECT report->>'created' FROM football_model_reports
        WHERE season=${season} AND comp=m.competition) AS trained
      FROM bsd_matches m WHERE m.season=${season}
      AND (m.stage IS NULL OR m.stage IN ('regular-season','league-phase'))
      GROUP BY m.competition`,
    sql`SELECT count(*) AS finished, count(*) FILTER (WHERE EXISTS (
      SELECT 1 FROM nba_player_games p WHERE p.season=g.season AND p.game_id=g.id
      )) AS covered,
      (SELECT metadata->>'fetched' FROM nba_sources WHERE season=${season} AND dataset='schedules') AS imported,
      (SELECT created_at FROM nba_models WHERE season=${season} AND kind='games') AS trained,
      (SELECT count(*) FROM nba_shots WHERE season=${season}) AS shots
      FROM nba_games g WHERE g.season=${season} AND g.status='finished'`,
  ]);
  const rows = [...COMPETITIONS.map(c => ({ ...c, info: leagues.find(l => l.competition === c.code) })),
    { name: "NBA", slug: "nba", info: nba }];
  return <>
    <SiteBand />
    <article id="contenido" className="studio-card my-8">
      <Link className="text-sm underline" href="/pd/2026">Volver a la clasificación</Link>
      <h1 className="display mt-5 text-4xl">Estado de los datos</h1>
      <p className="mt-2 mb-6">Temporada 2026–27 · {process.env.MARCADOR_SNAPSHOT === "1" ? "Copia de lectura" : "PostgreSQL"} · Sin directo</p>
      <div className="divide-y divide-slate-200">
        {rows.map(({ slug, name, info }) => {
          const covered = Number(info?.covered ?? 0), total = Number(info?.finished ?? 0);
          return <section key={slug} className="grid items-center gap-3 py-5 sm:grid-cols-2 lg:grid-cols-4">
            <h2 className="text-xl font-bold"><Link className="underline" href={`/${slug}/${season}`}>{name}</Link></h2>
            <div><p className="text-sm text-slate-600">{slug==="nba" ? "Calendario" : "Última importación"}</p><strong>{date(info?.imported)}</strong></div>
            <div><p className="text-sm text-slate-600">Partidos con datos individuales</p>
              <strong>{total ? covered + " de " + total : "Sin partidos finalizados"}</strong>
              {total > 0 && <progress className="block h-2 w-full accent-emerald-700" aria-label={`Cobertura de ${name}`} value={covered} max={total}/>}
              {slug==="nba" && <p className="mt-1 text-sm">{Number(nba.shots).toLocaleString("es-ES")} tiros</p>}
            </div>
            <div><p className="text-sm text-slate-600">Modelo de partidos</p>
              <Link className="font-semibold underline" href={`/${slug}/${season}/modelos`}>{info?.trained ? date(info.trained) : "Sin informe"}</Link>
            </div>
          </section>;
        })}
      </div>
      <p className="mt-4 max-w-3xl text-sm text-slate-600">La cobertura cuenta partidos finalizados con al menos un registro individual. Puede faltar alguna estadística. En fútbol se muestra la última importación de Bzzoiro y en la NBA la fecha de descarga del calendario. La fecha del modelo corresponde al informe guardado.</p>
    </article>
  </>;
}
