"""Explicit pending-match scenarios, without changing the source calendar."""

import argparse
import json
from collections import defaultdict, deque
from copy import deepcopy
from hashlib import sha256
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sqlalchemy import text
from threadpoolctl import threadpool_limits

from sports_dashboard.config import load_database_url
from sports_dashboard.db import get_engine

from .features import matchup_features, regular_match
from .simulation import simulate_league

VOID_STATUSES = {"cancelled", "canceled", "replaced"}


def build_provisional_simulation(report, matches, names, model, runs=10000, now=None):
    """Restore only identifiable cancelled home/away pairs as explicit assumptions.

    Existing forecast rates are reused. The missing fixture's date and rest days
    are not confirmed; rest is passed as NaN to the already fitted imputer.
    """
    from .train import _initial_table, _schedule_problem

    now = pd.Timestamp.now(tz="UTC") if now is None else pd.Timestamp(now)
    if now.tzinfo is None:
        raise ValueError("Scenario timestamp must include a timezone")
    selected = [r for r in matches if r["competition"] == report["competition"]
                and r["season"] == report["season"] and regular_match(r)]
    if _schedule_problem(selected, names, report["competition"], report["season"]) is None:
        raise ValueError("A provisional scenario is not needed for a complete calendar")
    eligible = [r for r in selected if r["status"] not in VOID_STATUSES]
    existing_pairs = {(int(r["home_team_id"]), int(r["away_team_id"])) for r in eligible}
    candidates = [r for r in selected if r["status"] in {"cancelled", "canceled"}
                  and (int(r["home_team_id"]), int(r["away_team_id"])) not in existing_pairs]
    pairs = [(int(r["home_team_id"]), int(r["away_team_id"])) for r in candidates]
    if not candidates or len(pairs) != len(set(pairs)):
        raise ValueError("No unique cancelled fixture can safely complete the calendar")
    assumed_calendar = [*eligible, *[{**r, "status": "upcoming"} for r in candidates]]
    if _schedule_problem(assumed_calendar, names, report["competition"], report["season"]) is not None:
        raise ValueError("Identifiable cancelled fixtures do not complete the calendar")

    table = _initial_table(eligible, names)
    if any(h not in table or a not in table for h, a in pairs):
        raise ValueError("Assumed fixture teams are absent from the actual league")
    cached = {int(f["match_id"]): f for f in report.get("fixtures", [])}
    if len(cached) != len(report.get("fixtures", [])):
        raise ValueError("Duplicate cached forecasts")
    normal_pending = []
    for row in eligible:
        if row["status"] == "finished" and row["home_goals"] is not None and row["away_goals"] is not None:
            if pd.Timestamp(row["utc_date"]) >= now:
                raise ValueError("A finished match is dated in the future")
            continue
        forecast = cached.get(int(row["id"]))
        if (row["status"] not in {"upcoming", "notstarted", "postponed"}
                or pd.Timestamp(row["utc_date"]) < now or forecast is None
                or int(forecast["home_team_id"]) != int(row["home_team_id"])
                or int(forecast["away_team_id"]) != int(row["away_team_id"])):
            raise ValueError("Actual pending fixtures are not fully covered by current cached rates")
        normal_pending.append(forecast)

    histories = defaultdict(lambda: deque(maxlen=10))
    for row in sorted(matches, key=lambda r: (pd.Timestamp(r["utc_date"]), int(r["id"]))):
        if (row["competition"] != report["competition"] or row["status"] != "finished"
                or not regular_match(row) or pd.Timestamp(row["utc_date"]) >= now
                or row["home_goals"] is None or row["away_goals"] is None):
            continue
        for side, other in [("home", "away"), ("away", "home")]:
            stats = ((row.get("stats") or {}).get("stats") or {}).get(side) or {}
            histories[int(row[f"{side}_team_id"])].append(dict(date=row["utc_date"],
                gf=row[f"{side}_goals"], ga=row[f"{other}_goals"], shots=stats.get("total_shots")))
    assumed = []
    for row in candidates:
        home, away = int(row["home_team_id"]), int(row["away_team_id"])
        features = pd.DataFrame([matchup_features(histories[home], histories[away], 1, now),
                                 matchup_features(histories[away], histories[home], 0, now)])
        features["rest_days"] = np.nan
        features["opponent_rest_days"] = np.nan
        rates = np.asarray(model.predict(features[report["goals"]["features"]]), dtype=float)
        if rates.shape != (2,) or not np.isfinite(rates).all() or np.any(rates <= 0):
            raise ValueError("Goal model returned invalid provisional rates")
        rates = np.clip(rates, .05, 8)
        assumed.append(dict(match_id=int(row["id"]), home_team_id=home, away_team_id=away,
                            home=names.get(home, str(home)), away=names.get(away, str(away)),
                            home_rate=float(rates[0]), away_rate=float(rates[1])))

    simulation = simulate_league(list(table.values()), [*normal_pending, *assumed], runs=runs,
                                 competition=report["competition"], seed=42)
    simulation.update(kind="provisional", simulated_at=now.isoformat(),
        model_report_created=report.get("created"), assumed_fixtures=assumed,
        assumptions=[
            "Escenario provisional: se supone que los encuentros cancelados indicados se disputarán como partidos pendientes.",
            "No se confirma una nueva fecha. El descanso desconocido se sustituye por el valor típico aprendido durante el entrenamiento.",
            "El calendario real y sus estados no se han modificado; el resto de los partidos mantiene las tasas guardadas.",
        ])
    return simulation


def publish_provisional(engine, model_path, competition="PD", season=2026, runs=10000, publish=False, output=None):
    """Load a trusted local artifact and add only a derived scenario to one report."""
    from .train import DEFAULT_OUTPUT, load_data

    model_path = Path(model_path)
    before_hash = sha256(model_path.read_bytes()).hexdigest()
    with engine.connect() as conn:
        report = conn.execute(text("SELECT report FROM football_model_reports WHERE comp=:comp AND season=:season"),
                              {"comp": competition, "season": season}).scalar_one()
    original = deepcopy(report)
    matches, names = load_data(engine)
    model = joblib.load(model_path)
    simulation = build_provisional_simulation(report, matches, names, model, runs=runs)
    report = {**report, "provisional_simulation": simulation}
    if {k: v for k, v in report.items() if k != "provisional_simulation"} != {k: v for k, v in original.items() if k != "provisional_simulation"}:
        raise AssertionError("Provisional refresh changed the confirmed report")
    if before_hash != sha256(model_path.read_bytes()).hexdigest():
        raise AssertionError("Provisional refresh changed the fitted model")
    if publish:
        with engine.begin() as conn:
            conn.execute(text("UPDATE football_model_reports SET report=CAST(:report AS jsonb),updated_at=now() WHERE comp=:comp AND season=:season"),
                         {"comp": competition, "season": season, "report": json.dumps(report, allow_nan=False)})
    destination = Path(output) if output is not None else DEFAULT_OUTPUT
    destination.mkdir(parents=True, exist_ok=True)
    (destination / f"{competition}-{season}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    return report


def main(argv=None):
    from .train import DEFAULT_OUTPUT

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--competition", default="PD")
    parser.add_argument("--season", type=int, default=2026)
    parser.add_argument("--runs", type=int, default=10000)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args(argv)
    if not 100 <= args.runs <= 100000:
        parser.error("--runs must be between 100 and 100000")
    engine = get_engine(load_database_url())
    try:
        with threadpool_limits(limits=2):
            report = publish_provisional(engine, DEFAULT_OUTPUT / f"goals-{args.season}.joblib",
                                         args.competition, args.season, args.runs, args.publish)
        simulation = report["provisional_simulation"]
        print(f"{args.competition}: {len(simulation['teams'])} teams, {len(simulation['assumed_fixtures'])} assumed pending fixture(s); calendar unchanged.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
