"""Football models must respect time, shot context and simulation boundaries."""

import numpy as np
import pandas as pd
import pytest
from threadpoolctl import threadpool_limits

from sports_dashboard.football.features import build_team_games, normalize_shots
from sports_dashboard.football.models import (
    goal_probabilities,
    temporal_split,
    train_regression,
    train_shots,
)
from sports_dashboard.football.simulation import simulate_league
from sports_dashboard.football.train import (
    _schedule_problem,
    _snapshot,
    resimulate_report,
)


def game(i, date, home=1, away=2, hg=1, ag=0):
    return dict(id=i, utc_date=date, home_team_id=home, away_team_id=away,
                home_goals=hg, away_goals=ag, season=2026, competition="PD",
                status="finished", stage="regular-season", stats={})


def test_current_target_never_enters_recent_features():
    frame = build_team_games([game(1, "2026-08-01", hg=2), game(2, "2026-08-08", hg=19)], minimum_prior=1)
    home = frame[(frame.match_id == 2) & (frame.home == 1)].iloc[0]
    assert home.recent_gf == 2
    assert home.target_goals == 19


def test_simultaneous_matches_do_not_see_each_other():
    assert build_team_games([game(1, "2026-08-01"), game(2, "2026-08-01", away=3)], minimum_prior=1).empty


def test_playoff_and_unplayed_games_do_not_enter_features():
    games = [game(1, "2026-08-01"), game(2, "2026-08-02")]
    games[0]["stage"] = "promotion-playoffs"
    games[1]["status"] = "upcoming"
    assert build_team_games(games, minimum_prior=0).empty


def test_missing_shots_remain_missing():
    frame = build_team_games([game(1, "2026-08-01")], minimum_prior=0)
    assert frame.target_shots.isna().all()


def test_train_validation_test_never_split_a_fixture_or_kickoff():
    frame = pd.DataFrame([dict(match_id=i, date=pd.Timestamp("2026-01-01") + pd.Timedelta(days=i),
                               season=2026) for i in range(30) for _ in range(2)])
    a, b, c, metadata = temporal_split(frame)
    assert a.date.max() < b.date.min() < c.date.min()
    assert set(a.match_id).isdisjoint(b.match_id)
    assert set(b.match_id).isdisjoint(c.match_id)
    assert metadata["mode"] == "kickoff_blocks"


def test_complete_seasons_reserved_before_current():
    frame = pd.DataFrame([dict(match_id=y * 100 + i, date=pd.Timestamp(f"{y}-09-01") + pd.Timedelta(days=i),
                               season=y) for y in range(2022, 2027) for i in range(10)])
    a, b, c, meta = temporal_split(frame, current_season=2026)
    assert set(b.season) == {2024}
    assert set(c.season) == {2025}
    assert max(a.season) == 2023
    assert meta["mode"] == "completed_seasons"


def test_shots_only_use_pre_shot_features_and_exclude_own_goals_and_shootouts():
    raw = {"pos": {"x": 92, "y": 50}, "type": "goal", "body": "right-foot", "sit": "assisted",
           "home": True, "min": 10, "xg": 0.99, "xgot": 1, "gm": {"y": 1}, "block": {"x": 10}}
    rows = [game(1, "2026-08-01")]
    rows[0]["stats"] = {"shotmap": [raw, {**raw, "gtype": "own"}, {**raw, "sit": "shootout"}]}
    frame = normalize_shots(rows)
    assert len(frame) == 1
    assert frame.iloc[0].target == 1
    assert frame.iloc[0].distance == pytest.approx(8.4)
    assert not {"xg", "xgot", "gm", "block", "outcome"}.intersection(frame.columns)


def test_goal_probabilities_are_normalized_and_ordered_away_draw_home():
    p = goal_probabilities(2.5, 0.3)
    assert sum(p) == pytest.approx(1)
    assert p[2] > p[0]
    assert all(0 <= v <= 1 for v in p)


def test_league_simulation_preserves_places_without_claiming_playoff_winners():
    table = [dict(team_id=i, points=0, gf=0, ga=0) for i in range(1, 23)]
    fixtures = [dict(home_team_id=1, away_team_id=2, home_rate=2, away_rate=1)]
    result = simulate_league(table, fixtures, runs=200, competition="SD", seed=42)
    assert sum(r["champion"] for r in result["teams"]) == pytest.approx(1)
    assert sum(r["direct_promotion"] for r in result["teams"]) == pytest.approx(2)
    assert sum(r["promotion_playoff_place"] for r in result["teams"]) == pytest.approx(4)
    assert "promotion" not in result["teams"][0]
    assert "head-to-head" in result["tie_break_warning"]


def test_simulation_rejects_duplicate_teams():
    with pytest.raises(ValueError):
        simulate_league([dict(team_id=1, points=0, gf=0, ga=0)] * 2, [], runs=10)


def test_actual_regression_reports_comparable_history_candidates():
    games = [game(i, f"{2010 + i // 30}-09-{i % 25 + 1:02d}", hg=i % 4, ag=i % 3) for i in range(510)]
    for i, g in enumerate(games):
        g["season"] = 2010 + i // 30
        g["stats"] = {"stats": {"home": {"total_shots": i % 20}, "away": {"total_shots": i % 15}}}
    frame = build_team_games(games)
    model, report = train_regression(frame, "goals")
    assert set(report["history_candidates"]) == {"all", "last_10_seasons", "last_5_seasons"}
    assert report["test_outcomes"]["n"] > 0
    assert np.isfinite(model.predict(frame[report["features"]])).all()
    boundaries = [candidate["split"]["test"] for candidate in report["history_candidates"].values()]
    assert all(boundary == boundaries[0] for boundary in boundaries)


def test_actual_xg_candidates_selected_only_on_validation():
    rng = np.random.default_rng(42)
    frame = pd.DataFrame([dict(match_id=i // 15, date=pd.Timestamp("2026-08-01") + pd.Timedelta(days=i // 15),
                              season=2026, target=int(rng.random() < .15), distance=float(rng.uniform(1, 35)),
                              angle=float(rng.uniform(0, 3)), lateral=float(rng.uniform(0, 25)), minute=i % 90,
                              home=i % 2, body="left-foot" if i % 3 else "right-foot", situation="assisted")
                          for i in range(900)])
    with threadpool_limits(limits=2):
        _, report = train_shots(frame)
    chosen = min(report["validation"], key=lambda k: report["validation"][k]["brier"])
    assert report["selection"] == chosen
    assert set(report["test_candidates"]) == {"logistic", "boosting"}
    assert report["test"]["n"] == report["split"]["test"]["rows"]


def test_future_rest_uses_known_schedule_and_unresolved_past_blocks_simulation():
    now = pd.Timestamp.now(tz="UTC")
    rows = [game(1, (now - pd.Timedelta(days=1)).isoformat()),
            game(2, (now + pd.Timedelta(days=11)).isoformat()),
            game(3, (now + pd.Timedelta(days=18)).isoformat())]
    rows[1]["status"] = rows[2]["status"] = "upcoming"

    class Recorder:
        def __init__(self):
            self.values = []

        def predict(self, features):
            self.values.append(features.copy())
            return np.ones(len(features))

    model = Recorder()
    forecasts, simulation = _snapshot(rows, {1: "A", 2: "B"}, "PD", 2026, model,
                                      ["rest_days"], None, [], 10)
    assert len(forecasts) == 2
    assert list(model.values[1].rest_days) == [7, 7]
    assert simulation is not None
    rows[0]["status"] = "unresolved"
    _, simulation = _snapshot(rows, {1: "A", 2: "B"}, "PD", 2026, model,
                              ["rest_days"], None, [], 10)
    assert simulation is None


def test_simulation_final_balance_includes_played_and_preserves_points():
    table = [dict(team_id=1, points=7, gf=6, ga=3, wins=2, draws=1, losses=1),
             dict(team_id=2, points=4, gf=3, ga=6, wins=1, draws=1, losses=2)]
    fixtures = [dict(home_team_id=1, away_team_id=2, home_rate=2, away_rate=1)]
    result = simulate_league(table, fixtures, runs=1000, seed=3)
    for team in result["teams"]:
        assert team["expected_wins"] + team["expected_draws"] + team["expected_losses"] == pytest.approx(5)
        assert team["expected_points"] == pytest.approx(3 * team["expected_wins"] + team["expected_draws"])
        assert 1 <= team["expected_position"] <= 2
    assert sum(t["expected_wins"] for t in result["teams"]) == pytest.approx(sum(t["expected_losses"] for t in result["teams"]))
    assert sum(t["expected_position"] for t in result["teams"]) == pytest.approx(3)


def test_no_pending_matches_preserves_record_and_finishing_position():
    table = [dict(team_id=1, points=7, gf=6, ga=3, wins=2, draws=1, losses=1),
             dict(team_id=2, points=4, gf=3, ga=6, wins=1, draws=1, losses=2)]
    result = simulate_league(table, [], runs=5)
    assert result["teams"][0]["expected_wins"] == 2
    assert result["teams"][0]["expected_draws"] == 1
    assert result["teams"][0]["expected_losses"] == 1
    assert result["teams"][0]["expected_position"] == 1
    assert result["teams"][1]["expected_position"] == 2


def test_legacy_record_is_not_invented_and_inconsistent_balance_is_rejected():
    table = [dict(team_id=1, points=7, gf=6, ga=3), dict(team_id=2, points=4, gf=3, ga=6)]
    result = simulate_league(table, [], runs=5)
    assert "expected_wins" not in result["teams"][0]
    assert "expected_draws" not in result["teams"][0]
    assert "expected_losses" not in result["teams"][0]
    assert result["teams"][0]["expected_position"] == 1
    table[0].update(wins=1, draws=0, losses=0)
    with pytest.raises(ValueError, match="points"):
        simulate_league(table, [], runs=5)


def test_snapshot_supplies_actual_finished_record_and_excludes_playoff():
    now = pd.Timestamp.now(tz="UTC")
    matches = [game(1, (now - pd.Timedelta(days=2)).isoformat(), hg=2, ag=0),
               game(2, (now - pd.Timedelta(days=1)).isoformat(), hg=1, ag=1),
               game(3, (now - pd.Timedelta(days=1)).isoformat(), hg=8, ag=0)]
    matches[-1]["stage"] = "promotion-playoffs"
    class Unused:
        def predict(self, features):
            raise AssertionError("No pending fixtures should require prediction")
    _, simulation = _snapshot(matches, {1: "A", 2: "B"}, "PD", 2026, Unused(), [], None, [], 10)
    first = simulation["teams"][0]
    assert first["expected_wins"] == 1
    assert first["expected_draws"] == 1
    assert first["expected_losses"] == 0
    assert first["expected_points"] == 4


def test_resimulation_preserves_model_metadata_and_cached_rates():
    report = dict(competition="PD", season=2026, created="2026-09-10T00:00:00Z", goals={"mae": 1.2},
                  fixtures=[dict(match_id=2, home_team_id=1, away_team_id=2, home_rate=2, away_rate=1)],
                  simulation=None, warnings=[])
    matches = [game(1, "2026-09-01T00:00:00Z", hg=2, ag=0), game(2, "2026-09-20T00:00:00Z")]
    matches[1]["status"] = "upcoming"
    refreshed = resimulate_report(report, matches, {1: "A", 2: "B"}, runs=30, now="2026-09-10T00:00:00Z")
    assert refreshed["created"] == report["created"]
    assert refreshed["goals"] == report["goals"]
    assert refreshed["fixtures"] == report["fixtures"]
    assert refreshed["simulation"]["model_report_created"] == report["created"]
    first = refreshed["simulation"]["teams"][0]
    assert first["expected_wins"] + first["expected_draws"] + first["expected_losses"] == pytest.approx(2)
    assert first["expected_points"] == pytest.approx(3 * first["expected_wins"] + first["expected_draws"])
    assert report["simulation"] is None


def test_resimulation_withholds_incomplete_cache_or_changed_match_identity():
    report = dict(competition="PD", season=2026, created="2026-09-10T00:00:00Z", fixtures=[], simulation=None, warnings=[])
    matches = [game(1, "2026-09-20T00:00:00Z")]
    matches[0]["status"] = "upcoming"
    refreshed = resimulate_report(report, matches, {}, runs=30, now="2026-09-10T00:00:00Z")
    assert refreshed["simulation"] is None
    assert refreshed["warnings"]
    report["fixtures"] = [dict(match_id=1, home_team_id=2, away_team_id=1, home_rate=2, away_rate=1)]
    assert resimulate_report(report, matches, {}, runs=30, now="2026-09-10T00:00:00Z")["simulation"] is None


def test_resimulation_excludes_already_finished_cached_fixture_and_playoff():
    report = dict(competition="PD", season=2026, created="2026-09-10T00:00:00Z",
                  fixtures=[dict(match_id=1, home_team_id=1, away_team_id=2, home_rate=2, away_rate=1)],
                  simulation=None, warnings=[])
    matches = [game(1, "2026-09-01T00:00:00Z", hg=2, ag=0), game(2, "2026-09-02T00:00:00Z", hg=8, ag=0)]
    matches[1]["stage"] = "promotion-playoffs"
    refreshed = resimulate_report(report, matches, {}, runs=30, now="2026-09-10T00:00:00Z")
    assert refreshed["simulation"]["teams"][0]["expected_wins"] == 1
    assert refreshed["simulation"]["teams"][0]["expected_points"] == 3


def test_full_current_league_cancellation_without_replacement_withholds_projection():
    rows = [game(home * 100 + away, "2026-09-01T00:00:00Z", home=home, away=away)
            for home in range(1, 21) for away in range(1, 21) if home != away]
    missing = rows[0]
    missing["status"] = "cancelled"
    names = {1: "Rayo", 2: "Athletic"}
    reason = _schedule_problem(rows, names, "PD", 2026)
    assert "38 partidos" in reason
    assert "Rayo (37)" in reason
    assert "Rayo–Athletic" in reason
    assert str(missing["id"]) not in reason
    class Unused:
        def predict(self, features):
            raise AssertionError("No future fixtures")
    _, simulation = _snapshot(rows, names, "PD", 2026, Unused(), [], None, [], 10)
    assert simulation is None
    report = dict(competition="PD", season=2026, created="2026-09-10T00:00:00Z", fixtures=[], simulation=None, warnings=[])
    refreshed = resimulate_report(report, rows, names, runs=30, now="2026-09-10T00:00:00Z")
    assert refreshed["simulation"] is None
    assert refreshed["simulation_unavailable_reason"] == reason
    replacement = {**missing, "id": 9999, "status": "finished"}
    assert _schedule_problem([*rows, replacement], names, "PD", 2026) is None
    recovered = resimulate_report(refreshed, [*rows, replacement], names, runs=30, now="2026-09-10T00:00:00Z")
    assert recovered["simulation"] is not None
    assert recovered["warnings"] == []
