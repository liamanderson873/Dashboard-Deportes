"""Publish a validated sports snapshot to the existing demo, atomically.

Only allowlisted sports tables are copied; credentials never enter arguments/logs.
The web's SELECT-only role and schema are left intact. No provider API is used.
"""

import argparse
import os
from pathlib import Path
from urllib.parse import unquote, urlsplit

import psycopg
from dotenv import load_dotenv
from psycopg import sql

ROOT = Path(__file__).resolve().parents[1]
GLOBAL = {
    "competitions": ("code",),
    "teams": ("id",),
    "players": ("id",),
    "bsd_teams": ("id",),
    "bsd_players": ("id",),
    "bsd_team_map": ("local_team_id",),
    "nba_teams": ("id",),
}
FOOTBALL = (
    "competitions",
    "teams",
    "players",
    "matches",
    "squad_members",
    "scorers",
    "match_stats",
    "bsd_seasons",
    "bsd_teams",
    "bsd_players",
    "bsd_team_map",
    "bsd_squads",
    "bsd_matches",
    "bsd_player_matches",
    "football_model_reports",
    "football_prediction_history",
)
NBA = (
    "nba_teams",
    "nba_games",
    "nba_team_games",
    "nba_team_stats",
    "nba_players",
    "nba_player_games",
    "nba_shots",
    "nba_sources",
    "nba_models",
    "nba_prediction_history",
)
DELETE_ORDER = (
    "football_model_reports",
    "match_stats",
    "scorers",
    "squad_members",
    "matches",
    "bsd_player_matches",
    "bsd_squads",
    "bsd_matches",
    "bsd_seasons",
)


def normalized(url):
    return url.replace("postgresql+psycopg://", "postgresql://", 1)


def identity(url):
    u = urlsplit(normalized(url))
    host = u.hostname or ""
    if host.endswith(".neon.tech"):
        host = host.replace("-pooler.", ".")
    return (host, u.port or 5432, unquote(u.path))


def configuration():
    load_dotenv(ROOT / ".env")
    source, target = os.environ.get("DATABASE_URL"), os.environ.get("DEMO_DATABASE_URL")
    if not source or not target:
        raise ValueError("Falta DATABASE_URL o DEMO_DATABASE_URL en el .env privado.")
    if identity(source) == identity(target):
        raise ValueError("El origen y Neon deben ser bases distintas.")
    u = urlsplit(normalized(target))
    if (
        not u.hostname
        or not u.hostname.endswith(".neon.tech")
        or "sslmode=" not in u.query
    ):
        raise ValueError(
            "DEMO_DATABASE_URL debe ser la conexión privada de Neon con TLS."
        )
    from urllib.parse import parse_qs

    if parse_qs(u.query).get("sslmode", [""])[0] not in {
        "require",
        "verify-ca",
        "verify-full",
    }:
        raise ValueError("La conexión con Neon requiere TLS.")
    return normalized(source), normalized(target)


def table(schema, name):
    return sql.Identifier(schema, name)


def predicate(name, schema):
    if name in GLOBAL:
        return sql.SQL("TRUE")
    if name == "match_stats":
        return sql.SQL("match_id IN (SELECT id FROM {} WHERE season=%s)").format(
            table(schema, "matches")
        )
    if name == "bsd_player_matches":
        return sql.SQL("match_id IN (SELECT id FROM {} WHERE season=%s)").format(
            table(schema, "bsd_matches")
        )
    return sql.SQL("season=%s")


def columns(conn, schema, name):
    return conn.execute(
        """SELECT a.attname,format_type(a.atttypid,a.atttypmod)
        FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
        JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname=%s AND c.relname=%s AND a.attnum>0 AND NOT a.attisdropped
        ORDER BY a.attnum""",
        (schema, name),
    ).fetchall()


def sync_connections(
    source,
    target,
    sport,
    season,
    *,
    source_schema="public",
    target_schema="public",
    dry_run=False,
):
    names = FOOTBALL if sport == "football" else NBA
    report = {}
    # The source snapshot is fixed; the target lock serializes updater processes.
    source.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
    target.execute("SET LOCAL lock_timeout='10s'")
    target.execute("SET LOCAL statement_timeout='180s'")
    locked = target.execute("SELECT pg_try_advisory_xact_lock(76420261128)").fetchone()[
        0
    ]
    if not locked:
        raise ValueError(
            "Ya hay otra sincronización en curso; reintenta cuando termine."
        )
    for name in names:
        src, dst = (
            columns(source, source_schema, name),
            columns(target, target_schema, name),
        )
        if not src or src != dst:
            raise ValueError(
                f"Esquema incompatible en {name}; no se ha publicado nada."
            )
    # Refuse a stale local snapshot; no public season may go backwards silently.
    name, field, group = (
        ("bsd_matches", "imported_at", "competition")
        if sport == "football"
        else ("nba_models", "created_at", "kind")
    )
    q = sql.SQL("SELECT {}, max({}) FROM {} WHERE season=%s GROUP BY {}")

    def timestamps(conn, schema):
        return dict(
            conn.execute(
                q.format(
                    sql.Identifier(group),
                    sql.Identifier(field),
                    table(schema, name),
                    sql.Identifier(group),
                ),
                (season,),
            ).fetchall()
        )

    src_times, dst_times = (
        timestamps(source, source_schema),
        timestamps(target, target_schema),
    )
    if any(
        b is not None and (src_times.get(k) is None or src_times[k] < b)
        for k, b in dst_times.items()
    ):
        raise ValueError(
            "Neon contiene una importación o modelo más reciente; sincronización cancelada."
        )
    if sport == "football":
        # A results-only refresh does not change match-detail timestamps.
        # Protect the calendar snapshot independently of the detailed data.
        calendar_query = sql.SQL("SELECT competition, imported_at FROM {} WHERE season=%s")
        source_calendar = dict(source.execute(calendar_query.format(table(source_schema, "bsd_seasons")), (season,)).fetchall())
        target_calendar = dict(target.execute(calendar_query.format(table(target_schema, "bsd_seasons")), (season,)).fetchall())
        if any(source_calendar.get(code) is None or source_calendar[code] < checked for code, checked in target_calendar.items()):
            raise ValueError("Neon contiene un calendario más reciente; sincronización cancelada.")
    required = (
        ("matches", "bsd_matches")
        if sport == "football"
        else ("nba_games", "nba_models")
    )
    for name in names:
        params = () if name in GLOBAL else (season,)
        query = sql.SQL("SELECT * FROM {} WHERE {}").format(
            table(source_schema, name), predicate(name, source_schema)
        )
        count = source.execute(
            sql.SQL("SELECT count(*) FROM ({}) rows").format(query), params
        ).fetchone()[0]
        if name in required and not count:
            raise ValueError(
                f"No hay datos de {name} para esta temporada; no se ha publicado nada."
            )
        stage = sql.Identifier("sync_" + name)
        target.execute(
            sql.SQL("CREATE TEMP TABLE {} (LIKE {}) ON COMMIT DROP").format(
                stage, table(target_schema, name)
            )
        )
        with source.cursor().copy(
            sql.SQL("COPY ({}) TO STDOUT (FORMAT BINARY)").format(query), params
        ) as reader:
            with target.cursor().copy(
                sql.SQL("COPY {} FROM STDIN (FORMAT BINARY)").format(stage)
            ) as writer:
                for block in reader:
                    writer.write(block)
        copied = target.execute(
            sql.SQL("SELECT count(*) FROM {}").format(stage)
        ).fetchone()[0]
        if count != copied:
            raise ValueError(
                f"La copia de {name} no coincide; no se ha publicado nada."
            )
        report[name] = count
    if dry_run:
        target.rollback()
        return report
    # Stage everything before changing existing data. History stays append-only.
    deletion = (
        DELETE_ORDER
        if sport == "football"
        else tuple(
            n
            for n in reversed(NBA)
            if n not in GLOBAL and n != "nba_prediction_history"
        )
    )
    for name in deletion:
        target.execute(
            sql.SQL("DELETE FROM {} WHERE {}").format(
                table(target_schema, name), predicate(name, target_schema)
            ),
            (season,),
        )
    if sport == "football":  # the stage holds every pair; an old one would block a club paired again
        target.execute(sql.SQL("DELETE FROM {}").format(table(target_schema, "bsd_team_map")))
    for name in names:
        cols = [c[0] for c in columns(source, source_schema, name)]
        collist = sql.SQL(",").join(map(sql.Identifier, cols))
        q = sql.SQL("INSERT INTO {} ({}) SELECT {} FROM {} WHERE TRUE").format(
            table(target_schema, name), collist, collist, sql.Identifier("sync_" + name)
        )
        if name in GLOBAL:
            pk = GLOBAL[name]
            assignments = sql.SQL(",").join(
                sql.SQL("{}=EXCLUDED.{}").format(sql.Identifier(c), sql.Identifier(c))
                for c in cols
                if c not in pk
            )
            q += sql.SQL(" ON CONFLICT ({}) DO UPDATE SET {}").format(
                sql.SQL(",").join(map(sql.Identifier, pk)), assignments
            )
        elif name in {"nba_prediction_history", "football_prediction_history"}:
            q += sql.SQL(" ON CONFLICT DO NOTHING")
        target.execute(q)
    # Verify each non-global scope before committing; the public role keeps its grants.
    for name in names:
        if name in GLOBAL or name in {"nba_prediction_history", "football_prediction_history"}:
            continue
        actual = target.execute(
            sql.SQL("SELECT count(*) FROM {} WHERE {}").format(
                table(target_schema, name), predicate(name, target_schema)
            ),
            (season,),
        ).fetchone()[0]
        if actual != report[name]:
            raise ValueError(f"Verificación fallida en {name}; cambios cancelados.")
    return report



def prepare_football_schema(source, target):
    """Apply only the additive columns and derived-report table used by this release."""
    for name, additions in {
        "matches": {"stage": "TEXT"},
        "match_stats": {"source": "TEXT NOT NULL DEFAULT 'csv'"},
        "bsd_matches": {"stage": "TEXT", "core_match_id": "INTEGER"},
    }.items():
        available = {name for name, _ in columns(source, "public", name)}
        for column, kind in additions.items():
            if column in available:
                target.execute(sql.SQL("ALTER TABLE {} ADD COLUMN IF NOT EXISTS {} ").format(
                    table("public", name), sql.Identifier(column)) + sql.SQL(kind))
    if columns(source, "public", "football_model_reports"):
        target.execute((ROOT / "sql" / "football_models.sql").read_text(encoding="utf-8"))
        target.execute((ROOT / "sql" / "football_predictions.sql").read_text(encoding="utf-8"))
        # Preserve the existing public reader's SELECT-only access for the new report table.
        reader = target.execute("SELECT 1 FROM pg_roles WHERE rolname='marcador_web'").fetchone()
        if reader and target.execute(
            "SELECT has_table_privilege('marcador_web','public.bsd_matches','SELECT')"
        ).fetchone()[0]:
            target.execute("GRANT SELECT ON TABLE public.football_model_reports TO marcador_web")
            target.execute("GRANT SELECT ON TABLE public.football_prediction_history TO marcador_web")


def sync_error(error):
    if "exceeded the quota" in str(error).lower():
        return ("Neon ha agotado una cuota. Consulta Usage en Neon. "
                "La base local sigue disponible. No se ha publicado la actualización.")
    return "No se pudo sincronizar con Neon. Comprueba conexión, permisos y esquema."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sport", choices=("football", "nba"), required=True)
    parser.add_argument("--season", type=int, default=2026)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Valida conexión y configuración antes de descargar",
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="Copia y comprueba sin publicar cambios"
    )
    args = parser.parse_args()
    try:
        source_url, target_url = configuration()
        with (
            psycopg.connect(source_url, connect_timeout=10) as source,
            psycopg.connect(target_url, connect_timeout=15) as target,
        ):
            if args.sport == "football":
                prepare_football_schema(source, target)
                source.rollback()  # Introspection must not precede the snapshot transaction.
            if args.check:
                names = FOOTBALL if args.sport == "football" else NBA
                for name in names:
                    if columns(source, "public", name) != columns(
                        target, "public", name
                    ) or not columns(source, "public", name):
                        raise ValueError(f"Esquema incompatible en {name}.")
                    for privilege in (
                        ("SELECT", "INSERT", "UPDATE")
                        if name in GLOBAL
                        else ("SELECT", "INSERT", "DELETE")
                    ):
                        if not target.execute(
                            "SELECT has_table_privilege(%s,%s)",
                            (f"public.{name}", privilege),
                        ).fetchone()[0]:
                            raise ValueError(
                                "La conexión de publicación no tiene permisos suficientes; usa la cuenta de administración, no la de lectura web."
                            )
                target.rollback()  # --check must not persist the temporary additive migration.
                print("Conexión con Neon verificada. No se han publicado cambios.")
                return
            report = sync_connections(
                source, target, args.sport, args.season, dry_run=args.dry_run
            )
        print(
            f"{'Comprobación' if args.dry_run else 'Sincronización con Neon'} completada: {len(report)} tablas, {sum(report.values()):,} filas verificadas. Sin llamadas a las API."
        )
    except psycopg.Error as error:
        raise SystemExit(sync_error(error)) from None
    except (ValueError, OSError) as error:
        raise SystemExit(str(error)) from None


if __name__ == "__main__":
    main()
