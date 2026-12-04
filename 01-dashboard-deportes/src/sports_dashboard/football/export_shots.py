"""Export the fitted logistic pipeline for identical, offline web inference.

No refitting: coefficients, median imputation, scaling and one-hot vocabulary
come directly from the trusted local joblib. Unknown categories encode as zero.
"""
import argparse
import hashlib
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.linear_model import LogisticRegression

from .features import SHOT_CATEGORICAL, SHOT_FEATURES, SHOT_NUMERIC, normalize_shots


def export_shot_model(model, destination, *, season, artifact_sha256):
    transform, estimator = model.steps[0][1], model.steps[-1][1]
    if not isinstance(estimator, LogisticRegression) or estimator.classes_.tolist() != [0, 1]:
        raise ValueError("Web export requires the selected binary logistic model; never substitute coefficients")
    numbers = transform.named_transformers_["numbers"]
    categories = transform.named_transformers_["categories"]
    payload = dict(schema=1, method="logistic", season=season,
                   artifact_sha256=artifact_sha256,
                   numeric=SHOT_NUMERIC, categorical=SHOT_CATEGORICAL,
                   medians=numbers.steps[0][1].statistics_.tolist(),
                   means=numbers.steps[1][1].mean_.tolist(),
                   scales=numbers.steps[1][1].scale_.tolist(),
                   categories=[c.tolist() for c in categories.categories_],
                   coefficients=estimator.coef_[0].tolist(),
                   intercept=float(estimator.intercept_[0]))
    destination = Path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(payload, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    # Synthetic inputs scored by sklearn, for cross-runtime regression tests.
    samples = [dict(x=x, y=y, minute=minute, home=home, body=body, situation=sit)
               for x, y, minute, home, body, sit in [
                   (11, 50, 45, True, "right-foot", "penalty"),
                   (89, 50, 45, True, "right-foot", "penalty"),
                   (20, 72, None, False, None, None),
                   (6, 43, 90, False, "head", "corner"),
                   (35, 18, 12, True, "unknown-body", "unknown-situation"),
                   (0, 50, 0, False, "left-foot", "regular"),
                   (50, 100, 120, True, "other", "free-kick"),
               ]]
    frames = []
    for sample in samples:
        frames.append(normalize_shots([dict(id=1, season=season, competition="PD", status="finished",
                                           utc_date="2026-01-01", stats=dict(shotmap=[dict(
                                               pos=dict(x=sample["x"], y=sample["y"]), min=sample["minute"],
                                               home=sample["home"], body=sample["body"], sit=sample["situation"], type="miss")]))]))
    probabilities = model.predict_proba(pd.concat(frames)[SHOT_FEATURES])[:, 1]
    reference = [{**s, "expected": float(p)} for s, p in zip(samples, probabilities, strict=True)]
    destination.with_name("football-xg-reference.json").write_text(json.dumps(reference, indent=2) + "\n", encoding="utf-8")
    return payload


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, default=2026)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[3]
    artifact = root / f"data/external/football-models/shots-{args.season}.joblib"
    export_shot_model(joblib.load(artifact), root / "web/src/lib/football-xg-model.json",
                      season=args.season, artifact_sha256=hashlib.sha256(artifact.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
