import os
from contextlib import contextmanager
from datetime import UTC, datetime

import pandas as pd
import pytest
import responses

from sports_dashboard.nba import ingest, refresh, source, train


@responses.activate
def test_previous_seasons_are_reused_but_refresh_is_explicit(tmp_path):
    year = 2020
    data = pd.DataFrame({"game_id": ["1"], "season": [year + 1]})
    responses.get(source.archive_url("shots", year), body=data.to_parquet())
    source.load_frame("shots", year, cache=tmp_path)
    os.utime(tmp_path / "shots_2021.parquet", (1, 1))
    source.load_frame("shots", year, cache=tmp_path)
    assert len(responses.calls) == 1
    source.load_frame("shots", year, refresh=True, cache=tmp_path)
    assert len(responses.calls) == 2


class Engine:
    def __init__(self):
        self.count = 270
        self.committed = False

    def dispose(self):
        pass

    @contextmanager
    def begin(self):
        yield self
        self.committed = True

    def execute(self, *_):
        pass

    def scalar(self, *_):
        return self.count


def test_identical_data_does_not_trigger_ingestion(monkeypatch, tmp_path):
    monkeypatch.setattr(refresh, "unchanged", lambda *_: True)
    monkeypatch.setattr(refresh, "ingest_season", lambda *_: pytest.fail("unexpected ingestion"))
    refresh.update_snapshot(Engine(), 2026, {}, False, tmp_path)


@pytest.mark.parametrize("count", [100, 280])
def test_regression_or_failed_training_aborts_transaction(monkeypatch, tmp_path, count):
    engine = Engine()

    def ingest(transaction, season):
        with transaction.begin() as conn:
            conn.count = count

    def train(*args, **kwargs):
        raise ValueError("training failed")

    monkeypatch.setattr(refresh, "ingest_season", ingest)
    monkeypatch.setattr(refresh, "run", train)
    with pytest.raises(ValueError, match="menos partidos" if count == 100 else "training failed"):
        refresh.update_snapshot(engine, 2026, {}, True, tmp_path)
    assert not engine.committed


@pytest.mark.parametrize(
    "today, expected",
    [(datetime(2027, 1, 1, tzinfo=UTC), 2026), (datetime(2027, 10, 1, tzinfo=UTC), 2027)],
)
@pytest.mark.parametrize("module, step", [(ingest, "ingest_season"), (train, "run")])
def test_commands_default_to_the_season_in_play(monkeypatch, tmp_path, module, step, today, expected):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return today

    seasons = []
    monkeypatch.setattr(source, "datetime", Clock)
    monkeypatch.setattr(module, "datetime", Clock)
    monkeypatch.setattr(module, "load_database_url", lambda: "unused")
    monkeypatch.setattr(module, "get_engine", lambda _: Engine())
    monkeypatch.setattr(module, step, lambda _engine, season, *_: seasons.append(season))
    monkeypatch.setattr(train, "CACHE", tmp_path)
    module.main([])
    assert seasons == [expected]
