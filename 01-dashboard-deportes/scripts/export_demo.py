"""Make a private, versioned read-only demo from this season's public sports tables."""

import os
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from sync_demo import (
    FOOTBALL,
    GLOBAL,
    NBA,
    ROOT,
    columns,
    load_dotenv,
    normalized,
    predicate,
    psycopg,
    sql,
)


def validate_coverage(conn, season):
    """Stop before staging when a sport or an entire competition is missing."""
    required = {"PD", "SD", "PL", "SA", "BL1", "FL1"}
    for query in (
        "SELECT DISTINCT competition FROM matches WHERE season=%s",
        "SELECT DISTINCT competition FROM bsd_matches WHERE season=%s",
        "SELECT comp FROM football_model_reports WHERE season=%s",
    ):
        present = {row[0] for row in conn.execute(query, (season,))}
        if required - present:
            raise ValueError(f"Faltan datos o modelos de fútbol: {sorted(required - present)}")
    models = {row[0] for row in conn.execute(
        "SELECT kind FROM nba_models WHERE season=%s", (season,)
    )}
    if not {"games", "playoffs", "shots", "laboratory"} <= models:
        raise ValueError("Faltan modelos NBA")
    if not conn.execute(
        "SELECT EXISTS(SELECT 1 FROM nba_shots WHERE season=%s AND probability IS NOT NULL)",
        (season,),
    ).fetchone()[0]:
        raise ValueError("No hay tiros NBA con predicción")


def export(season=2026):
    load_dotenv(ROOT / ".env")
    url = normalized(os.environ["DATABASE_URL"])
    if urlsplit(url).hostname not in ("localhost", "127.0.0.1", "::1"):
        raise ValueError("Se requiere PostgreSQL local")
    web = ROOT / "web"
    dest = web / "demo-data"
    dest.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        folder = Path(tmp)
        with psycopg.connect(url) as conn:
            conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
            validate_coverage(conn, season)
            for name in (*FOOTBALL, *NBA):
                fields = columns(conn, "public", name)
                definition = sql.SQL(",").join(
                    sql.SQL("{} {}").format(sql.Identifier(col), sql.SQL(kind))
                    for col, kind in fields
                )
                schema = sql.SQL("CREATE TABLE {} ({})").format(
                    sql.Identifier(name), definition
                )
                (folder / f"{name}.sql").write_text(
                    schema.as_string(conn), encoding="utf8"
                )
                indexes = conn.execute(
                    "SELECT indexdef FROM pg_indexes WHERE schemaname='public' AND tablename=%s",
                    (name,),
                )
                (folder / f"{name}.idx").write_text(
                    ";".join(r[0] for r in indexes), encoding="utf8"
                )
                query = sql.SQL(
                    "COPY (SELECT * FROM {} WHERE {}) TO STDOUT (FORMAT BINARY)"
                ).format(sql.Identifier(name), predicate(name, "public"))
                with conn.cursor().copy(
                    query, () if name in GLOBAL else (season,)
                ) as reader:
                    with (folder / f"{name}.bin").open("wb") as file:
                        for chunk in reader:
                            file.write(chunk)
                if (
                    name
                    in ("matches", "nba_games", "football_model_reports", "nba_models")
                    and not reader.cursor.rowcount > 0
                ):
                    raise ValueError(f"Tabla vacía: {name}")
        subprocess.run(["node", "scripts/pack-demo.mjs", tmp], cwd=web, check=True)
        (folder / "snapshot.tar.gz").replace(dest / "snapshot.tar.gz")


if __name__ == "__main__":
    export()
