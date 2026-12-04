"""Reconstruct historical evaluation fits without modifying production artifacts."""
import argparse
import json

import numpy as np
import pandas as pd
from sqlalchemy import text
from threadpoolctl import threadpool_limits

from sports_dashboard.config import load_database_url
from sports_dashboard.db import get_engine

from .evidence import provider_comparison, regression_diagnostics
from .features import SHOT_FEATURES, build_team_games, normalize_shots
from .models import _regressor, _shot_model, regression_metrics, temporal_split
from .train import DEFAULT_OUTPUT, load_data


def enrich_report(report, games, shots):
    for name, kind, target in [("goals", "goals", "target_goals"), ("remates", "shots", "target_shots")]:
        info = report.get(name)
        if not info:
            continue
        frame = games.dropna(subset=[target])
        chosen = info["history_selection"]
        if chosen.startswith("last_"):
            frame = frame[frame.season >= report["season"] - int(chosen.split("_")[1])]
        train, validation, test, split = temporal_split(frame, report["season"])
        if split != info["split"]:
            raise ValueError("Evaluation rows changed; run a new explicit training evaluation")
        model = _regressor(kind).fit(pd.concat([train, validation])[info["features"]], pd.concat([train, validation])[target])
        predicted = np.maximum(.001, model.predict(test[info["features"]]))
        measured = regression_metrics(test[target], predicted)
        if abs(measured["mae"] - info["test"]["mae"]) > 1e-8:
            raise ValueError("Reconstructed evaluation does not match the recorded test")
        info["diagnostics"] = regression_diagnostics(test[target], predicted)
    info = report.get("shots")
    if info:
        train, validation, test, split = temporal_split(shots, report["season"])
        if split != info["split"]:
            raise ValueError("Shot evaluation rows changed")
        fit = pd.concat([train, validation])
        model = _shot_model(info["selection"]).fit(fit[SHOT_FEATURES], fit.target)
        predicted = model.predict_proba(test[SHOT_FEATURES])[:, 1]
        if abs(float(np.mean((predicted - test.target) ** 2)) - info["test"]["brier"]) > 1e-8:
            raise ValueError("Reconstructed shot evaluation does not match the recorded test")
        info["provider_comparison"] = provider_comparison(test, predicted)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, default=2026)
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    engine = get_engine(load_database_url())
    matches, _ = load_data(engine)
    matches = [r for r in matches if r["season"] <= args.season]
    games, shots = build_team_games(matches), normalize_shots(matches)
    paths = sorted(DEFAULT_OUTPUT.glob(f"*-{args.season}.json"))
    # All competitions share an evaluated model, not independently fitted metrics.
    first = json.loads(paths[0].read_text(encoding="utf-8"))
    with threadpool_limits(limits=2):
        enriched = enrich_report(first, games, shots)
    for path in paths:
        report = json.loads(path.read_text(encoding="utf-8"))
        for name in ("goals", "remates", "shots"):
            report[name] = enriched[name]
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
        if args.publish:
            with engine.begin() as conn:
                conn.execute(text("UPDATE football_model_reports SET report=CAST(:report AS jsonb),updated_at=now() WHERE comp=:comp AND season=:season"),
                             dict(report=json.dumps(report, allow_nan=False), comp=report["competition"], season=args.season))
    print(f"Updated held-out diagnostics for {len(paths)} competition reports; production weights unchanged.")
    engine.dispose()


if __name__ == "__main__":
    main()
