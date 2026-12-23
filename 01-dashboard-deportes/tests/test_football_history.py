import pytest
import requests
from sqlalchemy import text

from sports_dashboard.football_history import (
    collect_details,
    discover_seasons,
    mirror_bsd_to_core,
    store_fixtures,
)


class Client:
    def __init__(self):
        self.calls = []

    def get(self, path):
        self.calls.append((path, None))
        return {"seasons": [
            {"id": 17, "year": 2026, "name": "26/27"},
            {"id": 8, "year": 1965, "name": "65/66"},
        ]}


def test_discover_has_no_ten_season_cutoff():
    c = Client()
    assert [s["year"] for s in discover_seasons(c, 38)] == [2026, 1965]
    assert c.calls[0][0] == "leagues/38/seasons/"


def fixture(**updates):
    return {"id": 701, "league_id": 38, "season_id": 1357,
            "home_team_id": 44, "away_team_id": 54, "home_team": "Old A", "away_team": "Old B",
            "event_date": "2025-11-01T12:00:00+00:00", "status": "finished",
            "home_score": 2, "away_score": 1, "round_number": 12, "stage": "regular-season", **updates}


def test_fixtures_preserve_stages_and_mirror_idempotently(seeded):
    season = {"id": 1357, "year": 2025, "name": "25/26"}
    rows = [fixture(), fixture(id=702, stage="playoff", round_number=1)]
    for _ in range(2):
        store_fixtures(seeded, "SD", 38, season, rows)
        mirror_bsd_to_core(seeded, "SD", 2025)
    with seeded.connect() as c:
        assert c.execute(text("SELECT count(*) FROM bsd_matches WHERE competition='SD'")).scalar() == 2
        assert c.execute(text("SELECT count(*) FROM matches WHERE competition='SD'")).scalar() == 2
        assert c.execute(text("SELECT stage FROM matches WHERE id=1000000702")).scalar() == "playoff"
        assert c.execute(text("SELECT home_team_id FROM matches WHERE id=1000000701")).scalar() == 1000000044
        assert c.execute(text("SELECT provider_team_id FROM bsd_team_map WHERE local_team_id=1000000044")).scalar() == 44


def test_existing_core_match_and_names_not_duplicated(seeded):
    with seeded.begin() as c:
        c.execute(text("INSERT INTO bsd_teams(id,name) VALUES(44,'New A'),(54,'New B')"))
        c.execute(text("INSERT INTO bsd_team_map VALUES(1,44),(2,54)"))
    event = fixture(event_date="2024-08-15T19:00:00Z")
    store_fixtures(seeded, "PD", 38, {"id": 1357, "year": 2024, "name": "24/25"}, [event])
    mirror_bsd_to_core(seeded, "PD", 2024)
    with seeded.connect() as c:
        assert c.execute(text("SELECT count(*) FROM matches")).scalar() == 4
        assert c.execute(text("SELECT name FROM bsd_teams WHERE id=44")).scalar() == "New A"
        assert c.execute(text("SELECT home_goals FROM matches WHERE id=1")).scalar() == 2


def test_invalid_season_identity_does_not_write(seeded):
    with pytest.raises(ValueError, match="identidad"):
        store_fixtures(seeded, "SD", 38, {"id": 1357, "year": 2025}, [fixture(season_id=99)])
    with seeded.connect() as c:
        assert c.execute(text("SELECT count(*) FROM bsd_matches")).scalar() == 0


def test_replaced_fixture_is_not_counted(seeded):
    season = {"id": 1357, "year": 2025, "name": "25/26"}
    store_fixtures(seeded, "SD", 38, season, [fixture()])
    mirror_bsd_to_core(seeded, "SD", 2025)
    store_fixtures(seeded, "SD", 38, season, [fixture(replaced_by=999)])
    mirror_bsd_to_core(seeded, "SD", 2025)
    with seeded.connect() as c:
        assert c.execute(text("SELECT status FROM matches WHERE id=1000000701")).scalar() == "REPLACED"
        assert c.execute(text("SELECT home_goals FROM matches WHERE id=1000000701")).scalar() is None


def test_existing_provider_match_keeps_identity_after_rescheduling(seeded):
    with seeded.begin() as c:
        c.execute(text("INSERT INTO bsd_teams(id,name) VALUES(44,'A'),(54,'B')"))
        c.execute(text("INSERT INTO bsd_team_map VALUES(1,44),(2,54)"))
    season = {"id": 1357, "year": 2024, "name": "24/25"}
    store_fixtures(seeded, "PD", 38, season, [fixture(event_date="2024-08-15T19:00:00Z")])
    mirror_bsd_to_core(seeded, "PD", 2024)
    store_fixtures(seeded, "PD", 38, season, [fixture(event_date="2024-08-16T19:00:00Z")])
    mirror_bsd_to_core(seeded, "PD", 2024)
    with seeded.connect() as c:
        assert c.execute(text("SELECT count(*) FROM matches")).scalar() == 4
        assert str(c.execute(text("SELECT utc_date::date FROM matches WHERE id=1")).scalar()) == "2024-08-16"


def test_empty_historical_detail_is_recorded_and_not_retried_forever(seeded, monkeypatch):
    from sports_dashboard.bsd import BsdError

    store_fixtures(seeded, "SD", 38, {"id": 1357, "year": 2025}, [fixture()])
    calls = []

    def empty(*args):
        calls.append(args[2]["id"])
        raise BsdError("No hay estadísticas individuales")

    monkeypatch.setattr("sports_dashboard.football_history.import_details", empty)
    client = type("Client", (), {"used": 4})()
    assert collect_details(seeded, client, ["SD"], limit=1, workers=1)["partial"] == 1
    assert collect_details(seeded, client, ["SD"], limit=1, workers=1)["selected"] == 0
    assert calls == [701]


class UnavailableSession:
    """The provider is down: a dropped connection or an HTTP 5xx on every attempt."""

    def __init__(self, failure):
        self.failure = failure

    def get(self, *_args, **_kwargs):
        if isinstance(self.failure, Exception):
            raise self.failure
        response = requests.Response()
        response.status_code = self.failure
        return response


@pytest.mark.parametrize("failure", [requests.ConnectionError(), 503])
def test_provider_outage_is_not_recorded_so_the_match_is_retried(seeded, failure):
    from sports_dashboard.bsd import BsdClient

    store_fixtures(seeded, "SD", 38, {"id": 1357, "year": 2025}, [fixture()])
    client = BsdClient("test", session=UnavailableSession(failure), sleep=lambda _: None)
    first = collect_details(seeded, client, ["SD"], limit=1, workers=1)
    assert (first["complete"], first["partial"], first["failed"]) == (0, 0, 1)
    assert collect_details(seeded, client, ["SD"], limit=1, workers=1)["selected"] == 1
    with seeded.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM football_detail_attempts")).scalar() == 0


def test_detail_selection_balances_recent_completed_seasons(seeded, monkeypatch):
    for year in [2026, 2025, 2024]:
        sid = 2000 + year
        for code, league in [("SD", 38), ("PD", 3)]:
            events = [fixture(id=year * 100 + i + league, league_id=league, season_id=sid,
                              event_date=f"{year}-09-{i + 1:02d}T12:00:00Z") for i in range(3)]
            store_fixtures(seeded, code, league, {"id": sid, "year": year}, events)
    calls = []
    monkeypatch.setattr("sports_dashboard.football_history.import_details", lambda *a: calls.append((a[3], a[4])))
    result = collect_details(seeded, type("Client", (), {"used": 0})(), ["SD", "PD"], limit=10, workers=1)
    assert result["complete"] == 10
    assert calls[:6].count(("SD", 2026)) == calls[:6].count(("PD", 2026)) == 3
    assert set(calls[6:]) == {("SD", 2025), ("PD", 2025), ("SD", 2024), ("PD", 2024)}
