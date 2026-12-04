"""Point-in-time features from licensed BSD records, never CSV match_stats."""

from collections import defaultdict, deque
from itertools import groupby
from math import atan2, hypot, isfinite

import pandas as pd

TEAM_FEATURES = ["home", "recent_gf", "recent_ga", "opponent_gf", "opponent_ga",
                 "recent_shots", "opponent_shots", "rest_days", "opponent_rest_days"]
SHOT_NUMERIC = ["distance", "angle", "lateral", "minute", "home"]
SHOT_CATEGORICAL = ["body", "situation"]
SHOT_FEATURES = SHOT_NUMERIC + SHOT_CATEGORICAL
COORDINATE_WARNING = (
    "Distancia aproximada a la portería más cercana en un campo de 105×68 m. "
    "No se ha confirmado la dirección de ataque ni el tamaño real del campo; "
    "los tiros desde campo propio pueden quedar mal representados. Modelo experimental."
)


def finite(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value) if isfinite(value) else None


def regular_match(row):
    stage = row.get("stage")
    return stage in (None, "", "regular-season", "league-phase", "regular")


def _stat(row, side, metric):
    raw = row.get("stats") or {}
    group = raw.get("stats", {}).get(side, {})
    value = finite(group.get(metric))
    return value if value is not None and value >= 0 else None


def build_team_games(matches, minimum_prior=3):
    """Update history after each kickoff block, so peers cannot leak outcomes."""
    histories = defaultdict(lambda: deque(maxlen=10))
    rows = []
    valid = [r for r in matches if r.get("status") == "finished" and regular_match(r)
             and finite(r.get("home_goals")) is not None and finite(r.get("away_goals")) is not None]
    valid.sort(key=lambda r: (pd.Timestamp(r["utc_date"]), int(r["id"])))
    for date, block in groupby(valid, key=lambda r: pd.Timestamp(r["utc_date"])):
        pending = []
        for r in block:
            for side, opponent, home in [("home", "away", 1), ("away", "home", 0)]:
                tid, oid = int(r[f"{side}_team_id"]), int(r[f"{opponent}_team_id"])
                own = histories[(r["competition"], tid)]
                opp = histories[(r["competition"], oid)]
                features = matchup_features(own, opp, home, date)
                if len(own) >= minimum_prior and len(opp) >= minimum_prior:
                    rows.append(dict(match_id=int(r["id"]), date=date, season=int(r["season"]),
                                     competition=r["competition"], team_id=tid, opponent_id=oid,
                                     target_goals=float(r[f"{side}_goals"]),
                                     target_shots=_stat(r, side, "total_shots"), **features))
                pending.append(((r["competition"], tid), dict(date=date,
                                gf=float(r[f"{side}_goals"]), ga=float(r[f"{opponent}_goals"]),
                                shots=_stat(r, side, "total_shots"))))
        for key, values in pending:
            histories[key].append(values)
    return pd.DataFrame(rows)


def matchup_features(own, opponent, home, date):
    """Only prior rows belong in either history; callable for future fixtures."""
    date = pd.Timestamp(date)

    def mean(history, key, fallback):
        values = [r[key] for r in history if r.get(key) is not None]
        return sum(values) / len(values) if values else fallback

    def rest(history):
        return min(30, max(0, (date - pd.Timestamp(history[-1]["date"])).total_seconds() / 86400)) if history else 7

    return dict(home=home, recent_gf=mean(own, "gf", 1.3), recent_ga=mean(own, "ga", 1.3),
                opponent_gf=mean(opponent, "gf", 1.3), opponent_ga=mean(opponent, "ga", 1.3),
                recent_shots=mean(own, "shots", None), opponent_shots=mean(opponent, "shots", None),
                rest_days=rest(own), opponent_rest_days=rest(opponent))


def normalize_shots(matches):
    """Coarse nearest-goal geometry, explicitly not verified attacking direction."""
    rows = []
    for match in matches:
        if match.get("status") != "finished" or not regular_match(match):
            continue
        for shot in (match.get("stats") or {}).get("shotmap", []):
            if not isinstance(shot, dict):
                continue
            if shot.get("sit") in {"shootout", "own-goal"} or shot.get("gtype") == "own":
                continue
            outcome = shot.get("type")
            if outcome not in {"goal", "save", "miss", "block", "post"}:
                continue
            pos = shot.get("pos") or {}
            x, y = finite(pos.get("x")), finite(pos.get("y"))
            if x is None or y is None or not 0 <= x <= 100 or not 0 <= y <= 100:
                continue
            if not isinstance(shot.get("home"), bool):
                continue
            longitudinal, lateral = min(x, 100 - x) * 1.05, abs(y - 50) * 0.68
            distance = hypot(longitudinal, lateral)
            angle = atan2(7.32 * longitudinal, longitudinal**2 + lateral**2 - (7.32 / 2)**2)
            minute = finite(shot.get("min"))
            rows.append(dict(match_id=int(match["id"]), date=pd.Timestamp(match["utc_date"]),
                             season=int(match["season"]), competition=match["competition"],
                             target=int(outcome == "goal"), distance=distance, angle=angle,
                             provider_xg=(finite(shot.get("xg")) if finite(shot.get("xg")) is not None
                                          and 0 <= finite(shot.get("xg")) <= 1 else None),
                             lateral=lateral, minute=minute if minute is not None and minute >= 0 else None,
                             home=int(bool(shot.get("home"))), body=str(shot.get("body") or "unknown"),
                             situation=str(shot.get("sit") or "unknown")))
    return pd.DataFrame(rows)
