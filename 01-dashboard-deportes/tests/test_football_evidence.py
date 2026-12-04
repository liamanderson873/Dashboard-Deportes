import numpy as np
import pandas as pd
import pytest
from sqlalchemy import text

from sports_dashboard.db import init_schema
from sports_dashboard.football.evidence import (
    provider_comparison,
    regression_diagnostics,
)
from sports_dashboard.football.history import record_forecasts


def test_comparison_uses_only_valid_paired_rows_and_preserves_groups():
    frame = pd.DataFrame(dict(provider_xg=[.1, .6, None, 2, .4], target=[0, 1, 0, 1, 0],
                              distance=[5, 15, 25, 30, 21], angle=[.1, .4, .8, .2, 1],
                              situation=["regular", "penalty", "corner", "regular", "regular"]))
    result = provider_comparison(frame, [.2, .7, .9, .8, .5])
    assert result["total"] == 5
    assert result["paired"] == 3
    assert result["overall"]["own"]["brier"] == pytest.approx((.04 + .09 + .25) / 3)
    assert result["overall"]["provider"]["brier"] == pytest.approx((.01 + .16 + .16) / 3)
    for dimension in ("distance", "angle", "situation"):
        assert sum(g["n"] for g in result["groups"] if g["dimension"] == dimension) == 3
    assert provider_comparison(frame.assign(provider_xg=np.nan), [.2] * 5)["paired"] == 0
    with pytest.raises(ValueError):
        provider_comparison(frame, [.2])


def test_regression_bins_preserve_all_observations_and_weighted_means():
    y = np.arange(37)
    predicted = y / 2
    result = regression_diagnostics(y, predicted)
    assert sum(b["n"] for b in result["bins"]) == len(y)
    assert sum(b["n"] * b["observed"] for b in result["bins"]) / len(y) == pytest.approx(y.mean())
    assert sum(b["n"] * b["predicted"] for b in result["bins"]) / len(y) == pytest.approx(predicted.mean())


def test_pre_kickoff_history_is_immutable_and_never_backdated(engine):
    init_schema(engine)
    fixture = dict(match_id=1, home_team_id=10, away_team_id=20, home="A", away="B", date="2026-12-10T20:00:00Z",
                   home_rate=1.5, away_rate=1, probabilities=dict(home=.5, draw=.3, away=.2))
    report = dict(competition="PD", season=2026, created="2026-12-04T00:00:00Z", dataset_sha256="data", goals={}, fixtures=[fixture])
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES(1,'PD',2026,10,20,'2026-12-10T20:00:00Z','upcoming')"))
        assert record_forecasts(conn, report, "2026-12-04T12:00:00Z") == 1
        fixture["home_rate"] = 2
        assert record_forecasts(conn, report, "2026-12-05T12:00:00Z") == 0
        assert conn.execute(text("SELECT home_rate FROM football_prediction_history")).scalar_one() == 1.5
        assert record_forecasts(conn, report, "2026-12-10T20:00:00Z") == 0
        with pytest.raises(ValueError, match="cutoff"):
            record_forecasts(conn, report, "2026-12-01T20:00:00Z")
        with pytest.raises(ValueError):
            record_forecasts(conn, report, "2026-12-06")
        conn.execute(text("UPDATE bsd_matches SET status='finished' WHERE id=1"))
        assert record_forecasts(conn, {**report, "dataset_sha256": "new-version"}, "2026-12-06T12:00:00Z") == 0


def test_moved_fixture_does_not_get_a_stale_snapshot_forecast(engine):
    init_schema(engine)
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES(1,'PD',2026,10,20,'2026-12-11T20:00:00Z','upcoming')"))
        report = dict(competition="PD", season=2026, created="2026-12-04T00:00:00Z", dataset_sha256="d", goals={},
                      fixtures=[dict(match_id=1, home_team_id=10, away_team_id=20, date="2026-12-10T20:00:00Z")])
        assert record_forecasts(conn, report, "2026-12-04T12:00:00Z") == 0
