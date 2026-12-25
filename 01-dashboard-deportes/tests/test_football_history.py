import json

import pytest
import requests
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from sports_dashboard.bsd import MAPPING_FILE, main, map_team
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


def test_moved_fixture_left_without_a_score_counts_as_replaced(seeded):
    unplayed = fixture(home_score=None, away_score=None)
    played = fixture(id=702, event_date="2025-11-03T20:00:00+00:00")
    store_fixtures(seeded, "SD", 38, {"id": 1357, "year": 2025, "name": "25/26"}, [unplayed, played])
    mirror_bsd_to_core(seeded, "SD", 2025)
    with seeded.connect() as c:
        assert c.execute(text("SELECT id,status FROM bsd_matches ORDER BY id")).all() == [
            (701, "replaced"), (702, "finished")]
        assert c.execute(text("SELECT id FROM matches WHERE competition='SD'")).scalars().all() == [1000000702]


@pytest.mark.parametrize("other", [{"round_number": 30}, {"stage": "playoff"},
                                   {"home_team_id": 54, "away_team_id": 44}, {"home_score": None, "away_score": None},
                                   {"replaced_by": 701}])
def test_missing_score_alone_does_not_replace_a_fixture(seeded, other):
    store_fixtures(seeded, "SD", 38, {"id": 1357, "year": 2025, "name": "25/26"},
                   [fixture(home_score=None, away_score=None), fixture(id=702, **other)])
    with seeded.connect() as c:
        assert c.execute(text("SELECT status FROM bsd_matches WHERE id=701")).scalar() == "finished"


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


def mirror_pd_2024(engine, *events):
    """Mirror BSD fixtures of teams already mapped to the football-data clubs 1 and 2."""
    with engine.begin() as c:
        c.execute(text("INSERT INTO bsd_teams(id,name) VALUES(44,'A'),(54,'B') ON CONFLICT DO NOTHING"))
        c.execute(text("INSERT INTO bsd_team_map VALUES(1,44),(2,54) ON CONFLICT DO NOTHING"))
    store_fixtures(engine, "PD", 38, {"id": 1357, "year": 2024, "name": "24/25"}, list(events))
    mirror_bsd_to_core(engine, "PD", 2024)
    with engine.connect() as c:
        links = dict(c.execute(text("SELECT id,core_match_id FROM bsd_matches")).all())
        return links, c.execute(text("SELECT count(*) FROM matches")).scalar()


def upcoming(**updates):
    """Matchday 4 of the seed: football-data holds it as match 4 on 2024-09-05."""
    return fixture(**{"status": "notstarted", "home_score": None, "away_score": None,
                      "round_number": 4, "event_date": "2024-09-07T19:00:00Z", **updates})


def test_same_round_on_another_day_reuses_the_core_match(seeded):
    for _ in range(2):
        assert mirror_pd_2024(seeded, upcoming()) == ({701: 4}, 4)
    with seeded.connect() as c:
        assert str(c.execute(text("SELECT utc_date::date FROM matches WHERE id=4")).scalar()) == "2024-09-07"


@pytest.mark.parametrize("other", [
    {"round_number": 9},
    {"round_number": None},
    {"stage": "semifinals"},  # a first leg can share its number with a league matchday
])
def test_another_round_or_a_knockout_leg_keeps_its_own_match(seeded, other):
    assert mirror_pd_2024(seeded, upcoming(**other)) == ({701: 1000000701}, 5)


def test_replay_takes_the_core_match_and_the_postponed_original_keeps_its_own(seeded):
    original = upcoming(status="postponed", event_date="2024-09-05T19:00:00Z")
    replay = upcoming(id=702, event_date="2024-12-01T19:00:00Z")
    for _ in range(2):
        assert mirror_pd_2024(seeded, original, replay) == ({701: 1000000701, 702: 4}, 5)


def test_replay_listed_later_does_not_take_a_match_already_linked(seeded):
    original = upcoming()
    assert mirror_pd_2024(seeded, original) == ({701: 4}, 4)
    replay = upcoming(id=702, event_date="2024-12-01T19:00:00Z")
    assert mirror_pd_2024(seeded, original, replay) == ({701: 4, 702: 1000000702}, 5)


def test_bsd_only_competition_never_merges_two_provider_fixtures(seeded):
    season = {"id": 1357, "year": 2025, "name": "25/26"}
    original = fixture(status="cancelled")
    store_fixtures(seeded, "SD", 38, season, [original])
    mirror_bsd_to_core(seeded, "SD", 2025)
    with seeded.begin() as c:  # seasons mirrored before links were stored
        c.execute(text("UPDATE bsd_matches SET core_match_id=NULL"))
    store_fixtures(seeded, "SD", 38, season, [original, fixture(id=702, event_date="2025-12-01T12:00:00Z")])
    mirror_bsd_to_core(seeded, "SD", 2025)
    with seeded.connect() as c:
        assert c.execute(text("SELECT id,status FROM matches WHERE competition='SD' ORDER BY id")).all() == [
            (1000000701, "CANCELLED"), (1000000702, "FINISHED")]


def pd_2024(engine, *events):
    """Mirror a season that football-data also covers, without mapping any club first."""
    store_fixtures(engine, "PD", 38, {"id": 1357, "year": 2024, "name": "24/25"}, list(events))
    mirror_bsd_to_core(engine, "PD", 2024)


def review(monkeypatch, tmp_path, pairs):
    path = tmp_path / "reviewed.json"
    path.write_text(json.dumps({"PD": pairs}), encoding="utf-8")
    monkeypatch.setattr("sports_dashboard.bsd.MAPPING_FILE", path)
    return path


def clubs_and_links(engine):
    with engine.connect() as c:
        return (c.execute(text("SELECT id FROM teams ORDER BY id")).scalars().all(),
                dict(c.execute(text("SELECT provider_team_id,local_team_id FROM bsd_team_map")).all()),
                dict(c.execute(text("SELECT id,core_match_id FROM bsd_matches")).all()))


def test_club_of_a_past_season_uses_its_reviewed_pair(seeded, monkeypatch, tmp_path):
    review(monkeypatch, tmp_path, {"1": 44, "2": 54})
    pd_2024(seeded, fixture(event_date="2024-08-15T19:00:00Z"))
    assert clubs_and_links(seeded) == ([1, 2, 3], {44: 1, 54: 2}, {701: 1})


def test_reviewed_pair_waits_for_the_football_data_club(seeded, monkeypatch, tmp_path):
    review(monkeypatch, tmp_path, {"1": 44, "999": 54})
    pd_2024(seeded, fixture(event_date="2024-08-15T19:00:00Z"))
    assert clubs_and_links(seeded) == ([1, 2, 3, 1000000054], {44: 1, 54: 1000000054}, {701: 1000000701})


def duplicated_clubs(engine):
    """BSD clubs 44 and 54 are the football-data clubs 1 and 2, mirrored before the review."""
    pd_2024(engine, fixture(event_date="2024-08-15T19:00:00Z"),
            upcoming(id=702, status="cancelled", event_date="2024-09-05T19:00:00Z"),
            upcoming(id=703, event_date="2024-12-01T19:00:00Z"),
            fixture(id=704, stage="playoff", round_number=1, event_date="2025-06-01T19:00:00Z"))
    for code, year, match in [("PD", 1999, 801), ("SD", 2025, 901)]:
        store_fixtures(engine, code, 38, {"id": year, "year": year}, [fixture(id=match, season_id=year)])
        mirror_bsd_to_core(engine, code, year)
    with engine.begin() as c:
        c.execute(text("INSERT INTO match_stats(match_id,home_xg) VALUES(1,1.5)"))


def test_merging_reviewed_clubs_removes_only_their_duplicated_matches(seeded):
    duplicated_clubs(seeded)
    for pair in ("1:44", "2:54"):
        map_team(seeded, pair, merge=True)
    assert clubs_and_links(seeded) == ([1, 2, 3], {44: 1, 54: 2}, {
        701: 1, 702: 1000000702, 703: 4, 704: 1000000704, 801: 1000000801, 901: 1000000901})
    with seeded.connect() as c:
        assert c.execute(text("""SELECT competition,season,id,home_team_id,away_team_id,status,home_goals
            FROM matches ORDER BY competition,season,id""")).all() == [
            ("PD", 1999, 1000000801, 1, 2, "FINISHED", 2),
            ("PD", 2024, 1, 1, 2, "FINISHED", 2),
            ("PD", 2024, 2, 2, 3, "FINISHED", 1),
            ("PD", 2024, 3, 3, 1, "FINISHED", 0),
            ("PD", 2024, 4, 1, 2, "SCHEDULED", None),
            ("PD", 2024, 1000000702, 1, 2, "CANCELLED", None),
            ("PD", 2024, 1000000704, 1, 2, "FINISHED", 2),
            ("SD", 2025, 1000000901, 1, 2, "FINISHED", 2)]
        assert c.execute(text("SELECT home_xg FROM match_stats WHERE match_id=1")).scalar() == 1.5


def test_mapping_a_duplicated_club_changes_nothing_until_the_merge_is_requested(seeded, capsys):
    duplicated_clubs(seeded)
    before = clubs_and_links(seeded)
    map_team(seeded, "1:44")
    assert clubs_and_links(seeded) == before
    assert "--merge-clubs" in capsys.readouterr().out


def test_failed_merge_leaves_both_clubs_as_they_were(seeded):
    duplicated_clubs(seeded)
    with seeded.begin() as c:  # a player still belongs to the club that would disappear
        c.execute(text("INSERT INTO players(id,team_id,name) VALUES(1,1000000044,'P')"))
    before = clubs_and_links(seeded)
    with pytest.raises(IntegrityError):
        map_team(seeded, "1:44", merge=True)
    assert clubs_and_links(seeded) == before


def test_mapping_file_skips_clubs_that_are_not_imported_yet(seeded, monkeypatch, tmp_path, capsys):
    with seeded.begin() as c:
        c.execute(text("INSERT INTO bsd_teams(id,name) VALUES(54,'B')"))
    monkeypatch.setenv("DATABASE_URL", seeded.url.render_as_string(hide_password=False))
    main(["--mapping-file", str(review(monkeypatch, tmp_path, {"1": 44, "2": 54}))])
    assert clubs_and_links(seeded)[1] == {54: 2}
    assert "1:44" in capsys.readouterr().out


def test_reviewed_file_gives_each_bsd_club_to_one_club():
    pairs = [(int(local), provider) for rows in json.loads(MAPPING_FILE.read_text(encoding="utf-8")).values()
             for local, provider in rows.items()]
    assert len(pairs) == len({local for local, _ in pairs}) == len({provider for _, provider in pairs})


def test_result_decided_off_the_pitch_survives_the_mirror(seeded):
    with seeded.begin() as c:  # BSD has no status for it: it lists the abandoned match as cancelled
        c.execute(text("UPDATE matches SET status='AWARDED',home_goals=0,away_goals=3 WHERE id=4"))
    assert mirror_pd_2024(seeded, upcoming(status="cancelled")) == ({701: 4}, 4)
    with seeded.connect() as c:
        assert c.execute(text("SELECT status,home_goals,away_goals FROM matches WHERE id=4")).one() == ("AWARDED", 0, 3)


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
