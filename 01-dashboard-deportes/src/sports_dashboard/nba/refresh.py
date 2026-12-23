"""Refresh NBA results and models as one database transaction."""
import argparse
import json
from contextlib import nullcontext
from pathlib import Path
from tempfile import TemporaryDirectory

from sqlalchemy import text
from threadpoolctl import threadpool_limits

from sports_dashboard.config import load_database_url
from sports_dashboard.db import get_engine

from .ingest import CURRENT_DATASETS, ingest_season, init_schema
from .source import CACHE, load_frame
from .train import run


class Transaction:
    """Let the import, model and lab stages share one caller-owned connection."""

    def __init__(self, connection):
        self.connection = connection

    def begin(self):
        return nullcontext(self.connection)

    connect = begin


def unchanged(connection, season, hashes):
    stored = dict(connection.execute(text(
        "SELECT dataset,metadata->>'sha256' FROM nba_sources WHERE season=:s"
    ), {"s": season}).all())
    kinds = set(connection.execute(text(
        "SELECT kind FROM nba_models WHERE season=:s"
    ), {"s": season}).scalars())
    return hashes == stored and {"games", "shots", "playoffs", "laboratory"} <= kinds


def refresh(engine, season, force=False):
    # Validate today's inputs before opening a write transaction.
    hashes = {name: load_frame(name, season)[1]["sha256"] for name in CURRENT_DATASETS}
    init_schema(engine)
    with TemporaryDirectory(dir=CACHE) as tmp:
        staged = Path(tmp)
        if update_snapshot(engine, season, hashes, force, staged):
            for file in staged.iterdir():
                file.replace(CACHE / file.name)


def update_snapshot(engine, season, hashes, force, staged):
    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(76190, :s)"), {"s": season})
        if not force and unchanged(connection, season, hashes):
            print("NBA sin cambios. Se conservan datos y modelos.")
            return
        transaction = Transaction(connection)
        previous = connection.scalar(text(
            "SELECT count(*) FROM nba_games WHERE season=:s AND status='finished'"
        ), {"s": season})
        ingest_season(transaction, season)
        current = connection.scalar(text(
            "SELECT count(*) FROM nba_games WHERE season=:s AND status='finished'"
        ), {"s": season})
        if not current or current < previous:
            raise ValueError("El archivo NBA contiene menos partidos finalizados. Se conserva la versión previa.")
        result = run(transaction, season, history=10, shot_history=3, runs=10000, output=staged)
        if not unchanged(connection, season, hashes):
            raise ValueError("Fuentes o modelos incompletos. No se guarda la actualización NBA.")
        (staged / f"evaluation_{season}.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(f"NBA actualizada. {current} partidos terminados.")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, required=True)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    engine = get_engine(load_database_url())
    try:
        with threadpool_limits(limits=4):
            refresh(engine, args.season, args.force)
    finally:
        engine.dispose()
