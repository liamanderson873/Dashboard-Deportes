"""Fixed baselines and temporal evaluation; no test-based model selection."""

import numpy as np
import pandas as pd
from scipy.stats import poisson
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, PoissonRegressor, Ridge
from sklearn.metrics import log_loss, mean_absolute_error, mean_squared_error
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from sports_dashboard.nba.models import evaluate

from .evidence import provider_comparison, regression_diagnostics
from .features import SHOT_CATEGORICAL, SHOT_FEATURES, SHOT_NUMERIC, TEAM_FEATURES


def temporal_split(frame, current_season=2026):
    complete = sorted(int(y) for y in frame.season.unique() if y < current_season)
    if len(complete) >= 3:
        train = frame[frame.season < complete[-2]]
        validation = frame[frame.season == complete[-2]]
        test = frame[frame.season == complete[-1]]
        mode = "completed_seasons"
    else:
        # A prototype when detailed historical shots have not been collected yet.
        dates = sorted(frame.date.unique())
        if len(dates) < 10:
            raise ValueError("At least ten distinct kickoff blocks are required")
        va, te = dates[int(len(dates) * .70)], dates[int(len(dates) * .85)]
        train, validation, test = frame[frame.date < va], frame[(frame.date >= va) & (frame.date < te)], frame[frame.date >= te]
        mode = "kickoff_blocks"
    if any(part.empty for part in (train, validation, test)):
        raise ValueError("Empty chronological partition")
    if not train.date.max() < validation.date.min() or not validation.date.max() < test.date.min():
        raise ValueError("Season dates overlap chronological boundaries")
    meta = {"mode": mode, "train": _partition(train), "validation": _partition(validation), "test": _partition(test)}
    return train, validation, test, meta


def _partition(frame):
    return {"rows": len(frame), "matches": int(frame.match_id.nunique()),
            "seasons": sorted(int(y) for y in frame.season.unique()),
            "from": pd.Timestamp(frame.date.min()).isoformat(), "to": pd.Timestamp(frame.date.max()).isoformat()}


def goal_probabilities(home_rate, away_rate):
    """Return away/draw/home probabilities; negligible tail is renormalized."""
    if not 0 < home_rate <= 15 or not 0 < away_rate <= 15:
        raise ValueError("Goal rates must be finite and in (0,15]")
    goals = np.arange(60)
    joint = np.outer(poisson.pmf(goals, home_rate), poisson.pmf(goals, away_rate))
    p = np.array([np.triu(joint, 1).sum(), np.trace(joint), np.tril(joint, -1).sum()])
    return (p / p.sum()).tolist()


def _regressor(kind):
    model = Ridge(alpha=10) if kind == "shots" else PoissonRegressor(alpha=.5, max_iter=500)
    return make_pipeline(SimpleImputer(strategy="median", keep_empty_features=True), StandardScaler(), model)


def regression_metrics(y, p):
    return {"n": len(y), "mae": float(mean_absolute_error(y, p)), "rmse": float(np.sqrt(mean_squared_error(y, p)))}


def outcome_metrics(frame, rates):
    values = frame.assign(rate=np.clip(rates, .05, 8))
    targets, probabilities = [], []
    for _, pair in values.groupby("match_id"):
        if len(pair) != 2 or set(pair.home) != {0, 1}:
            continue
        h, a = pair[pair.home == 1].iloc[0], pair[pair.home == 0].iloc[0]
        targets.append(2 if h.target_goals > a.target_goals else 1 if h.target_goals == a.target_goals else 0)
        probabilities.append(goal_probabilities(h.rate, a.rate))
    if not targets:
        return None
    labels, p = np.asarray(targets), np.asarray(probabilities)
    return {"n": len(labels), "log_loss": float(log_loss(labels, p, labels=[0, 1, 2])),
            "brier_multiclass": float(np.mean(np.sum((p - np.eye(3)[labels]) ** 2, axis=1))),
            "calibration": {name: evaluate((labels == i).astype(int), p[:, i])["calibration"]
                            for i, name in enumerate(["away", "draw", "home"])}}


def train_regression(frame, kind, current_season=2026):
    target = "target_shots" if kind == "shots" else "target_goals"
    frame = frame.dropna(subset=[target]).copy()
    # Missing historical shots cannot become a proxy for season: goals use goal/rest only.
    features = TEAM_FEATURES if kind == "shots" else [f for f in TEAM_FEATURES if "shots" not in f]
    candidates, partitions, seen = {}, {}, set()
    reference_boundaries = None
    for window in (None, 10, 5):
        candidate = frame if window is None else frame[frame.season >= current_season - window]
        signature = (len(candidate), str(candidate.date.min()))
        if signature in seen:
            continue
        seen.add(signature)
        train, validation, test, split = temporal_split(candidate, current_season)
        boundaries = (split["mode"], split["validation"]["from"], split["validation"]["to"], split["test"]["from"], split["test"]["to"])
        if reference_boundaries is None:
            reference_boundaries = boundaries
        elif boundaries != reference_boundaries:
            continue
        first = _regressor(kind).fit(train[features], train[target])
        validation_report = regression_metrics(validation[target], np.maximum(.001, first.predict(validation[features])))
        name = "all" if window is None else f"last_{window}_seasons"
        candidates[name] = {"validation": validation_report, "training_rows": len(train), "split": split}
        partitions[name] = (candidate, train, validation, test, split)
    chosen = min(candidates, key=lambda k: candidates[k]["validation"]["mae"])
    frame, train, validation, test, split = partitions[chosen]
    validation_report = candidates[chosen]["validation"]
    fit = pd.concat([train, validation])
    model = _regressor(kind).fit(fit[features], fit[target])
    predictions = np.maximum(.001, model.predict(test[features]))
    baseline = np.full(len(test), fit[target].mean())
    report = {"method": "Ridge" if kind == "shots" else "PoissonRegressor",
              "features": features, "split": split, "validation": validation_report,
              "test": regression_metrics(test[target], predictions),
              "baseline": regression_metrics(test[target], baseline),
              "selection": "Configuración fija; el test no se usa para seleccionar hiperparámetros.",
              "history_selection": chosen, "history_candidates": candidates,
              "history_selection_rule": "Menor MAE de validación entre todo el historial y últimas diez/cinco temporadas disponibles; sin consultar el test.",
              "evaluation_scope": "Cinco ligas y Segunda disponibles, modelo conjunto; métricas globales.",
              "production_refit_rows": len(frame)}
    report["diagnostics"] = regression_diagnostics(test[target], predictions)
    naive = test.recent_shots.fillna(fit[target].mean()) if kind == "shots" else (test.recent_gf + test.opponent_ga) / 2
    report["recent_form_baseline"] = regression_metrics(test[target], naive)
    report["beats_recent_form_mae"] = report["test"]["mae"] < report["recent_form_baseline"]["mae"]
    if kind == "goals":
        report["test_outcomes"] = outcome_metrics(test, predictions)
        home_mean = fit[fit.home == 1][target].mean()
        away_mean = fit[fit.home == 0][target].mean()
        report["baseline_outcomes"] = outcome_metrics(test, np.where(test.home == 1, home_mean, away_mean))
    production = _regressor(kind).fit(frame[features], frame[target])
    return production, report


def _shot_model(kind):
    transform = ColumnTransformer([
        ("numbers", make_pipeline(SimpleImputer(strategy="median"), StandardScaler()), SHOT_NUMERIC),
        ("categories", OneHotEncoder(handle_unknown="ignore", sparse_output=False), SHOT_CATEGORICAL),
    ])
    estimator = (LogisticRegression(C=.25, max_iter=1000, random_state=42) if kind == "logistic"
                 else HistGradientBoostingClassifier(max_iter=100, max_leaf_nodes=15, min_samples_leaf=50,
                                                     l2_regularization=2, random_state=42))
    return make_pipeline(transform, estimator)


def train_shots(frame, current_season=2026):
    train, validation, test, split = temporal_split(frame, current_season)
    if any(p.target.nunique() != 2 for p in (train, validation, test)):
        raise ValueError("Both shot outcomes required in every chronological partition")
    candidates = {}
    for kind in ("logistic", "boosting"):
        fit = _shot_model(kind).fit(train[SHOT_FEATURES], train.target)
        candidates[kind] = evaluate(validation.target, fit.predict_proba(validation[SHOT_FEATURES])[:, 1])
    selected = min(candidates, key=lambda k: candidates[k]["brier"])
    fit = pd.concat([train, validation])
    test_metrics, test_predictions = {}, {}
    for kind in ("logistic", "boosting"):
        model = _shot_model(kind).fit(fit[SHOT_FEATURES], fit.target)
        test_predictions[kind] = model.predict_proba(test[SHOT_FEATURES])[:, 1]
        test_metrics[kind] = evaluate(test.target, test_predictions[kind])
    report = {"features": SHOT_FEATURES, "split": split, "validation": candidates,
              "test": test_metrics[selected], "test_candidates": test_metrics,
              "baseline": evaluate(test.target, np.full(len(test), fit.target.mean())),
              "selection": selected, "selection_rule": "Menor Brier de validación; test reservado.",
              "evaluation_scope": "Tiros de todas las competiciones disponibles; métricas globales.",
              "production_refit_rows": len(frame)}
    report["provider_comparison"] = provider_comparison(test, test_predictions[selected])
    return _shot_model(selected).fit(frame[SHOT_FEATURES], frame.target), report
