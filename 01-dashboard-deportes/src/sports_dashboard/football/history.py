"""Append-only pre-kickoff football predictions; never backdate an emission."""
import argparse
import json
from datetime import UTC, datetime
from hashlib import sha256

import pandas as pd
from sqlalchemy import text

from sports_dashboard.config import load_database_url
from sports_dashboard.db import get_engine

from .train import DEFAULT_OUTPUT, ROOT


def record_forecasts(connection, report, now=None):
    now = pd.Timestamp(now if now is not None else datetime.now(UTC))
    cutoff = pd.Timestamp(report["created"])
    if now.tzinfo is None or cutoff.tzinfo is None or cutoff > now:
        raise ValueError("An emission requires a timezone and a non-future snapshot cutoff")
    if not report.get("dataset_sha256"):
        raise ValueError("A versioned dataset is required")
    version = sha256(json.dumps({"data": report["dataset_sha256"], "code": report.get("code_sha256"),
                                "model": report.get("goals", {}).get("history_selection")}, sort_keys=True).encode()).hexdigest()
    count = 0
    for f in report["fixtures"]:
        kickoff = pd.Timestamp(f["date"])
        if kickoff.tzinfo is None or kickoff <= now:
            continue
        # A stale snapshot cannot emit a forecast for an already resolved or moved fixture.
        current = connection.execute(text("SELECT status,utc_date,home_team_id,away_team_id FROM bsd_matches WHERE id=:id AND competition=:comp AND season=:season"),
                                     dict(id=f["match_id"], comp=report["competition"], season=report["season"])).mappings().first()
        if not current or current["status"] not in {"upcoming", "notstarted", "postponed"} or pd.Timestamp(current["utc_date"]) != kickoff:
            continue
        if (current["home_team_id"], current["away_team_id"]) != (f["home_team_id"], f["away_team_id"]):
            continue
        count += connection.execute(text("""INSERT INTO football_prediction_history
            (comp,season,match_id,model_version,issued_at,data_cutoff,kickoff,home_team_id,away_team_id,home,away,home_rate,away_rate,p_home,p_draw,p_away)
            VALUES(:comp,:season,:id,:version,:issued,:cutoff,:kickoff,:hid,:aid,:home,:away,:hr,:ar,:ph,:pd,:pa)
            ON CONFLICT DO NOTHING"""),
            dict(comp=report["competition"], season=report["season"], id=f["match_id"], version=version,
                 issued=now.to_pydatetime(), cutoff=cutoff.to_pydatetime(), kickoff=kickoff.to_pydatetime(),
                 hid=f["home_team_id"], aid=f["away_team_id"], home=f["home"], away=f["away"],
                 hr=f["home_rate"], ar=f["away_rate"], ph=f["probabilities"]["home"],
                 pd=f["probabilities"]["draw"], pa=f["probabilities"]["away"])).rowcount
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, default=2026)
    args = parser.parse_args()
    engine = get_engine(load_database_url())
    with engine.begin() as conn:
        conn.exec_driver_sql((ROOT / "sql/football_predictions.sql").read_text(encoding="utf-8"))
        count = sum(record_forecasts(conn, json.loads(path.read_text(encoding="utf-8")))
                    for path in sorted(DEFAULT_OUTPUT.glob(f"*-{args.season}.json")))
    engine.dispose()
    print(f"Registered {count} new pre-kickoff forecasts; prior emissions unchanged.")


if __name__ == "__main__":
    main()
