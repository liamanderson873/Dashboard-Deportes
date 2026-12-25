"""Offline football experiments and measured snapshots for the web dashboard."""

import argparse
import json
import os
from collections import defaultdict, deque
from datetime import UTC, datetime
from hashlib import sha256
from importlib.metadata import version
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "2")

import joblib
import numpy as np
import pandas as pd
from sqlalchemy import text
from threadpoolctl import threadpool_limits

from sports_dashboard.config import load_database_url
from sports_dashboard.db import get_engine

from .features import (
    COORDINATE_WARNING,
    build_team_games,
    matchup_features,
    normalize_shots,
    regular_match,
)
from .models import goal_probabilities, train_regression, train_shots
from .simulation import simulate_league

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OUTPUT = ROOT / "data" / "external" / "football-models"


def load_data(engine):
    with engine.connect() as conn:
        # to_jsonb makes optional stage compatible with the earlier schema.
        rows = [dict(r) for r in conn.execute(text("""
            SELECT id,competition,season,home_team_id,away_team_id,utc_date,status,
                   home_goals,away_goals,to_jsonb(m)->>'stage' AS stage,
                   jsonb_build_object('stats',stats->'stats','shotmap',COALESCE(stats->'shotmap','[]'::jsonb)) AS stats
            FROM bsd_matches m WHERE status IN ('finished','upcoming','notstarted','postponed','unresolved','live','cancelled','canceled')
            ORDER BY utc_date,id
        """)).mappings()]
        names = {int(r.id): r.name for r in conn.execute(text("SELECT id,name FROM bsd_teams"))}
    for row in rows:
        if row["status"] == "notstarted":
            row["status"] = "upcoming"
        # Some responses explicitly have null at these paths.
        row["stats"]["stats"] = row["stats"]["stats"] or {}
        row["stats"]["shotmap"] = row["stats"]["shotmap"] or []
    return rows, names



def _initial_table(matches, names):
    """Regular-season table reconstructed from actual finished match records."""
    selected = [r for r in matches if regular_match(r) and r["status"] not in {"cancelled", "canceled", "replaced"}]
    table = {int(r[f"{side}_team_id"]): dict(team_id=int(r[f"{side}_team_id"]),
             name=names.get(int(r[f"{side}_team_id"]), str(r[f"{side}_team_id"])),
             points=0, gf=0, ga=0, wins=0, draws=0, losses=0)
             for r in selected for side in ("home", "away")}
    for match in selected:
        if match["status"] != "finished" or match["home_goals"] is None or match["away_goals"] is None:
            continue
        for side, other in [("home", "away"), ("away", "home")]:
            own, opp = match[f"{side}_goals"], match[f"{other}_goals"]
            row = table[int(match[f"{side}_team_id"])]
            row["wins"] += own > opp
            row["draws"] += own == opp
            row["losses"] += own < opp
            row["points"] += 3 if own > opp else 1 if own == opp else 0
            row["gf"] += own
            row["ga"] += opp
    return table



def _schedule_problem(matches, names, competition, season):
    """Current full-sized leagues require one home/away game against each club."""
    expected_sizes = {"PD": 20, "PL": 20, "SA": 20, "BL1": 18, "FL1": 18, "SD": 22}
    if season != 2026 or competition not in expected_sizes:
        return None
    eligible = [r for r in matches if regular_match(r)
                and r["status"] not in {"cancelled", "canceled", "replaced"}]
    ids = {int(r[f"{side}_team_id"]) for r in eligible for side in ("home", "away")}
    # Small synthetic experiments do not claim to represent the full competition.
    if len(ids) < 10:
        return None
    size = expected_sizes[competition]
    if len(ids) != size:
        return f"El calendario importado contiene {len(ids)} equipos; se necesitan {size} para proyectar esta liga completa."
    expected = 2 * (size - 1)
    counts = {tid: 0 for tid in ids}
    pairs = defaultdict(int)
    for match in eligible:
        home, away = int(match["home_team_id"]), int(match["away_team_id"])
        counts[home] += 1
        counts[away] += 1
        pairs[(home, away)] += 1
    bad = [f"{names.get(tid, str(tid))} ({played})" for tid, played in sorted(counts.items()) if played != expected]
    if not bad and len(pairs) == size * (size - 1) and all(n == 1 for n in pairs.values()):
        return None
    reason = f"El calendario importado no permite proyectar {expected} partidos por equipo"
    reason += ": " + ", ".join(bad) + "." if bad else ": faltan emparejamientos o hay partidos duplicados."
    void = [r for r in matches if r["status"] in {"cancelled", "canceled"}
            and regular_match(r) and (int(r["home_team_id"]), int(r["away_team_id"])) not in pairs]
    if void:
        items = [f"{names.get(int(r['home_team_id']), str(r['home_team_id']))}–{names.get(int(r['away_team_id']), str(r['away_team_id']))}" for r in void[:5]]
        reason += " Partidos cancelados sin sustituto en el calendario importado: " + ", ".join(items) + "."
    return reason


def resimulate_report(report, matches, names, runs=None, now=None):
    """Refresh derived balances using cached rates, without fitting any model.

    Forecasts and model metadata remain untouched. If cached rates do not cover
    every remaining regular-season fixture, withhold the simulation rather than
    assume missing matches contribute zero points.
    """
    now = pd.Timestamp(now) if now is not None else pd.Timestamp.now(tz="UTC")
    if now.tzinfo is None:
        raise ValueError("Simulation refresh timestamp must include a timezone")
    selected = [r for r in matches if r["competition"] == report["competition"]
                and r["season"] == report["season"] and regular_match(r)]
    table = _initial_table(selected, names)
    calendar_problem = _schedule_problem(selected, names, report["competition"], report["season"])
    remaining = [r for r in selected if r["status"] not in {"cancelled", "canceled", "replaced"} and not (r["status"] == "finished"
                 and r["home_goals"] is not None and r["away_goals"] is not None)]
    cached = {int(f["match_id"]): f for f in report.get("fixtures", [])}
    complete_cache = len(cached) == len(report.get("fixtures", [])) and all(int(r["id"]) in cached
                         and cached[int(r["id"])]["home_team_id"] == r["home_team_id"]
                         and cached[int(r["id"])]["away_team_id"] == r["away_team_id"] and r["status"] in {"upcoming", "notstarted", "postponed"}
                         and pd.Timestamp(r["utc_date"]) >= now for r in remaining)
    fixtures = [cached[int(r["id"])] for r in remaining if int(r["id"]) in cached]
    simulation = None
    if len(table) >= 2 and complete_cache and calendar_problem is None:
        prior = report.get("simulation") or {}
        simulation = simulate_league(list(table.values()), fixtures, runs=prior.get("runs", 10000) if runs is None else runs,
                                     competition=report["competition"], seed=prior.get("seed", 42))
        simulation["simulated_at"] = now.isoformat()
        simulation["model_report_created"] = report.get("created")
        simulation["record_scope"] = "Balance final: resultados reales de fase regular más calendario pendiente simulado."
    refreshed = {**report, "simulation": simulation, "simulation_refreshed_at": now.isoformat()}
    solved = refreshed.pop("simulation_unavailable_reason", None)
    refreshed["warnings"] = [w for w in report.get("warnings", []) if w != solved]
    if simulation is None:
        warning = calendar_problem or "Proyección retenida: las tasas guardadas no cubren todos los partidos pendientes o hay encuentros pasados sin resolver."
        refreshed["simulation_unavailable_reason"] = warning
        refreshed["warnings"] = list(dict.fromkeys([*refreshed["warnings"], warning]))
    return refreshed


def refresh_simulations(engine, season=2026, output=DEFAULT_OUTPUT, publish=False, runs=10000):
    """Read existing published snapshots and rebuild only their simulation field."""
    with engine.connect() as conn:
        reports = list(conn.execute(text("SELECT comp, report FROM football_model_reports WHERE season=:season ORDER BY comp"),
                                    {"season": season}).mappings())
        matches = [dict(r) for r in conn.execute(text("""SELECT id,competition,season,home_team_id,away_team_id,
            utc_date,status,home_goals,away_goals,to_jsonb(m)->>'stage' AS stage
            FROM bsd_matches m WHERE season=:season AND status <> 'replaced'
            ORDER BY utc_date,id"""), {"season": season}).mappings()]
        names = {int(r.id): r.name for r in conn.execute(text("SELECT id,name FROM bsd_teams"))}
    if not reports:
        raise ValueError("No previously published football reports to resimulate")
    result = {row["comp"]: resimulate_report(row["report"], matches, names, runs=runs) for row in reports}
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    if publish:
        with engine.begin() as conn:
            for comp, report in result.items():
                conn.execute(text("""UPDATE football_model_reports SET report=CAST(:report AS jsonb),updated_at=now()
                    WHERE comp=:comp AND season=:season"""),
                    dict(comp=comp, season=season, report=json.dumps(report, allow_nan=False)))
    for comp, report in result.items():
        (output / f"{comp}-{season}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    return result


def _snapshot(matches, names, competition, season, goal_model, goal_features, shot_model, shot_features, runs):
    all_regular = [r for r in matches if r["competition"] == competition and r["season"] == season and regular_match(r)]
    calendar_problem = _schedule_problem(all_regular, names, competition, season)
    selected = [r for r in all_regular if r["status"] not in {"cancelled", "canceled", "replaced"}]
    if not selected:
        return [], None
    table = _initial_table(selected, names)
    history = defaultdict(lambda: deque(maxlen=10))
    # Current form uses only records before the forecast timestamp.
    cutoff = pd.Timestamp.now(tz="UTC")
    for r in sorted(matches, key=lambda x: (x["utc_date"], x["id"])):
        if r["competition"] != competition or r["status"] != "finished" or not regular_match(r) or pd.Timestamp(r["utc_date"]) >= cutoff:
            continue
        if r["home_goals"] is None or r["away_goals"] is None:
            continue
        for side, other in [("home", "away"), ("away", "home")]:
            stats = (r.get("stats") or {}).get("stats", {}).get(side, {})
            history[int(r[f"{side}_team_id"])].append(dict(date=r["utc_date"], gf=r[f"{side}_goals"],
                       ga=r[f"{other}_goals"], shots=stats.get("total_shots")))
    fixtures = []
    scheduled_dates = defaultdict(list)
    for r in selected:
        for side in ("home", "away"):
            scheduled_dates[int(r[f"{side}_team_id"])].append(pd.Timestamp(r["utc_date"]))
    for r in selected:
        if r["status"] not in {"upcoming", "postponed"} or pd.Timestamp(r["utc_date"]) < cutoff:
            continue
        hid, aid = int(r["home_team_id"]), int(r["away_team_id"])
        values = pd.DataFrame([matchup_features(history[hid], history[aid], 1, r["utc_date"]),
                               matchup_features(history[aid], history[hid], 0, r["utc_date"])])
        rests = []
        for team in (hid, aid):
            earlier = [date for date in scheduled_dates[team] if date < pd.Timestamp(r["utc_date"])]
            rests.append(min(30, (pd.Timestamp(r["utc_date"]) - max(earlier)).total_seconds() / 86400) if earlier else 7)
        values["rest_days"] = rests
        values["opponent_rest_days"] = rests[::-1]
        rates = np.clip(goal_model.predict(values[goal_features]), .05, 8)
        away, draw, home = goal_probabilities(*rates)
        f = dict(match_id=int(r["id"]), home_team_id=hid, away_team_id=aid,
                 home=names.get(hid, str(hid)), away=names.get(aid, str(aid)), date=pd.Timestamp(r["utc_date"]).isoformat(),
                 home_rate=float(rates[0]), away_rate=float(rates[1]), probabilities=dict(home=home, draw=draw, away=away),
                 evidence=dict(home_prior_matches=len(history[hid]), away_prior_matches=len(history[aid]),
                               cold_start=len(history[hid]) < 3 or len(history[aid]) < 3))
        if shot_model is not None:
            shots = np.maximum(0, shot_model.predict(values[shot_features]))
            f.update(home_shots=float(shots[0]), away_shots=float(shots[1]))
        fixtures.append(f)
    missing_past = sum(r["status"] != "finished" and pd.Timestamp(r["utc_date"]) < cutoff for r in selected)
    # An incomplete season cannot receive championship probabilities if unresolved
    # past fixtures have been silently left out of the remaining schedule.
    simulation = None
    if len(table) >= 2 and not missing_past and calendar_problem is None:
        simulation = simulate_league(list(table.values()), fixtures, runs=runs, competition=competition)
        simulation["simulated_at"] = cutoff.isoformat()
        simulation["record_scope"] = "Balance final: resultados reales de fase regular más calendario pendiente simulado."
    return sorted(fixtures, key=lambda f: f["date"]), simulation


def run(engine, season=2026, output=DEFAULT_OUTPUT, publish=False, runs=10000, max_history=None):
    matches, names = load_data(engine)
    matches = [r for r in matches if r["season"] <= season]
    if max_history is not None:
        matches = [r for r in matches if r["season"] >= season - max_history]
    if not matches:
        raise ValueError("No licensed BSD matches available")
    games = build_team_games(matches)
    shots = normalize_shots(matches)
    if games.empty:
        raise ValueError("No point-in-time team training rows available")
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    goal_model, goals = train_regression(games, "goals", season)
    remates_model, remates = None, None
    shot_model, shot_report = None, None
    warnings = ["Experimento: las métricas son de evaluación global, no garantías de acierto por club.",
                "Las probabilidades Poisson no tienen calibrador posterior; se publican como experimentales.",
                "Los marcadores simulados usan tasas fijas y no actualizan forma, lesiones ni alineaciones futuras."]
    try:
        remates_model, remates = train_regression(games, "shots", season)
    except ValueError as exc:
        warnings.append("Remates no entrenados: " + str(exc))
    try:
        shot_model, shot_report = train_shots(shots, season)
        shot_report["coordinate_warning"] = COORDINATE_WARNING
    except ValueError as exc:
        warnings.append("xG no entrenado: " + str(exc))
    meta = dict(created=datetime.now(UTC).isoformat(), source="BSD", status="experimental",
                libraries={name: version(name) for name in ("scikit-learn", "pandas", "numpy")},
                code_sha256={p.name: sha256(p.read_bytes()).hexdigest() for p in Path(__file__).parent.glob("*.py")},
                dataset_sha256=sha256(json.dumps(matches, default=str, sort_keys=True).encode()).hexdigest(),
                coverage=dict(matches=int(games.match_id.nunique()), shots=len(shots),
                              seasons=sorted({int(r["season"]) for r in matches}),
                              history_limit=max_history, team_rows=len(games)),
                goals=goals, remates=remates, shots=shot_report, warnings=warnings)
    artifacts = {"goals": goal_model, "remates": remates_model, "shots": shot_model}
    for kind, model in artifacts.items():
        if model is not None:
            joblib.dump(model, output / f"{kind}-{season}.joblib")
    if shot_model is not None:
        from .export_shots import export_shot_model
        artifact = output / f"shots-{season}.joblib"
        export_shot_model(shot_model, Path(__file__).resolve().parents[3] / "web/src/lib/football-xg-model.json",
                          season=season, artifact_sha256=sha256(artifact.read_bytes()).hexdigest())
    reports = {}
    for comp in sorted({r["competition"] for r in matches if r["season"] == season}):
        fixtures, simulation = _snapshot(matches, names, comp, season, goal_model, goals["features"],
                                         remates_model, remates["features"] if remates else [], runs)
        report = {**meta, "competition": comp, "season": season, "fixtures": fixtures, "simulation": simulation}
        if simulation is None:
            regular = [r for r in matches if r["competition"] == comp and r["season"] == season and regular_match(r)]
            reason = _schedule_problem(regular, names, comp, season) or "Simulación no publicada: falta calendario completo o hay partidos pasados pendientes de actualizar."
            report["simulation_unavailable_reason"] = reason
            report["warnings"] = [*warnings, reason]
            if comp == "PD" and season == 2026:
                # Keep the explicit pending-match scenario separate from the real calendar.
                from .provisional import build_provisional_simulation
                try:
                    report["provisional_simulation"] = build_provisional_simulation(report, matches, names, goal_model, runs=runs)
                except ValueError:
                    pass  # Unknown or stale fixtures must never be silently invented.
        destination = output / f"{comp}-{season}.json"
        destination.write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
        reports[comp] = report
    if publish:
        schema = (ROOT / "sql" / "football_models.sql").read_text(encoding="utf-8")
        with engine.begin() as conn:
            conn.exec_driver_sql(schema)
            conn.exec_driver_sql((ROOT / "sql" / "football_predictions.sql").read_text(encoding="utf-8"))
            from .history import record_forecasts
            for comp, report in reports.items():
                conn.execute(text("""INSERT INTO football_model_reports(comp,season,report) VALUES(:comp,:season,CAST(:report AS jsonb))
                    ON CONFLICT(comp,season) DO UPDATE SET report=EXCLUDED.report,updated_at=now()"""),
                    dict(comp=comp, season=season, report=json.dumps(report, allow_nan=False)))
                record_forecasts(conn, report)
    return reports


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--season", type=int, default=2026)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--history", type=int, help="Use last N completed seasons plus current; omitted means all collected")
    parser.add_argument("--runs", type=int, default=10000)
    parser.add_argument("--resimulate", action="store_true", help="Refresh balances/positions using existing forecast rates without retraining")
    parser.add_argument("--publish", action="store_true", help="Publish derived JSON snapshots to the configured database")
    args = parser.parse_args(argv)
    if args.resimulate and args.history is not None:
        parser.error("--history changes training and cannot be combined with --resimulate")
    if args.history is not None and args.history < 1:
        parser.error("--history must be positive")
    if not 100 <= args.runs <= 100000:
        parser.error("--runs must be between 100 and 100000")
    engine = get_engine(load_database_url())
    try:
        with threadpool_limits(limits=2):
            if args.resimulate:
                reports = refresh_simulations(engine, args.season, args.output, args.publish, args.runs)
            else:
                reports = run(engine, args.season, args.output, args.publish, args.runs, args.history)
        for comp, report in reports.items():
            print(f"{comp} {args.season}: {len(report['fixtures'])} forecasts; status experimental", flush=True)
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
