import importlib.util
from pathlib import Path

import psycopg
import pytest
from conftest import TEST_DATABASE_URL
from psycopg import sql

spec = importlib.util.spec_from_file_location(
    "sync_demo", Path(__file__).parents[1] / "scripts/sync_demo.py"
)
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


@pytest.fixture
def pair():
    url = sync.normalized(TEST_DATABASE_URL)
    with psycopg.connect(url, autocommit=True) as admin:
        assert admin.execute("SELECT current_database()").fetchone()[0] == "sports_test"
        for schema in ("sync_source_test", "sync_target_test"):
            admin.execute(
                sql.SQL("DROP SCHEMA IF EXISTS {} CASCADE").format(
                    sql.Identifier(schema)
                )
            )
            admin.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(schema)))
            admin.execute(
                sql.SQL("SET search_path TO {}").format(sql.Identifier(schema))
            )
            for file in ("schema.sql", "nba.sql"):
                admin.execute(
                    (Path(__file__).parents[1] / "sql" / file).read_text(
                        encoding="utf-8"
                    )
                )
        admin.execute("SET search_path TO public")
    yield url
    with psycopg.connect(url, autocommit=True) as admin:
        for schema in ("sync_source_test", "sync_target_test"):
            admin.execute(
                sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(schema))
            )


def run(url, sport="nba", dry_run=False):
    with psycopg.connect(url) as source, psycopg.connect(url) as target:
        return sync.sync_connections(
            source,
            target,
            sport,
            2026,
            source_schema="sync_source_test",
            target_schema="sync_target_test",
            dry_run=dry_run,
        )


def seed_nba(url):
    with psycopg.connect(url) as conn:
        for schema in ("sync_source_test", "sync_target_test"):
            conn.execute(
                sql.SQL(
                    "INSERT INTO {}.nba_games VALUES (2026,'g','2026-11-01',1,2,100,90,'finished'),(2025,'old','2025-01-01',1,2,90,80,'finished')"
                ).format(sql.Identifier(schema))
            )
            conn.execute(
                sql.SQL(
                    "INSERT INTO {}.nba_models VALUES(2026,'game','{{}}','{{}}','2026-11-01')"
                ).format(sql.Identifier(schema))
            )
        conn.execute(
            "UPDATE sync_source_test.nba_games SET home_pts=120 WHERE season=2026"
        )
        conn.execute(
            "INSERT INTO sync_target_test.nba_prediction_history VALUES(2026,'g','keep','2026-10-31','2026-10-31','2026-10-30',0.7,'{}')"
        )
        conn.execute(
            "INSERT INTO sync_source_test.nba_prediction_history VALUES(2026,'g','new','2026-11-01','2026-11-01','2026-10-31',0.8,'{}')"
        )
        conn.execute(
            "INSERT INTO sync_target_test.nba_players VALUES(2026,999,'obsolete',1,NULL,'{}')"
        )


def test_nba_snapshot_is_idempotent_and_keeps_history_and_other_seasons(pair):
    seed_nba(pair)
    run(pair)
    run(pair)
    with psycopg.connect(pair) as c:
        assert (
            c.execute(
                "SELECT home_pts FROM sync_target_test.nba_games WHERE season=2026"
            ).fetchone()[0]
            == 120
        )
        assert (
            c.execute(
                "SELECT count(*) FROM sync_target_test.nba_games WHERE season=2025"
            ).fetchone()[0]
            == 1
        )
        assert (
            c.execute("SELECT count(*) FROM sync_target_test.nba_players").fetchone()[0]
            == 0
        )
        assert (
            c.execute(
                "SELECT count(*) FROM sync_target_test.nba_prediction_history"
            ).fetchone()[0]
            == 2
        )


def test_dry_run_and_stale_source_leave_target_unchanged(pair):
    seed_nba(pair)
    run(pair, dry_run=True)
    with psycopg.connect(pair) as c:
        assert (
            c.execute(
                "SELECT home_pts FROM sync_target_test.nba_games WHERE season=2026"
            ).fetchone()[0]
            == 100
        )
        c.execute("UPDATE sync_target_test.nba_models SET created_at='2026-11-02'")
    with pytest.raises(ValueError, match="más reciente"):
        run(pair)


def test_failure_after_deleting_rows_rolls_back_the_entire_publication(pair):
    seed_nba(pair)
    with psycopg.connect(pair) as c:
        c.execute("ALTER TABLE sync_target_test.nba_teams ADD CHECK(name<>'bad')")
        c.execute("INSERT INTO sync_source_test.nba_teams VALUES(1,'bad','BAD','East')")
    with pytest.raises(psycopg.errors.CheckViolation):
        run(pair)
    with psycopg.connect(pair) as c:
        assert (
            c.execute(
                "SELECT home_pts FROM sync_target_test.nba_games WHERE season=2026"
            ).fetchone()[0]
            == 100
        )
        assert (
            c.execute("SELECT count(*) FROM sync_target_test.nba_players").fetchone()[0]
            == 1
        )


def test_football_dependencies_json_and_other_sport_are_preserved(pair):
    with psycopg.connect(pair) as c:
        c.execute("INSERT INTO sync_source_test.teams VALUES(1,'A'),(2,'B')")
        c.execute(
            "INSERT INTO sync_source_test.matches(id,competition,season,utc_date,status,home_team_id,away_team_id) VALUES(1,'PD',2026,'2026-11-01','FINISHED',1,2)"
        )
        c.execute(
            "INSERT INTO sync_source_test.match_stats(match_id,home_shots) VALUES(1,12)"
        )
        c.execute(
            """INSERT INTO sync_source_test.bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status,stats,imported_at) VALUES(100,'PD',2026,10,20,'2026-11-01','finished','{"shotmap":[{"xg":0.2}]}','2026-11-01')"""
        )
        c.execute(
            """INSERT INTO sync_source_test.bsd_player_matches VALUES(100,1000,10,90,'{"total_pass":20}')"""
        )
        c.execute("INSERT INTO sync_target_test.nba_teams VALUES(88,'Keep','K','East')")
    run(pair, sport="football")
    run(pair, sport="football")
    with psycopg.connect(pair) as c:
        assert (
            c.execute("SELECT home_shots FROM sync_target_test.match_stats").fetchone()[
                0
            ]
            == 12
        )
        assert (
            c.execute(
                "SELECT metrics->>'total_pass' FROM sync_target_test.bsd_player_matches"
            ).fetchone()[0]
            == "20"
        )
        assert (
            c.execute("SELECT count(*) FROM sync_target_test.nba_teams").fetchone()[0]
            == 1
        )


def test_configuration_rejects_same_database_and_disabled_tls(monkeypatch):
    monkeypatch.setattr(sync, "load_dotenv", lambda *_: None)
    monkeypatch.setenv("DATABASE_URL", "postgresql://local@localhost/sports")
    monkeypatch.setenv("DEMO_DATABASE_URL", "postgresql://other@localhost:5432/sports")
    with pytest.raises(ValueError, match="distintas"):
        sync.configuration()
    monkeypatch.setenv(
        "DEMO_DATABASE_URL", "postgresql://owner@demo.neon.tech/demo?sslmode=disable"
    )
    with pytest.raises(ValueError, match="TLS"):
        sync.configuration()


def test_refuses_simultaneous_publication(pair):
    seed_nba(pair)
    with psycopg.connect(pair) as lock:
        lock.execute("SELECT pg_advisory_xact_lock(76420261128)")
        with pytest.raises(ValueError, match="otra sincronización"):
            run(pair)


def test_schema_change_is_rejected_without_mutating_target(pair):
    seed_nba(pair)
    with psycopg.connect(pair) as c:
        c.execute("ALTER TABLE sync_source_test.nba_games ADD COLUMN unshipped text")
    with pytest.raises(ValueError, match="Esquema incompatible"):
        run(pair)
    with psycopg.connect(pair) as c:
        assert (
            c.execute(
                "SELECT home_pts FROM sync_target_test.nba_games WHERE season=2026"
            ).fetchone()[0]
            == 100
        )


def test_missing_model_kind_cannot_erase_newer_public_model(pair):
    seed_nba(pair)
    with psycopg.connect(pair) as c:
        c.execute(
            "INSERT INTO sync_target_test.nba_models VALUES(2026,'shot','{}','{}','2026-10-01')"
        )
    with pytest.raises(ValueError, match="más reciente"):
        run(pair)


def test_football_forecast_ledger_keeps_target_only_records_and_original_probabilities(pair):
    with psycopg.connect(pair) as c:
        c.execute("INSERT INTO sync_source_test.teams(id,name) VALUES(1,'A'),(2,'B')")
        c.execute("INSERT INTO sync_source_test.matches(id,competition,season,utc_date,status,home_team_id,away_team_id) VALUES(1,'PD',2026,'2026-12-10','SCHEDULED',1,2)")
        c.execute("INSERT INTO sync_source_test.bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES(1,'PD',2026,1,2,'2026-12-10','upcoming')")
        template = "INSERT INTO {}.football_prediction_history(comp,season,match_id,model_version,issued_at,data_cutoff,kickoff,home_team_id,away_team_id,home,away,home_rate,away_rate,p_home,p_draw,p_away) VALUES('PD',2026,%s,'v1','2026-12-04','2026-12-03','2026-12-10',1,2,'A','B',1,1,%s,.3,%s)"
        c.execute(template.format('sync_source_test'), (1, .5, .2))
        c.execute(template.format('sync_target_test'), (1, .4, .3))
        c.execute(template.format('sync_target_test'), (2, .4, .3))
    run(pair, sport="football")
    run(pair, sport="football")
    with psycopg.connect(pair) as c:
        assert c.execute("SELECT count(*) FROM sync_target_test.football_prediction_history").fetchone()[0] == 2
        assert c.execute("SELECT p_home FROM sync_target_test.football_prediction_history WHERE match_id=1").fetchone()[0] == .4


def test_football_result_refresh_cannot_overwrite_a_newer_public_calendar(pair):
    with psycopg.connect(pair) as c:
        c.execute("INSERT INTO sync_source_test.bsd_seasons VALUES('PD',2026,1,1,'26/27','2026-12-01')")
        c.execute("INSERT INTO sync_target_test.bsd_seasons VALUES('PD',2026,1,1,'26/27','2026-12-09')")
    with pytest.raises(ValueError, match="calendario más reciente"):
        run(pair, sport="football")
    with psycopg.connect(pair) as c:
        assert c.execute("SELECT imported_at::date::text FROM sync_target_test.bsd_seasons").fetchone()[0] == '2026-12-09'

def test_quota_message_is_actionable_without_credentials():
    error = psycopg.OperationalError("Your account or project has exceeded the quota. password=private")
    message = sync.sync_error(error)
    assert "cuota" in message and "private" not in message and "local" in message


def test_club_paired_again_replaces_its_old_pair(pair):
    with psycopg.connect(pair) as c:
        c.execute("INSERT INTO sync_source_test.teams(id,name) VALUES(1,'A'),(2,'B')")
        c.execute("INSERT INTO sync_source_test.matches(id,competition,season,utc_date,status,home_team_id,away_team_id) VALUES(1,'PD',2026,'2026-12-10','SCHEDULED',1,2)")
        c.execute("INSERT INTO sync_source_test.bsd_matches(id,competition,season,home_team_id,away_team_id,utc_date,status) VALUES(1,'PD',2026,43,44,'2026-12-10','upcoming')")
        c.execute("INSERT INTO sync_source_test.bsd_team_map VALUES(1,43)")
        c.execute("INSERT INTO sync_target_test.bsd_team_map VALUES(1000000043,43)")
    run(pair, sport="football")
    with psycopg.connect(pair) as c:
        assert c.execute("SELECT * FROM sync_target_test.bsd_team_map").fetchall() == [(1, 43)]


def test_football_schema_adds_the_statistics_source_to_an_older_target(monkeypatch):
    executed = []

    class Target:
        def execute(self, query):
            executed.append(query.as_string(None))

    monkeypatch.setattr(sync, "columns", lambda conn, schema, name: [("source", "text")] if name == "match_stats" else [])
    sync.prepare_football_schema(None, Target())
    assert executed == [
        """ALTER TABLE "public"."match_stats" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'csv'"""]
