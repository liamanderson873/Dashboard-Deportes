"""Aggregate held-out predictions; never score a production refit on its training rows."""

import numpy as np

from sports_dashboard.nba.models import evaluate


def regression_diagnostics(actual, predicted):
    actual, predicted = np.asarray(actual, dtype=float), np.asarray(predicted, dtype=float)
    if len(actual) != len(predicted) or not len(actual):
        raise ValueError("Paired non-empty regression observations required")
    order = np.argsort(predicted)
    groups = [part for part in np.array_split(order, min(8, len(order))) if len(part)]
    return {"n": len(actual), "bins": [dict(n=len(g), predicted=float(predicted[g].mean()),
             observed=float(actual[g].mean()), mae=float(np.abs(actual[g] - predicted[g]).mean())) for g in groups]}


def provider_comparison(frame, predictions):
    """Both methods use exactly the same valid held-out shots in each subgroup."""
    if len(frame) != len(predictions):
        raise ValueError("Prediction rows must align with the held-out frame")
    if "provider_xg" not in frame:
        return None
    predictions = np.asarray(predictions, dtype=float)
    provider = frame.provider_xg.to_numpy(dtype=float)
    valid = np.isfinite(provider) & (provider >= 0) & (provider <= 1) & np.isfinite(predictions)
    paired = frame.loc[valid].copy()
    if paired.empty:
        return {"total": len(frame), "paired": 0, "groups": []}
    paired["own"] = predictions[valid]
    paired["distance_group"] = np.select([paired.distance < 10, paired.distance < 20], ["0–10 m", "10–20 m"], default="20 m o más")
    degrees = np.degrees(paired.angle)
    paired["angle_group"] = np.select([degrees < 20, degrees < 40], ["0–20°", "20–40°"], default="40° o más")

    def summary(part):
        own, other, y = part.own.to_numpy(), part.provider_xg.to_numpy(), part.target.to_numpy()
        return dict(n=len(part), own=evaluate(y, own), provider=evaluate(y, other),
                    mean_own=float(own.mean()), mean_provider=float(other.mean()),
                    observed=float(y.mean()), difference=float(np.abs(own - other).mean()))

    groups = []
    for dimension, column in [("distance", "distance_group"), ("angle", "angle_group"), ("situation", "situation")]:
        for label, part in paired.groupby(column):
            groups.append(dict(dimension=dimension, label=str(label), **summary(part)))
    return dict(total=len(frame), paired=len(paired), overall=summary(paired), groups=groups,
                scope="Prueba reservada emparejada. Entrenamiento del proveedor desconocido; no demuestra independencia ni causalidad.")
