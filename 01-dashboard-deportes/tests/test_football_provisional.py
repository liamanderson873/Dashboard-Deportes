from copy import deepcopy

import numpy as np
import pytest

from sports_dashboard.football.provisional import build_provisional_simulation


def data():
    matches=[dict(id=h*100+a,competition="PD",season=2026,home_team_id=h,away_team_id=a,
                  utc_date="2026-09-01T12:00:00Z",status="finished",home_goals=2,away_goals=1,
                  stage="regular-season",stats={}) for h in range(1,21) for a in range(1,21) if h!=a]
    matches[0].update(status="cancelled",home_goals=None,away_goals=None,utc_date="2026-12-09T19:00:00Z")
    report=dict(competition="PD",season=2026,created="2026-12-04T00:00:00Z",fixtures=[],goals={"features":["home","rest_days","opponent_rest_days"]},simulation=None)
    return report,matches,{1:"Rayo",2:"Athletic"}


class Model:
    def predict(self,features):
        assert features.rest_days.isna().all()
        assert features.opponent_rest_days.isna().all()
        return np.array([1.8,1.2])


def test_provisional_completes_known_pair_without_changing_calendar_or_confirming_date():
    report,matches,names=data()
    original=deepcopy((report,matches))
    result=build_provisional_simulation(report,matches,names,Model(),runs=100,now="2026-12-04T12:00:00Z")
    assert result["kind"]=="provisional"
    assert len(result["assumed_fixtures"])==1
    assert "date" not in result["assumed_fixtures"][0]
    assert result["assumptions"]
    for team in result["teams"]:
        assert team["expected_wins"]+team["expected_draws"]+team["expected_losses"]==pytest.approx(38)
        assert team["expected_points"]==pytest.approx(3*team["expected_wins"]+team["expected_draws"])
    assert (report,matches)==original


def test_missing_cached_normal_fixture_cannot_be_silently_excluded():
    report,matches,names=data()
    matches[1].update(status="upcoming",home_goals=None,away_goals=None,utc_date="2026-12-08T19:00:00Z")
    with pytest.raises(ValueError,match="cached rates"):
        build_provisional_simulation(report,matches,names,Model(),runs=10,now="2026-12-04T12:00:00Z")


def test_cancelled_pair_with_replacement_does_not_create_an_extra_fixture():
    report,matches,names=data()
    matches.append({**matches[0],"id":99999,"status":"finished","utc_date":"2026-09-01T12:00:00Z","home_goals":2,"away_goals":1})
    with pytest.raises(ValueError,match="not needed"):
        build_provisional_simulation(report,matches,names,Model(),runs=10,now="2026-12-04T12:00:00Z")


def test_duplicate_cancelled_pair_is_rejected():
    report,matches,names=data()
    matches.append({**matches[0],"id":99999})
    with pytest.raises(ValueError,match="unique cancelled"):
        build_provisional_simulation(report,matches,names,Model(),runs=10,now="2026-12-04T12:00:00Z")
